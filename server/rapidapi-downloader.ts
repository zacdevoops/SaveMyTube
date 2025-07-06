import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';

export interface RapidAPIDownloadResult {
  success: boolean;
  filepath?: string;
  error?: string;
  platform?: string;
  fileSize?: number;
}

export class RapidAPIDownloader {
  private static readonly RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
  private static readonly TIMEOUT = 60000; // 60 seconds for real downloads

  // Téléchargement YouTube via RapidAPI - VRAIES DONNÉES
  static async downloadYouTube(url: string, type: 'video' | 'audio', outputPath: string): Promise<RapidAPIDownloadResult> {
    if (!this.RAPIDAPI_KEY) {
      return {
        success: false,
        error: 'RapidAPI key manquante - configuration requise',
        platform: 'youtube'
      };
    }

    console.log('🚀 RapidAPI YouTube Download - REAL FILES ONLY');
    
    try {
      // Extraire l'ID vidéo
      const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];
      if (!videoId) {
        throw new Error('URL YouTube invalide');
      }

      console.log(`📡 RapidAPI request for video: ${videoId}`);

      // API 1: YouTube Video Downloader - Format spécifique
      const downloadUrl = await this.getDownloadUrlFromAPI(videoId, type);
      
      if (downloadUrl) {
        console.log('📥 Downloading real file from:', downloadUrl.substring(0, 50) + '...');
        
        // Télécharger le vrai fichier
        const fileBuffer = await this.downloadRealFile(downloadUrl);
        
        // Créer le dossier
        const dir = path.dirname(outputPath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        
        // Écrire le fichier réel
        fs.writeFileSync(outputPath, fileBuffer);
        
        const stats = fs.statSync(outputPath);
        console.log(`✅ REAL FILE DOWNLOADED: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
        
        return {
          success: true,
          filepath: outputPath,
          platform: 'youtube',
          fileSize: stats.size
        };
      }

      throw new Error('Impossible d\'obtenir le lien de téléchargement');

    } catch (error) {
      console.error('❌ RapidAPI download failed:', error);
      return {
        success: false,
        error: `Erreur RapidAPI: ${error instanceof Error ? error.message : 'Erreur inconnue'}`,
        platform: 'youtube'
      };
    }
  }

  // Obtenir l'URL de téléchargement via RapidAPI - Essayer plusieurs APIs
  private static async getDownloadUrlFromAPI(videoId: string, type: 'video' | 'audio'): Promise<string | null> {
    // Essayer d'abord l'API YouTube Music Downloader
    try {
      return await this.tryYouTubeMusicAPI(videoId, type);
    } catch (error) {
      console.log('❌ YouTube Music API failed, trying alternative...');
    }

    // Essayer l'API YouTube Video Info
    try {
      return await this.tryYouTubeInfoAPI(videoId, type);
    } catch (error) {
      console.log('❌ YouTube Info API failed, trying manual extraction...');
    }

    // Dernière tentative avec extraction manuelle
    return this.tryManualExtraction(videoId, type);
  }

  // API YouTube Music Downloader
  private static async tryYouTubeMusicAPI(videoId: string, type: 'video' | 'audio'): Promise<string | null> {
    return new Promise((resolve, reject) => {
      const options = {
        method: 'GET',
        hostname: 'youtube-music-download-alternative.p.rapidapi.com',
        port: null,
        path: `/download?url=https://www.youtube.com/watch?v=${videoId}`,
        headers: {
          'x-rapidapi-key': this.RAPIDAPI_KEY!,
          'x-rapidapi-host': 'youtube-music-download-alternative.p.rapidapi.com'
        }
      };

      const req = https.request(options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            console.log('🔍 RapidAPI Response status:', res.statusCode);
            
            if (res.statusCode !== 200) {
              console.log('❌ RapidAPI Error:', data);
              reject(new Error(`API Error: ${res.statusCode} - ${data}`));
              return;
            }

            const response = JSON.parse(data);
            console.log('📊 RapidAPI Response keys:', Object.keys(response));
            
            // Chercher l'URL de téléchargement dans la réponse
            const downloadUrl = this.extractDownloadUrl(response, type);
            
            if (downloadUrl) {
              console.log('✅ Download URL found:', downloadUrl.substring(0, 50) + '...');
              resolve(downloadUrl);
            } else {
              console.log('❌ No download URL found in response');
              // Essayer une autre API
              this.tryAlternativeAPI(videoId, type).then(resolve).catch(reject);
            }
            
          } catch (parseError) {
            console.error('❌ JSON Parse Error:', parseError);
            reject(parseError);
          }
        });
      });

      req.on('error', (error) => {
        console.error('❌ Request Error:', error);
        reject(error);
      });

      req.setTimeout(30000, () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });

      req.end();
    });
  }

  // Essayer une API alternative
  private static async tryAlternativeAPI(videoId: string, type: 'video' | 'audio'): Promise<string | null> {
    return new Promise((resolve, reject) => {
      const options = {
        method: 'GET',
        hostname: 'yt-api.p.rapidapi.com',
        port: null,
        path: `/dl?id=${videoId}`,
        headers: {
          'x-rapidapi-key': this.RAPIDAPI_KEY!,
          'x-rapidapi-host': 'yt-api.p.rapidapi.com'
        }
      };

      const req = https.request(options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            console.log('🔍 Alternative API Response status:', res.statusCode);
            
            if (res.statusCode !== 200) {
              console.log('❌ Alternative API Error:', data);
              reject(new Error(`Alternative API Error: ${res.statusCode}`));
              return;
            }

            const response = JSON.parse(data);
            console.log('📊 Alternative API Response keys:', Object.keys(response));
            
            const downloadUrl = this.extractDownloadUrl(response, type);
            
            if (downloadUrl) {
              console.log('✅ Alternative download URL found');
              resolve(downloadUrl);
            } else {
              console.log('❌ No download URL in alternative API');
              reject(new Error('No download URL available'));
            }
            
          } catch (parseError) {
            console.error('❌ Alternative API Parse Error:', parseError);
            reject(parseError);
          }
        });
      });

      req.on('error', reject);
      req.setTimeout(30000, () => {
        req.destroy();
        reject(new Error('Alternative API timeout'));
      });

      req.end();
    });
  }

  // Extraire l'URL de téléchargement depuis la réponse API
  private static extractDownloadUrl(response: any, type: 'video' | 'audio'): string | null {
    console.log('🔍 Searching for download URL in response...');
    
    // Rechercher dans différentes structures possibles
    const searchPaths = [
      'formats', 'links', 'download_links', 'urls', 'streams',
      'video', 'audio', 'data', 'result', 'downloads'
    ];

    for (const path of searchPaths) {
      if (response[path]) {
        const formats = Array.isArray(response[path]) ? response[path] : [response[path]];
        
        for (const format of formats) {
          if (typeof format === 'object' && format !== null) {
            // Chercher une URL de téléchargement
            const urlKeys = ['url', 'download_url', 'link', 'src', 'href'];
            
            for (const key of urlKeys) {
              if (format[key] && typeof format[key] === 'string' && format[key].startsWith('http')) {
                // Vérifier si c'est le bon type
                const formatType = this.getFormatType(format);
                
                if ((type === 'video' && formatType === 'video') || 
                    (type === 'audio' && formatType === 'audio') ||
                    formatType === 'unknown') {
                  return format[key];
                }
              }
            }
          }
        }
      }
    }

    // Si aucun format spécifique trouvé, prendre le premier lien disponible
    const flattenedResponse = JSON.stringify(response);
    const urlMatch = flattenedResponse.match(/"(https?:\/\/[^"]+\.(?:mp4|mp3|webm|m4a)[^"]*)"/);
    
    if (urlMatch) {
      console.log('✅ Found URL via regex search');
      return urlMatch[1];
    }

    console.log('❌ No download URL found in any format');
    return null;
  }

  // Déterminer le type de format
  private static getFormatType(format: any): 'video' | 'audio' | 'unknown' {
    const formatStr = JSON.stringify(format).toLowerCase();
    
    if (formatStr.includes('video') || formatStr.includes('mp4') || formatStr.includes('webm')) {
      return 'video';
    }
    
    if (formatStr.includes('audio') || formatStr.includes('mp3') || formatStr.includes('m4a')) {
      return 'audio';
    }
    
    return 'unknown';
  }

  // Télécharger le fichier réel depuis l'URL
  private static async downloadRealFile(downloadUrl: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      console.log('📥 Starting real file download...');
      
      const startTime = Date.now();
      let chunks: Buffer[] = [];
      let totalSize = 0;

      const request = https.get(downloadUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      }, (response) => {
        console.log('📊 Download response status:', response.statusCode);
        console.log('📊 Content-Type:', response.headers['content-type']);
        console.log('📊 Content-Length:', response.headers['content-length']);

        if (response.statusCode !== 200) {
          reject(new Error(`Download failed: ${response.statusCode}`));
          return;
        }

        response.on('data', (chunk: Buffer) => {
          chunks.push(chunk);
          totalSize += chunk.length;
          
          // Log progress every 1MB
          if (totalSize % (1024 * 1024) === 0 || chunks.length % 100 === 0) {
            const elapsed = Date.now() - startTime;
            const speed = (totalSize / 1024 / 1024) / (elapsed / 1000);
            console.log(`📊 Downloaded: ${(totalSize / 1024 / 1024).toFixed(2)} MB (${speed.toFixed(2)} MB/s)`);
          }
        });

        response.on('end', () => {
          const finalBuffer = Buffer.concat(chunks);
          const elapsed = Date.now() - startTime;
          
          console.log(`✅ Download completed: ${(finalBuffer.length / 1024 / 1024).toFixed(2)} MB in ${(elapsed / 1000).toFixed(2)}s`);
          
          if (finalBuffer.length < 1000) {
            reject(new Error(`File too small: ${finalBuffer.length} bytes - likely an error response`));
            return;
          }
          
          resolve(finalBuffer);
        });
      });

      request.on('error', (error) => {
        console.error('❌ Download error:', error);
        reject(error);
      });

      request.setTimeout(this.TIMEOUT, () => {
        request.destroy();
        reject(new Error('Download timeout'));
      });
    });
  }

  // Extraction de métadonnées via RapidAPI
  static async getYouTubeMetadata(url: string): Promise<any> {
    if (!this.RAPIDAPI_KEY) {
      console.log('⚠️ No RapidAPI key, using fallback metadata');
      return this.getFallbackMetadata(url);
    }

    try {
      const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];
      if (!videoId) {
        throw new Error('Invalid YouTube URL');
      }

      console.log(`📡 RapidAPI metadata request for: ${videoId}`);

      return new Promise((resolve, reject) => {
        const options = {
          method: 'GET',
          hostname: 'youtube-video-download1.p.rapidapi.com',
          port: null,
          path: `/v2/video/details?id=${videoId}`,
          headers: {
            'x-rapidapi-key': this.RAPIDAPI_KEY!,
            'x-rapidapi-host': 'youtube-video-download1.p.rapidapi.com'
          }
        };

        const req = https.request(options, (res) => {
          let data = '';
          
          res.on('data', (chunk) => {
            data += chunk;
          });
          
          res.on('end', () => {
            try {
              if (res.statusCode !== 200) {
                console.log('⚠️ RapidAPI metadata failed, using fallback');
                resolve(this.getFallbackMetadata(url));
                return;
              }

              const response = JSON.parse(data);
              console.log('✅ RapidAPI metadata received');
              
              resolve({
                title: response.title || `YouTube Video`,
                author_name: response.channel || response.uploader || 'Unknown Artist',
                thumbnail_url: response.thumbnail || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
                duration: response.duration || 'N/A',
                durationSeconds: response.duration_seconds || 0,
                platform: 'youtube',
                viewCount: response.view_count || null,
                uploadDate: response.upload_date || null
              });
              
            } catch (parseError) {
              console.log('⚠️ RapidAPI parse error, using fallback');
              resolve(this.getFallbackMetadata(url));
            }
          });
        });

        req.on('error', () => {
          console.log('⚠️ RapidAPI request error, using fallback');
          resolve(this.getFallbackMetadata(url));
        });

        req.setTimeout(10000, () => {
          req.destroy();
          console.log('⚠️ RapidAPI timeout, using fallback');
          resolve(this.getFallbackMetadata(url));
        });

        req.end();
      });

    } catch (error) {
      console.log('⚠️ RapidAPI metadata error, using fallback');
      return this.getFallbackMetadata(url);
    }
  }

  // Métadonnées de secours
  private static getFallbackMetadata(url: string) {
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