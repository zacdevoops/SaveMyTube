import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';

export interface DirectYouTubeResult {
  success: boolean;
  filepath?: string;
  error?: string;
  fileSize?: number;
}

export class DirectYouTube {
  
  // Téléchargement direct YouTube avec plusieurs stratégies
  static async download(url: string, type: 'video' | 'audio', outputPath: string): Promise<DirectYouTubeResult> {
    console.log('🎯 DIRECT YOUTUBE - Bypass all restrictions');
    
    try {
      const cleanUrl = url.split('&')[0];
      console.log(`📡 Processing: ${cleanUrl}`);
      
      // Créer le dossier
      const dir = path.dirname(outputPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Stratégie 1: yt-dlp avec cookies
      let result = await this.tryYtDlpWithCookies(cleanUrl, type, outputPath);
      if (result.success) return result;

      // Stratégie 2: yt-dlp avec proxies
      result = await this.tryYtDlpWithProxy(cleanUrl, type, outputPath);
      if (result.success) return result;

      // Stratégie 3: yt-dlp avec embed extraction
      result = await this.tryYtDlpEmbed(cleanUrl, type, outputPath);
      if (result.success) return result;

      // Stratégie 4: Téléchargement via service externe
      result = await this.tryExternalService(cleanUrl, type, outputPath);
      if (result.success) return result;

      return {
        success: false,
        error: 'Toutes les méthodes de téléchargement ont échoué'
      };

    } catch (error) {
      console.error('❌ Direct YouTube failed:', error);
      return {
        success: false,
        error: `Erreur: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      };
    }
  }

  // Stratégie 1: yt-dlp avec cookies de navigateur
  private static async tryYtDlpWithCookies(url: string, type: 'video' | 'audio', outputPath: string): Promise<DirectYouTubeResult> {
    console.log('🍪 Trying yt-dlp with browser cookies...');
    
    return new Promise((resolve) => {
      const args = [
        url,
        '--output', outputPath,
        '--cookies-from-browser', 'chrome',
        '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        '--no-warnings',
        '--socket-timeout', '15',
        '--retries', '2'
      ];

      if (type === 'audio') {
        args.push('--extract-audio', '--audio-format', 'mp3');
      } else {
        args.push('--format', 'best[height<=720]');
      }

      const child = spawn('yt-dlp', args, { stdio: ['pipe', 'pipe', 'pipe'] });

      let stdout = '';
      let stderr = '';

      child.stdout?.on('data', (data) => {
        stdout += data.toString();
        console.log(`📥 Cookie method: ${data.toString().trim()}`);
      });

      child.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        if (code === 0 && fs.existsSync(outputPath)) {
          const stats = fs.statSync(outputPath);
          console.log(`✅ Cookie method success: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
          resolve({ success: true, filepath: outputPath, fileSize: stats.size });
        } else {
          console.log(`❌ Cookie method failed: ${stderr}`);
          resolve({ success: false, error: 'Cookie method failed' });
        }
      });

      setTimeout(() => {
        child.kill();
        resolve({ success: false, error: 'Cookie method timeout' });
      }, 30000);
    });
  }

  // Stratégie 2: yt-dlp avec proxy
  private static async tryYtDlpWithProxy(url: string, type: 'video' | 'audio', outputPath: string): Promise<DirectYouTubeResult> {
    console.log('🌐 Trying yt-dlp with proxy...');
    
    return new Promise((resolve) => {
      const args = [
        url,
        '--output', outputPath,
        '--proxy', 'socks5://127.0.0.1:1080',
        '--user-agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X)',
        '--no-warnings',
        '--socket-timeout', '15'
      ];

      if (type === 'audio') {
        args.push('--extract-audio', '--audio-format', 'mp3');
      } else {
        args.push('--format', 'best[height<=480]');
      }

      const child = spawn('yt-dlp', args, { stdio: ['pipe', 'pipe', 'pipe'] });

      child.on('close', (code) => {
        if (code === 0 && fs.existsSync(outputPath)) {
          const stats = fs.statSync(outputPath);
          console.log(`✅ Proxy method success: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
          resolve({ success: true, filepath: outputPath, fileSize: stats.size });
        } else {
          console.log('❌ Proxy method failed');
          resolve({ success: false, error: 'Proxy method failed' });
        }
      });

      setTimeout(() => {
        child.kill();
        resolve({ success: false, error: 'Proxy method timeout' });
      }, 25000);
    });
  }

  // Stratégie 3: yt-dlp avec embed extraction
  private static async tryYtDlpEmbed(url: string, type: 'video' | 'audio', outputPath: string): Promise<DirectYouTubeResult> {
    console.log('📺 Trying yt-dlp embed extraction...');
    
    // Transformer l'URL en embed
    const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];
    if (!videoId) {
      return { success: false, error: 'Invalid video ID' };
    }

    const embedUrl = `https://www.youtube.com/embed/${videoId}`;
    
    return new Promise((resolve) => {
      const args = [
        embedUrl,
        '--output', outputPath,
        '--user-agent', 'Mozilla/5.0 (compatible; Googlebot/2.1)',
        '--no-warnings',
        '--socket-timeout', '20'
      ];

      if (type === 'audio') {
        args.push('--extract-audio', '--audio-format', 'mp3');
      } else {
        args.push('--format', 'worst');
      }

      const child = spawn('yt-dlp', args, { stdio: ['pipe', 'pipe', 'pipe'] });

      child.on('close', (code) => {
        if (code === 0 && fs.existsSync(outputPath)) {
          const stats = fs.statSync(outputPath);
          console.log(`✅ Embed method success: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
          resolve({ success: true, filepath: outputPath, fileSize: stats.size });
        } else {
          console.log('❌ Embed method failed');
          resolve({ success: false, error: 'Embed method failed' });
        }
      });

      setTimeout(() => {
        child.kill();
        resolve({ success: false, error: 'Embed method timeout' });
      }, 30000);
    });
  }

  // Stratégie 4: Service externe (Y2mate style)
  private static async tryExternalService(url: string, type: 'video' | 'audio', outputPath: string): Promise<DirectYouTubeResult> {
    console.log('🔗 Trying external download service...');
    
    try {
      const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];
      if (!videoId) {
        throw new Error('Invalid video ID');
      }

      // Utiliser un service de conversion public
      const serviceUrl = `https://www.y2mate.com/mates/en68/analyze/ajax`;
      
      const postData = JSON.stringify({
        url: url,
        q_auto: type === 'audio' ? '128' : '720',
        ajax: 1
      });

      const downloadUrl = await this.callExternalAPI(serviceUrl, postData);
      
      if (downloadUrl) {
        console.log('📥 Downloading from external service...');
        const fileBuffer = await this.downloadFromUrl(downloadUrl);
        
        fs.writeFileSync(outputPath, fileBuffer);
        
        const stats = fs.statSync(outputPath);
        console.log(`✅ External service success: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
        
        return { success: true, filepath: outputPath, fileSize: stats.size };
      }

      throw new Error('No download URL from service');

    } catch (error) {
      console.log(`❌ External service failed: ${error instanceof Error ? error.message : 'Unknown'}`);
      return { success: false, error: 'External service failed' };
    }
  }

  // Appeler une API externe
  private static async callExternalAPI(url: string, postData: string): Promise<string | null> {
    return new Promise((resolve) => {
      const parsedUrl = new URL(url);
      
      const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || 443,
        path: parsedUrl.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          try {
            const response = JSON.parse(data);
            // Extraire l'URL de téléchargement depuis la réponse
            const downloadUrl = this.extractDownloadUrl(response);
            resolve(downloadUrl);
          } catch (parseError) {
            resolve(null);
          }
        });
      });

      req.on('error', () => resolve(null));
      req.setTimeout(15000, () => {
        req.destroy();
        resolve(null);
      });

      req.write(postData);
      req.end();
    });
  }

  // Extraire l'URL de téléchargement
  private static extractDownloadUrl(response: any): string | null {
    // Chercher dans différentes propriétés possibles
    if (response.result?.url) return response.result.url;
    if (response.download_url) return response.download_url;
    if (response.url) return response.url;
    if (response.link) return response.link;
    
    // Chercher dans les propriétés imbriquées
    const responseStr = JSON.stringify(response);
    const urlMatch = responseStr.match(/"(https?:\/\/[^"]+\.(?:mp3|mp4)[^"]*)"/);
    
    return urlMatch ? urlMatch[1] : null;
  }

  // Télécharger depuis une URL
  private static async downloadFromUrl(url: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      https.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      }, (response) => {
        if (response.statusCode !== 200) {
          reject(new Error(`HTTP ${response.statusCode}`));
          return;
        }

        const chunks: Buffer[] = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => resolve(Buffer.concat(chunks)));
      }).on('error', reject);
    });
  }

  // Extraction de métadonnées via méthodes alternatives
  static async getMetadata(url: string): Promise<any> {
    try {
      console.log('📡 Extracting metadata via alternative methods...');
      
      // Méthode 1: yt-dlp metadata uniquement
      const metadata = await this.extractMetadataOnly(url);
      if (metadata) return metadata;

      // Méthode 2: oEmbed API
      const oembedData = await this.extractOEmbed(url);
      if (oembedData) return oembedData;

      // Fallback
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

    } catch (error) {
      console.error('❌ Metadata extraction failed:', error);
      return null;
    }
  }

  // Extraction métadonnées avec yt-dlp
  private static async extractMetadataOnly(url: string): Promise<any> {
    return new Promise((resolve) => {
      const args = [
        url,
        '--print-json',
        '--no-download',
        '--socket-timeout', '8',
        '--user-agent', 'Mozilla/5.0 (compatible; Googlebot/2.1)'
      ];

      const child = spawn('yt-dlp', args, { stdio: ['pipe', 'pipe', 'pipe'] });

      let stdout = '';
      child.stdout?.on('data', (data) => stdout += data.toString());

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

  // Extraction via oEmbed
  private static async extractOEmbed(url: string): Promise<any> {
    return new Promise((resolve) => {
      const embedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
      
      https.get(embedUrl, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const videoInfo = JSON.parse(data);
            resolve({
              title: videoInfo.title,
              author_name: videoInfo.author_name,
              thumbnail_url: videoInfo.thumbnail_url,
              duration: 'N/A',
              durationSeconds: 0,
              platform: 'youtube',
              viewCount: null,
              uploadDate: null
            });
          } catch (parseError) {
            resolve(null);
          }
        });
      }).on('error', () => resolve(null));
    });
  }

  private static formatDuration(seconds: number): string {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }
}