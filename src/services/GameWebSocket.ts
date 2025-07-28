import { getWebSocketUrl } from '../config';

type GameEvent = {
  type: 'gameStart' | 'gameOver';
  score?: number;
}

export class GameWebSocket {
  private ws: WebSocket | null = null;
  private readonly url: string;

  constructor() {
    this.url = getWebSocketUrl();
  }

  connect(): void {
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      console.log('Connected to server');
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  disconnect(): void {
    this.ws?.close();
    this.ws = null;
  }

  sendGameStart(): void {
    const event: GameEvent = { type: 'gameStart' };
    this.sendEvent(event);
  }

  sendGameOver(score: number): void {
    const event: GameEvent = { type: 'gameOver', score };
    this.sendEvent(event);
  }

  private sendEvent(event: GameEvent): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(event));
    } else {
      console.warn('WebSocket is not connected');
    }
  }
} 