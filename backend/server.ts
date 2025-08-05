import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import type { WebSocket as WS } from 'ws';
import { UARTService, getUARTService, MockUARTService } from './services/UARTService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Use environment variables with defaults
const HOST = process.env.SERVER_HOST || process.env.HOST || 'localhost';
const PORT = parseInt(process.env.SERVER_PORT || process.env.PORT || '3001', 10);

console.log('📄 Using environment variables for configuration');

// Handle incoming UART messages
function handleUARTMessage(message: string) {
  let direction: string | null = null;
  
  switch (message) {
    case 'TURN_UP':
      console.log('UART Command: Turn Up');
      direction = 'UP';
      break;
    case 'TURN_DOWN':
      console.log('UART Command: Turn Down');
      direction = 'DOWN';
      break;
    case 'TURN_LEFT':
      console.log('UART Command: Turn Left');
      direction = 'LEFT';
      break;
    case 'TURN_RIGHT':
      console.log('UART Command: Turn Right');
      direction = 'RIGHT';
      break;
    default:
      console.log('Unknown UART message:', message);
  }

  // Broadcast direction to all connected WebSocket clients
  if (direction) {
    const directionMessage = JSON.stringify({
      type: 'direction',
      direction: direction
    });
    
    connections.forEach(ws => {
      if (ws.readyState === 1) { // WebSocket.OPEN
        ws.send(directionMessage);
      }
    });
    
    console.log(`Broadcasted direction: ${direction} to ${connections.size} clients`);
  }
}

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

// Initialize UART service with better error handling
let uartService: UARTService = new MockUARTService(); // Initialize with mock as fallback

console.log('🔧 Initializing UART service...');
getUARTService(handleUARTMessage)
  .then(service => {
    uartService = service;
    console.log('✅ UART service initialized successfully');
  })
  .catch(error => {
    console.error('❌ Failed to initialize UART service:', error);
    console.log('📝 Using mock UART service for development');
    console.log('💡 Tip: Check backend/README.md for troubleshooting steps');
    
    // uartService is already initialized with MockUARTService as fallback
  });

// Store active connections
const connections = new Set<WS>();

wss.on('connection', (ws: WS) => {
  console.log('New client connected');
  connections.add(ws);

  ws.on('message', (message: Buffer) => {
    try {
      const data = JSON.parse(message.toString());
      // console.log('Received:', data);
      
      switch (data.type) {
        case 'gameStart':
          console.log('Game started');
          uartService.sendMainMessage('GAME_START');
          break;
        case 'scoreUpdate':
          console.log('Score updated:', data.score);
          uartService.sendMainMessage(`SCORE_UPDATE:${data.score}`);
          break;
        case 'gameOver':
          console.log('Game over with score:', data.score);
          uartService.sendMainMessage(`GAME_OVER:${data.score}`);
          break;
        case 'boardSnapshot':
          if (data.boardData) {
            try {
              // Decode base64 back to bytes
              const binaryString = atob(data.boardData);
              const bytes = new Uint8Array(binaryString.length);
              for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
              }
              
              // Extract food position (first 2 bytes)
              const foodX = bytes[0];
              const foodY = bytes[1];
              console.log(`BOARD: Food position X=${foodX}, Y=${foodY}, sending to AVR-BOARD`);
              
              // Send board data to AVR-BOARD
              const boardMessage = `BOARD:${data.boardData}`;
              uartService.sendBoardMessage(boardMessage);
            } catch (error) {
              console.error('Error processing board snapshot:', error);
            }
          }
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
  console.log('🚀 Snake Game Backend Server Started');
  console.log(`📡 Server running on http://${HOST}:${PORT}`);
  console.log(`🖥️  Platform: ${process.platform} ${process.arch}`);
  console.log(`📂 Working directory: ${process.cwd()}`);
  console.log('📋 Ready to accept WebSocket connections');
});
