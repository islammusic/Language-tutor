
export enum Sender {
  User = 'user',
  AI = 'ai',
}

export interface ChatMessage {
  sender: Sender;
  content: string;
}

export enum GameState {
  AWAITING_LANGUAGE_SELECTION = 'AWAITING_LANGUAGE_SELECTION',
  AWAITING_USER_TRANSCRIPTION = 'AWAITING_USER_TRANSCRIPTION',
}

export interface StartConversationResponse {
  status: 'unsupported_language' | 'new_sentence';
  message: string;
  language?: string;
  level?: string;
  sentence?: string;
}

export interface EvaluateTranscriptionResponse {
  feedback: string;
  nextSentence: string;
}
