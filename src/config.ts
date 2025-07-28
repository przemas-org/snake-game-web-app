import config from '../config.json';

interface ServerConfig {
  host: string;
  port: number;
}

export const serverConfig: ServerConfig = config.server;

export const getWebSocketUrl = () => `ws://${serverConfig.host}:${serverConfig.port}`; 