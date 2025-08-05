import fs from 'fs';
import { platform, arch } from 'os';

// Interface for dual UART communication
export interface UARTService {
  sendMainMessage(message: string): void;      // For AVR-MAIN
  sendBoardMessage(message: string): void;     // For AVR-BOARD
  close(): void;
  getStatus(): { main: boolean; board: boolean }; // Connection status
}

// Device identification constants
const DEVICE_ID_TIMEOUT = 3000; // 3 seconds timeout for device identification
const GET_ID_COMMAND = 'GET_ID';
const AVR_MAIN_RESPONSE = 'AVR-MAIN';
const AVR_BOARD_RESPONSE = 'AVR-BOARD';

// Device info structure
interface DeviceInfo {
  port: string;
  type: 'AVR-MAIN' | 'AVR-BOARD';
}

// Mock UART service for development
export class MockUARTService implements UARTService {
  sendMainMessage(message: string) {
    console.log('[UART Mock] Sending to AVR-MAIN:', message);
  }

  sendBoardMessage(message: string) {
    console.log('[UART Mock] Sending to AVR-BOARD:', message);
  }

  close() {
    console.log('[UART Mock] Closing connection');
  }

  getStatus(): { main: boolean; board: boolean } {
    return { main: false, board: false }; // Mock always reports disconnected
  }
}

// Helper function to identify device on a port
async function identifyDevice(portPath: string): Promise<'AVR-MAIN' | 'AVR-BOARD' | null> {
  try {
    const { SerialPort } = await import('serialport');
    const { ReadlineParser } = await import('@serialport/parser-readline');

    const port = new SerialPort({
      path: portPath,
      baudRate: 19200,
      dataBits: 8,
      parity: 'none',
      stopBits: 1,
      autoOpen: false
    });

    return new Promise((resolve) => {
      let timeout: NodeJS.Timeout;
      let parser: any;

      const cleanup = () => {
        if (timeout) clearTimeout(timeout);
        if (port.isOpen) {
          port.close((err) => {
            if (err) console.warn(`Error closing port ${portPath}:`, err);
          });
        }
      };

      timeout = setTimeout(() => {
        console.log(`[Device Detection] Timeout on ${portPath}`);
        cleanup();
        resolve(null);
      }, DEVICE_ID_TIMEOUT);

      port.open((err) => {
        if (err) {
          console.log(`[Device Detection] Failed to open ${portPath}:`, err.message);
          cleanup();
          resolve(null);
          return;
        }

        parser = port.pipe(new ReadlineParser({ delimiter: '\n' }));
        
        parser.on('data', (data: string) => {
          const response = data.trim();
          console.log(`[Device Detection] Response from ${portPath}: ${response}`);
          
          if (response === AVR_MAIN_RESPONSE) {
            cleanup();
            resolve('AVR-MAIN');
          } else if (response === AVR_BOARD_RESPONSE) {
            cleanup();
            resolve('AVR-BOARD');
          }
        });

        // Send identification command
        console.log(`[Device Detection] Sending ${GET_ID_COMMAND} to ${portPath}`);
        port.write(`${GET_ID_COMMAND}\n`);
      });
    });
  } catch (error) {
    console.error(`[Device Detection] Error identifying device on ${portPath}:`, error);
    return null;
  }
}

// Smart dual UART service that detects and manages multiple devices
class SmartDualUARTService implements UARTService {
  private mainPort: any = null;
  private boardPort: any = null;
  private mainParser: any = null;
  private boardParser: any = null;
  private devices: DeviceInfo[] = [];

  constructor(
    devices: DeviceInfo[],
    private onMessageReceived?: (message: string) => void
  ) {
    this.devices = devices;
  }

