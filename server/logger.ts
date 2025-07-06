import fs from 'fs';
import path from 'path';

export class Logger {
  private static logDir = path.join(process.cwd(), 'logs');
  private static currentDate = new Date().toISOString().split('T')[0];
  
  static {
    // Ensure logs directory exists
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  private static formatMessage(level: string, message: string, context?: any): string {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | Context: ${JSON.stringify(context)}` : '';
    return `[${timestamp}] [${level}] ${message}${contextStr}\n`;
  }

  private static writeToFile(filename: string, content: string): void {
    try {
      const filePath = path.join(this.logDir, filename);
      fs.appendFileSync(filePath, content);
    } catch (error) {
      console.error('Failed to write to log file:', error);
    }
  }

  static info(message: string, context?: any): void {
    const logMessage = this.formatMessage('INFO', message, context);
    console.log(`ℹ️  ${message}`);
    this.writeToFile(`app-${this.currentDate}.log`, logMessage);
  }

  static error(message: string, error?: any, context?: any): void {
    const errorMessage = error instanceof Error ? error.message : error;
    const logMessage = this.formatMessage('ERROR', `${message} - ${errorMessage}`, context);
    console.error(`❌ ${message}:`, errorMessage);
    this.writeToFile(`error-${this.currentDate}.log`, logMessage);
  }

  static warn(message: string, context?: any): void {
    const logMessage = this.formatMessage('WARN', message, context);
    console.warn(`⚠️  ${message}`);
    this.writeToFile(`app-${this.currentDate}.log`, logMessage);
  }

  static debug(message: string, context?: any): void {
    if (process.env.NODE_ENV === 'development') {
      const logMessage = this.formatMessage('DEBUG', message, context);
      console.debug(`🔍 ${message}`);
      this.writeToFile(`debug-${this.currentDate}.log`, logMessage);
    }
  }

  static download(platform: string, url: string, status: 'started' | 'success' | 'failed', details?: any): void {
    const message = `Download ${status} - ${platform}: ${url}`;
    const logMessage = this.formatMessage('DOWNLOAD', message, details);
    console.log(`📥 ${message}`);
    this.writeToFile(`downloads-${this.currentDate}.log`, logMessage);
  }

  static performance(operation: string, duration: number, details?: any): void {
    const message = `${operation} completed in ${duration}ms`;
    const logMessage = this.formatMessage('PERF', message, details);
    console.log(`⚡ ${message}`);
    this.writeToFile(`performance-${this.currentDate}.log`, logMessage);
  }

  static network(method: string, url: string, status: number, duration?: number): void {
    const message = `${method} ${url} - ${status}${duration ? ` (${duration}ms)` : ''}`;
    const logMessage = this.formatMessage('NETWORK', message);
    console.log(`🌐 ${message}`);
    this.writeToFile(`network-${this.currentDate}.log`, logMessage);
  }

  static cleanup(): void {
    // Keep only last 7 days of logs to prevent disk space issues in Replit
    try {
      const files = fs.readdirSync(this.logDir);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 7);
      
      files.forEach(file => {
        const filePath = path.join(this.logDir, file);
        const stats = fs.statSync(filePath);
        if (stats.mtime < cutoffDate) {
          fs.unlinkSync(filePath);
          console.log(`🧹 Cleaned up old log file: ${file}`);
        }
      });
    } catch (error) {
      console.error('Log cleanup failed:', error);
    }
  }
}

// Auto-cleanup on startup
Logger.cleanup();