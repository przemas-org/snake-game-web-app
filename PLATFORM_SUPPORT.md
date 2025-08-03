# Cross-Platform UART Support Implementation

This document describes the implementation of cross-platform UART support for the Snake Game backend, enabling deployment on both Raspberry Pi and PC platforms.

## Changes Made

### 1. Enhanced UARTService (`backend/services/UARTService.ts`)

**Previous Implementation:**
- Only supported Raspberry Pi with basic fallback to mock
- Used simple file existence check for `/dev/serial0`
- Limited error handling

**New Implementation:**
- **Platform Detection**: Robust detection using multiple methods:
  - `/dev/serial0` existence check
  - `/proc/cpuinfo` analysis for Raspberry Pi signatures
  - Platform and architecture checks
  
- **Raspberry Pi Support**: 
  - Uses `raspi-serial` library
  - GPIO UART communication via `/dev/serial0`
  - Proper initialization with error handling

- **PC Support**:
  - Uses `serialport` library with `@serialport/parser-readline`
  - Automatic USB-UART converter detection
  - Support for common converters (FTDI, Prolific, CP210x, CH340, etc.)
  - Manual port configuration via environment variable

- **Improved Error Handling**:
  - Graceful fallback to mock service
  - Detailed error logging
  - Initialization status reporting

### 2. Updated Dependencies (`backend/package.json`)

**Added Dependencies:**
- `serialport`: ^12.0.0 - Cross-platform serial port communication
- `@serialport/parser-readline`: ^12.0.0 - Line-based message parsing
- `raspi`: ^8.1.0 - Raspberry Pi GPIO initialization
- `raspi-serial`: ^6.0.0 - Raspberry Pi UART communication

**Added Dev Dependencies:**
- `@types/raspi`: ^5.0.0 - TypeScript definitions
- `@types/raspi-serial`: ^5.0.0 - TypeScript definitions

### 3. Enhanced Server (`backend/server.ts`)

**Improvements:**
- Better initialization error handling
- Environment variable support for HOST and PORT
- Enhanced logging with emojis and status indicators
- Platform information display on startup
- Serial port override indication

### 4. Documentation

**Created Files:**
- `backend/README.md` - Comprehensive setup and troubleshooting guide
- `backend/.env.example` - Environment variable examples
- `PLATFORM_SUPPORT.md` - This implementation summary

**Updated Files:**
- `package.json` - Added backend installation script

## Platform-Specific Setup

### Raspberry Pi
1. Enable UART in `raspi-config`
2. Ensure `/boot/config.txt` has `enable_uart=1`
3. Connect external device to GPIO pins 8, 10, and 6
4. Run `npm install` in backend directory

### PC
1. Connect USB-UART converter
2. Install appropriate drivers (usually automatic)
3. Optionally set `SERIAL_PORT_PATH` environment variable
4. Run `npm install` in backend directory

## Usage Examples

### Basic Usage
```bash
cd backend
npm install
npm run dev
```

### With Manual Port Configuration
```bash
cd backend
SERIAL_PORT_PATH=/dev/ttyUSB0 npm run dev
```

### Production Deployment
```bash
cd backend
npm run build
npm start
```

## Supported Hardware

### Raspberry Pi Models
- Raspberry Pi 3B/3B+
- Raspberry Pi 4B
- Raspberry Pi Zero/Zero W
- Any Pi model with GPIO UART support

### USB-UART Converters
- FTDI FT232, FT234X series
- Prolific PL2303 series
- Silicon Labs CP2102, CP2104 series
- WCH CH340, CH341 series
- Generic USB-serial adapters

## Communication Protocol

The UART communication protocol remains unchanged:

**Incoming Messages (from external device):**
- `TURN_UP`, `TURN_DOWN`, `TURN_LEFT`, `TURN_RIGHT`

**Outgoing Messages (to external device):**
- `GAME_START`
- `SCORE_UPDATE:<score>`
- `GAME_OVER:<score>`

## Fallback Behavior

If UART initialization fails on either platform, the system automatically falls back to a mock UART service that:
- Logs all outgoing messages to console
- Allows the game to function without physical hardware  
- Enables development and testing without UART devices

This ensures the application remains functional even in development environments or when hardware is not available.