  async initialize(): Promise<void> {
    const { SerialPort } = await import('serialport');
    const { ReadlineParser } = await import('@serialport/parser-readline');

    // Initialize AVR-MAIN if found
    const mainDevice = this.devices.find(d => d.type === 'AVR-MAIN');
    if (mainDevice) {
      this.mainPort = new SerialPort({
        path: mainDevice.port,
        baudRate: 19200,
        dataBits: 8,
        parity: 'none',
        stopBits: 1,
        autoOpen: false
      });

      await new Promise<void>((resolve, reject) => {
        this.mainPort.open((err: Error | null) => {
          if (err) {
            reject(new Error(`Failed to open AVR-MAIN port ${mainDevice.port}: ${err.message}`));
          } else {
            this.mainParser = this.mainPort.pipe(new ReadlineParser({ delimiter: '\n' }));
            this.mainParser.on('data', (data: string) => {
              const message = data.trim();
              if (message && this.onMessageReceived) {
                console.log('[AVR-MAIN] Received message:', message);
                this.onMessageReceived(message);
              }
            });
            console.log(`[Smart Dual UART] AVR-MAIN initialized on ${mainDevice.port}`);
            resolve();
          }
        });
      });
    }

    // Initialize AVR-BOARD if found
    const boardDevice = this.devices.find(d => d.type === 'AVR-BOARD');
    if (boardDevice) {
      this.boardPort = new SerialPort({
        path: boardDevice.port,
        baudRate: 19200,
        dataBits: 8,
        parity: 'none',
        stopBits: 1,
        autoOpen: false
      });

      await new Promise<void>((resolve, reject) => {
        this.boardPort.open((err: Error | null) => {
          if (err) {
            reject(new Error(`Failed to open AVR-BOARD port ${boardDevice.port}: ${err.message}`));
          } else {
            this.boardParser = this.boardPort.pipe(new ReadlineParser({ delimiter: '\n' }));
            this.boardParser.on('data', (data: string) => {
              const message = data.trim();
              if (message && this.onMessageReceived) {
                console.log('[AVR-BOARD] Received message:', message);
                this.onMessageReceived(message);
              }
            });
            console.log(`[Smart Dual UART] AVR-BOARD initialized on ${boardDevice.port}`);
            resolve();
          }
        });
      });
    }
  }

  sendMainMessage(message: string) {
    if (this.mainPort && this.mainPort.isOpen) {
      this.mainPort.write(`${message}\n`);
      console.log('[AVR-MAIN] Sent message:', message);
    } else {
      console.warn('[AVR-MAIN] Port not available, cannot send message:', message);
    }
  }

  sendBoardMessage(message: string) {
    if (this.boardPort && this.boardPort.isOpen) {
      this.boardPort.write(`${message}\n`);
      console.log('[AVR-BOARD] Sent message:', message);
    } else {
      console.warn('[AVR-BOARD] Port not available, cannot send message:', message);
    }
  }

  close() {
    if (this.mainPort && this.mainPort.isOpen) {
      this.mainPort.close();
      console.log('[AVR-MAIN] Connection closed');
    }
    if (this.boardPort && this.boardPort.isOpen) {
      this.boardPort.close();
      console.log('[AVR-BOARD] Connection closed');
    }
  }

  getStatus(): { main: boolean; board: boolean } {
    return {
      main: this.mainPort && this.mainPort.isOpen,
      board: this.boardPort && this.boardPort.isOpen
    };
  }
}

// Raspberry Pi UART service (fallback for single device)
class RaspberryPiUARTService implements UARTService {
  private serial: any = null;
  private messageBuffer: string = '';

  constructor(private onMessageReceived?: (message: string) => void) {}

  async initialize(): Promise<void> {
    try {
      // Try to dynamically import raspi modules
      const raspi = await import('raspi').catch(() => {
        throw new Error('raspi package not found - install with: npm install raspi raspi-serial');
      });
      const raspiSerial = await import('raspi-serial').catch(() => {
        throw new Error('raspi-serial package not found - install with: npm install raspi raspi-serial');
      });
      
      return new Promise<void>((resolve, reject) => {
        raspi.init(() => {
          try {
            this.serial = new raspiSerial.Serial({
              portId: '/dev/serial0',
              baudRate: 19200
            });

            this.serial.open(() => {
              console.log('[Raspberry Pi UART] Initialized successfully (fallback mode)');
              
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
                    console.log('[Raspberry Pi UART] Received message:', message);
                    if (this.onMessageReceived) {
                      this.onMessageReceived(message);
                    }
                  }
                }
              });
              
              resolve();
            });
          } catch (error) {
            reject(error);
          }
        });
      });
    } catch (error) {
      console.error('[Raspberry Pi UART] Failed to initialize:', error);
      throw error;
    }
  }

  sendMainMessage(message: string) {
    if (this.serial) {
      this.serial.write(`${message}\n`);
      console.log('[Raspberry Pi UART] Sent message to main (fallback):', message);
    } else {
      console.warn('[Raspberry Pi UART] Serial not initialized, cannot send message:', message);
    }
  }

  sendBoardMessage(message: string) {
    console.warn('[Raspberry Pi UART] Board messages not supported in fallback mode:', message);
  }

  close() {
    if (this.serial) {
      this.serial.close();
      console.log('[Raspberry Pi UART] Connection closed');
    }
  }

  getStatus(): { main: boolean; board: boolean } {
    return {
      main: this.serial !== null,
      board: false // Board not supported in fallback mode
    };
  }
}

