
import React, { useState, useEffect } from 'react';
import { Download, Zap, Shield, Globe, Star, Users, Clock } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import DownloadForm from '@/components/DownloadForm';
import RecentDownloads from '@/components/RecentDownloads';

import { useToast } from '@/hooks/use-toast';

interface Download {
  id: string;
  url: string;
  title: string;
  platform: string;
  type: 'video' | 'audio';
  quality?: string;
  timestamp: Date;
  thumbnail?: string;
}

const Index = () => {
  const [isDark, setIsDark] = useState(false);
  const [downloads, setDownloads] = useState<Download[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    // Check system preference for dark mode
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    setIsDark(prefersDark);
    
    // Load saved downloads from localStorage
    const savedDownloads = localStorage.getItem('mediasync-downloads');
    if (savedDownloads) {
      const parsed = JSON.parse(savedDownloads);
      setDownloads(parsed.map((d: any) => ({ ...d, timestamp: new Date(d.timestamp) })));
    }
  }, []);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  const handleDownload = async (url: string, type: 'video' | 'audio', quality?: string) => {
    try {
      toast({
        title: "Download starting...",
        description: "Preparing your download, this may take a moment.",
      });

      // Detect platform and use appropriate endpoint
      const isYouTube = /youtube\.com|youtu\.be/i.test(url);
      const endpoint = isYouTube ? '/api/download/youtube' : '/api/download';
      
      // Call the backend API to download the actual file
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url, type, quality }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Download failed');
      }

      // Get the file blob from response
      const blob = await response.blob();
      const contentDisposition = response.headers.get('content-disposition');
      const filename = contentDisposition 
        ? contentDisposition.split('filename=')[1]?.replace(/"/g, '') 
        : `download_${Date.now()}.${type === 'video' ? 'mp4' : 'mp3'}`;

      // Create download link and trigger download
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up the blob URL
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 100);

      // Detect content type for better naming
      const getContentType = (url: string) => {
        if (/instagram\.com\/reel/i.test(url)) return 'Instagram Reel';
        if (/instagram\.com\/p\//i.test(url)) return 'Instagram Post';
        if (/tiktok\.com/i.test(url)) return 'TikTok Video';
        if (/youtube\.com\/shorts/i.test(url)) return 'YouTube Short';
        if (/youtube\.com|youtu\.be/i.test(url)) return 'YouTube Video';
        return `${detectPlatform(url) || 'Video'} content`;
      };

      const contentType = getContentType(url);
      const platform = detectPlatform(url);
      
      // Add to download history
      const newDownload: Download = {
        id: Date.now().toString(),
        url,
        title: `Downloaded ${type} from ${contentType}${quality ? ` (${quality})` : ''}`,
        platform: platform || 'unknown',
        type,
        quality,
        timestamp: new Date(),
      };

      setDownloads(prev => {
        const updated = [newDownload, ...prev].slice(0, 10); // Keep only last 10
        localStorage.setItem('mediasync-downloads', JSON.stringify(updated));
        return updated;
      });

      toast({
        title: "Download completed!",
        description: `Your ${type} has been successfully downloaded.`,
      });
      
    } catch (error) {
      console.error('Download error:', error);
      const errorMessage = error instanceof Error ? error.message : "There was an error downloading the file. Please try again.";
      toast({
        title: "Download failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const detectPlatform = (url: string) => {
    const platforms = {
      youtube: /(?:youtube\.com|youtu\.be)/i,
      instagram: /instagram\.com/i,
      tiktok: /tiktok\.com/i,
      facebook: /facebook\.com|fb\.watch/i,
      twitter: /twitter\.com|x\.com/i,
      twitch: /twitch\.tv/i,
    };

    for (const [platform, regex] of Object.entries(platforms)) {
      if (regex.test(url)) {
        return platform;
      }
    }
    return null;
  };

  const handleClearHistory = () => {
    setDownloads([]);
    localStorage.removeItem('mediasync-downloads');
    toast({
      title: "History cleared",
      description: "Your download history has been cleared.",
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      {/* Header */}
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-r from-primary to-primary/60 rounded-lg flex items-center justify-center">
              <Download className="w-5 h-5 text-primary-foreground" />
            </div>
            <h1 className="text-xl font-bold">MediaSync</h1>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle isDark={isDark} onToggle={() => setIsDark(!isDark)} />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-center mb-16 animate-fade-in">
          <h1 className="text-4xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
            Download Videos & MP3s
          </h1>
          <p className="text-lg text-muted-foreground mb-6 max-w-3xl mx-auto">
            Supporté: YouTube, Instagram Reels & Posts, TikTok, Facebook, X (Twitter), Twitch
          </p>
          <p className="text-sm text-muted-foreground mb-8">
            Parfait pour télécharger des Instagram Reels, vidéos TikTok, et convertir en MP3
          </p>
          
          {/* Platform Status */}
          <div className="flex justify-center items-center gap-8 mb-12 flex-wrap text-sm">
            <div className="flex items-center gap-2">
              <span className="text-green-600">✓</span>
              <span className="text-muted-foreground">Instagram Reels</span>
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-green-600">✓</span>
              <span className="text-muted-foreground">TikTok Videos</span>
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-green-600">✓</span>
              <span className="text-muted-foreground">YouTube (amélioré)</span>
            </div>
          </div>

          {/* Features */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12 max-w-4xl mx-auto">
            <div className="flex items-center gap-3 p-4 rounded-lg bg-card/50 hover:bg-card transition-colors duration-300">
              <Zap className="w-8 h-8 text-primary" />
              <div className="text-left">
                <h3 className="font-semibold">Lightning Fast</h3>
                <p className="text-sm text-muted-foreground">Download in seconds</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 rounded-lg bg-card/50 hover:bg-card transition-colors duration-300">
              <Shield className="w-8 h-8 text-primary" />
              <div className="text-left">
                <h3 className="font-semibold">100% Secure</h3>
                <p className="text-sm text-muted-foreground">Safe and private</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 rounded-lg bg-card/50 hover:bg-card transition-colors duration-300">
              <Globe className="w-8 h-8 text-primary" />
              <div className="text-left">
                <h3 className="font-semibold">All Platforms</h3>
                <p className="text-sm text-muted-foreground">Universal support</p>
              </div>
            </div>
          </div>
        </div>

        {/* Download Form */}
        <div className="mb-16 animate-slide-up">
          <DownloadForm onDownload={handleDownload} />
        </div>

        {/* Recent Downloads */}
        <div className="max-w-2xl mx-auto mb-16 animate-fade-in">
          <RecentDownloads 
            downloads={downloads} 
            onClearHistory={handleClearHistory}
          />
        </div>

        {/* Why Choose Us Section */}
        <div className="mb-16 animate-fade-in">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Why Choose MediaSync?</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Experience the fastest, most reliable way to download your favorite content from any platform
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
            <div className="text-center p-6 rounded-xl bg-card/50 hover:bg-card transition-all duration-300 hover:shadow-lg">
              <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Zap className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-3">Ultra Fast Downloads</h3>
              <p className="text-muted-foreground">
                Download videos and audio in seconds with our optimized servers and lightning-fast processing
              </p>
            </div>

            <div className="text-center p-6 rounded-xl bg-card/50 hover:bg-card transition-all duration-300 hover:shadow-lg">
              <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Shield className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-3">100% Safe & Secure</h3>
              <p className="text-muted-foreground">
                Your privacy is our priority. No registration required, no data stored, completely anonymous
              </p>
            </div>

            <div className="text-center p-6 rounded-xl bg-card/50 hover:bg-card transition-all duration-300 hover:shadow-lg">
              <div className="w-16 h-16 bg-gradient-to-r from-purple-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Globe className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-3">Universal Platform Support</h3>
              <p className="text-muted-foreground">
                Works with YouTube, Instagram, TikTok, Facebook, Twitter and many more platforms
              </p>
            </div>

            <div className="text-center p-6 rounded-xl bg-card/50 hover:bg-card transition-all duration-300 hover:shadow-lg">
              <div className="w-16 h-16 bg-gradient-to-r from-orange-500 to-orange-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Star className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-3">High Quality Output</h3>
              <p className="text-muted-foreground">
                Download in multiple formats and resolutions, from 720p to 4K, MP3 to FLAC audio
              </p>
            </div>

            <div className="text-center p-6 rounded-xl bg-card/50 hover:bg-card transition-all duration-300 hover:shadow-lg">
              <div className="w-16 h-16 bg-gradient-to-r from-red-500 to-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-3">Trusted by Millions</h3>
              <p className="text-muted-foreground">
                Join over 10 million users worldwide who trust MediaSync for their download needs
              </p>
            </div>

            <div className="text-center p-6 rounded-xl bg-card/50 hover:bg-card transition-all duration-300 hover:shadow-lg">
              <div className="w-16 h-16 bg-gradient-to-r from-teal-500 to-teal-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-3">24/7 Availability</h3>
              <p className="text-muted-foreground">
                Our service is always online and ready to help you download content anytime, anywhere
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 mt-24">
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-gradient-to-r from-primary to-primary/60 rounded flex items-center justify-center">
                <Download className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-medium">MediaSync</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Universal media downloader - Fast, free, and secure
            </p>
          </div>
        </div>
      </footer>



    </div>
  );
};

export default Index;
