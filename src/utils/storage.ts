import { AppSettings, ExpiryStatus, CustomTvApp } from '../types';
import defaultOdyImage from '../assets/images/ody_face_drawing_1787645835704.jpg';

export const DEFAULT_ODY_IMAGE = defaultOdyImage;

export const DEFAULT_APPS: CustomTvApp[] = [];

export const DEFAULT_SETTINGS: AppSettings = {
  dogName: 'Ody',
  // Default to 30 days from now at 23:59
  expiryDate: (() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  })(),
  expiryTime: '23:59',
  customImageUrl: null,
  renewalPhone: '+34 674 38 16 16',
  renewalWhatsApp: '34674381616',
  bizumPhone: '+34674381616',
  bizumConcept: 'Renovacion TV Box Ody',
  bizumAmount: '',
  qrMode: 'bizum',
  renewalMessage: 'Hola, deseo renovar el servicio de mi TV Box Ody.',
  renewalUrl: 'https://wa.me/34674381616?text=Hola,%20deseo%20renovar%20el%20servicio%20de%20mi%20TV%20Box%20Ody.',
  deviceLabel: 'TV Box Salón',
  adminPin: '2456',
  theme: 'cinematic-dark',
  animationEffect: 'kenburns',
  showClock: true,
  showSeconds: true,
  showCountdown: true,
  introDurationSeconds: 5,
  enableIntroSound: true,
  autoLaunchTvMenu: true,
  inactivityScreensaverMinutes: 3,
  startViewPreference: 'remember',
  installedApps: [],
};

const STORAGE_KEY = 'ody_tvbox_settings_v1';
const LAST_VIEW_KEY = 'ody_last_active_view_v1';

export function loadLastActiveView(defaultPref: 'screensaver' | 'tv-menu' | 'remember' = 'remember'): 'screensaver' | 'tv-menu' {
  try {
    if (defaultPref === 'screensaver') return 'screensaver';
    if (defaultPref === 'tv-menu') return 'tv-menu';
    const saved = localStorage.getItem(LAST_VIEW_KEY);
    if (saved === 'tv-menu' || saved === 'screensaver') {
      return saved;
    }
    return 'tv-menu'; // Default to direct TV menu for fast launcher access
  } catch {
    return 'tv-menu';
  }
}

export function saveLastActiveView(view: 'screensaver' | 'tv-menu'): void {
  try {
    localStorage.setItem(LAST_VIEW_KEY, view);
  } catch {
    // Ignore storage issues
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    const settings: AppSettings = { ...DEFAULT_SETTINGS, ...parsed };
    // Automatically update default legacy PIN to the new 2456 PIN
    if (settings.adminPin === '1234') {
      settings.adminPin = '2456';
    }
    // Ensure installedApps only contains genuine user-uploaded apps
    if (!settings.installedApps || !Array.isArray(settings.installedApps)) {
      settings.installedApps = [];
    } else {
      const dummyAppIds = [
        'iptv-ody',
        'deportes-live',
        'cine-estrenos',
        'series-pro',
        'kodi',
        'youtube-tv',
        'spotify',
        'infantil-kids',
        'cloud-magis-tv',
        'cloud-tivimate',
        'cloud-smarttube',
        'cloud-deportes-4k',
        'cloud-kodi-omega',
        'cloud-stremio',
        'cloud-iptv-smarters',
        'cloud-downloader',
      ];
      settings.installedApps = settings.installedApps.filter(
        (app) => !dummyAppIds.includes(app.id)
      );
    }
    return settings;
  } catch (e) {
    console.error('Error loading settings from localStorage', e);
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Error saving settings to localStorage, attempting cleanup/compression fallback', e);
    try {
      // If storage quota exceeded, create a lightweight version
      const safeSettings: AppSettings = {
        ...settings,
        // Trim custom image if oversized
        customImageUrl: settings.customImageUrl && settings.customImageUrl.length > 500000 
          ? null 
          : settings.customImageUrl,
        installedApps: (settings.installedApps || []).map((app) => ({
          ...app,
          iconImageUrl: app.iconImageUrl && app.iconImageUrl.length > 100000 ? undefined : app.iconImageUrl,
        })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(safeSettings));
    } catch (fallbackErr) {
      console.error('Critical: localStorage fallback write failed', fallbackErr);
    }
  }
}

export function calculateExpiry(expiryDateStr: string, expiryTimeStr: string): ExpiryStatus {
  try {
    // Parse target date time
    const [year, month, day] = expiryDateStr.split('-').map(Number);
    const [hours, minutes] = (expiryTimeStr || '23:59').split(':').map(Number);
    
    const targetDate = new Date(year, month - 1, day, hours || 0, minutes || 0, 59, 999);
    const now = new Date();
    
    const diffMs = targetDate.getTime() - now.getTime();
    const isExpired = diffMs <= 0;
    
    const totalSecondsRemaining = Math.max(0, Math.floor(diffMs / 1000));
    
    const days = Math.floor(totalSecondsRemaining / 86400);
    const remainingHours = Math.floor((totalSecondsRemaining % 86400) / 3600);
    const remainingMinutes = Math.floor((totalSecondsRemaining % 3600) / 60);
    const remainingSeconds = totalSecondsRemaining % 60;
    
    // Format Spanish date
    const formattedExpiry = targetDate.toLocaleDateString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    
    return {
      isExpired,
      totalSecondsRemaining,
      days,
      hours: remainingHours,
      minutes: remainingMinutes,
      seconds: remainingSeconds,
      formattedExpiry: formattedExpiry.charAt(0).toUpperCase() + formattedExpiry.slice(1),
    };
  } catch (e) {
    return {
      isExpired: false,
      totalSecondsRemaining: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formattedExpiry: expiryDateStr,
    };
  }
}
