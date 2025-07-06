import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

export interface YouTubeRealResult {
  success: boolean;
  filepath?: string;
  error?: string;
  fileSize?: number;
}

export class YouTubeRealDownloader {
  
  static async downloadVideo(url: string, type: 'video' | 'audio', outputPath: string): Promise<YouTubeRealResult> {
    console.log('🚀 DIRECT YOUTUBE DOWNLOAD - NO FAKE FILES');
    
    try {
      // Nettoyer l'URL
      const cleanUrl = url.split('&')[0];
      console.log(`📡 Downloading from: ${cleanUrl}`);
      
      // Créer le dossier
      const dir = path.dirname(outputPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Utiliser yt-dlp avec options optimisées pour Replit
      const result = await this.executeYtDlp(cleanUrl, type, outputPath);
      
      if (result.success) {
        return result;
      }

      // Si yt-dlp échoue, essayer ytdl-core
      console.log('⚠️ yt-dlp failed, trying ytdl-core...');
      return await this.executeYtdlCore(cleanUrl, type, outputPath);
      
    } catch (error) {
      console.error('❌ All download methods failed:', error);
      return {
        success: false,
        error: `Téléchargement impossible: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      };
    }
  }

  private static async executeYtDlp(url: string, type: 'video' | 'audio', outputPath: string): Promise<YouTubeRealResult> {
    return new Promise((resolve) => {
      const ytDlpPath = '/nix/store/*/bin/yt-dlp';
      
      // Options optimisées pour contourner les restrictions
      const args = [
        url,
        '--output', outputPath,
        '--no-warnings',
        '--no-check-certificate',
        '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        '--referer', 'https://www.youtube.com/',
        '--add-header', 'Accept-Language:en-US,en;q=0.9',
        '--socket-timeout', '10',
        '--retries', '3',
        '--fragment-retries', '3'
      ];

      if (type === 'audio') {
        args.push(
          '--extract-audio',
          '--audio-format', 'mp3',
          '--audio-quality', '0'
        );
      } else {
        args.push(
          '--format', 'best[height<=720]/best',
          '--merge-output-format', 'mp4'
        );
      }

      console.log(`🔧 yt-dlp command: ${args.join(' ')}`);

      const child = spawn('yt-dlp', args, {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';

      child.stdout?.on('data', (data) => {
        stdout += data.toString();
        console.log(`📥 Progress: ${data.toString().trim()}`);
      });

      child.stderr?.on('data', (data) => {
        stderr += data.toString();
        console.log(`⚠️ yt-dlp: ${data.toString().trim()}`);
      });

      child.on('close', (code) => {
        if (code === 0 && fs.existsSync(outputPath)) {
          const stats = fs.statSync(outputPath);
          console.log(`✅ yt-dlp success: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
          
          resolve({
            success: true,
            filepath: outputPath,
            fileSize: stats.size
          });
        } else {
          console.log(`❌ yt-dlp failed with code ${code}`);
          console.log(`❌ stderr: ${stderr}`);
          
          resolve({
            success: false,
            error: `yt-dlp failed: ${stderr || 'Unknown error'}`
          });
        }
      });

      child.on('error', (error) => {
        console.log(`❌ yt-dlp spawn error: ${error.message}`);
        resolve({
          success: false,
          error: `Spawn error: ${error.message}`
        });
      });

      // Timeout après 60 secondes
      setTimeout(() => {
        child.kill();
        resolve({
          success: false,
          error: 'Download timeout (60s)'
        });
      }, 60000);
    });
  }

  private static async executeYtdlCore(url: string, type: 'video' | 'audio', outputPath: string): Promise<YouTubeRealResult> {
    try {
      console.log('🔄 Attempting ytdl-core download...');
      
      // Dynamiquement importer ytdl-core avec import ES6
      const { default: ytdl } = await import('ytdl-core');
      const { default: ffmpeg } = await import('fluent-ffmpeg');
      
      // Vérifier si l'URL est valide
      const valid = ytdl.validateURL(url);
      if (!valid) {
        throw new Error('Invalid YouTube URL');
      }

      // Obtenir les informations vidéo
      const info = await ytdl.getInfo(url);
      console.log(`📊 Video title: ${info.videoDetails.title}`);

      return new Promise((resolve) => {
        const stream = ytdl(url, {
          quality: type === 'audio' ? 'highestaudio' : 'highest',
          filter: type === 'audio' ? 'audioonly' : 'videoandaudio'
        });

        if (type === 'audio') {
          // Conversion audio avec ffmpeg
          ffmpeg(stream)
            .audioBitrate(128)
            .save(outputPath)
            .on('end', () => {
              if (fs.existsSync(outputPath)) {
                const stats = fs.statSync(outputPath);
                console.log(`✅ ytdl-core audio success: ${(stats.size / 1024).toFixed(2)} KB`);
                
                resolve({
                  success: true,
                  filepath: outputPath,
                  fileSize: stats.size
                });
              } else {
                resolve({
                  success: false,
                  error: 'File not created'
                });
              }
            })
            .on('error', (error) => {
              console.log(`❌ ytdl-core audio error: ${error.message}`);
              resolve({
                success: false,
                error: `Audio conversion failed: ${error.message}`
              });
            });
        } else {
          // Téléchargement vidéo direct
          const writeStream = fs.createWriteStream(outputPath);
          
          stream.pipe(writeStream);
          
          stream.on('end', () => {
            writeStream.end();
            
            setTimeout(() => {
              if (fs.existsSync(outputPath)) {
                const stats = fs.statSync(outputPath);
                console.log(`✅ ytdl-core video success: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
                
                resolve({
                  success: true,
                  filepath: outputPath,
                  fileSize: stats.size
                });
              } else {
                resolve({
                  success: false,
                  error: 'Video file not created'
                });
              }
            }, 1000);
          });
          
          stream.on('error', (error) => {
            console.log(`❌ ytdl-core video error: ${error.message}`);
            resolve({
              success: false,
              error: `Video download failed: ${error.message}`
            });
          });
        }

        // Timeout
        setTimeout(() => {
          stream.destroy();
          resolve({
            success: false,
            error: 'ytdl-core timeout'
          });
        }, 45000);
      });

    } catch (error) {
      console.log(`❌ ytdl-core setup error: ${error instanceof Error ? error.message : 'Unknown'}`);
      return {
        success: false,
        error: `ytdl-core failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Extraction de métadonnées réelles
  static async getRealMetadata(url: string): Promise<any> {
    try {
      console.log('📡 Extracting real YouTube metadata...');
      
      // Méthode 1: yt-dlp pour métadonnées
      const metadata = await this.extractWithYtDlp(url);
      if (metadata) {
        return metadata;
      }

      // Méthode 2: ytdl-core pour métadonnées
      const ytdl = require('ytdl-core');
      const info = await ytdl.getInfo(url);
      
      return {
        title: info.videoDetails.title,
        author_name: info.videoDetails.author.name,
        thumbnail_url: info.videoDetails.thumbnails[0]?.url,
        duration: this.formatDuration(parseInt(info.videoDetails.lengthSeconds)),
        durationSeconds: parseInt(info.videoDetails.lengthSeconds),
        platform: 'youtube',
        viewCount: parseInt(info.videoDetails.viewCount),
        uploadDate: info.videoDetails.publishDate
      };

    } catch (error) {
      console.log('⚠️ Metadata extraction failed, using fallback');
      
      const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];
      return {
        title: 'YouTube Video',
        author_name: 'YouTube Creator',
        thumbnail_url: videoId ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg` : null,
        duration: 'N/A',
        durationSeconds: 0,
        platform: 'youtube',
        viewCount: null,
        uploadDate: null
      };
    }
  }

  private static async extractWithYtDlp(url: string): Promise<any> {
    return new Promise((resolve) => {
      const args = [
        url,
        '--print-json',
        '--no-download',
        '--socket-timeout', '5'
      ];

      const child = spawn('yt-dlp', args, {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';

      child.stdout?.on('data', (data) => {
        stdout += data.toString();
      });

      child.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        if (code === 0 && stdout.trim()) {
          try {
            const info = JSON.parse(stdout.trim());
            resolve({
              title: info.title,
              author_name: info.uploader,
              thumbnail_url: info.thumbnail,
              duration: this.formatDuration(info.duration),
              durationSeconds: info.duration || 0,
              platform: 'youtube',
              viewCount: info.view_count,
              uploadDate: info.upload_date
            });
          } catch (parseError) {
            resolve(null);
          }
        } else {
          resolve(null);
        }
      });

      setTimeout(() => {
        child.kill();
        resolve(null);
      }, 10000);
    });
  }

  private static formatDuration(seconds: number): string {
    if (!seconds) return 'N/A';
    
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }
}