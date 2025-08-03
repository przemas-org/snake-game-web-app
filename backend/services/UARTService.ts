import fs from 'fs';
import { platform, arch } from 'os';

// Interface for UART communication
export interface UARTService {
  sendMessage(message: string): void;
  close(): void;
}

// Mock UART service for development
export class MockUARTService implements UARTService {
  sendMessage(message: string) {
    console.log('[UART Mock] Sending message:', message);
  }

  close() {
    console.log('[UART Mock] Closing connection');
  }
}

// Raspberry Pi UART service using raspi-serial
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
              baudRate: 9600
            });

            this.serial.open(() => {
              console.log('[Raspberry Pi UART] Initialized successfully');
              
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

  sendMessage(message: string) {
    if (this.serial) {
      this.serial.write(`${message}\n`);
      console.log('[Raspberry Pi UART] Sent message:', message);
    } else {
      console.warn('[Raspberry Pi UART] Serial not initialized, cannot send message:', message);
    }
  }

  close() {
    if (this.serial) {
      this.serial.close();
      console.log('[Raspberry Pi UART] Connection closed');
    }
  }
}

// PC UART service using serialport for USB-UART converter
class PCUARTService implements UARTService {
  private port: any = null;
  private parser: any = null;

  constructor(private portPath: string, private onMessageReceived?: (message: string) => void) {}

  async initialize(): Promise<void> {
    try {
      const { SerialPort } = await import('serialport');
      const { ReadlineParser } = await import('@serialport/parser-readline');

      this.port = new SerialPort({
        path: this.portPath,
        baudRate: 9600,
        dataBits: 8,
        parity: 'none',
        stopBits: 1,
        autoOpen: false
      });

      this.parser = this.port.pipe(new ReadlineParser({ delimiter: '\n' }));

      this.parser.on('data', (data: string) => {
        const message = data.trim();
        if (message) {
          console.log('[PC UART] Received message:', message);
          if (this.onMessageReceived) {
            this.onMessageReceived(message);
          }
        }
      });

      return new Promise<void>((resolve, reject) => {
        this.port.open((err: Error | null) => {
          if (err) {
            reject(new Error(`Failed to open serial port ${this.portPath}: ${err.message}`));
          } else {
            console.log(`[PC UART] Opened successfully on ${this.portPath}`);
            resolve();
          }
        });
      });
    } catch (error) {
      console.error('[PC UART] Failed to initialize:', error);
      throw error;
    }
  }

  sendMessage(message: string) {
    if (this.port && this.port.isOpen) {
      this.port.write(`${message}\n`);
      console.log('[PC UART] Sent message:', message);
    } else {
      console.warn('[PC UART] Port not open, cannot send message:', message);
    }
  }

  close() {
    if (this.port && this.port.isOpen) {
      this.port.close();
      console.log('[PC UART] Connection closed');
    }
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

async function findUSBSerialPort(): Promise<string> {
  try {
    const { SerialPort } = await import('serialport');
    const ports = await SerialPort.list();
    
    console.log('Available serial ports:', ports.map((p: any) => `${p.path} (${p.manufacturer || 'Unknown'})`));
    
    // Look for common USB-UART converter patterns
    const usbSerialPort = ports.find((port: any) => {
      const path = port.path.toLowerCase();
      const manufacturer = (port.manufacturer || '').toLowerCase();
      
      // Common USB-UART converter patterns
      return (
        path.includes('ttyusb') ||           // Linux USB serial
        path.includes('ttyacm') ||           // Linux ACM serial
        path.includes('cu.usbserial') ||     // macOS USB serial
        path.includes('cu.usbmodem') ||      // macOS USB modem
        path.includes('com') ||              // Windows COM port
        manufacturer.includes('ftdi') ||     // FTDI chips
        manufacturer.includes('prolific') || // Prolific chips
        manufacturer.includes('cp210') ||    // Silicon Labs chips
        manufacturer.includes('ch340')       // WCH chips
      );
    });

    if (usbSerialPort) {
      console.log(`Found USB-UART converter: ${usbSerialPort.path}`);
      return usbSerialPort.path;
    }

    // If no USB-UART converter found, return the first available port
    if (ports.length > 0) {
      console.log(`No USB-UART converter detected, using first available port: ${ports[0].path}`);
      return ports[0].path;
    }

    throw new Error('No serial ports found');
  } catch (error) {
    console.error('Error finding USB serial port:', error);
    throw error;
  }
}

// Environment variable override for serial port path
function getSerialPortPath(): string | null {
  return process.env.SERIAL_PORT_PATH || null;
}

// Get UART service instance based on environment
export async function getUARTService(onMessageReceived?: (message: string) => void): Promise<UARTService> {
  console.log('Detecting platform for UART service...');
  
  if (isRaspberryPi()) {
    console.log('Running on Raspberry Pi - initializing Raspberry Pi UART');
    try {
      const service = new RaspberryPiUARTService(onMessageReceived);
      await service.initialize();
      return service;
    } catch (error) {
      console.warn('Failed to initialize Raspberry Pi UART, falling back to mock:', error);
      return new MockUARTService();
    }
  } else {
    console.log('Running on PC - initializing USB-UART converter');
    try {
      // Check for environment variable override first
      let portPath = getSerialPortPath();
      
      if (!portPath) {
        portPath = await findUSBSerialPort();
      }
      
      const service = new PCUARTService(portPath, onMessageReceived);
      await service.initialize();
      return service;
    } catch (error) {
      console.warn('Failed to initialize PC UART, falling back to mock:', error);
      console.warn('Tip: You can specify the serial port path using the SERIAL_PORT_PATH environment variable');
      return new MockUARTService();
    }
  }
}
