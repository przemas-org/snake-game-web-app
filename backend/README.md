# Snake Game Backend

This backend supports running on both Raspberry Pi and PC platforms with automatic platform detection and appropriate UART communication setup.

## Platform Detection

The system automatically detects the platform and configures UART communication accordingly:

### Raspberry Pi
- Uses `raspi-serial` library
- Communicates via `/dev/serial0` (GPIO UART pins)
- Automatically initializes GPIO for UART communication

### PC
- Uses `serialport` library  
- Communicates via USB-UART converter
- Automatically detects common USB-UART converters (FTDI, Prolific, CP210x, CH340, etc.)

## Installation

### For PC Development
```bash
cd backend
npm install
```

### For Raspberry Pi Deployment
```bash
cd backend
npm install
# Make sure UART is enabled in raspi-config
sudo raspi-config
# Navigate to: Interfacing Options > Serial > Enable
```

## Server Configuration

The backend supports multiple configuration methods with the following priority:

### Priority Order (highest to lowest):
1. **Environment Variables** (`.env` file or system environment)
2. **config.json** (optional, for backward compatibility)
3. **Built-in defaults** (HOST=localhost, PORT=3001)

### Environment Variables (Recommended)
Copy `.env.example` to `.env` and customize:

```bash
# Server Configuration
HOST=localhost
PORT=3001

# Serial Port Configuration (optional)
SERIAL_PORT_PATH=/dev/ttyUSB0
```

### config.json (Optional)
For backward compatibility, you can still use `config.json`:

```json
{
  "server": {
    "host": "localhost", 
    "port": 3001
  }
}
```

**Note:** `config.json` is now optional. The server will use sensible defaults if neither config.json nor environment variables are provided.

## UART Configuration

### Automatic Port Detection
The system will automatically detect and use the appropriate serial port. On PC, it looks for:
- `/dev/ttyUSB*` (Linux USB serial)
- `/dev/ttyACM*` (Linux ACM serial)
- `/dev/cu.usbserial*` (macOS USB serial)
- `COM*` (Windows COM ports)

### Manual Port Configuration
You can override the automatic detection by setting the `SERIAL_PORT_PATH` environment variable:

```bash
# Linux/macOS
export SERIAL_PORT_PATH=/dev/ttyUSB0
npm run dev

# Windows
set SERIAL_PORT_PATH=COM3
npm run dev

# Or inline
SERIAL_PORT_PATH=/dev/ttyUSB0 npm run dev
```

## Usage

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm run build
npm start
```

## UART Communication Protocol

### Messages from External Device to Backend
- `TURN_UP` - Move snake up
- `TURN_DOWN` - Move snake down  
- `TURN_LEFT` - Move snake left
- `TURN_RIGHT` - Move snake right

### Messages from Backend to External Device
- `GAME_START` - Game has started
- `SCORE_UPDATE:<score>` - Score has been updated
- `GAME_OVER:<score>` - Game has ended with final score

## Troubleshooting

### No Serial Port Found
1. Check if USB-UART converter is properly connected
2. Verify driver installation for your USB-UART converter
3. Check available ports: `ls /dev/tty*` (Linux/macOS) or Device Manager (Windows)
4. Set `SERIAL_PORT_PATH` environment variable manually

### Permission Denied (Linux)
Add your user to the dialout group:
```bash
sudo usermod -a -G dialout $USER
# Logout and login again
```

### Raspberry Pi UART Not Working
1. Enable UART in raspi-config:
   ```bash
   sudo raspi-config
   # Interface Options > Serial Port > Enable
   ```
2. Check `/boot/config.txt` contains:
   ```
   enable_uart=1
   ```
3. Reboot the Raspberry Pi

### Fallback to Mock Mode
If UART initialization fails, the system automatically falls back to a mock UART service that logs messages to the console instead of sending them via serial port. This allows development and testing without physical hardware.

## Hardware Setup

### Raspberry Pi
Connect your external device to:
- GPIO 14 (TXD) - Pin 8
- GPIO 15 (RXD) - Pin 10  
- GND - Pin 6

### PC with USB-UART Converter
Connect your USB-UART converter:
- TX of converter to RX of external device
- RX of converter to TX of external device
- GND to GND

Common USB-UART converters supported:
- FTDI FT232, FT234X
- Prolific PL2303  
- Silicon Labs CP2102, CP2104
- WCH CH340, CH341
