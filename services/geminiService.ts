import { GoogleGenAI, Type } from "@google/genai";
import { StartConversationResponse, EvaluateTranscriptionResponse } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const SUPPORTED_LANGUAGES = "['French', 'Spanish', 'German', 'English', 'Italian']";

export const startConversation = async (userInput: string): Promise<StartConversationResponse> => {
  const model = 'gemini-2.5-flash';
  const prompt = `
    System Instruction: You are a helpful AI assistant for a language learning app. Your task is to process the user's initial request.
    
    User Input: "${userInput}"
    
    Supported Languages: ${SUPPORTED_LANGUAGES}
    
    Analyze the user's input.
    
    1.  Identify the requested language and skill level.
    2.  Check if the language is in the "Supported Languages" list. The check should be case-insensitive.
    
    Respond in JSON format.
    
    If the language is NOT supported:
    Return a JSON object with "status" set to "unsupported_language" and "message" set to a polite message stating the language is unsupported and listing the available languages.
    
    If the language IS supported:
    Return a JSON object with "status" set to "new_sentence", "language" set to the detected language, "level" set to the detected skill level, "message" set to an encouraging starting message (e.g., '¡Estupendo! Let's start.'), and "sentence" set to a single, new, varied sentence in the detected language suitable for the detected skill level for the user to practice.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
        responseMimeType: "application/json",
        // Per Gemini API guidelines, using responseSchema for structured JSON output.
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            status: { type: Type.STRING },
            message: { type: Type.STRING },
            language: { type: Type.STRING },
            level: { type: Type.STRING },
            sentence: { type: Type.STRING },
          },
          required: ['status', 'message'],
        },
    }
  });

  try {
    // According to Gemini API guidelines, when using responseSchema, the output is a clean JSON string.
    const jsonText = response.text.trim();
    return JSON.parse(jsonText) as StartConversationResponse;
  } catch (error) {
    console.error("Failed to parse Gemini response:", response.text, error);
    throw new Error("Invalid response format from AI.");
  }
};

export const evaluateAndGetNextSentence = async (
  userTranscription: string,
  originalSentence: string,
  language: string,
  level: string
): Promise<EvaluateTranscriptionResponse> => {
  const model = 'gemini-2.5-flash';
  const prompt = `
    System Instruction: You are an encouraging and dynamic language learning tutor. Your task is to evaluate a user's spoken attempt and provide the next sentence.
    
    Language: "${language}"
    Skill Level: "${level}"
    Original Sentence You Provided: "${originalSentence}"
    User's Transcription Attempt: "${userTranscription}"
    
    Your process:
    1.  Compare the "User's Transcription Attempt" to the "Original Sentence You Provided".
    2.  If they match exactly, provide positive reinforcement (e.g., "Perfect!", "Great job!").
    3.  If there are errors, gently point out the mistake. Be specific but concise. For example: "Almost! You missed the word 'me'. The correct sentence is: '¿Puedes recomendar*me* un buen restaurante?'". Use markdown for emphasis if needed.
    4.  Crucially, immediately after the feedback, generate a *new, different, and varied* practice sentence in the same language and for the same skill level.
    
    Respond in a JSON object with two keys: "feedback" for your evaluation message, and "nextSentence" for the new practice sentence.
  `;
  
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
        responseMimeType: "application/json",
        // Per Gemini API guidelines, using responseSchema for structured JSON output.
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            feedback: { type: Type.STRING },
            nextSentence: { type: Type.STRING },
          },
          required: ['feedback', 'nextSentence'],
        },
    }
  });

  try {
    // According to Gemini API guidelines, when using responseSchema, the output is a clean JSON string.
    const jsonText = response.text.trim();
    return JSON.parse(jsonText) as EvaluateTranscriptionResponse;
  } catch (error) {
    console.error("Failed to parse Gemini response:", response.text, error);
    throw new Error("Invalid response format from AI.");
  }
};