// Platform detection functions
function isRaspberryPi(): boolean {
  try {
    // Primary check: Look for Raspberry Pi specific device
    if (fs.existsSync('/dev/serial0')) {
      return true;
    }
    
    // Secondary check: Read CPU info
    if (fs.existsSync('/proc/cpuinfo')) {
      const cpuInfo = fs.readFileSync('/proc/cpuinfo', 'utf8');
      if (cpuInfo.includes('Raspberry Pi') || cpuInfo.includes('BCM')) {
        return true;
      }
    }
    
    return false;
  } catch (error) {
    console.warn('Error detecting Raspberry Pi:', error);
    return false;
  }
}

// Scan for /dev/ttyUSB* ports specifically
async function findUSBPorts(): Promise<string[]> {
  try {
    const { SerialPort } = await import('serialport');
    const ports = await SerialPort.list();
    
    console.log('🔍 Scanning for serial ports...');
    console.log('Available serial ports:', ports.map((p: any) => `${p.path} (${p.manufacturer || 'Unknown'})`));
    
    // Filter for /dev/ttyUSB* ports (Linux USB serial devices)
    const usbPorts = ports
      .filter((port: any) => port.path.toLowerCase().includes('ttyusb'))
      .map((port: any) => port.path);
    
    console.log(`📋 Found ${usbPorts.length} /dev/ttyUSB* ports:`, usbPorts);
    return usbPorts;
  } catch (error) {
    console.error('❌ Error scanning for USB ports:', error);
    return [];
  }
}

// Detect and identify devices on USB ports
async function detectDevices(onMessageReceived?: (message: string) => void): Promise<DeviceInfo[]> {
  console.log('🤖 Starting smart device detection...');
  const usbPorts = await findUSBPorts();
  const devices: DeviceInfo[] = [];
  
  if (usbPorts.length === 0) {
    console.log('⚠️  No /dev/ttyUSB* ports found');
    return devices;
  }

  // Try to identify each USB port
  for (const port of usbPorts) {
    console.log(`🔍 Identifying device on ${port}...`);
    const deviceType = await identifyDevice(port);
    
    if (deviceType) {
      devices.push({ port, type: deviceType });
      console.log(`✅ Found ${deviceType} on ${port}`);
    } else {
      console.log(`❓ Unknown or unresponsive device on ${port}`);
    }
  }

  return devices;
}

// Get UART service instance based on smart detection
export async function getUARTService(onMessageReceived?: (message: string) => void): Promise<UARTService> {
  console.log('🚀 Initializing smart dual UART service...');
  
  // First, try to detect USB devices
  const devices = await detectDevices(onMessageReceived);
  
  if (devices.length > 0) {
    console.log(`📡 Found ${devices.length} identified device(s):`);
    devices.forEach(device => {
      console.log(`   - ${device.type} on ${device.port}`);
    });
    
    try {
      const service = new SmartDualUARTService(devices, onMessageReceived);
      await service.initialize();
      console.log('✅ Smart dual UART service initialized successfully');
      return service;
    } catch (error) {
      console.error('❌ Failed to initialize smart dual UART service:', error);
      console.log('🔄 Falling back to mock service');
      return new MockUARTService();
    }
  }
  
  // No USB devices found, check platform for fallback
  if (isRaspberryPi()) {
    console.log('🥧 Running on Raspberry Pi - trying UART fallback');
    try {
      const service = new RaspberryPiUARTService(onMessageReceived);
      await service.initialize();
      console.log('✅ Raspberry Pi UART fallback initialized');
      return service;
    } catch (error) {
      console.warn('❌ Failed to initialize Raspberry Pi UART fallback:', error);
      console.log('🔄 Using mock service');
      return new MockUARTService();
    }
  } else {
    console.log('💻 Running on PC with no USB devices - using mock service');
    return new MockUARTService();
  }
}
