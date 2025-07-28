import type { WebSocket as WS } from 'ws';
const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');
const config = require('../config.json');

const { host: HOST, port: PORT } = config.server;

const app = express();
const server = http.createServer(app);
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