
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type Speaker = 'user' | 'bot';

export interface ChatMessage {
  speaker: Speaker;
  text: string;
}
