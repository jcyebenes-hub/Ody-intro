export interface CustomTvApp {
  id: string;
  name: string;
  category: 'deportes' | 'cine' | 'series' | 'tv' | 'anime' | 'streaming' | 'infantil' | 'musica' | 'tools' | 'otros';
  color: string;
  iconBg: string;
  tag?: string;
  tags?: string[]; // Multiple tags e.g. ["Deportes", "Fútbol", "4K", "Anime", "Películas", "Canales TV"]
  description: string;
  packageName?: string; // Android Package Name e.g. "ar.tvplayer.tv", "com.nst.iptvsmarterstvbox"
  appUrl?: string; // Direct Web URL or Deep link e.g. "https://..." or "intent://..."
  iconEmoji?: string;
  iconImageUrl?: string; // Custom uploaded image for the app icon (resized to square data URL)
  isInstalled?: boolean; // Whether the app is installed in the TV Box OS
  apkFileName?: string; // e.g. "ody_deportes_v2.apk"
  apkFileSize?: string; // e.g. "28.4 MB"
  version?: string; // e.g. "v3.2.0"
  apkDownloadUrl?: string; // Cloud / Mirror URL for direct downloading
  cloudSource?: string; // Name of cloud provider or source
}

export interface AppSettings {
  dogName: string;
  expiryDate: string; // ISO date string e.g. "2026-09-01"
  expiryTime: string; // "23:59"
  customImageUrl?: string | null;
  renewalPhone: string;
  renewalWhatsApp: string;
  bizumPhone: string;
  bizumConcept: string;
  bizumAmount: string;
  qrMode: 'bizum' | 'whatsapp';
  renewalMessage: string;
  renewalUrl: string;
  deviceLabel: string;
  adminPin: string;
  theme: 'cinematic-dark' | 'midnight-slate' | 'luxe-amber' | 'deep-emerald';
  animationEffect: 'kenburns' | 'float' | 'subtle';
  showClock: boolean;
  showSeconds: boolean;
  showCountdown: boolean;
  introDurationSeconds: number; // Duration of intro before launching TV menu when active (e.g. 5)
  enableIntroSound: boolean; // Play startup sound chime
  autoLaunchTvMenu: boolean; // Automatically switch to TV Box menu if active
  inactivityScreensaverMinutes: number; // Return to screensaver after inactivity (e.g. 3, 0 to disable)
  startViewPreference?: 'screensaver' | 'tv-menu' | 'remember'; // Which screen to show upon opening app
  installedApps: CustomTvApp[]; // Configurable TV Apps list
}

export interface ExpiryStatus {
  isExpired: boolean;
  totalSecondsRemaining: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  formattedExpiry: string;
}
