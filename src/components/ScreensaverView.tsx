import React, { useState, useEffect, useRef } from 'react';
import {
  Maximize2,
  Minimize2,
  Settings as SettingsIcon,
  RefreshCw,
  Clock,
  Calendar,
  AlertOctagon,
  CheckCircle,
  Sparkles,
  Info,
  Tv,
  Play,
  ArrowRight,
} from 'lucide-react';
import { AppSettings, ExpiryStatus } from '../types';
import { DEFAULT_ODY_IMAGE, calculateExpiry } from '../utils/storage';
import { introAudio } from '../utils/audio';
import { RenewalModal } from './RenewalModal';

interface ScreensaverViewProps {
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => void;
  onEnterTvMenu?: () => void;
  onOpenSettings?: () => void;
  isSettingsOpenGlobal?: boolean;
}

export const ScreensaverView: React.FC<ScreensaverViewProps> = ({
  settings,
  onUpdateSettings,
  onEnterTvMenu,
  onOpenSettings,
  isSettingsOpenGlobal = false,
}) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [expiryStatus, setExpiryStatus] = useState<ExpiryStatus>(() =>
    calculateExpiry(settings.expiryDate, settings.expiryTime)
  );
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isRenewalOpen, setIsRenewalOpen] = useState(false);

  // Intro countdown timer to auto-transition to TV Menu
  const [introSecondsLeft, setIntroSecondsLeft] = useState<number>(() =>
    settings.introDurationSeconds || 5
  );
  
  const hideTimeoutRef = useRef<number | null>(null);
  const soundPlayedRef = useRef(false);

  // Sync countdown when introDurationSeconds setting changes
  useEffect(() => {
    setIntroSecondsLeft(settings.introDurationSeconds || 5);
  }, [settings.introDurationSeconds]);

  // Play startup sound chime on initial mount if enabled
  useEffect(() => {
    if (settings.enableIntroSound && !soundPlayedRef.current) {
      soundPlayedRef.current = true;
      // Slight delay for smooth browser audio context initialization
      const timer = setTimeout(() => {
        introAudio.playIntroChime(0.65);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [settings.enableIntroSound]);

  // Handle countdown tick
  useEffect(() => {
    if (expiryStatus.isExpired || !settings.autoLaunchTvMenu || isRenewalOpen || isSettingsOpenGlobal) {
      return;
    }

    if (introSecondsLeft <= 0) {
      // Trigger navigation cleanly outside render cycle
      const timeout = setTimeout(() => {
        onEnterTvMenu?.();
      }, 0);
      return () => clearTimeout(timeout);
    }

    const timer = setInterval(() => {
      setIntroSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [expiryStatus.isExpired, settings.autoLaunchTvMenu, isRenewalOpen, isSettingsOpenGlobal, introSecondsLeft, onEnterTvMenu]);

  // Real-time clock and expiry recalculation
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);
      setExpiryStatus(calculateExpiry(settings.expiryDate, settings.expiryTime));
    }, 1000);

    return () => clearInterval(timer);
  }, [settings.expiryDate, settings.expiryTime]);

  // Auto-hide controls bar on idle
  const handleUserActivity = () => {
    setShowControls(true);
    if (hideTimeoutRef.current) {
      window.clearTimeout(hideTimeoutRef.current);
    }
    // Only auto-hide if neither modal is open
    if (!isRenewalOpen && !isSettingsOpenGlobal) {
      hideTimeoutRef.current = window.setTimeout(() => {
        setShowControls(false);
      }, 4500);
    }
  };

  useEffect(() => {
    window.addEventListener('mousemove', handleUserActivity);
    window.addEventListener('keydown', handleUserActivity);
    window.addEventListener('touchstart', handleUserActivity);

    // Initial timeout
    handleUserActivity();

    return () => {
      window.removeEventListener('mousemove', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
      window.removeEventListener('touchstart', handleUserActivity);
      if (hideTimeoutRef.current) window.clearTimeout(hideTimeoutRef.current);
    };
  }, [isRenewalOpen, isSettingsOpenGlobal]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Keyboard navigation for TV Box Remotes (D-Pad, Enter, Menu, Esc, F)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // If modal open, Escape closes it
      if (e.key === 'Escape') {
        if (isRenewalOpen) setIsRenewalOpen(false);
        return;
      }

      // 'f' or 'F' toggles fullscreen
      if ((e.key === 'f' || e.key === 'F') && !isRenewalOpen && !isSettingsOpenGlobal) {
        toggleFullscreen();
      }

      // 's' or 'S' or 'm' or 'M' or 'c' or 'C' or 'p' or 'P' opens settings
      if ((e.key === 's' || e.key === 'S' || e.key === 'm' || e.key === 'M' || e.key === 'c' || e.key === 'C' || e.key === 'p' || e.key === 'P') && !isRenewalOpen && !isSettingsOpenGlobal) {
        onOpenSettings?.();
      }

      // 'r' or 'R' opens renewal
      if ((e.key === 'r' || e.key === 'R') && !isRenewalOpen && !isSettingsOpenGlobal) {
        setIsRenewalOpen(true);
      }

      // 'Enter' or 'Space' behavior:
      // If expired -> open renewal modal
      // If active -> instantly enter TV Menu!
      if ((e.key === 'Enter' || e.key === ' ') && !isRenewalOpen && !isSettingsOpenGlobal) {
        if (expiryStatus.isExpired) {
          setIsRenewalOpen(true);
        } else if (onEnterTvMenu) {
          onEnterTvMenu();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRenewalOpen, isSettingsOpenGlobal, expiryStatus.isExpired, onEnterTvMenu, onOpenSettings]);

  const toggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    } catch (e) {
      console.warn('Fullscreen not supported or blocked in iframe', e);
    }
  };

  const handleExtendDays = (days: number) => {
    const d = new Date();
    // If not expired, add to current expiry; if expired, add to today
    const currentExpiry = new Date(settings.expiryDate);
    const baseDate = expiryStatus.isExpired || isNaN(currentExpiry.getTime()) ? d : currentExpiry;
    baseDate.setDate(baseDate.getDate() + days);
    
    const newDateStr = baseDate.toISOString().split('T')[0];
    const newSettings: AppSettings = {
      ...settings,
      expiryDate: newDateStr,
    };
    onUpdateSettings(newSettings);
    setExpiryStatus(calculateExpiry(newSettings.expiryDate, newSettings.expiryTime));
  };

  // Background Theme styles
  const getThemeClass = () => {
    switch (settings.theme) {
      case 'midnight-slate':
        return 'from-slate-950 via-slate-900 to-slate-950 text-slate-100';
      case 'luxe-amber':
        return 'from-stone-950 via-amber-950/40 to-stone-950 text-amber-50';
      case 'deep-emerald':
        return 'from-zinc-950 via-emerald-950/30 to-zinc-950 text-emerald-50';
      case 'cinematic-dark':
      default:
        return 'from-black via-neutral-950 to-neutral-900 text-neutral-100';
    }
  };

  const formattedCurrentTime = currentTime.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: settings.showSeconds ? '2-digit' : undefined,
  });

  const formattedCurrentDate = currentTime.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const dogImageSrc = settings.customImageUrl || DEFAULT_ODY_IMAGE;

  return (
    <div
      id="tv-screensaver-container"
      className={`relative w-screen h-screen overflow-hidden flex flex-col justify-between bg-gradient-to-b ${getThemeClass()} select-none font-sans`}
      onClick={handleUserActivity}
    >
      {/* Ambient background glows for TV cinematic experience */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] sm:w-[750px] h-[550px] sm:h-[750px] bg-amber-500/10 rounded-full blur-[140px] pointer-events-none animate-ambient-glow" />
      {expiryStatus.isExpired && (
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-rose-600/20 rounded-full blur-[120px] pointer-events-none animate-pulse" />
      )}

      {/* TOP HEADER BAR (Clock, Date & Status) */}
      <header className="relative z-10 w-full px-6 sm:px-12 pt-6 sm:pt-8 flex items-start justify-between">
        {/* Device & Status indicator (SECRET HOTSPOT 1: Click to open PIN/Settings) */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            id="secret-hotspot-status"
            onClick={() => onOpenSettings?.()}
            className="group flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/10 shadow-lg text-xs tracking-wide cursor-default hover:border-white/20 transition-all focus:outline-none"
            title=""
          >
            <span className={`w-2.5 h-2.5 rounded-full ${expiryStatus.isExpired ? 'bg-rose-500 animate-ping' : 'bg-emerald-400'}`} />
            <span className="font-semibold uppercase tracking-wider text-neutral-300">
              {settings.deviceLabel}
            </span>
            <span className="text-neutral-500">•</span>
            <span className={expiryStatus.isExpired ? 'text-rose-400 font-bold' : 'text-emerald-400 font-medium'}>
              {expiryStatus.isExpired ? 'CADUCADO' : 'ACTIVO'}
            </span>
          </button>
        </div>

        {/* Real-time Big Digital Clock (SECRET HOTSPOT 2: Click clock to open PIN/Settings) */}
        {settings.showClock && (
          <div
            id="clock-display-header"
            onClick={() => onOpenSettings?.()}
            className="text-right flex flex-col items-end cursor-default select-none group"
          >
            <div className="font-mono text-3xl sm:text-5xl font-bold tracking-tight text-white/95 drop-shadow-md group-hover:text-amber-100/95 transition-colors">
              {formattedCurrentTime}
            </div>
            <div className="text-xs sm:text-sm text-neutral-400 font-medium capitalize mt-0.5">
              {formattedCurrentDate}
            </div>
          </div>
        )}
      </header>

      {/* CENTER PIECE: ODY & FRENCH BULLDOG IMAGE & EXPIRY BANNER */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-8 max-w-5xl mx-auto w-full my-auto">
        {/* Title "Ody" with Spanish Flag Colors (SECRET HOTSPOT 3: Click title to open PIN/Settings) */}
        <div className="text-center mb-4 sm:mb-6 flex flex-col items-center">
          <h1
            id="ody-title-main"
            onClick={() => onOpenSettings?.()}
            className="text-6xl sm:text-8xl md:text-9xl font-black tracking-tight text-spain-flag uppercase leading-none select-none transition-transform hover:scale-105 duration-300 cursor-default"
            style={{
              letterSpacing: '0.04em',
            }}
          >
            {settings.dogName}
          </h1>
        </div>

        {/* French Bulldog Photo with Ambient Card Frame (SECRET HOTSPOT 4: Click photo to open PIN/Settings) */}
        <div
          id="secret-hotspot-image"
          onClick={() => onOpenSettings?.()}
          className="relative group mb-6 sm:mb-8 cursor-default"
        >
          <div
            className={`relative w-52 h-52 sm:w-72 sm:h-72 md:w-80 md:h-80 rounded-3xl overflow-hidden shadow-2xl border-4 transition-all duration-700 ${
              expiryStatus.isExpired
                ? 'border-rose-500/80 shadow-rose-950/60 ring-4 ring-rose-500/20'
                : 'border-amber-400/40 shadow-black/80 ring-2 ring-white/10'
            } ${
              settings.animationEffect === 'kenburns'
                ? 'animate-kenburns'
                : settings.animationEffect === 'float'
                ? 'animate-float-slow'
                : ''
            }`}
          >
            <img
              src={dogImageSrc}
              alt="Ody - Bulldog Francés blanco con manchas negras"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none" />
          </div>

          {/* Glowing Badge below Image */}
          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap">
            <span className="px-4 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-black/80 border border-white/20 text-neutral-200 backdrop-blur-md shadow-lg">
              🐾 {settings.dogName}
            </span>
          </div>
        </div>

        {/* EXPIRATION / STATUS SECTION */}
        <div className="w-full max-w-xl flex flex-col items-center text-center">
          {expiryStatus.isExpired ? (
            /* EXPIRED STATE (CADUCADO + BOTÓN DE RENOVACIÓN) */
            <div
              id="caducado-banner"
              className="w-full bg-gradient-to-r from-rose-950/90 via-red-900/90 to-rose-950/90 border-2 border-rose-500 rounded-2xl p-5 sm:p-6 shadow-2xl animate-pulse-glow backdrop-blur-md flex flex-col items-center gap-4"
            >
              <div className="flex items-center gap-2 text-rose-300 font-extrabold text-2xl sm:text-3xl tracking-wide uppercase">
                <AlertOctagon className="w-8 h-8 text-rose-400 animate-bounce" />
                <span>¡CADUCADO!</span>
              </div>

              <p className="text-sm sm:text-base text-rose-100/90 font-medium max-w-md">
                El periodo de vigencia finalizó el{' '}
                <span className="font-bold underline decoration-rose-400 text-white">
                  {expiryStatus.formattedExpiry}
                </span>. Para continuar disfrutando del servicio, realiza la renovación.
              </p>

              {/* MANDATORY: BOTÓN DE RENOVACIÓN */}
              <button
                id="btn-renovacion-principal"
                onClick={() => setIsRenewalOpen(true)}
                autoFocus
                className="group relative inline-flex items-center justify-center gap-3 px-8 sm:px-12 py-4 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-neutral-950 font-extrabold text-lg sm:text-xl rounded-2xl shadow-[0_0_35px_rgba(245,158,11,0.6)] transform hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-4 focus:ring-amber-300"
              >
                <RefreshCw className="w-6 h-6 animate-spin group-hover:rotate-180 transition-transform text-neutral-950" />
                <span className="tracking-wide uppercase">Botón de Renovación</span>
              </button>

              <span className="text-xs text-rose-300/80 font-medium">
                Pulsa Enter en tu mando a distancia o toca para ver el código QR y contactos
              </span>
            </div>
          ) : (
            /* ACTIVE STATE WITH EXPIRY DATE & INTRO COUNTDOWN TO TV MENU */
            <div className="w-full flex flex-col items-center gap-3">
              <div
                id="active-expiry-card"
                className="w-full max-w-lg bg-black/60 border border-neutral-700/60 backdrop-blur-md rounded-2xl px-6 py-4 shadow-xl flex flex-col items-center gap-2"
              >
                <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-emerald-400 font-bold">
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  <span>Servicio Activo</span>
                </div>

                <div className="text-sm sm:text-base text-neutral-200 font-medium flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    Fecha de caducidad:{' '}
                    <strong className="text-amber-300 font-bold">
                      {expiryStatus.formattedExpiry}
                    </strong>{' '}
                    ({settings.expiryTime} h)
                  </span>
                </div>

                {settings.showCountdown && (
                  <div className="flex items-center gap-2 text-xs text-neutral-400 mt-0.5">
                    <span className="px-2.5 py-0.5 rounded-md bg-neutral-800 border border-neutral-700 font-mono text-neutral-300 font-bold">
                      {expiryStatus.days}d {expiryStatus.hours}h {expiryStatus.minutes}m restantes
                    </span>
                  </div>
                )}
              </div>

              {/* TV BOX MENU AUTO-LAUNCH COUNTDOWN BAR */}
              {settings.autoLaunchTvMenu && onEnterTvMenu && (
                <div className="w-full max-w-lg flex flex-col items-center gap-2">
                  <button
                    type="button"
                    id="btn-enter-tvmenu-now"
                    onClick={onEnterTvMenu}
                    className="group w-full flex items-center justify-between px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500/20 via-neutral-900/90 to-amber-500/20 hover:from-amber-500 hover:to-amber-400 hover:text-neutral-950 border border-amber-400/40 text-amber-300 transition-all duration-300 shadow-lg cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-300"
                  >
                    <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
                      <Tv className="w-4 h-4 text-amber-400 group-hover:text-neutral-950" />
                      <span>
                        Iniciando Menú TV Box en{' '}
                        <strong className="font-mono text-white group-hover:text-neutral-950 font-black text-sm sm:text-base">
                          {introSecondsLeft}s
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider group-hover:text-neutral-950">
                      <span>Entrar</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </button>

                  {/* Visual Progress Bar */}
                  <div className="w-full h-1.5 bg-neutral-800 rounded-full overflow-hidden border border-neutral-700/50">
                    <div
                      className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400 transition-all duration-1000 ease-linear rounded-full"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            0,
                            ((settings.introDurationSeconds - introSecondsLeft) /
                              (settings.introDurationSeconds || 5)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* BOTTOM FLOATING CONTROLS BAR (Auto-hides after inactivity for clean TV screensaver) */}
      <footer
        className={`relative z-20 w-full px-6 sm:px-12 pb-6 sm:pb-8 flex items-center justify-between transition-opacity duration-500 ${
          showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Remote Control Hints (Discreet, without exposing admin/settings) */}
        <div className="hidden sm:flex items-center gap-3 text-xs text-neutral-400 font-medium bg-black/40 px-4 py-2 rounded-xl backdrop-blur-md border border-white/5">
          <Tv className="w-4 h-4 text-amber-400" />
          <span>Mando:</span>
          <kbd className="px-2 py-0.5 bg-neutral-800 text-neutral-200 rounded font-mono text-[11px] border border-neutral-700">
            {expiryStatus.isExpired ? 'Enter / OK: Renovar' : 'R: Renovar'}
          </kbd>
          <kbd className="px-2 py-0.5 bg-neutral-800 text-neutral-200 rounded font-mono text-[11px] border border-neutral-700">
            F: Pantalla Completa
          </kbd>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 ml-auto">
          {/* Quick Renewal button if not expired */}
          {!expiryStatus.isExpired && (
            <button
              id="btn-quick-renewal"
              onClick={() => setIsRenewalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-neutral-800/80 hover:bg-neutral-700/80 border border-neutral-700 text-neutral-200 text-xs font-semibold rounded-xl backdrop-blur-md transition-all shadow-md focus:outline-none focus:ring-2 focus:ring-amber-400"
              title="Información de Renovación"
            >
              <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
              <span>Renovación</span>
            </button>
          )}

          {/* Fullscreen Toggle */}
          <button
            id="btn-toggle-fullscreen"
            onClick={toggleFullscreen}
            className="p-2.5 bg-neutral-800/80 hover:bg-neutral-700 border border-neutral-700 text-neutral-300 hover:text-white rounded-xl backdrop-blur-md transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400"
            title="Pantalla Completa (F)"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Secret Invisible Corner Hotspot (Only owner knows where to click) */}
          <button
            type="button"
            id="secret-hotspot-corner"
            onClick={() => onOpenSettings?.()}
            className="w-4 h-4 opacity-0 cursor-default focus:outline-none"
            aria-hidden="true"
            tabIndex={-1}
            title=""
          />
        </div>
      </footer>

      {/* MODALS */}
      <RenewalModal
        isOpen={isRenewalOpen}
        onClose={() => setIsRenewalOpen(false)}
        settings={settings}
        expiryStatus={expiryStatus}
        onExtendDays={handleExtendDays}
      />
    </div>
  );
};
