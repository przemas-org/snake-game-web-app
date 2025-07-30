import fs from 'fs';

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

// Get UART service instance based on environment
export async function getUARTService(onMessageReceived?: (message: string) => void): Promise<UARTService> {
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
                    if (onMessageReceived) {
                      onMessageReceived(message);
                    }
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