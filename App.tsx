// Add types for SpeechRecognition API to fix TypeScript errors.
// These are not available in all environments, hence the manual definitions.
interface SpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: () => void;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  [index: number]: SpeechRecognitionResult;
  length: number;
}

interface SpeechRecognitionResult {
  [index: number]: SpeechRecognitionAlternative;
  length: number;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognitionStatic {
  new (): SpeechRecognition;
}

declare global {
  interface Window {
    SpeechRecognition: SpeechRecognitionStatic;
    webkitSpeechRecognition: SpeechRecognitionStatic;
  }
}

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Sender, ChatMessage, GameState } from './types';
import { startConversation, evaluateAndGetNextSentence } from './services/geminiService';
import ChatMessageComponent from './components/ChatMessage';
import { SendIcon } from './components/icons/SendIcon';
import { MicrophoneIcon } from './components/icons/MicrophoneIcon';

const App: React.FC = () => {
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  
  const [gameState, setGameState] = useState<GameState>(GameState.AWAITING_LANGUAGE_SELECTION);
  const [language, setLanguage] = useState<string>('');
  const [level, setLevel] = useState<string>('');
  const [currentSentence, setCurrentSentence] = useState<string>('');

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const addMessage = (sender: Sender, content: string) => {
    setChatHistory(prev => [...prev, { sender, content }]);
  };

  const handleInitialMessage = useCallback(() => {
    setIsLoading(true);
    const welcomeMessage = `Hello! I'm your language tutor. I can help you practice:
• French
• Spanish
• German
• English
• Italian

Which language would you like to practice, and what is your approximate skill level? (e.g., "Spanish A2", "Beginner Italian")`;
    addMessage(Sender.AI, welcomeMessage);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    handleInitialMessage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatHistory]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim() || isLoading || userInput === 'Listening...') return;

    if (isRecording) {
      recognitionRef.current?.stop();
    }

    addMessage(Sender.User, userInput);
    const currentInput = userInput;
    setUserInput('');
    setIsLoading(true);

    try {
      if (gameState === GameState.AWAITING_LANGUAGE_SELECTION) {
        const response = await startConversation(currentInput);
        if (response.status === 'new_sentence' && response.language && response.level && response.sentence) {
          setLanguage(response.language);
          setLevel(response.level);
          setCurrentSentence(response.sentence);
          setGameState(GameState.AWAITING_USER_TRANSCRIPTION);
          addMessage(Sender.AI, `${response.message}\n\nPlease say this sentence:\n'${response.sentence}'`);
        } else {
          addMessage(Sender.AI, response.message);
        }
      } else if (gameState === GameState.AWAITING_USER_TRANSCRIPTION) {
        const response = await evaluateAndGetNextSentence(currentInput, currentSentence, language, level);
        setCurrentSentence(response.nextSentence);
        addMessage(Sender.AI, `${response.feedback}\n\nOK, let's try the next one:\n'${response.nextSentence}'`);
      }
    } catch (error) {
      console.error(error);
      addMessage(Sender.AI, "Sorry, I encountered an error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const getLanguageCode = (lang: string): string => {
    const lowerLang = lang.toLowerCase();
    switch (lowerLang) {
      case 'french': return 'fr-FR';
      case 'spanish': return 'es-ES';
      case 'german': return 'de-DE';
      case 'english': return 'en-US';
      case 'italian': return 'it-IT';
      default: return 'en-US';
    }
  };
  
  const handleToggleRecording = () => {
    if (isRecording) {
        recognitionRef.current?.stop();
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        addMessage(Sender.AI, "Sorry, your browser doesn't support voice recognition.");
        return;
    }

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;

    recognition.lang = getLanguageCode(language);
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
        setIsRecording(true);
        setUserInput('Listening...');
    };

    recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
            .map(result => result[0])
            .map(result => result.transcript)
            .join('');
        setUserInput(transcript);
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error', event.error);
        let errorMessage = `Speech recognition error: ${event.error}.`;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            errorMessage = "Microphone access was denied. Please allow microphone access in your browser settings and refresh the page.";
        } else if (event.error === 'no-speech') {
            errorMessage = "I didn't hear anything. Please try again.";
            setUserInput('');
        }
        addMessage(Sender.AI, errorMessage);
    };

    recognition.onend = () => {
        setIsRecording(false);
        if (userInput === 'Listening...') {
          setUserInput('');
        }
        recognitionRef.current = null;
    };
    
    recognition.start();
  };


  return (
    <div className="flex flex-col h-screen bg-gray-100 dark:bg-gray-900 font-sans">
      <header className="bg-white dark:bg-gray-800 shadow-md p-4">
        <h1 className="text-2xl font-bold text-center text-indigo-600 dark:text-indigo-400">
          Gemini Language Tutor
        </h1>
      </header>

      <main ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-4xl mx-auto">
          {chatHistory.map((msg, index) => (
            <ChatMessageComponent key={index} message={msg} />
          ))}
          {isLoading && chatHistory.length > 0 && (
            <div className="flex items-start gap-3 my-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center animate-pulse"></div>
              <div className="max-w-md lg:max-w-2xl p-4 rounded-2xl shadow-md bg-white dark:bg-gray-700 rounded-bl-none">
                <div className="flex items-center space-x-2">
                  <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                  <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                  <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce"></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="bg-white dark:bg-gray-800 p-4 border-t dark:border-gray-700">
        <div className="max-w-4xl mx-auto">
          <form onSubmit={handleSubmit} className="flex items-center space-x-2">
            <input
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder={
                isLoading 
                ? "Waiting for response..."
                : isRecording
                ? "Recording... Click mic to stop"
                : gameState === GameState.AWAITING_LANGUAGE_SELECTION 
                ? "Enter language and level..."
                : "Type or record what you said..."
              }
              disabled={isLoading}
              className="flex-1 p-3 border rounded-full focus:ring-2 focus:ring-indigo-500 focus:outline-none dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              autoFocus
            />
            {gameState === GameState.AWAITING_USER_TRANSCRIPTION && (
              <button
                type="button"
                onClick={handleToggleRecording}
                disabled={isLoading}
                className={`p-3 rounded-full text-white transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-gray-400 ${
                  isRecording
                    ? 'bg-red-500 hover:bg-red-600 animate-pulse'
                    : 'bg-indigo-500 hover:bg-indigo-600'
                }`}
                aria-label={isRecording ? 'Stop recording' : 'Start recording'}
              >
                <MicrophoneIcon className="w-6 h-6" />
              </button>
            )}
            <button
              type="submit"
              disabled={isLoading || !userInput.trim() || userInput === 'Listening...'}
              className="p-3 rounded-full bg-indigo-500 text-white disabled:bg-gray-400 hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
              aria-label="Send message"
            >
              <SendIcon className="w-6 h-6" />
            </button>
          </form>
        </div>
      </footer>
    </div>
  );
};

export default App;