import React, { useState, useEffect, useRef } from 'react';
import { 
  Cloud, 
  Download, 
  Search, 
  Sparkles, 
  HardDrive, 
  CheckCircle2, 
  ExternalLink, 
  QrCode, 
  X, 
  Plus, 
  Layers, 
  Flame, 
  Tv, 
  Film, 
  ShieldCheck, 
  Trash2, 
  Smartphone, 
  Monitor,
  RefreshCw,
  Link,
  Play
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { CustomTvApp, AppSettings } from '../types';
import { CloudApkItem } from '../data/cloudApps';
import { saveApkToVault, getApkFromVault, triggerNativeApkDownload } from '../utils/apkVault';
import { parseApkFileToApp } from '../utils/apkHelper';
import { fetchCloudApks } from '../utils/cloudSync';

interface CloudStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => void;
  onSelectAppToInstall: (app: CustomTvApp) => void;
}

export const CloudStoreModal: React.FC<CloudStoreModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onSelectAppToInstall,
}) => {
  const [activeTab, setActiveTab] = useState<'cloud' | 'custom' | 'guide'>('cloud');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [qrApp, setQrApp] = useState<CloudApkItem | null>(null);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customCategory, setCustomCategory] = useState<CustomTvApp['category']>('tv');
  const [customDescription, setCustomDescription] = useState('');
  const [customSuccess, setCustomSuccess] = useState('');
  const [isUploadingApk, setIsUploadingApk] = useState(false);
  const [cloudApps, setCloudApps] = useState<CloudApkItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      fetchCloudApks()
        .then((apks) => {
          setCloudApps(apks as CloudApkItem[]);
        })
        .catch(() => {
          setCloudApps([]);
        });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Filter Cloud Apps
  const filteredCloudApps = cloudApps.filter((app) => {
    const matchesSearch = app.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (app.categoryName && app.categoryName.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesCategory = selectedCategory === 'all' || app.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  // Handle adding app from cloud repository to installedApps and triggering installation
  const handleInstallFromCloud = (cloudItem: CloudApkItem) => {
    // Check if already in settings.installedApps
    const existingIndex = (settings.installedApps || []).findIndex(
      (a) => a.packageName === cloudItem.packageName || a.id === cloudItem.id
    );

    const appToInstall: CustomTvApp = {
      ...cloudItem,
      apkDownloadUrl: cloudItem.cloudDownloadUrl,
      cloudSource: cloudItem.sourceName,
      isInstalled: false,
    };

    let updatedApps = [...(settings.installedApps || [])];
    if (existingIndex >= 0) {
      updatedApps[existingIndex] = { ...updatedApps[existingIndex], ...appToInstall };
    } else {
      updatedApps = [appToInstall, ...updatedApps];
    }

    onUpdateSettings({
      ...settings,
      installedApps: updatedApps,
    });

    onSelectAppToInstall(appToInstall);
    onClose();
  };

  // Add custom Cloud URL APK
  const handleAddCustomCloudUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !customUrl.trim()) return;

    const newApp: CustomTvApp = {
      id: `cloud_custom_${Date.now()}`,
      name: customName.trim(),
      category: customCategory,
      color: 'from-amber-600 to-red-600',
      iconBg: 'bg-amber-600',
      tag: 'NUBE',
      description: customDescription.trim() || `App añadida desde URL en la Nube Ody.`,
      packageName: `com.ody.${customName.toLowerCase().replace(/[^a-z0-9]/g, '')}.app`,
      iconEmoji: customCategory === 'deportes' ? '⚽' : customCategory === 'cine' ? '🎬' : customCategory === 'series' ? '🍿' : '📺',
      isInstalled: false,
      apkFileName: `${customName.toLowerCase().replace(/\s+/g, '_')}.apk`,
      apkFileSize: 'En la Nube',
      version: 'v1.0',
      apkDownloadUrl: customUrl.trim(),
      cloudSource: 'Enlace Nube Personalizado',
    };

    const updatedApps = [newApp, ...(settings.installedApps || [])];
    onUpdateSettings({
      ...settings,
      installedApps: updatedApps,
    });

    setCustomSuccess(`¡"${newApp.name}" añadida a la recámara! Abriendo instalador...`);
    setTimeout(() => {
      setCustomSuccess('');
      onSelectAppToInstall(newApp);
      onClose();
    }, 1200);
  };

  // Direct APK upload into IndexedDB Vault
  const handleDirectApkUpload = async (file: File) => {
    try {
      setIsUploadingApk(true);
      const parsedApp = parseApkFileToApp(file);
      await saveApkToVault(parsedApp.id, file, file.name);

      const updatedApps = [parsedApp, ...(settings.installedApps || [])];
      onUpdateSettings({
        ...settings,
        installedApps: updatedApps,
      });

      setIsUploadingApk(false);
      onSelectAppToInstall(parsedApp);
      onClose();
    } catch (err) {
      console.error('Error uploading APK to vault:', err);
      setIsUploadingApk(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="w-full max-w-4xl bg-neutral-900 border border-neutral-700/80 rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden relative">
        
        {/* TOP HEADER */}
        <div className="px-5 sm:px-8 py-4 sm:py-5 border-b border-white/10 flex items-center justify-between bg-black/40">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-amber-500 to-red-600 text-white shadow-lg">
              <Cloud className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
                <span>Nube de Aplicaciones Ody</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                  BÓVEDA CLOUD
                </span>
              </h2>
              <p className="text-xs text-neutral-400">
                Descarga e instala aplicaciones oficiales para tu TV Box o Móvil con 1 clic
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-neutral-400 hover:text-white transition-colors focus:outline-none"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* TABS NAVIGATION */}
        <div className="px-5 sm:px-8 pt-3 pb-2 border-b border-white/5 bg-neutral-950/40 flex items-center justify-between gap-3 overflow-x-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('cloud')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'cloud'
                  ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-950/40'
                  : 'bg-white/5 text-neutral-300 hover:bg-white/10'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Catálogo Nube ({cloudApps.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('custom')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'custom'
                  ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-950/40'
                  : 'bg-white/5 text-neutral-300 hover:bg-white/10'
              }`}
            >
              <Link className="w-3.5 h-3.5" />
              <span>Añadir Enlace APK / Subir</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'guide'
                  ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-950/40'
                  : 'bg-white/5 text-neutral-300 hover:bg-white/10'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Guía de Instalación</span>
            </button>
          </div>

          {/* Quick APK upload button */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".apk,application/vnd.android.package-archive"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleDirectApkUpload(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingApk}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isUploadingApk ? 'Guardando en Bóveda...' : 'Subir Archivo .APK'}</span>
            </button>
          </div>
        </div>

        {/* TAB 1: CLOUD REPOSITORY */}
        {activeTab === 'cloud' && (
          <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-5">
            {/* Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar en la Nube (Magis, TiviMate, Fútbol, YouTube, Kodi...)"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-950 border border-white/10 text-white placeholder-neutral-500 text-xs focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
                {[
                  { id: 'all', label: 'Todas' },
                  { id: 'tv', label: 'TV' },
                  { id: 'deportes', label: 'Deportes' },
                  { id: 'cine', label: 'Cine' },
                  { id: 'streaming', label: 'Streaming' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      selectedCategory === cat.id
                        ? 'bg-white/20 text-white'
                        : 'bg-neutral-950 text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Cloud Apps Grid */}
            {filteredCloudApps.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {filteredCloudApps.map((item) => {
                  const isAlreadyAdded = (settings.installedApps || []).some(
                    (a) => a.packageName === item.packageName || a.name.toLowerCase() === item.name.toLowerCase()
                  );

                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-neutral-950/80 border border-white/10 hover:border-amber-500/50 transition-all flex flex-col justify-between space-y-3 group"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className={`w-14 h-14 rounded-2xl ${item.iconBg} bg-gradient-to-br ${item.color} flex items-center justify-center text-white text-2xl shadow-lg shrink-0`}>
                          <span>{item.iconEmoji || '📺'}</span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-bold text-sm text-white group-hover:text-amber-300 truncate">
                              {item.name}
                            </h4>
                            <span className="px-2 py-0.5 rounded bg-neutral-800 text-[10px] font-mono text-amber-400 font-semibold shrink-0">
                              {item.apkFileSize}
                            </span>
                          </div>
                          <p className="text-xs text-neutral-400 line-clamp-2 mt-1 leading-snug">
                            {item.description}
                          </p>
                          <div className="flex items-center gap-2 mt-2 text-[10px] text-neutral-400">
                            <span className="text-emerald-400 font-semibold">{item.sourceName}</span>
                            <span>•</span>
                            <span>{item.version}</span>
                            {item.tag && (
                              <>
                                <span>•</span>
                                <span className="text-amber-400 font-bold">{item.tag}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                        {/* Show QR for scanning on TV Box */}
                        <button
                          type="button"
                          onClick={() => setQrApp(item)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300 text-xs font-semibold transition-colors"
                          title="Ver código QR para descargar en TV Box"
                        >
                          <QrCode className="w-3.5 h-3.5 text-amber-400" />
                          <span className="hidden sm:inline">QR TV</span>
                        </button>

                        {/* Direct install / download button */}
                        <button
                          type="button"
                          onClick={() => handleInstallFromCloud(item)}
                          className="flex-1 flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-red-600 hover:from-amber-400 hover:to-red-500 text-white font-bold text-xs shadow-md shadow-amber-950/40 active:scale-95 transition-all"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Instalar en este Dispositivo</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 rounded-3xl bg-neutral-950/80 border border-white/10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 mx-auto flex items-center justify-center">
                  <Cloud className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-white">No hay aplicaciones en la Nube todavía</h3>
                <p className="text-xs text-neutral-400 max-w-md mx-auto">
                  Sube tus propios archivos .APK o añade un enlace directo en la pestaña "Añadir Enlace APK / Subir".
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('custom')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs shadow-md active:scale-95 transition-all"
                >
                  <Link className="w-3.5 h-3.5" />
                  <span>Subir / Añadir APK</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ADD CUSTOM URL OR APK */}
        {activeTab === 'custom' && (
          <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-neutral-200 text-xs flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong>Bóveda y Recámara de Aplicaciones:</strong> Guarda cualquier enlace directo a un archivo <code>.apk</code> en la nube o sube el archivo desde tu almacenamiento para tenerlo siempre disponible para instalar con 1 toque.
              </div>
            </div>

            {customSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>{customSuccess}</span>
              </div>
            )}

            <form onSubmit={handleAddCustomCloudUrl} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-neutral-300">Nombre de la Aplicación *</label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Ej: Magis TV, Tele Latino, VLC TV"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-neutral-300">Categoría</label>
                  <select
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-400"
                  >
                    <option value="tv">Televisión / IPTV</option>
                    <option value="deportes">Deportes & Fútbol</option>
                    <option value="cine">Cine & Películas</option>
                    <option value="series">Series & Streaming</option>
                    <option value="streaming">Centro Multimedia</option>
                    <option value="musica">Música & Radio</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-neutral-300">Enlace Directo de Descarga APK en la Nube *</label>
                <input
                  type="url"
                  required
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://ejemplo.com/descargas/miapp.apk"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-neutral-300">Descripción (Opcional)</label>
                <input
                  type="text"
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  placeholder="Ej: Canales en directo 4K y partidos del fin de semana"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs shadow-lg active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>Guardar en la Recámara Cloud</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 3: INSTALLATION GUIDE */}
        {activeTab === 'guide' && (
          <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-5 text-neutral-300 text-xs leading-relaxed">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-400" />
              <span>Cómo Instalar Aplicaciones en Android TV / TV Box / Móvil</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-neutral-950 border border-white/10 space-y-2">
                <div className="w-7 h-7 rounded-full bg-amber-500 text-neutral-950 font-bold flex items-center justify-center text-xs">
                  1
                </div>
                <h4 className="font-bold text-white text-sm">Descarga con 1 Toque</h4>
                <p className="text-neutral-400 text-xs">
                  Pulsa en <strong>"Instalar en este Dispositivo"</strong>. El navegador descargará el archivo <code>.apk</code> oficial directamente al almacenamiento de tu TV Box o teléfono.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-950 border border-white/10 space-y-2">
                <div className="w-7 h-7 rounded-full bg-amber-500 text-neutral-950 font-bold flex items-center justify-center text-xs">
                  2
                </div>
                <h4 className="font-bold text-white text-sm">Permisos de Android</h4>
                <p className="text-neutral-400 text-xs">
                  Si Android muestra el aviso <em>"Por seguridad, tu dispositivo no puede instalar apps desconocidas"</em>, toca en <strong>Ajustes</strong> y marca <strong>"Permitir desde esta fuente"</strong>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-950 border border-white/10 space-y-2">
                <div className="w-7 h-7 rounded-full bg-amber-500 text-neutral-950 font-bold flex items-center justify-center text-xs">
                  3
                </div>
                <h4 className="font-bold text-white text-sm">Disfrutar en Ody TV</h4>
                <p className="text-neutral-400 text-xs">
                  Pulsa <strong>Instalar</strong>. Al completarse, la app se registrará automáticamente en tu menú Ody TV para abrirla directamente con tu mando o pantalla táctil.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* QR CODE OVERLAY MODAL */}
        {qrApp && (
          <div className="absolute inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-neutral-900 border border-neutral-700 rounded-3xl p-6 text-center space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-white text-sm flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-amber-400" />
                  <span>Escanear para Instalar en TV Box</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setQrApp(null)}
                  className="p-1 rounded-lg hover:bg-white/10 text-neutral-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 bg-white rounded-2xl mx-auto w-fit shadow-xl">
                <QRCodeSVG
                  value={qrApp.cloudDownloadUrl || 'https://ody-tv.app'}
                  size={180}
                  level="M"
                  includeMargin={false}
                />
              </div>

              <div className="space-y-1">
                <div className="font-bold text-white text-sm">{qrApp.name}</div>
                <p className="text-[11px] text-neutral-400">
                  Apunta con la cámara de tu TV Box o lector de códigos para iniciar la descarga directa.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setQrApp(null)}
                className="w-full py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-semibold"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
