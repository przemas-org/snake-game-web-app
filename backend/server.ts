import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import config from '../config.json' assert { type: 'json' };
import type { WebSocket as WS } from 'ws';
import { UARTService, getUARTService, MockUARTService } from './services/UARTService.js';

const { host: HOST, port: PORT } = config.server;

// Handle incoming UART messages
function handleUARTMessage(message: string) {
  switch (message) {
    case 'TURN_UP':
      console.log('UART Command: Turn Up');
      break;
    case 'TURN_DOWN':
      console.log('UART Command: Turn Down');
      break;
    case 'TURN_LEFT':
      console.log('UART Command: Turn Left');
      break;
    case 'TURN_RIGHT':
      console.log('UART Command: Turn Right');
      break;
    default:
      console.log('Unknown UART message:', message);
  }
}

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

// Initialize UART service
let uartService: UARTService;
getUARTService(handleUARTMessage).then(service => {
  uartService = service;
  console.log('UART service initialized successfully');
}).catch(error => {
  console.error('Failed to initialize UART service:', error);
  uartService = new MockUARTService();
});

// Store active connections
const connections = new Set<WS>();

wss.on('connection', (ws: WS) => {
  console.log('New client connected');
  connections.add(ws);

  ws.on('message', (message: Buffer) => {
    try {
      const data = JSON.parse(message.toString());
      console.log('Received:', data);
      
      switch (data.type) {
        case 'gameStart':
          console.log('Game started');
          uartService.sendMessage('GAME_START');
          break;
        case 'gameOver':
          console.log('Game over with score:', data.score);
          uartService.sendMessage(`GAME_OVER:${data.score}`);
          break;
        default:
          console.log('Unknown message type:', data.type);
      }
    } catch (error) {
      console.error('Error processing message:', error);
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected');
    connections.delete(ws);
  });
});

// Cleanup UART on server shutdown
process.on('SIGINT', () => {
  uartService.close();
  process.exit();
});

server.listen(PORT, HOST, () => {
  console.log(`Server is running on http://${HOST}:${PORT}`);
}); 