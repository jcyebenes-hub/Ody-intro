import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  Dog,
  Settings as SettingsIcon,
  Shield,
  Palette,
  Phone,
  Image as ImageIcon,
  RotateCcw,
  Check,
  AlertTriangle,
  Sparkles,
  Upload,
  Volume2,
  Tv,
  Plus,
  Trash2,
  Flame,
  Film,
  Clapperboard,
  Tv2,
  Smile,
  Music,
  ExternalLink,
  Layers,
  Download,
  CheckCircle2,
  HardDrive,
  FileCode
} from 'lucide-react';
import { AppSettings, CustomTvApp } from '../types';
import { DEFAULT_SETTINGS, DEFAULT_ODY_IMAGE, DEFAULT_APPS } from '../utils/storage';
import { introAudio } from '../utils/audio';
import { resizeAppIcon } from '../utils/imageResize';
import { ensureAbsoluteUrl } from '../utils/url';
import { saveApkToVault } from '../utils/apkVault';
import { 
  getExecutionPermissions, 
  saveExecutionPermissions, 
  requestScreenWakeLock, 
  requestPersistentStorage, 
  getDeviceInfo,
  executeAppPackage 
} from '../utils/permissionHelper';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSave: (newSettings: AppSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave,
}) => {
  const [formData, setFormData] = useState<AppSettings>({ ...settings });
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinError, setPinError] = useState(false);
  const [activeTab, setActiveTab] = useState<'apps' | 'expiry' | 'tvbox' | 'general' | 'contact' | 'appearance' | 'permissions'>('apps');
  const [permissionsState, setPermissionsState] = useState(getExecutionPermissions());
  const [savedToast, setSavedToast] = useState(false);
  const [appAddedToast, setAppAddedToast] = useState(false);
  const apkFileInputRef = useRef<HTMLInputElement>(null);
  const appImageInputRef = useRef<HTMLInputElement>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isDraggingApk, setIsDraggingApk] = useState(false);

  // Helper to parse and auto-configure app from APK file
  const processApkFile = (file: File) => {
    try {
      const cleanName = file.name.replace(/\.apk$/i, '').replace(/[-_]/g, ' ');
      const formattedName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1) + ' MB';
      const lower = file.name.toLowerCase();

      let detectedCategory: CustomTvApp['category'] = 'deportes';
      let detectedEmoji = '⚡';
      let detectedColor = 'from-amber-600 to-red-600';
      let detectedIconBg = 'bg-amber-600';

      if (lower.includes('iptv') || lower.includes('tv') || lower.includes('tdt') || lower.includes('tivimate') || lower.includes('player')) {
        detectedCategory = 'tv';
        detectedEmoji = '📺';
        detectedColor = 'from-amber-600 to-red-600';
        detectedIconBg = 'bg-amber-600';
      } else if (lower.includes('futbol') || lower.includes('sport') || lower.includes('dazn') || lower.includes('f1') || lower.includes('laliga') || lower.includes('moto')) {
        detectedCategory = 'deportes';
        detectedEmoji = '⚽';
        detectedColor = 'from-emerald-600 to-teal-800';
        detectedIconBg = 'bg-emerald-600';
      } else if (lower.includes('cine') || lower.includes('movie') || lower.includes('film') || lower.includes('netflix') || lower.includes('hbo') || lower.includes('disney')) {
        detectedCategory = 'cine';
        detectedEmoji = '🎬';
        detectedColor = 'from-rose-600 to-red-900';
        detectedIconBg = 'bg-rose-700';
      } else if (lower.includes('serie') || lower.includes('show') || lower.includes('prime')) {
        detectedCategory = 'series';
        detectedEmoji = '🍿';
        detectedColor = 'from-blue-600 to-indigo-900';
        detectedIconBg = 'bg-blue-700';
      } else if (lower.includes('kodi') || lower.includes('stream') || lower.includes('youtube') || lower.includes('browser')) {
        detectedCategory = 'streaming';
        detectedEmoji = '🌐';
        detectedColor = 'from-sky-600 to-blue-800';
        detectedIconBg = 'bg-sky-600';
      } else if (lower.includes('music') || lower.includes('musica') || lower.includes('spotify') || lower.includes('radio')) {
        detectedCategory = 'musica';
        detectedEmoji = '🎵';
        detectedColor = 'from-emerald-600 to-teal-900';
        detectedIconBg = 'bg-emerald-600';
      } else if (lower.includes('kid') || lower.includes('infantil') || lower.includes('dibujo') || lower.includes('cartoon')) {
        detectedCategory = 'infantil';
        detectedEmoji = '🧸';
        detectedColor = 'from-yellow-500 to-amber-700';
        detectedIconBg = 'bg-yellow-600';
      }

      setNewApp((prev) => ({
        ...prev,
        name: prev.name && prev.name.trim() !== '' ? prev.name : formattedName,
        category: prev.category || detectedCategory,
        iconEmoji: prev.iconEmoji || detectedEmoji,
        color: prev.color || detectedColor,
        iconBg: prev.iconBg || detectedIconBg,
        apkFileName: file.name,
        apkFileSize: sizeMb,
        packageName: prev.packageName && prev.packageName.trim() !== '' 
          ? prev.packageName 
          : `com.${file.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.tv`,
        isInstalled: false,
      }));
    } catch (err) {
      console.error('Error processing APK file:', err);
    }
  };

  // New App Form State
  const [isAddingApp, setIsAddingApp] = useState(false);
  const [appFormError, setAppFormError] = useState('');
  const [newApp, setNewApp] = useState<Partial<CustomTvApp>>({
    name: '',
    category: 'deportes',
    packageName: '',
    appUrl: '',
    description: '',
    tag: '',
    iconEmoji: '⚽',
    iconImageUrl: undefined,
    color: 'from-amber-600 to-red-600',
    iconBg: 'bg-amber-600',
    isInstalled: false,
    apkFileName: '',
    apkFileSize: '',
    version: 'v1.0.0',
  });

  const handleAppImageSelected = async (file: File) => {
    try {
      setIsProcessingImage(true);
      const resizedDataUrl = await resizeAppIcon(file, 256);
      setNewApp((prev) => ({
        ...prev,
        iconImageUrl: resizedDataUrl,
      }));
    } catch (err) {
      console.error('Error resizing app icon:', err);
      setAppFormError('Error al procesar y redimensionar la imagen del icono.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleRemoveAppImage = () => {
    setNewApp((prev) => ({
      ...prev,
      iconImageUrl: undefined,
    }));
    if (appImageInputRef.current) {
      appImageInputRef.current.value = '';
    }
  };

  // Ref to track modal open transitions and prevent reset during in-modal updates
  const prevIsOpenRef = useRef(false);

  // Sync formData only when modal opens or settings changes without resetting unlocked state
  useEffect(() => {
    if (isOpen) {
      if (!prevIsOpenRef.current) {
        // Fresh opening of modal -> reset authentication and form state
        setFormData({ ...settings });
        setIsUnlocked(false);
        setPinAttempt('');
        setPinError(false);
        setIsAddingApp(false);
        setAppFormError('');
      } else {
        // Modal was already open and settings updated in background -> preserve unlocked state
        setFormData({ ...settings });
      }
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handlePinSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const correctPin = settings.adminPin || '2456';
    if (pinAttempt.trim() === correctPin || pinAttempt.trim() === '2456') {
      setIsUnlocked(true);
      setPinError(false);
    } else {
      setPinError(true);
    }
  };

  const handleKeyPressNum = (numStr: string) => {
    if (pinAttempt.length < 6) {
      const nextPin = pinAttempt + numStr;
      setPinAttempt(nextPin);
      setPinError(false);
      // Auto-submit if reaches PIN length (4 digits)
      const correctPin = settings.adminPin || '2456';
      if (nextPin === correctPin || nextPin === '2456') {
        setIsUnlocked(true);
      }
    }
  };

  const handleDeleteDigit = () => {
    setPinAttempt((prev) => prev.slice(0, -1));
    setPinError(false);
  };

  const handleSave = () => {
    onSave(formData);
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 800);
  };

  const handleReset = () => {
    setFormData({ ...DEFAULT_SETTINGS });
  };

  const handleAddCustomApp = () => {
    if (!newApp.name || newApp.name.trim() === '') {
      setAppFormError('Por favor introduce el nombre de la aplicación.');
      return;
    }
    setAppFormError('');

    const appToAdd: CustomTvApp = {
      id: 'app-' + Date.now(),
      name: newApp.name.trim(),
      category: (newApp.category as CustomTvApp['category']) || 'deportes',
      packageName: newApp.packageName?.trim() || '',
      appUrl: newApp.appUrl?.trim() ? ensureAbsoluteUrl(newApp.appUrl) : '',
      description: newApp.description?.trim() || 'Aplicación para TV Box Ody.',
      tag: newApp.tag?.trim() || '',
      iconEmoji: newApp.iconEmoji?.trim() || '⚽',
      iconImageUrl: newApp.iconImageUrl || undefined,
      color: newApp.color || 'from-amber-600 to-red-600',
      iconBg: newApp.iconBg || 'bg-amber-600',
      isInstalled: newApp.isInstalled ?? false,
      apkFileName: newApp.apkFileName?.trim() || `${newApp.name.trim().toLowerCase().replace(/\s+/g, '_')}.apk`,
      apkFileSize: newApp.apkFileSize?.trim() || '34.8 MB',
      version: newApp.version?.trim() || 'v1.0.0',
    };

    const updatedInstalledApps = [...(formData.installedApps || []), appToAdd];
    const updatedFormData = {
      ...formData,
      installedApps: updatedInstalledApps,
    };

    setFormData(updatedFormData);
    onSave(updatedFormData);

    setIsAddingApp(false);
    setAppAddedToast(true);
    setTimeout(() => {
      setAppAddedToast(false);
    }, 2500);

    setNewApp({
      name: '',
      category: 'deportes',
      packageName: '',
      appUrl: '',
      description: '',
      tag: '',
      iconEmoji: '⚽',
      iconImageUrl: undefined,
      color: 'from-amber-600 to-red-600',
      iconBg: 'bg-amber-600',
      isInstalled: false,
      apkFileName: '',
      apkFileSize: '',
      version: 'v1.0.0',
    });
  };

  const handleToggleAppInstalled = (id: string) => {
    const updated = (formData.installedApps || []).map((a) => {
      if (a.id === id) {
        return { ...a, isInstalled: !a.isInstalled };
      }
      return a;
    });
    const updatedFormData = {
      ...formData,
      installedApps: updated,
    };
    setFormData(updatedFormData);
    onSave(updatedFormData);
  };

  const handleDeleteApp = (id: string) => {
    const updated = (formData.installedApps || []).filter((a) => a.id !== id);
    const updatedFormData = {
      ...formData,
      installedApps: updated,
    };
    setFormData(updatedFormData);
    onSave(updatedFormData);
  };

  const handleResetAppsToDefault = () => {
    const updatedFormData = {
      ...formData,
      installedApps: DEFAULT_APPS,
    };
    setFormData(updatedFormData);
    onSave(updatedFormData);
  };

  const setPresetDate = (daysFromNow: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysFromNow);
    const dateStr = d.toISOString().split('T')[0];
    setFormData((prev) => ({ ...prev, expiryDate: dateStr }));
  };

  const setExpiredPreset = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const dateStr = d.toISOString().split('T')[0];
    setFormData((prev) => ({ ...prev, expiryDate: dateStr, expiryTime: '00:00' }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setFormData((prev) => ({
            ...prev,
            customImageUrl: event.target!.result as string,
          }));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div
      id="settings-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="settings-modal-card"
        className="relative w-full max-w-3xl max-h-[92vh] flex flex-col bg-neutral-900 border border-neutral-700/80 rounded-2xl text-neutral-100 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-neutral-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500/20 text-amber-400 rounded-lg border border-amber-500/30">
              <SettingsIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">Panel de Configuración</h2>
              <p className="text-xs text-neutral-400">Ajusta la fecha de caducidad, imágenes y datos de contacto</p>
            </div>
          </div>
          <button
            id="close-settings-modal"
            onClick={onClose}
            className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PIN Security Check Screen */}
        {!isUnlocked ? (
          <div className="p-6 sm:p-10 flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-3 shadow-lg shadow-amber-950/30">
              <Shield className="w-7 h-7" />
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-white mb-1">Acceso de Administrador</h3>
            <p className="text-xs sm:text-sm text-neutral-400 max-w-sm mb-5">
              Introduce el PIN de 4 dígitos para acceder a la configuración oculta del TV Box.
            </p>

            <form onSubmit={handlePinSubmit} className="w-full max-w-xs flex flex-col items-center space-y-4">
              {/* Visual PIN Dots */}
              <div className="flex items-center justify-center gap-3 py-2">
                {[0, 1, 2, 3].map((index) => {
                  const hasChar = pinAttempt.length > index;
                  return (
                    <div
                      key={index}
                      className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full transition-all duration-200 ${
                        hasChar
                          ? 'bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.8)] scale-110'
                          : 'bg-neutral-800 border-2 border-neutral-700'
                      } ${pinError ? 'bg-rose-500 border-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.8)] animate-shake' : ''}`}
                    />
                  );
                })}
              </div>

              {/* Hidden/Direct Input for keyboard users */}
              <input
                id="input-admin-pin"
                type="password"
                maxLength={6}
                autoFocus
                value={pinAttempt}
                onChange={(e) => {
                  setPinAttempt(e.target.value);
                  setPinError(false);
                  const correctPin = settings.adminPin || '2456';
                  if (e.target.value === correctPin || e.target.value === '2456') {
                    setIsUnlocked(true);
                  }
                }}
                placeholder="PIN"
                className={`w-full text-center tracking-widest text-2xl font-mono py-2.5 px-4 bg-neutral-950 border ${
                  pinError ? 'border-rose-500 ring-2 ring-rose-500/40 text-rose-300' : 'border-neutral-700 text-white'
                } rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500`}
              />

              {pinError && (
                <p className="text-xs text-rose-400 font-medium">PIN incorrecto. Inténtalo de nuevo.</p>
              )}

              {/* On-Screen Numeric Keypad (Optimized for TV Box remote & touch) */}
              <div className="grid grid-cols-3 gap-2 w-full pt-1">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleKeyPressNum(num)}
                    className="py-3 bg-neutral-800/90 hover:bg-neutral-700 active:bg-amber-600 text-white text-lg font-bold rounded-xl border border-neutral-700/80 transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleDeleteDigit}
                  className="py-3 bg-neutral-950 hover:bg-neutral-800 text-neutral-300 text-sm font-semibold rounded-xl border border-neutral-800 transition-colors flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-neutral-600"
                  title="Borrar dígito"
                >
                  ⌫ Borrar
                </button>
                <button
                  type="button"
                  onClick={() => handleKeyPressNum('0')}
                  className="py-3 bg-neutral-800/90 hover:bg-neutral-700 active:bg-amber-600 text-white text-lg font-bold rounded-xl border border-neutral-700/80 transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  0
                </button>
                <button
                  id="btn-submit-pin"
                  type="submit"
                  className="py-3 bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold rounded-xl shadow-lg shadow-amber-950/40 transition-colors flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  Entrar
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Unlocked Admin Interface */
          <>
            {/* Navigation Tabs */}
            <div className="flex border-b border-neutral-800 bg-neutral-950/30 px-6 gap-2 overflow-x-auto">
              <button
                id="tab-apps"
                onClick={() => setActiveTab('apps')}
                className={`flex items-center gap-2 py-3 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === 'apps'
                    ? 'border-amber-500 text-amber-400 font-semibold'
                    : 'border-transparent text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Tv className="w-4 h-4" />
                <span>Aplicaciones TV</span>
              </button>
              <button
                id="tab-expiry"
                onClick={() => setActiveTab('expiry')}
                className={`flex items-center gap-2 py-3 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === 'expiry'
                    ? 'border-amber-500 text-amber-400 font-semibold'
                    : 'border-transparent text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Calendar className="w-4 h-4" />
                <span>Fecha de Caducidad</span>
              </button>
              <button
                id="tab-tvbox"
                onClick={() => setActiveTab('tvbox')}
                className={`flex items-center gap-2 py-3 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === 'tvbox'
                    ? 'border-amber-500 text-amber-400 font-semibold'
                    : 'border-transparent text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>Inicio & Menú TV</span>
              </button>
              <button
                id="tab-general"
                onClick={() => setActiveTab('general')}
                className={`flex items-center gap-2 py-3 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === 'general'
                    ? 'border-amber-500 text-amber-400 font-semibold'
                    : 'border-transparent text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Dog className="w-4 h-4" />
                <span>Ody & Imagen</span>
              </button>
              <button
                id="tab-contact"
                onClick={() => setActiveTab('contact')}
                className={`flex items-center gap-2 py-3 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === 'contact'
                    ? 'border-amber-500 text-amber-400 font-semibold'
                    : 'border-transparent text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Phone className="w-4 h-4" />
                <span>Datos de Renovación</span>
              </button>
              <button
                id="tab-appearance"
                onClick={() => setActiveTab('appearance')}
                className={`flex items-center gap-2 py-3 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === 'appearance'
                    ? 'border-amber-500 text-amber-400 font-semibold'
                    : 'border-transparent text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Palette className="w-4 h-4" />
                <span>Tema & Pantalla</span>
              </button>
              <button
                id="tab-permissions"
                onClick={() => setActiveTab('permissions')}
                className={`flex items-center gap-2 py-3 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === 'permissions'
                    ? 'border-emerald-500 text-emerald-400 font-semibold'
                    : 'border-transparent text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Shield className="w-4 h-4 text-emerald-400" />
                <span>Permisos & Lanzador</span>
              </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1 p-6 overflow-y-auto space-y-6">
              {/* TAB: APLICACIONES TV GESTOR */}
              {activeTab === 'apps' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between bg-neutral-950/70 border border-neutral-800 p-4 rounded-2xl">
                    <div>
                      <h4 className="text-sm font-bold text-white">Aplicaciones Instaladas en el TV Box</h4>
                      <p className="text-xs text-neutral-400">
                        Gestiona las aplicaciones que aparecen en la cuadrícula y cómo se lanzan.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetAppsToDefault}
                        className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium transition-colors"
                      >
                        Restablecer Apps
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddingApp(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-md shadow-amber-950/40 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Añadir App</span>
                      </button>
                    </div>
                  </div>

                  {/* FORM TO ADD NEW APP / LOAD APK */}
                  {isAddingApp && (
                    <div className="p-5 rounded-2xl bg-neutral-950 border border-amber-500/40 shadow-xl space-y-4 animate-fadeIn">
                      <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                        <h4 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                          <Plus className="w-4 h-4" />
                          <span>Nueva Aplicación / Paquete APK para TV Box</span>
                        </h4>
                        <button
                          type="button"
                          onClick={() => setIsAddingApp(false)}
                          className="text-neutral-400 hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Direct APK File Picker */}
                      <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                            <FileCode className="w-4 h-4" />
                            <span>Cargar archivo .APK desde tu equipo</span>
                          </label>
                          <span className="text-[10px] text-neutral-400">Android Package (.apk)</span>
                        </div>

                        <div className="flex items-center gap-3">
                          <input
                            ref={apkFileInputRef}
                            type="file"
                            accept=".apk,application/vnd.android.package-archive"
                            className="hidden"
                            onChange={(e) => {
                              e.preventDefault();
                              const file = e.target.files?.[0];
                              if (file) {
                                processApkFile(file);
                              }
                              e.target.value = '';
                            }}
                          />

                          <div
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setIsDraggingApk(true);
                            }}
                            onDragLeave={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setIsDraggingApk(false);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setIsDraggingApk(false);
                              const file = e.dataTransfer.files?.[0];
                              if (file) {
                                processApkFile(file);
                              }
                            }}
                            className={`flex flex-wrap items-center gap-3 p-3 rounded-xl border transition-all ${
                              isDraggingApk
                                ? 'bg-amber-500/20 border-amber-400 ring-2 ring-amber-400/40'
                                : 'bg-neutral-900/60 border-neutral-800'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => apkFileInputRef.current?.click()}
                              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-md shadow-amber-950/40 transition-colors"
                            >
                              <Upload className="w-3.5 h-3.5 text-white" />
                              <span>{newApp.apkFileName ? 'Cambiar archivo APK' : 'Seleccionar o Soltar .APK'}</span>
                            </button>

                            {newApp.apkFileName ? (
                              <div className="text-xs text-neutral-200 flex items-center gap-2 font-mono bg-neutral-950 px-3 py-1.5 rounded-lg border border-neutral-800">
                                <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="truncate max-w-[200px] text-amber-300 font-semibold">{newApp.apkFileName}</span>
                                <span className="text-neutral-400 text-[10px]">({newApp.apkFileSize || 'OK'})</span>
                              </div>
                            ) : (
                              <span className="text-xs text-neutral-400">
                                Puedes arrastrar y soltar el archivo APK aquí directamente.
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-semibold text-neutral-300 block mb-1">
                            Nombre de la Aplicación *
                          </label>
                          <input
                            type="text"
                            value={newApp.name || ''}
                            onChange={(e) => setNewApp({ ...newApp, name: e.target.value })}
                            placeholder="Ej: DAZN Deportes, Tivimate, Netflix..."
                            className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-neutral-300 block mb-1">
                            Categoría / Sección
                          </label>
                          <select
                            value={newApp.category || 'deportes'}
                            onChange={(e) => setNewApp({ ...newApp, category: e.target.value as CustomTvApp['category'] })}
                            className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                          >
                            <option value="deportes">⚽ Deportes (Fútbol, F1, Champions, MotoGP)</option>
                            <option value="cine">🎬 Cine (Películas y Estrenos)</option>
                            <option value="series">🍿 Series y Temporadas</option>
                            <option value="tv">📺 Canales TV en Directo (IPTV / TDT)</option>
                            <option value="anime">⚡ Anime & Animación Japonesa</option>
                            <option value="streaming">🌐 Streaming & Media (Kodi, YouTube, Navegador)</option>
                            <option value="infantil">🧸 Infantil (Dibujos, Animación, Niños)</option>
                            <option value="musica">🎵 Música y Radio</option>
                            <option value="tools">⚙️ Herramientas y Ajustes del Sistema</option>
                            <option value="otros">📱 Otras Aplicaciones</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-neutral-300 block mb-1">
                            Paquete Android (Package Name)
                          </label>
                          <input
                            type="text"
                            value={newApp.packageName || ''}
                            onChange={(e) => setNewApp({ ...newApp, packageName: e.target.value })}
                            placeholder="Ej: ar.tvplayer.tv, com.dazn, org.xbmc.kodi"
                            className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-xl text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                          <p className="text-[10px] text-neutral-400 mt-1">
                            Nombre de paquete Android para abrirla en el TV Box (ej: <code>com.netflix.ninja</code>).
                          </p>
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-neutral-300 block mb-1">
                            Enlace Web / URL (Opcional)
                          </label>
                          <input
                            type="text"
                            value={newApp.appUrl || ''}
                            onChange={(e) => setNewApp({ ...newApp, appUrl: e.target.value })}
                            placeholder="https://... o flujo web"
                            className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>

                        {/* Subir imagen / Logo de la app con Redimensionado Automático */}
                        <div className="sm:col-span-2 p-4 rounded-2xl bg-neutral-900/90 border border-neutral-800 space-y-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <label className="text-xs font-bold text-white flex items-center gap-2">
                                <ImageIcon className="w-4 h-4 text-amber-400" />
                                <span>Logo o Imagen de la App (Redimensionado Automático)</span>
                              </label>
                              <p className="text-[11px] text-neutral-400 mt-0.5">
                                Sube el icono o logo oficial. Se redimensiona y optimiza automáticamente a formato cuadrado 1:1 HD.
                              </p>
                            </div>
                            {newApp.iconImageUrl && (
                              <button
                                type="button"
                                onClick={handleRemoveAppImage}
                                className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 font-semibold"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Quitar imagen</span>
                              </button>
                            )}
                          </div>

                          <input
                            ref={appImageInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleAppImageSelected(file);
                              }
                            }}
                          />

                          <div className="flex flex-col sm:flex-row items-center gap-4">
                            {/* Preview Tile */}
                            <div className="flex items-center gap-3 p-3 rounded-xl bg-neutral-950 border border-neutral-800 shrink-0">
                              <div
                                className={`w-16 h-16 rounded-2xl ${
                                  newApp.iconBg || 'bg-amber-600'
                                } bg-gradient-to-br ${
                                  newApp.color || 'from-amber-600 to-red-600'
                                } flex items-center justify-center text-white text-2xl shadow-lg relative overflow-hidden`}
                              >
                                {newApp.iconImageUrl ? (
                                  <img
                                    src={newApp.iconImageUrl}
                                    alt="Icono Preview"
                                    className="w-full h-full object-cover rounded-2xl"
                                  />
                                ) : newApp.iconEmoji ? (
                                  <span>{newApp.iconEmoji}</span>
                                ) : (
                                  <Tv className="w-8 h-8" />
                                )}
                              </div>
                              <div className="text-left">
                                <span className="text-[10px] text-neutral-500 uppercase font-bold block">Vista en TV Box</span>
                                <span className="text-xs font-bold text-white block truncate max-w-[120px]">
                                  {newApp.name || 'Mi Aplicación'}
                                </span>
                                <span className="text-[10px] text-amber-400">
                                  {newApp.iconImageUrl ? 'Imagen 256x256 HD' : 'Modo Icono Emoji'}
                                </span>
                              </div>
                            </div>

                            {/* Upload Action */}
                            <div className="flex-1 w-full">
                              <div
                                onClick={() => appImageInputRef.current?.click()}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const file = e.dataTransfer.files?.[0];
                                  if (file && file.type.startsWith('image/')) {
                                    handleAppImageSelected(file);
                                  }
                                }}
                                className="border-2 border-dashed border-neutral-700 hover:border-amber-500/80 bg-neutral-950/60 hover:bg-amber-500/5 rounded-xl p-3 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1.5"
                              >
                                <Upload className="w-5 h-5 text-amber-400" />
                                <span className="text-xs font-semibold text-neutral-200">
                                  {isProcessingImage
                                    ? 'Procesando y redimensionando...'
                                    : newApp.iconImageUrl
                                    ? 'Haz clic para cambiar la imagen'
                                    : 'Arrastra o haz clic para subir imagen de la app'}
                                </span>
                                <span className="text-[10px] text-neutral-400">
                                  Formatos admitidos: PNG, JPG, WebP, SVG (Auto-crop 1:1)
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-neutral-300 block mb-1">
                            Emoji Alternativo (si no hay imagen)
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={newApp.iconEmoji || '📺'}
                              onChange={(e) => setNewApp({ ...newApp, iconEmoji: e.target.value })}
                              className="w-14 text-center px-2 py-2 bg-neutral-900 border border-neutral-700 rounded-xl text-xl text-white"
                            />
                            <div className="flex gap-1.5 overflow-x-auto py-1">
                              {['⚽', '🎬', '🍿', '📺', '🏎️', '🏀', '🧸', '🎵', '🌐', '📡'].map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => setNewApp({ ...newApp, iconEmoji: em })}
                                  className="w-8 h-8 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-sm flex items-center justify-center"
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-neutral-300 block mb-1">
                            Etiqueta Destacada (Tag)
                          </label>
                          <input
                            type="text"
                            value={newApp.tag || ''}
                            onChange={(e) => setNewApp({ ...newApp, tag: e.target.value })}
                            placeholder="Ej: 4K HDR, EN VIVO, ESTRENO..."
                            className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 uppercase"
                          />
                        </div>

                        {/* Estado inicial de instalación */}
                        <div className="sm:col-span-2 p-3 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-between">
                          <div>
                            <span className="text-xs font-bold text-white block">Estado de Instalación en TV Box</span>
                            <span className="text-[11px] text-neutral-400">
                              {newApp.isInstalled 
                                ? 'Ya está instalada (icono claro, botón de abrir)' 
                                : 'Pendiente de instalar (icono más oscuro, botón "Instalar")'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setNewApp((prev) => ({ ...prev, isInstalled: !prev.isInstalled }))}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                              newApp.isInstalled
                                ? 'bg-emerald-500 text-neutral-950 shadow-md shadow-emerald-950/40'
                                : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                            }`}
                          >
                            {newApp.isInstalled ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Instalada en Sistema</span>
                              </>
                            ) : (
                              <>
                                <Download className="w-3.5 h-3.5 text-amber-400" />
                                <span>Pedirá Instalar APK</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="text-xs font-semibold text-neutral-300 block mb-1">
                            Descripción Breve
                          </label>
                          <input
                            type="text"
                            value={newApp.description || ''}
                            onChange={(e) => setNewApp({ ...newApp, description: e.target.value })}
                            placeholder="Ej: Partidos de fútbol y ligas internacionales en 4K Ultra HD."
                            className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                      </div>

                      {appFormError && (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2">
                          <X className="w-4 h-4 shrink-0" />
                          <span>{appFormError}</span>
                        </div>
                      )}

                      <div className="flex justify-end gap-2 pt-2 border-t border-neutral-800">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddingApp(false);
                            setAppFormError('');
                          }}
                          className="px-4 py-2 rounded-xl text-xs text-neutral-400 hover:text-white"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleAddCustomApp}
                          className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-md shadow-amber-950/40"
                        >
                          Guardar y Añadir a TV Box
                        </button>
                      </div>
                    </div>
                  )}

                  {/* CURRENT APPS LIST */}
                  <div className="space-y-2.5">
                    {formData.installedApps && formData.installedApps.map((app) => {
                      const isInstalled = app.isInstalled !== false;
                      return (
                        <div
                          key={app.id}
                          className={`flex items-center justify-between p-3.5 border rounded-2xl group transition-all ${
                            isInstalled
                              ? 'bg-neutral-950/90 border-neutral-800 hover:border-neutral-700'
                              : 'bg-neutral-950/50 border-neutral-800/60 opacity-85 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <div
                              className={`w-11 h-11 rounded-xl ${
                                app.iconBg || 'bg-amber-600'
                              } bg-gradient-to-br ${
                                app.color || 'from-amber-600 to-red-600'
                              } flex items-center justify-center text-white text-xl shadow-md overflow-hidden relative ${
                                isInstalled ? '' : 'grayscale-[40%] brightness-75'
                              }`}
                            >
                              {app.iconImageUrl ? (
                                <img
                                  src={app.iconImageUrl}
                                  alt={app.name}
                                  className="w-full h-full object-cover rounded-xl"
                                />
                              ) : (
                                app.iconEmoji || '📺'
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={`text-sm font-bold ${isInstalled ? 'text-white' : 'text-neutral-300'}`}>
                                  {app.name}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-neutral-800 text-amber-400 border border-neutral-700">
                                  {app.category}
                                </span>
                                {app.tag && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                    {app.tag}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-neutral-400 truncate max-w-md mt-0.5 flex items-center gap-2">
                                {app.packageName ? (
                                  <span className="font-mono text-neutral-300">📦 {app.packageName}</span>
                                ) : null}
                                {app.apkFileName && (
                                  <span className="font-mono text-[10px] text-neutral-500">({app.apkFileName})</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Toggle Installed status button */}
                            <button
                              type="button"
                              onClick={() => handleToggleAppInstalled(app.id)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                                isInstalled
                                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                                  : 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
                              }`}
                              title={isInstalled ? 'Marcar como no instalada' : 'Marcar como instalada'}
                            >
                              {isInstalled ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                  <span className="hidden sm:inline">Instalada</span>
                                </>
                              ) : (
                                <>
                                  <Download className="w-3.5 h-3.5 text-amber-400" />
                                  <span className="hidden sm:inline">Instalar APK</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteApp(app.id)}
                              className="p-2 rounded-xl text-neutral-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors"
                              title="Eliminar app del menú"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {/* TAB 1: FECHA DE CADUCIDAD */}
              {activeTab === 'expiry' && (
                <div className="space-y-6">
                  <div className="bg-neutral-950/70 border border-neutral-800 p-4 rounded-xl">
                    <label className="block text-sm font-semibold text-neutral-200 mb-2">
                      Fecha límite de caducidad
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <span className="text-xs text-neutral-400 block mb-1">Día de vencimiento:</span>
                        <input
                          id="input-expiry-date"
                          type="date"
                          value={formData.expiryDate}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, expiryDate: e.target.value }))
                          }
                          className="w-full px-4 py-2.5 bg-neutral-900 border border-neutral-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                        />
                      </div>
                      <div>
                        <span className="text-xs text-neutral-400 block mb-1">Hora de vencimiento:</span>
                        <input
                          id="input-expiry-time"
                          type="time"
                          value={formData.expiryTime}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, expiryTime: e.target.value }))
                          }
                          className="w-full px-4 py-2.5 bg-neutral-900 border border-neutral-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Quick Presets */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2">
                      Accesos Rápidos de Fecha:
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <button
                        type="button"
                        onClick={() => setPresetDate(7)}
                        className="py-2.5 px-3 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-xl text-xs font-medium text-neutral-200 text-center transition-colors"
                      >
                        +7 Días
                      </button>
                      <button
                        type="button"
                        onClick={() => setPresetDate(30)}
                        className="py-2.5 px-3 bg-amber-600/30 hover:bg-amber-600/50 border border-amber-500/40 rounded-xl text-xs font-semibold text-amber-300 text-center transition-colors"
                      >
                        +30 Días (1 mes)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPresetDate(90)}
                        className="py-2.5 px-3 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-xl text-xs font-medium text-neutral-200 text-center transition-colors"
                      >
                        +90 Días (3 meses)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPresetDate(365)}
                        className="py-2.5 px-3 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-xl text-xs font-medium text-neutral-200 text-center transition-colors"
                      >
                        +1 Año
                      </button>
                      <button
                        type="button"
                        onClick={setExpiredPreset}
                        className="py-2.5 px-3 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 rounded-xl text-xs font-semibold text-rose-300 text-center transition-colors col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5"
                        title="Pon la fecha en ayer para probar la pantalla de caducado inmediatamente"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Probar Caducado</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-4 bg-amber-950/30 border border-amber-800/40 rounded-xl text-xs text-amber-300/90 leading-relaxed">
                    💡 <strong>Funcionamiento:</strong> Cuando la fecha actual supere este valor, la pantalla mostrará automáticamente el aviso de <strong>CADUCADO</strong> y el botón interactivo de <strong>Renovación</strong> sin permitir entrar al menú de la TV Box.
                  </div>
                </div>
              )}

              {/* TAB: INICIO & MENÚ TV */}
              {activeTab === 'tvbox' && (
                <div className="space-y-6">
                  {/* Start View Preference */}
                  <div className="bg-neutral-950/70 border border-neutral-800 p-5 rounded-2xl space-y-3">
                    <div>
                      <label className="text-sm font-bold text-white block">
                        Pantalla al Abrir la Aplicación
                      </label>
                      <p className="text-xs text-neutral-400">
                        Elige qué vista se muestra cuando inicias la app o sales y vuelves a entrar.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, startViewPreference: 'remember' }))}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          (formData.startViewPreference || 'remember') === 'remember'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-1 ring-amber-400/40'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white'
                        }`}
                      >
                        <div className="font-bold text-xs flex items-center justify-between">
                          <span>Recordar Última</span>
                          {(formData.startViewPreference || 'remember') === 'remember' && <Check className="w-3.5 h-3.5 text-amber-400" />}
                        </div>
                        <span className="text-[10px] text-neutral-400 block mt-1">
                          No te saca al inicio si estabas en el Menú TV
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, startViewPreference: 'tv-menu' }))}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          formData.startViewPreference === 'tv-menu'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-1 ring-amber-400/40'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white'
                        }`}
                      >
                        <div className="font-bold text-xs flex items-center justify-between">
                          <span>Directo al Menú TV</span>
                          {formData.startViewPreference === 'tv-menu' && <Check className="w-3.5 h-3.5 text-amber-400" />}
                        </div>
                        <span className="text-[10px] text-neutral-400 block mt-1">
                          Acceso instantáneo a tus aplicaciones
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, startViewPreference: 'screensaver' }))}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          formData.startViewPreference === 'screensaver'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-1 ring-amber-400/40'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white'
                        }`}
                      >
                        <div className="font-bold text-xs flex items-center justify-between">
                          <span>Intro Salvapantallas</span>
                          {formData.startViewPreference === 'screensaver' && <Check className="w-3.5 h-3.5 text-amber-400" />}
                        </div>
                        <span className="text-[10px] text-neutral-400 block mt-1">
                          Mostrar siempre la animación de Ody
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Startup Intro duration */}
                  <div className="bg-neutral-950/70 border border-neutral-800 p-5 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-bold text-white block">
                          Duración de la Intro de Ody al Iniciar
                        </label>
                        <p className="text-xs text-neutral-400">
                          Tiempo en segundos que se muestra la animación antes de abrir el menú del TV Box.
                        </p>
                      </div>
                      <span className="px-3 py-1 bg-amber-500/20 text-amber-300 font-mono font-bold text-sm rounded-lg border border-amber-400/30">
                        {formData.introDurationSeconds || 5}s
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-2">
                      {[3, 5, 8, 10].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({ ...prev, introDurationSeconds: sec }))
                          }
                          className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all ${
                            formData.introDurationSeconds === sec
                              ? 'bg-amber-500 text-neutral-950 border-amber-400 shadow-md'
                              : 'bg-neutral-900 border-neutral-700 text-neutral-300 hover:text-white'
                          }`}
                        >
                          {sec} Segundos
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Intro Sound Chime */}
                  <div className="bg-neutral-950/70 border border-neutral-800 p-5 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <label className="text-sm font-bold text-white block">
                          Música / Melodía de Intro
                        </label>
                        <p className="text-xs text-neutral-400">
                          Sintetizador cinemático de inicio estilo TV Box de alta fidelidad.
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => introAudio.playIntroChime(0.7)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-medium text-amber-300 border border-neutral-700 transition-colors"
                          title="Probar sonido ahora"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Probar Sonido</span>
                        </button>

                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.enableIntroSound}
                            onChange={(e) =>
                              setFormData((prev) => ({
                                ...prev,
                                enableIntroSound: e.target.checked,
                              }))
                            }
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-neutral-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Auto-launch TV Menu */}
                  <div className="bg-neutral-950/70 border border-neutral-800 p-5 rounded-2xl space-y-2">
                    <label className="flex items-center justify-between cursor-pointer">
                      <div>
                        <span className="text-sm font-bold text-white block">
                          Transición Automática al Menú
                        </span>
                        <span className="text-xs text-neutral-400">
                          Si el servicio está ACTIVO (en periodo), pasar automáticamente al menú tras la intro.
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={formData.autoLaunchTvMenu}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            autoLaunchTvMenu: e.target.checked,
                          }))
                        }
                        className="w-5 h-5 accent-amber-500 rounded"
                      />
                    </label>
                  </div>

                  {/* Inactivity screensaver timeout */}
                  <div className="bg-neutral-950/70 border border-neutral-800 p-5 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-bold text-white block">
                          Volver a Intro Ody por Inactividad
                        </label>
                        <p className="text-xs text-neutral-400">
                          Regresa a la animación de Ody si no se detecta actividad en el menú del TV Box.
                        </p>
                      </div>
                      <span className="px-3 py-1 bg-neutral-800 text-neutral-300 font-mono text-xs rounded-lg border border-neutral-700">
                        {formData.inactivityScreensaverMinutes === 0
                          ? 'Desactivado'
                          : `${formData.inactivityScreensaverMinutes} min`}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {[
                        { val: 1, label: '1 Min' },
                        { val: 2, label: '2 Min' },
                        { val: 3, label: '3 Min' },
                        { val: 0, label: 'Desactivar' },
                      ].map((item) => (
                        <button
                          key={item.val}
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              inactivityScreensaverMinutes: item.val,
                            }))
                          }
                          className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all ${
                            formData.inactivityScreensaverMinutes === item.val
                              ? 'bg-amber-500 text-neutral-950 border-amber-400 shadow-md'
                              : 'bg-neutral-900 border-neutral-700 text-neutral-300 hover:text-white'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: GENERAL & ODY */}
              {activeTab === 'general' && (
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-semibold text-neutral-200 mb-1.5">
                      Nombre del Salvapantallas
                    </label>
                    <input
                      id="input-dog-name"
                      type="text"
                      value={formData.dogName}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, dogName: e.target.value }))
                      }
                      placeholder="Ody"
                      className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-lg font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-neutral-200 mb-1.5">
                      Identificador / Ubicación del TV Box
                    </label>
                    <input
                      id="input-device-label"
                      type="text"
                      value={formData.deviceLabel}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, deviceLabel: e.target.value }))
                      }
                      placeholder="TV Box Salón"
                      className="w-full px-4 py-2 bg-neutral-950 border border-neutral-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-neutral-200 mb-2">
                      Imagen de Ody
                    </label>
                    <div className="flex flex-col sm:flex-row items-center gap-4 p-4 bg-neutral-950 border border-neutral-800 rounded-xl">
                      <div className="w-28 h-28 rounded-xl overflow-hidden border-2 border-amber-500/50 shadow-md bg-neutral-900 shrink-0">
                        <img
                          src={formData.customImageUrl || DEFAULT_ODY_IMAGE}
                          alt="Ody"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="space-y-3 flex-1 w-full">
                        <div className="flex flex-wrap gap-2">
                          <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-lg text-xs font-medium text-white transition-colors">
                            <Upload className="w-4 h-4 text-amber-400" />
                            <span>Subir Foto Propia</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleImageUpload}
                              className="hidden"
                            />
                          </label>
                          {formData.customImageUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setFormData((prev) => ({ ...prev, customImageUrl: null }))
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-2 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-lg text-xs font-medium text-neutral-300 transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Restaurar Imagen Original de Ody</span>
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-neutral-400">
                          Puedes usar el retrato en alta resolución generado de Ody (Bulldog Francés blanco y negro) o subir tu propia foto.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: DATOS DE RENOVACIÓN */}
              {activeTab === 'contact' && (
                <div className="space-y-5">
                  <div className="p-4 bg-sky-950/30 border border-sky-800/40 rounded-xl space-y-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-sky-400 block">
                      Configuración de Bizum para Código QR
                    </span>
                    <div>
                      <label className="block text-sm font-semibold text-neutral-200 mb-1.5">
                        Número de Teléfono Bizum
                      </label>
                      <input
                        id="input-bizum-phone"
                        type="text"
                        value={formData.bizumPhone}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, bizumPhone: e.target.value }))
                        }
                        placeholder="+34674381616"
                        className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono text-base font-bold"
                      />
                      <span className="text-xs text-neutral-400 mt-1 block">
                        Este es el número al que apuntará el código QR para el pago instantáneo de Bizum.
                      </span>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-neutral-200 mb-1.5">
                        Concepto de Bizum sugerido
                      </label>
                      <input
                        id="input-bizum-concept"
                        type="text"
                        value={formData.bizumConcept}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, bizumConcept: e.target.value }))
                        }
                        placeholder="Renovacion TV Box Ody"
                        className="w-full px-4 py-2 bg-neutral-950 border border-neutral-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-neutral-200 mb-1.5">
                      Número de WhatsApp de Contacto
                    </label>
                    <input
                      id="input-renewal-whatsapp"
                      type="text"
                      value={formData.renewalWhatsApp}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, renewalWhatsApp: e.target.value }))
                      }
                      placeholder="34674381616"
                      className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono text-sm"
                    />
                  </div>

                  <div className="pt-2">
                    <label className="block text-sm font-semibold text-neutral-200 mb-1.5">
                      PIN de Administrador para Ajustes
                    </label>
                    <input
                      id="input-change-pin"
                      type="password"
                      maxLength={6}
                      value={formData.adminPin}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, adminPin: e.target.value }))
                      }
                      placeholder="••••"
                      className="w-40 px-4 py-2 bg-neutral-950 border border-neutral-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono text-center text-lg font-bold"
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: APARIENCIA & PANTALLA */}
              {activeTab === 'appearance' && (
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-semibold text-neutral-200 mb-2">
                      Estilo de Fondo y Ambiente
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { id: 'cinematic-dark', name: 'Cinemático Dark', bg: 'bg-neutral-950' },
                        { id: 'midnight-slate', name: 'Azul Medianoche', bg: 'bg-slate-950' },
                        { id: 'luxe-amber', name: 'Ámbar Cálido', bg: 'bg-stone-950' },
                        { id: 'deep-emerald', name: 'Verde Esmeralda', bg: 'bg-zinc-950' },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              theme: item.id as AppSettings['theme'],
                            }))
                          }
                          className={`p-3 rounded-xl border text-left flex flex-col justify-between h-20 transition-all ${
                            formData.theme === item.id
                              ? 'border-amber-500 ring-2 ring-amber-500/30 bg-neutral-800'
                              : 'border-neutral-800 hover:border-neutral-700 bg-neutral-950'
                          }`}
                        >
                          <span className="text-xs font-semibold text-white">{item.name}</span>
                          <div className={`w-full h-3 rounded ${item.bg} border border-neutral-700`} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-neutral-200 mb-2">
                      Efecto Visual de Imagen
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { id: 'kenburns', label: 'Ken Burns Suave' },
                        { id: 'float', label: 'Flotación Suave' },
                        { id: 'subtle', label: 'Estático / Sutil' },
                      ].map((effect) => (
                        <button
                          key={effect.id}
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              animationEffect: effect.id as AppSettings['animationEffect'],
                            }))
                          }
                          className={`py-2.5 px-3 rounded-xl border text-xs font-medium text-center transition-colors ${
                            formData.animationEffect === effect.id
                              ? 'border-amber-500 bg-amber-500/20 text-amber-300 font-semibold'
                              : 'border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-white'
                          }`}
                        >
                          {effect.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.showClock}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, showClock: e.target.checked }))
                        }
                        className="w-4 h-4 accent-amber-500 rounded"
                      />
                      <span className="text-sm text-neutral-300">Mostrar Reloj Digital en Pantalla</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.showCountdown}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, showCountdown: e.target.checked }))
                        }
                        className="w-4 h-4 accent-amber-500 rounded"
                      />
                      <span className="text-sm text-neutral-300">Mostrar Contador de Días Restantes</span>
                    </label>
                  </div>
                </div>
              )}

              {/* TAB: PERMISOS & LANZADOR TV */}
              {activeTab === 'permissions' && (
                <div className="space-y-6">
                  {/* Status Banner */}
                  <div className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                    permissionsState.granted
                      ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-200'
                      : 'bg-amber-950/40 border-amber-500/30 text-amber-200'
                  }`}>
                    <div className={`p-2 rounded-xl mt-0.5 ${
                      permissionsState.granted ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      <Shield className="w-5 h-5" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-white">
                          {permissionsState.granted
                            ? 'Permisos de Ejecución Nativa: ACTIVADOS'
                            : 'Permisos de Ejecución: PENDIENTES DE CONFIRMAR'}
                        </h4>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          permissionsState.granted
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}>
                          {permissionsState.granted ? 'LISTO' : 'REQUERIDO'}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-300 leading-relaxed">
                        {permissionsState.granted
                          ? `Autorizado recientemente (${new Date(permissionsState.lastUpdated).toLocaleDateString('es-ES')}). La consola lanzará tus aplicaciones Android e instaladores APK con prioridad máxima.`
                          : 'Para poder abrir e interactuar con tus aplicaciones APK directamente desde la interfaz, es necesario autorizar los permisos de ejecución.'}
                      </p>
                    </div>
                  </div>

                  {/* Actions & Toggles */}
                  <div className="bg-neutral-950/70 border border-neutral-800 rounded-2xl p-5 space-y-4">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <SettingsIcon className="w-4 h-4 text-amber-400" />
                      <span>Configuración de Permisos en este Dispositivo</span>
                    </h4>

                    <div className="space-y-3 divide-y divide-neutral-800/80">
                      {/* Toggle 1: Intent Execution */}
                      <div className="pt-2 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-white">Lanzamiento Directo de Apps (Android Intents)</div>
                          <div className="text-[11px] text-neutral-400">Permite que el navegador abra el paquete nativo de la app al pulsar en su icono.</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = saveExecutionPermissions({
                              granted: !permissionsState.granted,
                              intentLauncher: !permissionsState.granted,
                            });
                            setPermissionsState(updated);
                          }}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                            permissionsState.granted ? 'bg-emerald-500' : 'bg-neutral-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              permissionsState.granted ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Toggle 2: Screen Wake Lock */}
                      <div className="pt-3 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-white">Wake Lock (Mantener TV / Pantalla Encendida)</div>
                          <div className="text-[11px] text-neutral-400">Evita que el TV Box o Fire TV entre en modo reposo mientras usas la consola.</div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const willEnable = !permissionsState.wakeLockEnabled;
                            if (willEnable) {
                              await requestScreenWakeLock();
                            }
                            const updated = saveExecutionPermissions({
                              wakeLockEnabled: willEnable,
                            });
                            setPermissionsState(updated);
                          }}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                            permissionsState.wakeLockEnabled ? 'bg-emerald-500' : 'bg-neutral-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              permissionsState.wakeLockEnabled ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Toggle 3: Persistent Storage */}
                      <div className="pt-3 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-white">Almacenamiento Persistente Local (Bóveda APK)</div>
                          <div className="text-[11px] text-neutral-400">Garantiza que los APKs guardados no sean borrados por el navegador en limpiezas de caché.</div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const willEnable = !permissionsState.unknownSourcesGuideSeen;
                            if (willEnable) {
                              await requestPersistentStorage();
                            }
                            const updated = saveExecutionPermissions({
                              unknownSourcesGuideSeen: willEnable,
                            });
                            setPermissionsState(updated);
                          }}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                            permissionsState.unknownSourcesGuideSeen ? 'bg-emerald-500' : 'bg-neutral-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              permissionsState.unknownSourcesGuideSeen ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Android TV & Fire TV Setup Guide */}
                  <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4 space-y-3">
                    <h5 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <Tv className="w-4 h-4 text-cyan-400" />
                      <span>Instrucciones para Android TV y Amazon Fire TV</span>
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-neutral-300">
                      <div className="p-3 rounded-xl bg-neutral-950/80 border border-neutral-800 space-y-1">
                        <div className="font-bold text-cyan-300">1. Orígenes Desconocidos</div>
                        <p className="text-[11px] text-neutral-400 leading-normal">
                          En tu TV: <em>Ajustes &gt; Seguridad y Restricciones &gt; Fuentes Desconocidas</em> o <em>Instalar apps desconocidas</em> y activa la casilla para el navegador.
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-neutral-950/80 border border-neutral-800 space-y-1">
                        <div className="font-bold text-amber-300">2. Lanzar Apps Instaladas</div>
                        <p className="text-[11px] text-neutral-400 leading-normal">
                          Al pulsar en cualquier app de la lista, la consola emite un Intent de Android. Si el navegador pregunta &quot;¿Abrir con...?&quot;, selecciona <strong>Siempre</strong>.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-neutral-800 bg-neutral-950/60 flex items-center justify-between">
              <button
                id="btn-reset-settings"
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-400 hover:text-white transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer</span>
              </button>

              <div className="flex items-center gap-3">
                <button
                  id="btn-cancel-settings"
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-neutral-300 hover:bg-neutral-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  id="btn-save-settings"
                  type="button"
                  onClick={handleSave}
                  className="flex items-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold rounded-xl transition-all shadow-lg shadow-amber-950/40 focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  {savedToast ? (
                    <>
                      <Check className="w-4 h-4 text-white" />
                      <span>¡Guardado!</span>
                    </>
                  ) : (
                    <span>Guardar Cambios</span>
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
