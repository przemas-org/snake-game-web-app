import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import config from '../config.json' assert { type: 'json' };
import type { WebSocket as WS } from 'ws';
import fs from 'fs';

const { host: HOST, port: PORT } = config.server;

// Interface for UART communication
interface UARTService {
  sendMessage(message: string): void;
  close(): void;
}

// Mock UART service for development
class MockUARTService implements UARTService {
  sendMessage(message: string) {
    console.log('[UART Mock] Sending message:', message);
  }

  close() {
    console.log('[UART Mock] Closing connection');
  }
}

// Get UART service instance based on environment
async function getUARTService(): Promise<UARTService> {
  // Check if we're running on a Raspberry Pi by checking for /dev/serial0
  if (fs.existsSync('/dev/serial0')) {
    console.log('Running on Raspberry Pi - initializing real UART');
    try {
      // Dynamically import raspi modules only when needed
      const raspi = await import('raspi');
      const raspiSerial = await import('raspi-serial');
      
      class RealUARTService implements UARTService {
        private serial: any = null;
        private messageBuffer: string = '';

        constructor() {
          raspi.init(() => {
            this.serial = new raspiSerial.Serial({
              portId: '/dev/serial0',
              baudRate: 9600
            });

            this.serial.open(() => {
              console.log('UART initialized');
              
              // Set up message receiving with buffering
              this.serial.on('data', (data: Buffer) => {
                // Add new data to buffer
                this.messageBuffer += data.toString();
                
                // Process complete messages
                const messages = this.messageBuffer.split('\n');
                
                // The last element might be incomplete, keep it in the buffer
                this.messageBuffer = messages[messages.length - 1];
                
                // Process all complete messages
                for (let i = 0; i < messages.length - 1; i++) {
                  const message = messages[i].trim();
                  if (message) {
                    console.log('[UART] Received message:', message);
                    handleUARTMessage(message);
                  }
                }
              });
            });
          });
        }

        sendMessage(message: string) {
          if (this.serial) {
            this.serial.write(`${message}\n`);
          }
        }

        close() {
          if (this.serial) {
            this.serial.close();
          }
        }
      }

      return new RealUARTService();
    } catch (error) {
      console.warn('Failed to initialize real UART, falling back to mock:', error);
      return new MockUARTService();
    }
  } else {
    console.log('Not running on Raspberry Pi - using mock UART');
    return new MockUARTService();
  }
}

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
getUARTService().then(service => {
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