import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import type { WebSocket as WS } from 'ws';
import { UARTService, getUARTService, MockUARTService } from './services/UARTService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load config.json if it exists, otherwise use defaults
let config = {
  server: {
    host: 'localhost',
    port: 3001
  }
};

const configPath = join(__dirname, '../config.json');
if (existsSync(configPath)) {
  try {
    config = JSON.parse(readFileSync(configPath, 'utf8'));
    console.log('📄 Loaded configuration from config.json');
  } catch (error) {
    console.warn('⚠️  Failed to parse config.json, using defaults:', error);
  }
} else {
  console.log('📄 Using default configuration (config.json not found)');
}

// Use environment variables if available, otherwise fall back to config, then defaults
const HOST = process.env.HOST || config.server?.host || 'localhost';
const PORT = parseInt(process.env.PORT || config.server?.port?.toString() || '3001');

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
      console.log('Received:', data);
      
      switch (data.type) {
        case 'gameStart':
          console.log('Game started');
          uartService.sendMessage('GAME_START');
          break;
        case 'scoreUpdate':
          console.log('Score updated:', data.score);
          uartService.sendMessage(`SCORE_UPDATE:${data.score}`);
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
  console.log('🚀 Snake Game Backend Server Started');
  console.log(`📡 Server running on http://${HOST}:${PORT}`);
  console.log(`🖥️  Platform: ${process.platform} ${process.arch}`);
  console.log(`📂 Working directory: ${process.cwd()}`);
  
  if (process.env.SERIAL_PORT_PATH) {
    console.log(`🔌 Serial port override: ${process.env.SERIAL_PORT_PATH}`);
  }
  
  console.log('📋 Ready to accept WebSocket connections');
});
