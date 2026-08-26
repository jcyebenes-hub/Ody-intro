import React, { useState, useEffect, useRef } from 'react';
import { 
  Tv, 
  Play, 
  Wifi, 
  Radio, 
  Sparkles, 
  Maximize2, 
  Minimize2, 
  X, 
  ExternalLink,
  Flame,
  Clapperboard,
  Tv2,
  Gamepad2,
  Settings,
  Plus,
  Download,
  CheckCircle2,
  HardDrive,
  Smartphone,
  Monitor,
  ChevronUp,
  ArrowUp,
  Cloud,
  QrCode,
  Search,
  Upload,
  Layers,
  Film,
  ShieldCheck,
  RotateCcw
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { QRCodeSVG } from 'qrcode.react';
import { AppSettings, ExpiryStatus, CustomTvApp } from '../types';
import { DEFAULT_ODY_IMAGE } from '../utils/storage';
import { ensureAbsoluteUrl, safeOpenExternalUrl } from '../utils/url';
import { useDeviceType } from '../utils/deviceDetector';
import { triggerNativeApkDownload, getApkFromVault, saveApkToVault } from '../utils/apkVault';
import { parseApkFileToApp } from '../utils/apkHelper';
import { fetchCloudApks, uploadApkToCloud, launchNativeAndroidApp, CloudApk } from '../utils/cloudSync';
import { CLOUD_REPOSITORY_APPS, CloudApkItem } from '../data/cloudApps';
import { AppExecutionModal } from './AppExecutionModal';
import { UploadToCloudModal } from './UploadToCloudModal';
import { AppPermissionModal } from './AppPermissionModal';
import { getExecutionPermissions } from '../utils/permissionHelper';

interface TvBoxMenuViewProps {
  settings: AppSettings;
  expiryStatus: ExpiryStatus;
  onUpdateSettings: (newSettings: AppSettings) => void;
  onOpenScreensaver: () => void;
  onOpenSettings: () => void;
  onOpenCloudStore?: () => void;
  isSettingsOpenGlobal?: boolean;
  onUploadApkDirectly?: (file: File) => void;
}

const TV_CHANNELS = [
  { id: 'ch1', name: 'La 1 UHD', number: '01', program: 'Telediario 1ª Edición', genre: 'Noticias / HD' },
  { id: 'ch2', name: 'Antena 3 4K', number: '02', program: 'La Ruleta de la Suerte', genre: 'Entretenimiento' },
  { id: 'ch3', name: 'Telecinco HD', number: '03', program: 'Supervivientes: Directo', genre: 'Reality' },
  { id: 'ch4', name: 'Cuatro HD', number: '04', program: 'Todo es Mentira', genre: 'Actualidad' },
  { id: 'ch5', name: 'La Sexta HD', number: '05', program: 'Al Rojo Vivo', genre: 'Debate' },
  { id: 'ch6', name: 'Movistar Deportes 1', number: '06', program: 'UEFA Champions League en Vivo', genre: 'Fútbol / 4K' },
  { id: 'ch7', name: 'Eurosport 1 4K', number: '07', program: 'Grand Slam de Tenis', genre: 'Deportes' },
  { id: 'ch8', name: 'Canal Hollywood HD', number: '08', program: 'Gladiator (Edición Remasterizada)', genre: 'Cine' },
];

export const TvBoxMenuView: React.FC<TvBoxMenuViewProps> = ({
  settings,
  expiryStatus,
  onUpdateSettings,
  onOpenScreensaver,
  onOpenSettings,
  isSettingsOpenGlobal = false,
  onUploadApkDirectly,
}) => {
  const [currentTime, setCurrentTime] = useState<string>('');
  const [currentDate, setCurrentDate] = useState<string>('');
  const [activeLaunchedApp, setActiveLaunchedApp] = useState<CustomTvApp | null>(null);
  const [activeChannel, setActiveChannel] = useState<typeof TV_CHANNELS[0] | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [qrModalApp, setQrModalApp] = useState<CloudApk | CloudApkItem | null>(null);
  const [cloudAppsList, setCloudAppsList] = useState<CloudApk[]>([]);
  const [cloudSearch, setCloudSearch] = useState('');
  const [cloudCategoryFilter, setCloudCategoryFilter] = useState('all');
  const [installingId, setInstallingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [deviceModeOverride, setDeviceModeOverride] = useState<'auto' | 'mobile' | 'tv'>('auto');
  const [isPermissionModalOpen, setIsPermissionModalOpen] = useState(false);
  const [pendingLaunchApp, setPendingLaunchApp] = useState<CustomTvApp | null>(null);
  const [permissionSource, setPermissionSource] = useState<'launch' | 'install' | 'manual'>('launch');

  const detectedDevice = useDeviceType();
  const isMobile = deviceModeOverride === 'auto' ? detectedDevice.isMobile : deviceModeOverride === 'mobile';

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const appsSectionRef = useRef<HTMLElement>(null);
  const cloudStoreSectionRef = useRef<HTMLElement>(null);
  const channelsSectionRef = useRef<HTMLElement>(null);
  const dropzoneInputRef = useRef<HTMLInputElement>(null);
  const inactivityTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Installed apps from settings
  const installedApps: CustomTvApp[] = (settings.installedApps || []).filter((a) => a.isInstalled !== false);

  // Time ticker
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
          second: settings.showSeconds ? '2-digit' : undefined,
        })
      );
      setCurrentDate(
        now.toLocaleDateString('es-ES', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [settings.showSeconds]);

  // Load cloud APKs from server backend
  const loadCloudApps = async () => {
    try {
      const serverApks = await fetchCloudApks();
      setCloudAppsList(serverApks || []);
    } catch {
      setCloudAppsList([]);
    }
  };

  useEffect(() => {
    loadCloudApps();
  }, []);

  // Inactivity auto-return to Ody screensaver
  const resetInactivity = () => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }
    if (activeLaunchedApp || activeChannel || isUploadModalOpen || qrModalApp || isSettingsOpenGlobal) {
      return;
    }
    const minutes = settings.inactivityScreensaverMinutes ?? 3;
    if (minutes > 0) {
      inactivityTimerRef.current = setTimeout(() => {
        onOpenScreensaver();
      }, minutes * 60 * 1000);
    }
  };

  useEffect(() => {
    resetInactivity();
    const handleActivity = () => resetInactivity();

    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('touchstart', handleActivity, { passive: true });
    window.addEventListener('scroll', handleActivity, { passive: true });

    return () => {
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('scroll', handleActivity);
    };
  }, [settings.inactivityScreensaverMinutes, activeLaunchedApp, activeChannel, isUploadModalOpen, qrModalApp, isSettingsOpenGlobal]);

  // Keyboard remote control shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'o' || e.key.toLowerCase() === 'b') {
        if (activeLaunchedApp || activeChannel || qrModalApp || isUploadModalOpen) {
          setActiveLaunchedApp(null);
          setActiveChannel(null);
          setQrModalApp(null);
          setIsUploadModalOpen(false);
        } else if (!isSettingsOpenGlobal) {
          onOpenScreensaver();
        }
      }
      if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeLaunchedApp, activeChannel, qrModalApp, isUploadModalOpen, isSettingsOpenGlobal, onOpenScreensaver]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Launch / Execute an installed application
  const handleLaunchApp = (app: CustomTvApp) => {
    const permissions = getExecutionPermissions();
    if (!permissions.granted) {
      setPendingLaunchApp(app);
      setPermissionSource('launch');
      setIsPermissionModalOpen(true);
      return;
    }
    setActiveLaunchedApp(app);
    // Triggers Android Intent or deep link
    launchNativeAndroidApp(app.packageName || '', app.appUrl);
  };

  const handlePermissionsGranted = () => {
    showToast('¡Permisos de ejecución concedidos!');
    if (pendingLaunchApp) {
      const target = pendingLaunchApp;
      setPendingLaunchApp(null);
      setActiveLaunchedApp(target);
      launchNativeAndroidApp(target.packageName || '', target.appUrl);
    }
  };

  // 1-Click Install from Cloud: downloads APK and registers as installed
  const handleInstallCloudApp = async (cloudApp: CloudApk | CloudApkItem) => {
    setInstallingId(cloudApp.id);
    try {
      // 1. Trigger the native APK download
      const downloadUrl = (cloudApp as any).cloudDownloadUrl || `/api/apks/${cloudApp.id}/download`;
      triggerNativeApkDownload(downloadUrl, cloudApp.apkFileName || `${cloudApp.name}.apk`);

      // 2. Build or update CustomTvApp
      const newInstalledApp: CustomTvApp = {
        id: cloudApp.id,
        name: cloudApp.name,
        category: cloudApp.category as any,
        color: cloudApp.color || 'from-amber-600 to-red-600',
        iconBg: cloudApp.iconBg || 'bg-amber-600',
        tag: 'INSTALADA',
        description: cloudApp.description,
        packageName: cloudApp.packageName,
        iconEmoji: cloudApp.iconEmoji,
        iconImageUrl: (cloudApp as any).iconImageUrl,
        isInstalled: true,
        apkFileName: cloudApp.apkFileName,
        apkFileSize: cloudApp.apkFileSize,
        version: cloudApp.version,
        apkDownloadUrl: downloadUrl,
        cloudSource: (cloudApp as any).sourceName || 'Nube Ody',
      };

      const existingIndex = (settings.installedApps || []).findIndex(
        (a) => a.id === cloudApp.id || a.packageName === cloudApp.packageName
      );

      let updatedApps = [...(settings.installedApps || [])];
      if (existingIndex >= 0) {
        updatedApps[existingIndex] = { ...updatedApps[existingIndex], isInstalled: true };
      } else {
        updatedApps = [newInstalledApp, ...updatedApps];
      }

      onUpdateSettings({
        ...settings,
        installedApps: updatedApps,
      });

      // Confetti celebration
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.8 },
        });
      } catch (e) {}

      showToast(`¡"${cloudApp.name}" instalada! Se ha iniciado la descarga del paquete APK.`);
    } catch (err: any) {
      console.error('Error installing cloud app:', err);
      showToast('Error al instalar la app desde la nube.');
    } finally {
      setInstallingId(null);
    }
  };

  // Process APK uploaded directly into cloud and local vault
  const handleDirectApkDrop = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.apk')) {
      showToast('El archivo debe ser un paquete .APK');
      return;
    }
    showToast(`Guardando "${file.name}" en la Nube Ody...`);
    try {
      const parsed = parseApkFileToApp(file);
      await saveApkToVault(parsed.id, file, file.name);

      try {
        await uploadApkToCloud(file, {
          name: parsed.name,
          category: parsed.category,
          description: parsed.description,
          packageName: parsed.packageName,
        });
      } catch (e) {
        console.warn('Cloud backend upload fallback to local vault:', e);
      }

      const newApp: CustomTvApp = {
        ...parsed,
        isInstalled: true,
        tag: 'INSTALADA',
      };

      const updatedApps = [newApp, ...(settings.installedApps || [])];
      onUpdateSettings({
        ...settings,
        installedApps: updatedApps,
      });

      await loadCloudApps();
      showToast(`¡"${newApp.name}" subida a la Nube y lista para ejecutar!`);
    } catch (err) {
      console.error('Error uploading APK:', err);
      showToast('Error al procesar el archivo APK.');
    }
  };

  // Filter Cloud Apps
  const filteredCloudApps = cloudAppsList.filter((app) => {
    const q = cloudSearch.toLowerCase().trim();
    const tagsJoined = Array.isArray(app.tags) ? app.tags.join(' ').toLowerCase() : '';
    const matchesSearch =
      !q ||
      app.name.toLowerCase().includes(q) ||
      app.description.toLowerCase().includes(q) ||
      (app.tag && app.tag.toLowerCase().includes(q)) ||
      tagsJoined.includes(q) ||
      app.category.toLowerCase().includes(q);

    const matchesCat = cloudCategoryFilter === 'all' || app.category === cloudCategoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div
      ref={scrollContainerRef}
      className="relative w-full min-h-screen bg-[#07090e] text-white flex flex-col overflow-y-auto overflow-x-hidden touch-pan-y"
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none opacity-30 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(220,38,38,0.4),rgba(245,158,11,0.15),transparent_70%)]" />

      {/* TOP CONSOLE HEADER */}
      <header className="relative z-20 px-4 sm:px-8 py-3 sm:py-4 flex items-center justify-between border-b border-white/10 bg-neutral-950/80 backdrop-blur-xl sticky top-0">
        {/* Left: Brand Logo + Subscription Status */}
        <div className="flex items-center gap-3 sm:gap-4">
          <div
            onClick={onOpenScreensaver}
            className="flex items-center gap-2 cursor-pointer group"
            title="Volver a la animación de Ody (Esc / O)"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center text-white font-black text-sm shadow-md group-hover:scale-105 transition-transform">
              ODY
            </div>
            <span className="font-black text-sm sm:text-base tracking-tight text-white hidden xs:inline">
              TV CONSOLE
            </span>
          </div>

          {/* Subscription Expiry Badge */}
          <div
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-900 border border-neutral-700/80 text-[11px] font-semibold text-neutral-300 hover:text-white cursor-pointer transition-colors"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="truncate max-w-[120px] sm:max-w-none">
              {expiryStatus.isExpired ? 'Suscripción Vencida' : `${expiryStatus.days}d restantes`}
            </span>
          </div>

          {/* Mode Switcher */}
          <button
            type="button"
            onClick={() => {
              if (deviceModeOverride === 'auto') setDeviceModeOverride(isMobile ? 'tv' : 'mobile');
              else if (deviceModeOverride === 'mobile') setDeviceModeOverride('tv');
              else setDeviceModeOverride('auto');
            }}
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-bold text-neutral-300 transition-all"
          >
            {isMobile ? <Smartphone className="w-3 h-3 text-blue-400" /> : <Monitor className="w-3 h-3 text-amber-400" />}
            <span>{isMobile ? 'Modo Móvil' : 'Modo TV'}</span>
          </button>

          {/* Permisos de Ejecución TV Button */}
          <button
            type="button"
            onClick={() => {
              setPermissionSource('manual');
              setIsPermissionModalOpen(true);
            }}
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold transition-all ${
              getExecutionPermissions().granted
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20 animate-pulse'
            }`}
            title="Gestionar permisos de ejecución nativa e instalación"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>{getExecutionPermissions().granted ? 'Permisos: Activos' : 'Activar Permisos'}</span>
          </button>
        </div>

        {/* Right: Quick Cloud Upload, Settings & Clock */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Subir APK a la Nube Button */}
          <button
            type="button"
            id="btn-main-upload-cloud"
            onClick={() => setIsUploadModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-extrabold text-xs shadow-lg shadow-cyan-950/40 active:scale-95 transition-all"
          >
            <Cloud className="w-4 h-4 text-white animate-pulse" />
            <span>Subir a la Nube</span>
          </button>

          {/* Quick Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-neutral-300 hover:text-white transition-colors"
            title="Ajustes y Configuración"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Fullscreen */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden sm:flex p-2 rounded-full bg-white/5 hover:bg-white/15 text-neutral-300 hover:text-white transition-colors"
            title="Pantalla Completa (F)"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Clock */}
          <div className="text-right pl-2 border-l border-white/10 hidden sm:block">
            <div className="font-mono text-xs font-bold text-amber-400">{currentTime}</div>
            <div className="text-[10px] text-neutral-400 uppercase">{currentDate}</div>
          </div>
        </div>
      </header>

      {/* MAIN CONSOLE BODY */}
      <main className="flex-1 px-4 sm:px-8 py-5 sm:py-7 space-y-8 max-w-7xl mx-auto w-full">
        
        {/* SECTION 1: MIS APLICACIONES INSTALADAS (Lanzador Directo) */}
        <section ref={appsSectionRef} className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
                <Gamepad2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-white tracking-tight flex items-center gap-2">
                  <span>Mis Aplicaciones Instaladas</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                    {installedApps.length} LISTAS
                  </span>
                </h2>
                <p className="text-xs text-neutral-400">
                  Toca cualquier app para ejecutarla directamente en tu {settings.deviceLabel}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => cloudStoreSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
            >
              <span>Instalar más apps</span>
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Installed Apps Grid */}
          {installedApps.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-5">
              {installedApps.map((app) => (
                <div
                  key={app.id}
                  onClick={() => handleLaunchApp(app)}
                  className="group relative p-3.5 sm:p-4 rounded-3xl bg-neutral-900/90 hover:bg-neutral-800/90 border border-white/10 hover:border-amber-400/80 shadow-xl hover:shadow-amber-950/40 transition-all duration-200 cursor-pointer flex flex-col items-center text-center space-y-3 active:scale-95"
                >
                  {/* Status Badge */}
                  <div className="absolute top-3 right-3 px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-[9px] font-extrabold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    <span>EJECUTAR</span>
                  </div>

                  {/* App Icon Large Glowing */}
                  <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl ${app.iconBg || 'bg-amber-600'} bg-gradient-to-br ${app.color || 'from-amber-600 to-red-600'} flex items-center justify-center text-white text-2xl sm:text-3xl shadow-lg group-hover:scale-110 group-hover:rotate-1 transition-transform overflow-hidden`}>
                    {app.iconImageUrl ? (
                      <img src={app.iconImageUrl} alt={app.name} className="w-full h-full object-cover rounded-2xl" />
                    ) : app.iconEmoji ? (
                      <span>{app.iconEmoji}</span>
                    ) : (
                      <Tv className="w-8 h-8" />
                    )}
                  </div>

                  {/* Title and Description */}
                  <div className="w-full">
                    <h3 className="font-extrabold text-xs sm:text-sm text-white group-hover:text-amber-300 truncate">
                      {app.name}
                    </h3>
                    <p className="text-[10px] sm:text-[11px] text-neutral-400 line-clamp-1 mt-0.5">
                      {app.description}
                    </p>
                  </div>

                  {/* Launch button */}
                  <div className="w-full py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-red-600 text-neutral-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-md group-hover:shadow-amber-500/30 transition-all">
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>ABRIR</span>
                  </div>
                </div>
              ))}

              {/* Add / Upload App Card in the same row */}
              <div
                onClick={() => setIsUploadModalOpen(true)}
                className="p-3.5 sm:p-4 rounded-3xl bg-neutral-950/60 hover:bg-neutral-900/60 border border-dashed border-cyan-500/40 hover:border-cyan-400 transition-all flex flex-col items-center justify-center text-center space-y-2.5 min-h-[160px] cursor-pointer group shadow-lg active:scale-95"
              >
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-400 group-hover:bg-cyan-500 group-hover:text-neutral-950 flex items-center justify-center shadow-md transition-all">
                  <Cloud className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-bold text-xs text-cyan-300 group-hover:text-white">
                    Subir a la Nube
                  </div>
                  <span className="text-[10px] text-neutral-400 block mt-0.5">
                    Guarda un nuevo .APK
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-3xl bg-neutral-950/80 border border-white/10 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 mx-auto flex items-center justify-center">
                <Gamepad2 className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-white">No tienes aplicaciones todavía</h3>
              <p className="text-xs text-neutral-400 max-w-md mx-auto">
                Sube tus archivos .APK usando el botón "Subir a la Nube" o arrastrándolos a la pantalla para tenerlos disponibles de inmediato.
              </p>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-extrabold text-xs shadow-lg shadow-cyan-950/40 active:scale-95 transition-all"
              >
                <Cloud className="w-4 h-4" />
                <span>Subir mi primer APK</span>
              </button>
            </div>
          )}
        </section>

        {/* SECTION 2: BÓVEDA & TIENDA CLOUD ODY (Catálogo para Instalar en 1 Clic) */}
        <section ref={cloudStoreSectionRef} className="space-y-4 pt-4 border-t border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-white tracking-tight flex items-center gap-2">
                  <span>Tienda & Bóveda en la Nube</span>
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold">
                    INSTALACIÓN DIRECTA
                  </span>
                </h2>
                <p className="text-xs text-neutral-400">
                  Descarga e instala aplicaciones optimizadas para TV Box y Móvil con 1 clic
                </p>
              </div>
            </div>

            {/* Cloud Search Input */}
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={cloudSearch}
                onChange={(e) => setCloudSearch(e.target.value)}
                placeholder="Buscar por nombre, etiqueta o temática..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-neutral-900 border border-white/10 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          {/* Cloud Categories Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {[
              { id: 'all', label: 'Todas las Apps', icon: '🌟' },
              { id: 'tv', label: 'Canales TV / IPTV', icon: '📺' },
              { id: 'deportes', label: 'Deportes', icon: '⚽' },
              { id: 'cine', label: 'Películas', icon: '🎬' },
              { id: 'series', label: 'Series', icon: '🍿' },
              { id: 'anime', label: 'Anime', icon: '⚡' },
              { id: 'streaming', label: 'Streaming', icon: '🌐' },
              { id: 'infantil', label: 'Infantil', icon: '🧸' },
              { id: 'musica', label: 'Música', icon: '🎵' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCloudCategoryFilter(cat.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  cloudCategoryFilter === cat.id
                    ? 'bg-cyan-500 text-neutral-950 shadow-md shadow-cyan-950/50 scale-105'
                    : 'bg-neutral-900/90 hover:bg-neutral-800 text-neutral-300 border border-white/5'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>

          {/* Cloud Apps Cards Grid */}
          {filteredCloudApps.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              {filteredCloudApps.map((cloudApp) => {
                const isAlreadyInstalled = installedApps.some(
                  (a) => a.id === cloudApp.id || a.packageName === cloudApp.packageName
                );
                const isInstallingThis = installingId === cloudApp.id;
                const appTags = (cloudApp as any).tags || (cloudApp.tag ? [cloudApp.tag] : []);

                return (
                  <div
                    key={cloudApp.id}
                    className="p-4 rounded-2xl bg-neutral-950/80 border border-white/10 hover:border-cyan-500/50 transition-all flex flex-col justify-between space-y-3 group"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl ${cloudApp.iconBg || 'bg-amber-600'} bg-gradient-to-br ${cloudApp.color || 'from-amber-600 to-red-600'} flex items-center justify-center text-white text-2xl shadow-md shrink-0 overflow-hidden`}>
                        {cloudApp.iconImageUrl ? (
                          <img src={cloudApp.iconImageUrl} alt={cloudApp.name} className="w-full h-full object-cover rounded-2xl" />
                        ) : (
                          <span>{cloudApp.iconEmoji || '📺'}</span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-extrabold text-sm text-white group-hover:text-cyan-300 truncate">
                            {cloudApp.name}
                          </h4>
                          <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-[10px] font-mono text-cyan-400 font-bold shrink-0">
                            {cloudApp.apkFileSize}
                          </span>
                        </div>

                        {/* Category & Tags Row */}
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-extrabold uppercase">
                            {cloudApp.tag || 'NUBE'}
                          </span>
                          {appTags.slice(0, 3).map((t: string) => (
                            <span key={t} className="px-1.5 py-0.5 rounded bg-white/5 text-neutral-300 text-[9px] font-semibold">
                              #{t}
                            </span>
                          ))}
                        </div>

                        <p className="text-xs text-neutral-400 line-clamp-2 mt-1.5 leading-snug">
                          {cloudApp.description}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5 text-[10px] text-neutral-400">
                          <span className="text-cyan-400 font-semibold">{cloudApp.sourceName || 'Ody Cloud'}</span>
                          <span>•</span>
                          <span>{cloudApp.version}</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions: Direct Install & QR */}
                    <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                      <button
                        type="button"
                        onClick={() => setQrModalApp(cloudApp)}
                        className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white transition-colors"
                        title="Ver código QR para TV Box"
                      >
                        <QrCode className="w-4 h-4" />
                      </button>

                      {isAlreadyInstalled ? (
                        <button
                          type="button"
                          onClick={() => {
                            const target = installedApps.find(
                              (a) => a.id === cloudApp.id || a.packageName === cloudApp.packageName
                            );
                            if (target) handleLaunchApp(target);
                          }}
                          className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 font-bold text-xs transition-colors"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Ejecutar Ahora</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleInstallCloudApp(cloudApp)}
                          disabled={isInstallingThis}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-extrabold text-xs shadow-md shadow-cyan-950/40 active:scale-95 transition-all disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{isInstallingThis ? 'Instalando...' : 'Instalar en 1 Clic'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 rounded-3xl bg-neutral-950/80 border border-white/10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-400 mx-auto flex items-center justify-center">
                <Cloud className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-white">Bóveda Cloud Vacía</h3>
              <p className="text-xs text-neutral-400 max-w-md mx-auto">
                Los paquetes .APK que subas a la nube aparecerán aquí para instalarlos y ejecutarlos en tu TV Box o móvil.
              </p>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-neutral-950 font-extrabold text-xs shadow-md active:scale-95 transition-all"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Subir APK a la Nube</span>
              </button>
            </div>
          )}
        </section>

        {/* SECTION 3: DROPZONE DIRECTO PARA SUBIR APK A LA NUBE */}
        <section className="p-6 rounded-3xl bg-gradient-to-br from-neutral-950 via-neutral-900 to-neutral-950 border border-dashed border-cyan-500/40 hover:border-cyan-400 transition-all text-center space-y-3">
          <input
            ref={dropzoneInputRef}
            type="file"
            accept=".apk,application/vnd.android.package-archive"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleDirectApkDrop(file);
              e.target.value = '';
            }}
          />

          <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-400 mx-auto flex items-center justify-center">
            <Upload className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-white">
              ¿Tienes un archivo .APK en tu teléfono o PC?
            </h3>
            <p className="text-xs text-neutral-400 max-w-md mx-auto">
              Súbelo a la nube para que esté inmediatamente disponible para instalar y ejecutar en tu TV Box.
            </p>
          </div>

          <button
            type="button"
            onClick={() => dropzoneInputRef.current?.click()}
            className="px-6 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-neutral-950 font-extrabold text-xs shadow-lg active:scale-95 transition-all"
          >
            Seleccionar Archivo .APK
          </button>
        </section>

        {/* SECTION 4: CANALES EN DIRECTO */}
        <section ref={channelsSectionRef} className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
              <Radio className="w-4 h-4 text-red-500" />
              <span>Canales de TV en Directo</span>
            </h3>
            <span className="text-xs text-neutral-400">8 canales HD</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {TV_CHANNELS.map((ch) => (
              <div
                key={ch.id}
                onClick={() => setActiveChannel(ch)}
                className="p-3 rounded-2xl bg-neutral-950 border border-white/10 hover:border-red-500/50 transition-all cursor-pointer space-y-1.5 group"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-red-400">{ch.number}</span>
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                </div>
                <div className="font-bold text-xs text-white group-hover:text-red-300 truncate">
                  {ch.name}
                </div>
                <div className="text-[10px] text-neutral-400 truncate">
                  {ch.program}
                </div>
              </div>
            ))}
          </div>
        </section>

      </main>

      {/* FLOATING TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 border border-cyan-500/50 text-cyan-300 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-cyan-400 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* UPLOAD TO CLOUD MODAL */}
      <UploadToCloudModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onApkUploaded={async (newApp) => {
          const updated = [newApp, ...(settings.installedApps || [])];
          onUpdateSettings({
            ...settings,
            installedApps: updated,
          });
          await loadCloudApps();
          showToast(`¡"${newApp.name}" guardada en la Nube y lista para ejecutar!`);
        }}
      />

      {/* APP EXECUTION MODAL (Real Native Android Intent Launcher) */}
      {activeLaunchedApp && (
        <AppExecutionModal
          app={activeLaunchedApp}
          onClose={() => setActiveLaunchedApp(null)}
          onRequestPermissions={() => {
            setPendingLaunchApp(activeLaunchedApp);
            setPermissionSource('launch');
            setIsPermissionModalOpen(true);
          }}
          deviceLabel={settings.deviceLabel}
        />
      )}

      {/* APP PERMISSION AUTHORIZATION MODAL */}
      <AppPermissionModal
        isOpen={isPermissionModalOpen}
        onClose={() => {
          setIsPermissionModalOpen(false);
          setPendingLaunchApp(null);
        }}
        onPermissionsGranted={handlePermissionsGranted}
        pendingAppName={pendingLaunchApp?.name}
        sourceContext={permissionSource}
      />

      {/* QR CODE MODAL FOR TV SCANNING */}
      {qrModalApp && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-sm bg-neutral-900 border border-neutral-700 rounded-3xl p-6 shadow-2xl space-y-4 text-center relative">
            <button
              type="button"
              onClick={() => setQrModalApp(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-base font-extrabold text-white">
              Escanear para Descargar en TV Box
            </h3>
            <p className="text-xs text-neutral-400">
              Apunta la cámara de tu móvil o el lector de tu TV Box para descargar <strong>{qrModalApp.name}</strong>
            </p>

            <div className="bg-white p-4 rounded-2xl inline-block mx-auto shadow-xl">
              <QRCodeSVG
                value={(qrModalApp as any).cloudDownloadUrl || `${window.location.origin}/api/apks/${qrModalApp.id}/download`}
                size={180}
                level="M"
              />
            </div>

            <div className="text-[11px] text-cyan-400 font-mono">
              {qrModalApp.apkFileName || `${qrModalApp.name}.apk`}
            </div>
          </div>
        </div>
      )}

      {/* CHANNEL LIVE PLAYER MODAL */}
      {activeChannel && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between p-4 sm:p-8 animate-fadeIn">
          <div className="flex items-center justify-between bg-black/60 backdrop-blur-md p-4 rounded-2xl border border-white/10">
            <div className="flex items-center gap-3">
              <span className="font-mono text-sm font-bold text-red-500">{activeChannel.number}</span>
              <div>
                <h4 className="font-bold text-white text-sm">{activeChannel.name}</h4>
                <p className="text-xs text-neutral-400">{activeChannel.program}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveChannel(null)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 flex items-center justify-center text-center space-y-2">
            <div className="p-6 rounded-3xl bg-neutral-950/80 border border-white/10 space-y-3">
              <Radio className="w-10 h-10 text-red-500 mx-auto animate-pulse" />
              <div className="text-white font-bold text-sm">Reproduciendo Señal en Directo HD</div>
              <div className="text-neutral-400 text-xs">{activeChannel.program} ({activeChannel.genre})</div>
            </div>
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setActiveChannel(null)}
              className="px-6 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
            >
              Cerrar Reproductor
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
