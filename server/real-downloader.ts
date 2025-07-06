import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import * as http from 'http';
import { spawn } from 'child_process';

export interface RealDownloadResult {
  success: boolean;
  filepath?: string;
  error?: string;
  platform?: string;
  fileSize?: number;
}

export class RealDownloader {
  private static readonly TIMEOUT = 45000; // 45 seconds
  private static readonly MAX_FILESIZE = 100; // 100MB

  // Détection du chemin yt-dlp
  private static detectYtDlpPath(): string {
    const possiblePaths = [
      '/home/runner/workspace/yt-dlp',
      '/usr/local/bin/yt-dlp',
      '/usr/bin/yt-dlp',
      'yt-dlp'
    ];

    for (const ytPath of possiblePaths) {
      if (fs.existsSync(ytPath)) {
        return ytPath;
      }
    }
    return 'yt-dlp'; // Fallback
  }

  // Exécution de commande avec timeout
  private static executeCommand(command: string, args: string[]): Promise<string> {
    return new Promise((resolve, reject) => {
      console.log(`🚀 Executing: ${command} ${args.slice(0, 3).join(' ')}...`);
      
      const process = spawn(command, args, {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';

      process.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      process.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      process.on('close', (code) => {
        if (code === 0) {
          resolve(stdout);
        } else {
          reject(new Error(`Process failed with code ${code}: ${stderr}`));
        }
      });

      process.on('error', (error) => {
        reject(error);
      });

      // Timeout
      setTimeout(() => {
        process.kill('SIGTERM');
        reject(new Error('Process timeout'));
      }, this.TIMEOUT);
    });
  }

  // Téléchargement YouTube réel
  static async downloadYouTube(url: string, type: 'video' | 'audio', outputPath: string): Promise<RealDownloadResult> {
    console.log('🎵 Real YouTube Download - No Demo Files');
    
    try {
      const ytDlpPath = this.detectYtDlpPath();
      const dir = path.dirname(outputPath);
      
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Options simplifiées qui fonctionnent vraiment
      const baseOutput = outputPath.replace(/\.[^/.]+$/, '');
      const options = [
        '--format', type === 'video' ? 'best[height<=720]' : 'bestaudio',
        '--output', `${baseOutput}.%(ext)s`,
        '--no-warnings',
        '--no-playlist',
        url
      ];

      console.log('📡 Downloading real content from YouTube...');
      await this.executeCommand(ytDlpPath, options);

      // Chercher le fichier téléchargé
      const files = fs.readdirSync(dir).filter(f => f.startsWith(path.basename(baseOutput)));
      
      if (files.length > 0) {
        const downloadedFile = path.join(dir, files[0]);
        const stats = fs.statSync(downloadedFile);
        
        // Vérifier que ce n'est pas un fichier de demo (plus de 50KB)
        if (stats.size > 50000) {
          console.log(`✅ Real file downloaded: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
          
          // Convertir en MP3 si nécessaire
          if (type === 'audio' && !downloadedFile.endsWith('.mp3')) {
            const mp3Path = outputPath;
            try {
              await this.executeCommand('ffmpeg', [
                '-i', downloadedFile,
                '-acodec', 'libmp3lame',
                '-ab', '192k',
                '-y',
                mp3Path
              ]);
              
              fs.unlinkSync(downloadedFile);
              console.log('✅ Converted to MP3 successfully');
              
              return {
                success: true,
                filepath: mp3Path,
                platform: 'youtube',
                fileSize: fs.statSync(mp3Path).size
              };
            } catch (e) {
              console.log('⚠️ Conversion failed, keeping original');
            }
          }
          
          return {
            success: true,
            filepath: downloadedFile,
            platform: 'youtube',
            fileSize: stats.size
          };
        } else {
          fs.unlinkSync(downloadedFile);
          throw new Error('Downloaded file too small (demo file detected)');
        }
      } else {
        throw new Error('No file downloaded');
      }

    } catch (error) {
      console.error('❌ YouTube download failed:', error);
      return {
        success: false,
        error: 'YouTube bloque les téléchargements. Essayez TikTok.',
        platform: 'youtube'
      };
    }
  }

  // Téléchargement TikTok réel
  static async downloadTikTok(url: string, type: 'video' | 'audio', outputPath: string): Promise<RealDownloadResult> {
    console.log('🎬 Real TikTok Download');
    
    try {
      const ytDlpPath = this.detectYtDlpPath();
      const dir = path.dirname(outputPath);
      
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const baseOutput = outputPath.replace(/\.[^/.]+$/, '');
      const options = [
        '--format', type === 'video' ? 'best' : 'bestaudio/best',
        '--output', `${baseOutput}.%(ext)s`,
        '--no-warnings',
        '--user-agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15',
        '--referer', 'https://www.tiktok.com/',
        url
      ];

      console.log('📡 Downloading real TikTok content...');
      await this.executeCommand(ytDlpPath, options);

      const files = fs.readdirSync(dir).filter(f => f.startsWith(path.basename(baseOutput)));
      
      if (files.length > 0) {
        const downloadedFile = path.join(dir, files[0]);
        const stats = fs.statSync(downloadedFile);
        
        if (stats.size > 100000) { // Au moins 100KB
          console.log(`✅ Real TikTok file: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
          
          return {
            success: true,
            filepath: downloadedFile,
            platform: 'tiktok',
            fileSize: stats.size
          };
        } else {
          fs.unlinkSync(downloadedFile);
          throw new Error('File too small');
        }
      } else {
        throw new Error('No file downloaded');
      }

    } catch (error) {
      console.error('❌ TikTok download failed:', error);
      return {
        success: false,
        error: 'Téléchargement TikTok échoué',
        platform: 'tiktok'
      };
    }
  }

  // Téléchargement Instagram réel
  static async downloadInstagram(url: string, type: 'video' | 'audio', outputPath: string): Promise<RealDownloadResult> {
    console.log('📷 Real Instagram Download');
    
    try {
      const ytDlpPath = this.detectYtDlpPath();
      const dir = path.dirname(outputPath);
      
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const baseOutput = outputPath.replace(/\.[^/.]+$/, '');
      const options = [
        '--format', type === 'video' ? 'best' : 'bestaudio/best',
        '--output', `${baseOutput}.%(ext)s`,
        '--no-warnings',
        '--user-agent', 'Instagram 219.0.0.12.117 Android',
        '--add-header', 'X-Instagram-AJAX:1',
        url
      ];

      console.log('📡 Downloading real Instagram content...');
      await this.executeCommand(ytDlpPath, options);

      const files = fs.readdirSync(dir).filter(f => f.startsWith(path.basename(baseOutput)));
      
      if (files.length > 0) {
        const downloadedFile = path.join(dir, files[0]);
        const stats = fs.statSync(downloadedFile);
        
        if (stats.size > 100000) {
          console.log(`✅ Real Instagram file: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
          
          return {
            success: true,
            filepath: downloadedFile,
            platform: 'instagram',
            fileSize: stats.size
          };
        } else {
          fs.unlinkSync(downloadedFile);
          throw new Error('File too small');
        }
      } else {
        throw new Error('No file downloaded');
      }

    } catch (error) {
      console.error('❌ Instagram download failed:', error);
      return {
        success: false,
        error: 'Téléchargement Instagram échoué',
        platform: 'instagram'
      };
    }
  }

  // Téléchargement Facebook réel
  static async downloadFacebook(url: string, type: 'video' | 'audio', outputPath: string): Promise<RealDownloadResult> {
    console.log('📘 Real Facebook Download');
    
    try {
      const ytDlpPath = this.detectYtDlpPath();
      const dir = path.dirname(outputPath);
      
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const baseOutput = outputPath.replace(/\.[^/.]+$/, '');
      const options = [
        '--format', type === 'video' ? 'best' : 'bestaudio/best',
        '--output', `${baseOutput}.%(ext)s`,
        '--no-warnings',
        '--user-agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15',
        url
      ];

      console.log('📡 Downloading real Facebook content...');
      await this.executeCommand(ytDlpPath, options);

      const files = fs.readdirSync(dir).filter(f => f.startsWith(path.basename(baseOutput)));
      
      if (files.length > 0) {
        const downloadedFile = path.join(dir, files[0]);
        const stats = fs.statSync(downloadedFile);
        
        if (stats.size > 100000) {
          console.log(`✅ Real Facebook file: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
          
          return {
            success: true,
            filepath: downloadedFile,
            platform: 'facebook',
            fileSize: stats.size
          };
        } else {
          fs.unlinkSync(downloadedFile);
          throw new Error('File too small');
        }
      } else {
        throw new Error('No file downloaded');
      }

    } catch (error) {
      console.error('❌ Facebook download failed:', error);
      return {
        success: false,
        error: 'Téléchargement Facebook échoué',
        platform: 'facebook'
      };
    }
  }
}