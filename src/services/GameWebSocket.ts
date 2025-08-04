import { getWebSocketUrl } from '../config';

type GameEvent = {
  type: 'gameStart' | 'gameOver' | 'scoreUpdate' | 'boardSnapshot';
  score?: number;
  boardData?: string;
}

type ServerMessage = {
  type: 'direction';
  direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
}

export class GameWebSocket {
  private ws: WebSocket | null = null;
  private readonly url: string;
  private onDirectionChange?: (direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT') => void;

  constructor() {
    this.url = getWebSocketUrl();
  }

  connect(): void {
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      console.log('Connected to server');
    };

    this.ws.onmessage = (event) => {
      try {
        const message: ServerMessage = JSON.parse(event.data);
        console.log('Received server message:', message);
        
        if (message.type === 'direction' && this.onDirectionChange) {
          this.onDirectionChange(message.direction);
        }
      } catch (error) {
        console.error('Error parsing server message:', error);
      }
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

  sendScoreUpdate(score: number): void {
    const event: GameEvent = { type: 'scoreUpdate', score };
    this.sendEvent(event);
  }

  sendBoardSnapshot(boardData: Uint8Array): void {
    // Convert Uint8Array to base64 string for JSON transmission
    const base64Data = btoa(String.fromCharCode(...boardData));
    const event: GameEvent = { type: 'boardSnapshot', boardData: base64Data };
    this.sendEvent(event);
  }

  setOnDirectionChange(callback: (direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT') => void): void {
    this.onDirectionChange = callback;
  }

  private sendEvent(event: GameEvent): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(event));
    } else {
      console.warn('WebSocket is not connected');
    }
  }
}
