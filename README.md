# Snake Game - React + TypeScript + Webpack

A Snake game implementation with React frontend and Node.js backend, designed to run on both PC and Raspberry Pi platforms with UART communication support.

## Project Structure

```
├── src/                    # React frontend source code
│   ├── components/         # React components
│   ├── services/          # Frontend services (WebSocket)
│   └── config.ts          # Frontend configuration
├── backend/               # Node.js backend
│   ├── services/          # Backend services (UART)
│   └── server.ts          # Express + WebSocket server
└── public/                # Static assets
```

## Features

- **Snake Game**: Classic snake game implemented in React
- **Real-time Communication**: WebSocket connection between frontend and backend
- **Hardware Integration**: UART communication for external device control
- **Cross-platform**: Runs on both PC and Raspberry Pi
- **Automatic Detection**: Platform and serial port auto-detection

## Quick Start

### 1. Install Dependencies
```bash
# Install frontend and backend dependencies
npm run install:all
```

### 2. Configure Environment Variables (Optional)
```bash
# Copy frontend environment template
cp .env.example .env

# Copy backend environment template
cp backend/.env.example backend/.env

# Edit both .env files with your configuration
```

### 3. Development Mode
```bash
# Terminal 1: Start backend
npm run server:dev

# Terminal 2: Start frontend
npm run dev
```

### 4. Production Mode
```bash
npm run start:prod
```

## Configuration

Both frontend and backend use environment variables exclusively for configuration.

### Frontend Configuration
The frontend uses environment variables injected at build time (see `.env.example`):
- `SERVER_HOST` or `HOST`: Server host (default: 192.168.0.200)
- `SERVER_PORT` or `PORT`: Server port (default: 3001)

### Backend Configuration
The backend uses environment variables (see `backend/.env.example`):
- `HOST` or `SERVER_HOST`: Server host (default: localhost)
- `PORT` or `SERVER_PORT`: Server port (default: 3001)
- `SERIAL_PORT_PATH`: Serial port override (optional)

### Setting Up Environment Variables
```bash
# Copy frontend environment template
cp .env.example .env

# Copy backend environment template
cp backend/.env.example backend/.env

# Edit both .env files with your configuration
```

## Available Scripts

### Frontend
- `npm run dev` - Start development server (port 3000)
- `npm run build` - Build for production
- `npm run preview` - Preview production build

### Backend
- `npm run server:dev` - Start backend in development mode
- `npm run server` - Start backend in production mode
- `npm run server:build` - Build backend

### Combined
- `npm run install:all` - Install all dependencies
- `npm run build:all` - Build frontend and backend
- `npm run start:prod` - Build and start in production mode

## Hardware Integration

The game supports external hardware control via UART communication:

### Supported Commands
- `TURN_UP` - Move snake up
- `TURN_DOWN` - Move snake down
- `TURN_LEFT` - Move snake left
- `TURN_RIGHT` - Move snake right

### Platform Support
- **Raspberry Pi**: Uses GPIO UART pins (`/dev/serial0`)
- **PC**: Uses USB-UART converters (auto-detected)

For detailed hardware setup and troubleshooting, see [backend/README.md](backend/README.md).

## Technology Stack

- **Frontend**: React 18, TypeScript, Webpack 5
- **Backend**: Node.js, Express, WebSocket
- **Communication**: WebSocket (frontend-backend), UART (backend-hardware)
- **Platforms**: Cross-platform (Windows, macOS, Linux, Raspberry Pi)

## Browser Compatibility

The game works in all modern browsers that support:
- WebSocket connections
- ES6+ JavaScript features
- CSS Grid and Flexbox

## Development

### Build Tools
- **Webpack 5**: Module bundler and dev server
- **Babel**: JavaScript transpilation
- **TypeScript**: Type checking
- **ESLint**: Code linting

### Code Structure
- **Modular Components**: Organized React components
- **Service Layer**: Separate services for WebSocket and UART communication
- **Type Safety**: Full TypeScript coverage
- **Error Handling**: Graceful fallbacks and error recovery

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test on both PC and Raspberry Pi if possible
5. Submit a pull request

## License

This project is open source and available under the MIT License.
