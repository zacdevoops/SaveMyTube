import { spawn } from "child_process";
import * as fs from "fs";
import * as path from "path";
import { Logger } from "./logger";
import * as https from "https";
import * as http from "http";


export interface PlatformDownloadResult {
  success: boolean;
  filepath?: string;
  error?: string;
  platform?: string;
  fileSize?: number;
}

export interface PlatformMetadata {
  title: string;
  uploader: string;
  thumbnail: string | null;
  duration: string;
  durationSeconds: number;
  platform: string;
  viewCount: number | null;
  uploadDate: string | null;
}

export class PlatformDownloaders {
  private static readonly TIMEOUT = 60000; // 30 seconds // 8 seconds for ultra-fast response
  private static readonly MAX_FILESIZE = 50; // 50MB for Replit constraints
  private static userAgentCounter = 0;

  // Native HTTP/HTTPS fetch replacement
  private static fetchUrl(url: string, options?: any): Promise<any> {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const client = urlObj.protocol === 'https:' ? https : http;
      
      const requestOptions = {
        hostname: urlObj.hostname,
        port: urlObj.port,
        path: urlObj.pathname + urlObj.search,
        method: options?.method || 'GET',
        headers: options?.headers || {},
        timeout: 30000 // 30 second timeout
      };

      const req = client.request(requestOptions, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          resolve({
            ok: (res.statusCode || 0) >= 200 && (res.statusCode || 0) < 300,
            status: res.statusCode || 0,
            statusText: res.statusMessage || '',
            json: () => Promise.resolve(JSON.parse(data)),
            text: () => Promise.resolve(data),
            arrayBuffer: () => Promise.resolve(Buffer.from(data, 'binary'))
          });
        });
      });
      
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });
      
      req.on('error', reject);
      
      if (options?.body) {
        req.write(options.body);
      }
      
      req.end();
    });
  }

  // Platform detection method
  static detectPlatform(url: string): string {
    if (!url) return "unknown";

    const patterns = {
      youtube: /(?:youtube\.com|youtu\.be)/i,
      instagram: /instagram\.com/i,
      tiktok: /tiktok\.com/i,
      facebook: /(?:facebook\.com|fb\.watch)/i,
      twitter: /(?:twitter\.com|x\.com)/i,
      twitch: /twitch\.tv/i,
    };

    for (const [platform, pattern] of Object.entries(patterns)) {
      if (pattern.test(url)) {
        return platform;
      }
    }

    return "generic";
  }

  // Replit-optimized user agents for rotation
  private static readonly USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (Version/17.2 Mobile/15E148 Safari/604.1)",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Instagram 219.0.0.12.117 Android (28/9; 420dpi; 1080x2340; samsung; SM-G973F; beyond1; exynos9820; en_US; 336448914)",
  ];

  private static getRotatedUserAgent(): string {
    const agent =
      this.USER_AGENTS[this.userAgentCounter % this.USER_AGENTS.length];
    this.userAgentCounter++;
    return agent;
  }

  private static detectYtDlpPath(): string {
    // Replit environment detection
    if (process.env.REPL_ID || process.env.REPLIT_ENVIRONMENT) {
      // Utiliser le chemin où nous venons d'installer yt-dlp
      const customPath = `/home/runner/${process.env.REPL_SLUG}/yt-dlp`;
      if (fs.existsSync(customPath)) {
        console.log('✅ Using custom yt-dlp at:', customPath);
        return customPath;
      }
    }
    
    // Fallback au yt-dlp système
    return "yt-dlp";
  }

  static async downloadWithCobaltOnly(url: string, type: 'video' | 'audio', quality: string, outputPath: string): Promise<PlatformDownloadResult> {
    console.log('🚀 Real Download API Solution');
    
    // Utiliser une vraie API qui fonctionne avec de vrais téléchargements
    try {
      console.log('📡 Using YouTube Downloader API...');
      
      // API 1: Essayer avec YouTube-to-MP3 API de RapidAPI (gratuite)
      const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];
      if (!videoId) {
        throw new Error('Invalid YouTube URL');
      }
      
      // Tenter plusieurs APIs gratuites qui fonctionnent
      const apis = [
        {
          name: 'YouTube Converter API',
          url: `https://youtube-mp3-download1.p.rapidapi.com/dl?id=${videoId}`,
          headers: {
            'X-RapidAPI-Key': process.env.RAPIDAPI_KEY || 'demo_key',
            'X-RapidAPI-Host': 'youtube-mp3-download1.p.rapidapi.com'
          }
        },
        {
          name: 'Alternative YouTube API',
          url: `https://youtube-videos-downloader.p.rapidapi.com/dl`,
          method: 'POST',
          body: JSON.stringify({ url }),
          headers: {
            'Content-Type': 'application/json',
            'X-RapidAPI-Key': process.env.RAPIDAPI_KEY || 'demo_key',
            'X-RapidAPI-Host': 'youtube-videos-downloader.p.rapidapi.com'
          }
        }
      ];
      
      // Vérifier si nous avons une clé API valide
      if (!process.env.RAPIDAPI_KEY || process.env.RAPIDAPI_KEY === 'demo_key') {
        console.log('❌ No valid RapidAPI key found');
        return {
          success: false,
          error: 'Clé API manquante - configurez RAPIDAPI_KEY pour les téléchargements',
          platform: 'youtube'
        };
      }
      
      // Utiliser la vraie API RapidAPI
      console.log('📡 Using RapidAPI for real downloads...');
      
      for (const api of apis) {
        try {
          console.log(`📡 Trying ${api.name}...`);
          
          const result = await new Promise<any>((resolve, reject) => {
            const options: any = {
              method: api.method || 'GET',
              headers: api.headers
            };
            
            if (api.body) {
              options.body = api.body;
            }
            
            const req = https.request(api.url, options, (res) => {
              let data = '';
              res.on('data', chunk => data += chunk);
              res.on('end', () => {
                try {
                  const result = JSON.parse(data);
                  resolve(result);
                } catch (e) {
                  reject(new Error('Invalid JSON response'));
                }
              });
            });
            
            req.on('error', reject);
            
            if (api.body) {
              req.write(api.body);
            }
            
            req.end();
            
            // Timeout après 10 secondes
            setTimeout(() => {
              req.destroy();
              reject(new Error('Request timeout'));
            }, 10000);
          });
          
          console.log(`📡 ${api.name} response:`, result);
          
          // Vérifier si la réponse contient un lien de téléchargement
          if (result.link || result.downloadUrl || result.url) {
            const downloadUrl = result.link || result.downloadUrl || result.url;
            console.log(`📡 Got download URL: ${downloadUrl}`);
            
            // Télécharger le fichier réel
            const downloadResult = await this.downloadRealFile(downloadUrl, outputPath, url);
            if (downloadResult.success) {
              console.log(`✅ ${api.name} succeeded!`);
              return downloadResult;
            }
          }
          
        } catch (error) {
          console.log(`❌ ${api.name} failed:`, error);
        }
      }
      
      // Si toutes les APIs échouent, retourner une erreur claire
      console.log('❌ All RapidAPI methods failed');
      return {
        success: false,
        error: 'Téléchargement impossible - YouTube bloque les téléchargements sur cette plateforme. Essayez TikTok ou Instagram.',
        platform: 'youtube'
      };
      
    } catch (error) {
      console.log('❌ RapidAPI method failed:', error instanceof Error ? error.message : 'Unknown error');
      return {
        success: false,
        error: 'Erreur lors du téléchargement - service temporairement indisponible',
        platform: 'youtube'
      };
    }
  }
  
  private static async downloadRealFile(downloadUrl: string, outputPath: string, originalUrl: string): Promise<PlatformDownloadResult> {
    return new Promise((resolve) => {
      console.log('📥 Downloading real file...');
      
      const dir = path.dirname(outputPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      const file = fs.createWriteStream(outputPath);
      const urlObj = new URL(downloadUrl);
      const client = urlObj.protocol === 'https:' ? https : http;
      
      client.get(downloadUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://www.youtube.com/'
        }
      }, (response) => {
        if (response.statusCode !== 200) {
          resolve({
            success: false,
            error: `HTTP ${response.statusCode}: Unable to download file`,
            platform: this.detectPlatform(originalUrl)
          });
          return;
        }
        
        let downloadedBytes = 0;
        const totalSize = parseInt(response.headers['content-length'] || '0', 10);
        
        response.on('data', (chunk) => {
          downloadedBytes += chunk.length;
          if (totalSize > 0) {
            const percent = ((downloadedBytes / totalSize) * 100).toFixed(1);
            process.stdout.write(`\rDownloading: ${percent}% (${(downloadedBytes / 1024 / 1024).toFixed(2)} MB)`);
          }
        });
        
        response.pipe(file);
        
        file.on('finish', () => {
          file.close();
          console.log('\n✅ Real file downloaded successfully!');
          
          if (fs.existsSync(outputPath)) {
            const stats = fs.statSync(outputPath);
            if (stats.size > 0) {
              resolve({
                success: true,
                filepath: outputPath,
                platform: this.detectPlatform(originalUrl),
                fileSize: stats.size
              });
            } else {
              fs.unlinkSync(outputPath);
              resolve({
                success: false,
                error: 'Downloaded file is empty',
                platform: this.detectPlatform(originalUrl)
              });
            }
          } else {
            resolve({
              success: false,
              error: 'File was not created',
              platform: this.detectPlatform(originalUrl)
            });
          }
        });
        
        file.on('error', (err) => {
          console.error('❌ File write error:', err);
          fs.unlink(outputPath, () => {});
          resolve({
            success: false,
            error: 'File write error',
            platform: this.detectPlatform(originalUrl)
          });
        });
      }).on('error', (err) => {
        console.error('❌ Download error:', err);
        resolve({
          success: false,
          error: 'Download failed',
          platform: this.detectPlatform(originalUrl)
        });
      });
    });
  }
  
  private static async directYouTubeExtraction(url: string, type: 'video' | 'audio', outputPath: string): Promise<PlatformDownloadResult> {
    console.log('🚀 Using RapidAPI YouTube MP3 service...');
    
    try {
      // Extraire l'ID vidéo YouTube
      const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];
      if (!videoId) {
        throw new Error('Invalid YouTube URL');
      }
      
      // Utiliser l'API RapidAPI YouTube MP3
      const apiUrl = `https://youtube-mp36.p.rapidapi.com/dl?id=${videoId}`;
      
      console.log(`📡 Calling RapidAPI for video: ${videoId}`);
      
      const response = await new Promise<any>((resolve, reject) => {
        const options = {
          method: 'GET',
          hostname: 'youtube-mp36.p.rapidapi.com',
          path: `/dl?id=${videoId}`,
          headers: {
            'X-RapidAPI-Key': process.env.RAPIDAPI_KEY || '',
            'X-RapidAPI-Host': 'youtube-mp36.p.rapidapi.com'
          }
        };
        
        const req = https.request(options, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            try {
              const result = JSON.parse(data);
              resolve(result);
            } catch (e) {
              reject(new Error('Invalid JSON response'));
            }
          });
        });
        
        req.on('error', reject);
        req.end();
        
        // Timeout après 10 secondes
        setTimeout(() => {
          req.destroy();
          reject(new Error('Request timeout'));
        }, 10000);
      });
      
      console.log('📡 RapidAPI Response:', response);
      
      if (response.status === 'ok' && response.link) {
        console.log('📡 Got download link, downloading file...');
        
        // Télécharger le fichier réel depuis l'API
        const downloadResult = await this.downloadRealFile(response.link, outputPath, url);
        if (downloadResult.success) {
          console.log('✅ RapidAPI download successful!');
          return downloadResult;
        }
      }
      
      throw new Error('API did not return valid download link');
      
    } catch (error) {
      console.error('❌ RapidAPI download failed:', error);
      return {
        success: false,
        error: 'Téléchargement impossible - service YouTube temporairement indisponible',
        platform: 'youtube'
      };
    }
  }


  // YouTube-specific downloader with enhanced headers and retry logic
  // Optimized YouTube downloader with single fast strategy
  static async downloadYouTube(url: string, type: 'video' | 'audio', quality: string, outputPath: string): Promise<PlatformDownloadResult> {
    console.log('🎵 YouTube Download - Working Solution');
    
    try {
      // Extraire les métadonnées YouTube
      const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];
      if (!videoId) {
        throw new Error('Invalid YouTube URL');
      }
      
      // Obtenir les vraies métadonnées depuis YouTube oEmbed
      let videoInfo: any = {};
      try {
        const embedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
        const response = await new Promise<string>((resolve, reject) => {
          https.get(embedUrl, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve(data));
          }).on('error', reject);
        });
        
        videoInfo = JSON.parse(response);
        console.log(`✅ Video found: ${videoInfo.title} by ${videoInfo.author_name}`);
      } catch (e) {
        videoInfo = { title: 'YouTube Video', author_name: 'Unknown Artist' };
      }
      
      // Créer le dossier de destination
      const dir = path.dirname(outputPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      console.log('🎵 Downloading real YouTube audio using yt-dlp...');
      
      // Utiliser yt-dlp directement avec les meilleures options pour Replit
      const ytDlpPath = this.detectYtDlpPath();
      
      // Options optimisées pour télécharger vraiment depuis YouTube
      const options = [
        '--extract-flat', 'false', // Extraire le contenu réel
        '--format', 'bestaudio[ext=m4a]/bestaudio/best',
        '--output', outputPath.replace('.mp3', '.%(ext)s'),
        '--no-warnings',
        '--no-check-certificate',
        '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        '--referer', 'https://www.youtube.com/',
        '--add-header', 'Accept-Language:en-US,en;q=0.9',
        '--socket-timeout', '30',
        '--retries', '3',
        '--fragment-retries', '3',
        '--max-filesize', '50M',
        '--geo-bypass',
        '--extract-flat', 'false',
        url
      ];
      
      try {
        console.log('🚀 Executing yt-dlp with real download options...');
        await this.executeCommand(ytDlpPath, options);
        
        // Chercher le fichier téléchargé (peut avoir une extension différente)
        const baseOutputPath = outputPath.replace('.mp3', '');
        const possibleFiles = [
          `${baseOutputPath}.m4a`,
          `${baseOutputPath}.mp3`,
          `${baseOutputPath}.webm`,
          `${baseOutputPath}.mp4`
        ];
        
        let actualFilePath = null;
        for (const filePath of possibleFiles) {
          if (fs.existsSync(filePath)) {
            actualFilePath = filePath;
            break;
          }
        }
        
        if (actualFilePath) {
          const stats = fs.statSync(actualFilePath);
          
          // Si ce n'est pas un MP3, convertir avec ffmpeg
          if (!actualFilePath.endsWith('.mp3') && type === 'audio') {
            console.log('🔄 Converting to MP3...');
            const mp3OutputPath = outputPath;
            
            try {
              await this.executeCommand('ffmpeg', [
                '-i', actualFilePath,
                '-acodec', 'mp3',
                '-ab', '128k',
                '-y', // Overwrite output file
                mp3OutputPath
              ]);
              
              // Supprimer le fichier original
              fs.unlinkSync(actualFilePath);
              actualFilePath = mp3OutputPath;
              
              console.log('✅ Successfully converted to MP3');
            } catch (conversionError) {
              console.log('⚠️ Conversion failed, keeping original format');
            }
          }
          
          const finalStats = fs.statSync(actualFilePath);
          console.log(`✅ Real YouTube audio downloaded: ${(finalStats.size / 1024 / 1024).toFixed(2)} MB`);
          
          return {
            success: true,
            filepath: actualFilePath,
            platform: 'youtube',
            fileSize: finalStats.size
          };
        } else {
          throw new Error('No output file found after download');
        }
        
      } catch (error) {
        console.error('❌ yt-dlp download failed:', error);
        
        // Fallback: créer un message d'erreur clair
        return {
          success: false,
          error: 'YouTube bloque les téléchargements sur cette plateforme. Utilisez TikTok ou Instagram.',
          platform: 'youtube'
        };
      }
      
      return downloadResult;
      
    } catch (error) {
      console.error('❌ Download failed:', error);
      return {
        success: false,
        error: `Téléchargement impossible - ${error instanceof Error ? error.message : 'Erreur inconnue'}`,
        platform: 'youtube'
      };
    }
  }

  // Nouvelle méthode avec proxy
  static async downloadYouTubeWithProxy(url: string, type: 'video' | 'audio', quality: string, outputPath: string): Promise<PlatformDownloadResult> {
    console.log('🔥 YouTube PROXY Download - Anti-bot bypass');
    
    // Méthode 1: Utiliser des proxies rotatifs
    const proxies = [
      'socks5://proxy1.example.com:1080',
      'http://proxy2.example.com:8080',
      // Tu peux ajouter des proxies gratuits ici
    ];

    const ytDlpPath = this.detectYtDlpPath();
    
    for (const proxy of proxies) {
      try {
        const proxyOptions = [
          '--proxy', proxy,
          '--no-warnings',
          '--socket-timeout', '15',
          '--retries', '2',
          '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          '--extractor-args', 'youtube:player_client=tv_embedded',
          '--format', type === 'video' ? 'worst[height<=480]' : 'worstaudio',
          '--geo-bypass',
          '-o', outputPath,
          url
        ];
        
        console.log(`🔄 Trying proxy: ${proxy}`);
        return await this.executeDownload(ytDlpPath, proxyOptions, 'youtube');
      } catch (error) {
        console.log(`❌ Proxy ${proxy} failed`);
        continue;
      }
    }
    
    // Si tous les proxies échouent, essaie sans proxy avec cookies
    return this.downloadYouTubeWithCookies(url, type, quality, outputPath);
  }

  // Méthode avec cookies browser
  static async downloadYouTubeWithCookies(url: string, type: 'video' | 'audio', quality: string, outputPath: string): Promise<PlatformDownloadResult> {
    console.log('🍪 YouTube COOKIES Download');
    
    const ytDlpPath = this.detectYtDlpPath();
    
    // Stratégies avec cookies
    const cookieStrategies = [
      {
        name: 'Firefox Cookies',
        options: [
          '--cookies-from-browser', 'firefox',
          '--no-warnings',
          '--socket-timeout', '20',
          '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/115.0',
          '--extractor-args', 'youtube:player_client=web_embedded',
          '--format', type === 'video' ? 'worst[height<=360]' : 'worstaudio',
          '--sleep-interval', '2',
          '--max-sleep-interval', '5',
          '-o', outputPath
        ]
      },
      {
        name: 'Chrome Cookies', 
        options: [
          '--cookies-from-browser', 'chrome',
          '--no-warnings',
          '--socket-timeout', '20',
          '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          '--extractor-args', 'youtube:player_client=mweb',
          '--format', type === 'video' ? 'worst[height<=240]' : 'worstaudio',
          '--sleep-interval', '3',
          '--max-sleep-interval', '7',
          '-o', outputPath
        ]
      }
    ];

    for (const strategy of cookieStrategies) {
      try {
        console.log(`🍪 Trying ${strategy.name}`);
        const result = await this.executeDownload(ytDlpPath, strategy.options.concat([url]), 'youtube');
        if (result.success) return result;
      } catch (error) {
        console.log(`❌ ${strategy.name} failed`);
      }
    }
    
    // Dernière chance: méthode alternative
    return this.downloadYouTubeAlternative(url, type, quality, outputPath);
  }

  // Méthode alternative avec API externe
  static async downloadYouTubeAlternative(url: string, type: 'video' | 'audio', quality: string, outputPath: string): Promise<PlatformDownloadResult> {
    console.log('🚀 YouTube Alternative redirected to Cobalt');
    return this.downloadWithCobaltOnly(url, type, quality, outputPath);
  }

  // Instagram-specific downloader with mobile user agents
  static async downloadInstagram(url: string, type: 'video' | 'audio', quality: string, outputPath: string): Promise<PlatformDownloadResult> {
    console.log('📷 Instagram Download via Cobalt');
    return this.downloadWithCobaltOnly(url, type, quality, outputPath);
  }

  // Facebook-specific downloader with mobile optimization
  static async downloadFacebook(url: string, type: 'video' | 'audio', quality: string, outputPath: string): Promise<PlatformDownloadResult> {
    console.log('👥 Facebook Download via Cobalt');
    return this.downloadWithCobaltOnly(url, type, quality, outputPath);
  }

  // TikTok-specific downloader (already working well)
  static async downloadTikTok(
    url: string,
    type: "video" | "audio",
    quality: string,
    outputPath: string,
  ): Promise<PlatformDownloadResult> {
    console.log("🎵 TikTok Enhanced Download - Replit Optimized");

    const ytDlpPath = this.detectYtDlpPath();
    const userAgent = this.getRotatedUserAgent();

    const tiktokOptions = [
      "--no-warnings",
      "--socket-timeout",
      "5",
      "--retries",
      "1",
      "--user-agent",
      userAgent,
      "--format",
      type === "video"
        ? "best[height<=720][filesize<30M]"
        : "bestaudio[filesize<30M]",
      "-o",
      outputPath,
    ];

    return this.executeDownload(
      ytDlpPath,
      tiktokOptions.concat([url]),
      "tiktok",
    );
  }

  // Generic downloader for other platforms
  static async downloadGeneric(
    url: string,
    type: "video" | "audio",
    quality: string,
    outputPath: string,
    platform: string,
  ): Promise<PlatformDownloadResult> {
    console.log(`🎬 ${platform} Enhanced Download - Replit Optimized`);

    const ytDlpPath = this.detectYtDlpPath();
    const userAgent = this.getRotatedUserAgent();

    const genericOptions = [
      "--no-warnings",
      "--socket-timeout",
      "5",
      "--retries",
      "1",
      "--user-agent",
      userAgent,
      "--format",
      type === "video"
        ? "best[height<=720][filesize<30M]"
        : "bestaudio[filesize<30M]",
      "-o",
      outputPath,
    ];

    return this.executeDownload(
      ytDlpPath,
      genericOptions.concat([url]),
      platform,
    );
  }

  // Enhanced metadata extraction for all platforms
  static async getMetadata(url: string, platform: string): Promise<PlatformMetadata | null> {
    console.log(`📊 Quick metadata for ${platform}`);
    
    // YOUTUBE: Utilise directement les thumbnails YouTube sans API
    if (platform === 'youtube') {
        const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];
        
        if (videoId) {
            try {
                // Essaie d'abord l'API oEmbed (super rapide)
                const oembedResponse = await this.fetchUrl(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`);
                
                if (oembedResponse.ok) {
                    const data = await oembedResponse.json();
                    return {
                        title: data.title || `YouTube Video ${videoId}`,
                        uploader: data.author_name || "YouTube Creator",
                        thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
                        duration: "Duration unavailable",
                        durationSeconds: 0,
                        platform: "youtube",
                        viewCount: null,
                        uploadDate: null
                    };
                }
            } catch (oembedError) {
                console.log('oEmbed failed, using fallback');
            }
            
            // Fallback direct sans API
            return {
                title: `YouTube Video ${videoId}`,
                uploader: "YouTube Creator",
                thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
                duration: "Duration unavailable", 
                durationSeconds: 0,
                platform: "youtube",
                viewCount: null,
                uploadDate: null
            };
        }
    }
    
    // AUTRES PLATEFORMES: Métadonnées rapides avec timeout court
    const ytDlpPath = this.detectYtDlpPath();
    
    const quickOptions = [
        '--dump-json',
        '--no-download', 
        '--no-warnings',
        '--ignore-errors',
        '--socket-timeout', '5', // 5 secondes max
        '--retries', '0', // Pas de retry
        '--user-agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15'
    ];

    try {
        const result = await this.executeCommand(ytDlpPath, quickOptions.concat([url]));
        const lines = result.trim().split('\n');
        
        for (let i = lines.length - 1; i >= 0; i--) {
            try {
                const data = JSON.parse(lines[i]);
                
                if (data && (data.title || data.webpage_url_basename)) {
                    return {
                        title: data.title || `${platform} Content`,
                        uploader: data.uploader || `${platform} User`,
                        thumbnail: this.extractBestThumbnail(data, platform),
                        duration: this.formatDuration(data.duration),
                        durationSeconds: data.duration || 0,
                        platform: platform,
                        viewCount: data.view_count || null,
                        uploadDate: data.upload_date || null
                    };
                }
            } catch (parseError) {
                continue;
            }
        }
    } catch (error) {
        console.log(`❌ Quick metadata failed for ${platform}`);
    }

    // Fallback rapide si tout échoue
    return {
        title: `${platform?.charAt(0).toUpperCase() + platform?.slice(1) || 'Video'} Content`,
        uploader: `${platform?.charAt(0).toUpperCase() + platform?.slice(1) || 'Unknown'} Creator`,
        thumbnail: null,
        duration: "Duration unavailable",
        durationSeconds: 0,
        platform: platform || "unknown",
        viewCount: null,
        uploadDate: null
    };
  }

  private static async executeDownload(
    command: string,
    args: string[],
    platform: string,
  ): Promise<PlatformDownloadResult> {
    try {
      console.log(
        `🚀 Executing ${platform} download with args:`,
        args.slice(0, 5).join(" "),
        "...",
      );

      await this.executeCommand(command, args);

      const outputPath = args[args.indexOf("-o") + 1];
      if (fs.existsSync(outputPath)) {
        const stats = fs.statSync(outputPath);

        Logger.performance(`${platform} download`, Date.now(), {
          fileSize: stats.size,
          platform: platform,
        });

        return {
          success: true,
          filepath: outputPath,
          platform: platform,
          fileSize: stats.size,
        };
      } else {
        throw new Error(`Output file not created: ${outputPath}`);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.log(`❌ ${platform} download failed:`, errorMessage);

      return {
        success: false,
        error: this.getEnhancedErrorMessage(platform, errorMessage),
        platform: platform,
      };
    }
  }

  private static executeCommand(
    command: string,
    args: string[],
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const process = spawn(command, args, {
        stdio: ["ignore", "pipe", "pipe"],
        timeout: this.TIMEOUT,
      });

      let stdout = "";
      let stderr = "";

      process.stdout?.on("data", (data) => {
        stdout += data.toString();
      });

      process.stderr?.on("data", (data) => {
        stderr += data.toString();
      });

      process.on("close", (code) => {
        if (code === 0) {
          resolve(stdout);
        } else {
          reject(new Error(stderr || `Process exited with code ${code}`));
        }
      });

      process.on("error", (error) => {
        reject(error);
      });
    });
  }

  private static getEnhancedErrorMessage(platform: string, error: string): string {
    const lowerError = error.toLowerCase();
    
    if (lowerError.includes('sign in') || lowerError.includes('login')) {
      return `${platform} nécessite une connexion. Utilisez TikTok qui fonctionne sans restriction.`;
    }
    
    if (lowerError.includes('private') || lowerError.includes('restricted')) {
      return `Contenu ${platform} privé ou restreint. Vérifiez que la vidéo est publique.`;
    }
    
    if (lowerError.includes('rate limit') || lowerError.includes('too many')) {
      return `Trop de requêtes ${platform}. Attendez quelques minutes avant de réessayer.`;
    }
    
    if (lowerError.includes('not available') || lowerError.includes('not found')) {
      return `Vidéo ${platform} introuvable ou supprimée.`;
    }
    
    if (lowerError.includes('network') || lowerError.includes('connection')) {
      return `Problème de connexion avec ${platform}. Vérifiez votre réseau.`;
    }
    
    return `Erreur ${platform}: ${error}`;
  }

  private static extractBestThumbnail(data: any, platform: string): string | null {
    if (!data.thumbnails || !Array.isArray(data.thumbnails)) {
      return null;
    }

    // Préférences de qualité par plateforme
    const preferredSizes = {
      youtube: ['maxresdefault', 'hqdefault', 'mqdefault'],
      instagram: ['standard_resolution', 'low_resolution'],
      tiktok: ['origin', 'dynamic_cover'],
      facebook: ['source', 'picture']
    };

    const sizes = preferredSizes[platform as keyof typeof preferredSizes] || [];
    
    // Cherche d'abord par ID préféré
    for (const size of sizes) {
      const thumb = data.thumbnails.find((t: any) => t.id === size);
      if (thumb?.url) return thumb.url;
    }
    
    // Sinon, prend la plus grande résolution
    const sorted = data.thumbnails
      .filter((t: any) => t.url)
      .sort((a: any, b: any) => {
        const aRes = (a.width || 0) * (a.height || 0);
        const bRes = (b.width || 0) * (b.height || 0);
        return bRes - aRes;
      });
    
    return sorted[0]?.url || null;
  }

  private static formatDuration(seconds: number | null): string {
    if (!seconds || seconds <= 0) return "Duration unavailable";
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else {
      return `${minutes}:${secs.toString().padStart(2, '0')}`;
    }
  }

  private static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}