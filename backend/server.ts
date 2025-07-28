import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import config from '../config.json' assert { type: 'json' };
import type { WebSocket as WS } from 'ws';

const { host: HOST, port: PORT } = config.server;

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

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
          break;
        case 'gameOver':
          console.log('Game over with score:', data.score);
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

server.listen(PORT, HOST, () => {
  console.log(`Server is running on http://${HOST}:${PORT}`);
}); 