interface ServerConfig {
  host: string;
  port: number;
}

export const serverConfig: ServerConfig = {
  host: process.env.SERVER_HOST || '192.168.0.200',
  port: parseInt(process.env.SERVER_PORT || '3001', 10)
};

export const getWebSocketUrl = () => `ws://${serverConfig.host}:${serverConfig.port}`;
