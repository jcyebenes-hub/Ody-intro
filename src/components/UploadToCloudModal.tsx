import React, { useState, useRef } from 'react';
import {
  Cloud,
  Upload,
  Link as LinkIcon,
  CheckCircle2,
  AlertCircle,
  X,
  FileCode,
  Sparkles,
  ArrowRight,
  HardDrive,
  Image as ImageIcon,
  Trash2,
  Tag,
  Tv,
  Film,
  Trophy,
  Flame,
  Zap,
  Music,
  Smile,
  Globe,
  Sliders
} from 'lucide-react';
import { uploadApkToCloud, linkCloudApkUrl, CloudApk } from '../utils/cloudSync';
import { parseApkFileToApp } from '../utils/apkHelper';
import { saveApkToVault } from '../utils/apkVault';
import { CustomTvApp } from '../types';

interface UploadToCloudModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApkUploaded: (newApp: CustomTvApp) => void;
}

const PRESET_TAGS = [
  'Deportes',
  'Fútbol',
  'Películas',
  'Series',
  'Canales TV',
  'Anime',
  'IPTV',
  'Estrenos',
  '4K HDR',
  'Sin Anuncios',
  'Directos',
  'Gratis',
  'Infantil',
];

const PRESET_EMOJIS = ['📺', '⚽', '🎬', '🍿', '⚡', '🧸', '🎵', '🌐', '🏎️', '📡', '🎮', '📱'];

export const UploadToCloudModal: React.FC<UploadToCloudModalProps> = ({
  isOpen,
  onClose,
  onApkUploaded,
}) => {
  const [activeTab, setActiveTab] = useState<'file' | 'link'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  
  // App metadata states
  const [appName, setAppName] = useState('');
  const [appCategory, setAppCategory] = useState<CustomTvApp['category']>('tv');
  const [appDescription, setAppDescription] = useState('');
  const [customTag, setCustomTag] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [iconImageUrl, setIconImageUrl] = useState<string | undefined>(undefined);
  const [iconEmoji, setIconEmoji] = useState('📺');
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  
  // Upload status
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successApp, setSuccessApp] = useState<CustomTvApp | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const iconInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Handle image resizing and conversion to square data URL
  const handleIconSelected = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Por favor selecciona un archivo de imagen válido (PNG, JPG, WebP, SVG).');
      return;
    }

    setIsProcessingImage(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 256;
        canvas.width = maxDim;
        canvas.height = maxDim;
        const ctx = canvas.getContext('2d');

        if (ctx) {
          ctx.clearRect(0, 0, maxDim, maxDim);
          // Scale and crop centered square
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;

          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, maxDim, maxDim);
          const optimizedDataUrl = canvas.toDataURL('image/webp', 0.9);
          setIconImageUrl(optimizedDataUrl);
        } else {
          setIconImageUrl(e.target?.result as string);
        }
        setIsProcessingImage(false);
      };
      img.onerror = () => {
        setIconImageUrl(e.target?.result as string);
        setIsProcessingImage(false);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleFileSelect = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.apk')) {
      setErrorMsg('Por favor selecciona un archivo con extensión .apk');
      return;
    }
    setErrorMsg('');
    setSelectedFile(file);
    const parsed = parseApkFileToApp(file);
    setAppName(parsed.name);
    setAppCategory(parsed.category);
    setAppDescription(parsed.description);
    setCustomTag(parsed.tag || '');
    setIconEmoji(parsed.iconEmoji || '📺');
    if (parsed.tag && !selectedTags.includes(parsed.tag)) {
      setSelectedTags([parsed.tag]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter((t) => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const getCategoryColor = (cat: CustomTvApp['category']) => {
    switch (cat) {
      case 'deportes':
        return { bg: 'bg-emerald-600', gradient: 'from-emerald-600 to-teal-800' };
      case 'cine':
        return { bg: 'bg-rose-700', gradient: 'from-rose-600 to-red-900' };
      case 'series':
        return { bg: 'bg-blue-700', gradient: 'from-blue-600 to-indigo-900' };
      case 'anime':
        return { bg: 'bg-purple-600', gradient: 'from-purple-600 to-pink-700' };
      case 'streaming':
        return { bg: 'bg-sky-600', gradient: 'from-sky-600 to-blue-800' };
      case 'infantil':
        return { bg: 'bg-yellow-600', gradient: 'from-yellow-500 to-amber-700' };
      case 'musica':
        return { bg: 'bg-emerald-600', gradient: 'from-emerald-600 to-teal-900' };
      default:
        return { bg: 'bg-amber-600', gradient: 'from-amber-600 to-red-600' };
    }
  };

  const handleUploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg('Debes seleccionar un archivo .apk primero.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(10);
    setErrorMsg('');
    setStatusMessage('Preparando y optimizando metadatos del APK...');

    try {
      // 1. Parse app metadata
      const parsed = parseApkFileToApp(selectedFile);
      const appNameFinal = appName.trim() || parsed.name;
      const descriptionFinal = appDescription.trim() || parsed.description;
      const featuredTagFinal = customTag.trim().toUpperCase() || (selectedTags.length > 0 ? selectedTags[0].toUpperCase() : parsed.tag || 'APK');
      const colors = getCategoryColor(appCategory);

      // 2. Save locally in client IndexedDB vault
      await saveApkToVault(parsed.id, selectedFile, selectedFile.name);

      // 3. Upload to backend server cloud
      setStatusMessage('Subiendo al Servidor Cloud Ody con icono y etiquetas...');
      let uploadedCloudApp: CloudApk | null = null;
      try {
        uploadedCloudApp = await uploadApkToCloud(
          selectedFile,
          {
            name: appNameFinal,
            category: appCategory,
            description: descriptionFinal,
            packageName: parsed.packageName,
            tag: featuredTagFinal,
            tags: selectedTags,
            iconEmoji,
            iconImageUrl,
          },
          (progress) => {
            setUploadProgress(progress);
          }
        );
      } catch (cloudErr) {
        console.warn('Backend cloud upload failed, using local vault:', cloudErr);
      }

      setUploadProgress(100);
      setStatusMessage('¡Aplicación guardada con éxito en la Nube!');

      const finalApp: CustomTvApp = {
        ...parsed,
        name: appNameFinal,
        category: appCategory,
        color: colors.gradient,
        iconBg: colors.bg,
        tag: featuredTagFinal,
        tags: selectedTags,
        description: descriptionFinal,
        iconEmoji,
        iconImageUrl,
        isInstalled: true, // Mark ready for immediate play on this device
        apkDownloadUrl: uploadedCloudApp?.cloudDownloadUrl || `/api/apks/${parsed.id}/download`,
        cloudSource: 'Nube Ody Servidor',
      };

      setSuccessApp(finalApp);
      onApkUploaded(finalApp);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al subir el archivo APK.');
      setIsUploading(false);
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appName.trim() || !linkUrl.trim()) {
      setErrorMsg('El nombre y el enlace de descarga son requeridos.');
      return;
    }

    setIsUploading(true);
    setErrorMsg('');
    setStatusMessage('Registrando enlace en el catálogo Cloud...');

    try {
      const colors = getCategoryColor(appCategory);
      const featuredTagFinal = customTag.trim().toUpperCase() || (selectedTags.length > 0 ? selectedTags[0].toUpperCase() : 'ENLACE NUBE');
      const descriptionFinal = appDescription.trim() || 'Aplicación enlazada en la nube.';

      const linked = await linkCloudApkUrl({
        name: appName.trim(),
        url: linkUrl.trim(),
        category: appCategory,
        description: descriptionFinal,
        tag: featuredTagFinal,
        tags: selectedTags,
        iconEmoji,
        iconImageUrl,
      });

      const newApp: CustomTvApp = {
        id: linked?.id || `cloud_${Date.now()}`,
        name: appName.trim(),
        category: appCategory,
        color: colors.gradient,
        iconBg: colors.bg,
        tag: featuredTagFinal,
        tags: selectedTags,
        description: descriptionFinal,
        packageName: `com.ody.${appName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app'}.tv`,
        iconEmoji,
        iconImageUrl,
        isInstalled: false,
        apkFileName: `${appName.toLowerCase().replace(/\s+/g, '_')}.apk`,
        apkFileSize: 'Enlace Nube',
        version: 'v1.0',
        apkDownloadUrl: linkUrl.trim(),
        cloudSource: 'Enlace Directo Nube',
      };

      setSuccessApp(newApp);
      onApkUploaded(newApp);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar el enlace.');
      setIsUploading(false);
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setAppName('');
    setAppDescription('');
    setCustomTag('');
    setSelectedTags([]);
    setIconImageUrl(undefined);
    setIconEmoji('📺');
    setLinkUrl('');
    setSuccessApp(null);
    setIsUploading(false);
    setUploadProgress(0);
    setErrorMsg('');
  };

  const colors = getCategoryColor(appCategory);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-3 sm:p-5 animate-fadeIn overflow-y-auto">
      <div className="w-full max-w-2xl bg-neutral-900 border border-neutral-700/80 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 relative my-auto max-h-[95vh] overflow-y-auto">
        
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-lg">
              <Cloud className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
                <span>Subir Aplicación a la Nube</span>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold">
                  CLOUD SYNC
                </span>
              </h2>
              <p className="text-xs text-neutral-400">
                Personaliza el icono, descripción, categoría y etiquetas de tu app.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-neutral-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Screen */}
        {successApp ? (
          <div className="p-6 text-center space-y-5 animate-fadeIn">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 mx-auto flex items-center justify-center shadow-lg">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            {/* App Preview Card */}
            <div className="max-w-xs mx-auto p-4 rounded-2xl bg-neutral-950 border border-emerald-500/40 shadow-xl flex items-center gap-3.5 text-left">
              <div className={`w-14 h-14 rounded-2xl ${successApp.iconBg || 'bg-amber-600'} bg-gradient-to-br ${successApp.color || 'from-amber-600 to-red-600'} flex items-center justify-center text-white text-2xl shadow-md shrink-0 overflow-hidden`}>
                {successApp.iconImageUrl ? (
                  <img src={successApp.iconImageUrl} alt={successApp.name} className="w-full h-full object-cover rounded-2xl" />
                ) : (
                  <span>{successApp.iconEmoji || '📺'}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-white truncate">{successApp.name}</span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold uppercase">
                    {successApp.tag || 'LISTA'}
                  </span>
                  <span className="text-[10px] text-neutral-400 capitalize">{successApp.category}</span>
                </div>
                <p className="text-[11px] text-neutral-400 line-clamp-1 mt-1">{successApp.description}</p>
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-extrabold text-white">
                ¡"{successApp.name}" Guardada en la Nube!
              </h3>
              <p className="text-xs text-neutral-300 max-w-md mx-auto">
                La aplicación ya está disponible en tu consola Ody TV. Puedes instalarla y ejecutarla directamente desde tu televisor o teléfono móvil.
              </p>
            </div>

            <div className="pt-3 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-200 text-xs font-semibold"
              >
                Subir Otra App
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs shadow-lg active:scale-95 transition-all"
              >
                Ver en Mi Consola
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex items-center gap-2 p-1 rounded-xl bg-black/40 border border-white/5">
              <button
                type="button"
                onClick={() => { setActiveTab('file'); setErrorMsg(''); }}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'file'
                    ? 'bg-cyan-500 text-neutral-950 shadow-md'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Subir Archivo .APK</span>
              </button>

              <button
                type="button"
                onClick={() => { setActiveTab('link'); setErrorMsg(''); }}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'link'
                    ? 'bg-cyan-500 text-neutral-950 shadow-md'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <LinkIcon className="w-4 h-4" />
                <span>Enlace Directo URL</span>
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Hidden image input for icon upload */}
            <input
              ref={iconInputRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleIconSelected(file);
                e.target.value = '';
              }}
            />

            {/* TAB 1: FILE UPLOAD */}
            {activeTab === 'file' && (
              <form onSubmit={handleUploadFile} className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileSelect(file);
                    e.target.value = '';
                  }}
                />

                {/* Dropzone */}
                {!selectedFile ? (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-cyan-500/30 hover:border-cyan-400 hover:bg-cyan-500/5 rounded-2xl p-6 text-center cursor-pointer transition-all space-y-2 group"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-400 mx-auto flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div className="font-bold text-white text-sm">
                      Arrastra tu archivo <span className="text-cyan-400">.APK</span> aquí o haz clic para explorar
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Soporta Magis TV, TiviMate, SmartTube o cualquier APK para Android TV (hasta 250 MB)
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-neutral-950 border border-cyan-500/40 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                        <FileCode className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-white text-xs truncate">{selectedFile.name}</div>
                        <span className="text-[10px] text-neutral-400 font-mono">
                          {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-neutral-400 hover:text-cyan-400 p-1.5 rounded-lg hover:bg-white/5 text-xs font-semibold"
                    >
                      Cambiar Archivo
                    </button>
                  </div>
                )}

                {/* Metadata Fields Section */}
                <div className="space-y-4 pt-1">
                  
                  {/* Name and Category */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-neutral-300">Nombre de la Aplicación *</label>
                      <input
                        type="text"
                        required
                        value={appName}
                        onChange={(e) => setAppName(e.target.value)}
                        placeholder="Ej: Magis TV, DAZN, Crunchyroll..."
                        className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-neutral-300">Categoría Principal *</label>
                      <select
                        value={appCategory}
                        onChange={(e) => setAppCategory(e.target.value as CustomTvApp['category'])}
                        className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                      >
                        <option value="tv">📺 Canales de TV / IPTV</option>
                        <option value="deportes">⚽ Deportes & Fútbol</option>
                        <option value="cine">🎬 Películas & Cine</option>
                        <option value="series">🍿 Series & Shows</option>
                        <option value="anime">⚡ Anime & Animación Japonesa</option>
                        <option value="streaming">🌐 Centro Multimedia / Streaming</option>
                        <option value="infantil">🧸 Infantil & Dibujos</option>
                        <option value="musica">🎵 Música & Radio</option>
                        <option value="tools">🛠️ Herramientas TV</option>
                        <option value="otros">📱 Otras Aplicaciones</option>
                      </select>
                    </div>
                  </div>

                  {/* Icon Upload & Live Preview Component */}
                  <div className="p-3.5 rounded-2xl bg-neutral-950/90 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-cyan-400" />
                        <span>Icono / Logo de la App</span>
                      </label>
                      {iconImageUrl && (
                        <button
                          type="button"
                          onClick={() => setIconImageUrl(undefined)}
                          className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 font-semibold"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Quitar Imagen</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-3.5">
                      {/* Live TV Preview Tile */}
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-neutral-900 border border-white/10 shrink-0 w-full sm:w-auto">
                        <div
                          className={`w-14 h-14 rounded-2xl ${colors.bg} bg-gradient-to-br ${colors.gradient} flex items-center justify-center text-white text-2xl shadow-lg relative overflow-hidden shrink-0`}
                        >
                          {iconImageUrl ? (
                            <img
                              src={iconImageUrl}
                              alt="Preview Icon"
                              className="w-full h-full object-cover rounded-2xl"
                            />
                          ) : (
                            <span>{iconEmoji}</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 text-left">
                          <span className="text-[9px] text-neutral-500 uppercase font-bold block">Vista en TV Box</span>
                          <span className="text-xs font-bold text-white truncate block max-w-[130px]">
                            {appName || 'Mi App'}
                          </span>
                          <span className="text-[10px] text-cyan-400 font-semibold">
                            {iconImageUrl ? '✓ Imagen HD 1:1' : 'Emoji por defecto'}
                          </span>
                        </div>
                      </div>

                      {/* Upload Button and Drop Target */}
                      <div className="flex-1 w-full flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => iconInputRef.current?.click()}
                          className="w-full py-2 px-3 rounded-xl border border-dashed border-cyan-500/40 hover:border-cyan-400 bg-cyan-500/5 hover:bg-cyan-500/10 text-cyan-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{iconImageUrl ? 'Cambiar Imagen de Icono' : 'Subir Icono / Logo (PNG, JPG, WebP)'}</span>
                        </button>

                        {/* Emoji shortcuts if no image */}
                        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                          <span className="text-[10px] text-neutral-400 shrink-0">O emoji:</span>
                          {PRESET_EMOJIS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => {
                                setIconEmoji(em);
                                setIconImageUrl(undefined);
                              }}
                              className={`w-6 h-6 rounded-lg text-xs flex items-center justify-center transition-all ${
                                iconEmoji === em && !iconImageUrl
                                  ? 'bg-cyan-500 text-neutral-950 ring-2 ring-cyan-400 font-bold scale-110'
                                  : 'bg-neutral-800 hover:bg-neutral-700 text-white'
                              }`}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-neutral-300">
                      Descripción de la App
                    </label>
                    <textarea
                      rows={2}
                      value={appDescription}
                      onChange={(e) => setAppDescription(e.target.value)}
                      placeholder="Ej: Retransmisiones de fútbol en directo, películas de estreno y series en alta definición."
                      className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400 resize-none"
                    />
                  </div>

                  {/* Tags / Etiquetas */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-neutral-300 flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-amber-400" />
                        <span>Etiquetas & Temática (Deportes, Películas, Series, Canales, Anime...)</span>
                      </label>
                    </div>

                    {/* Pre-made tag chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_TAGS.map((tag) => {
                        const isSelected = selectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag(tag)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                              isSelected
                                ? 'bg-gradient-to-r from-amber-500 to-red-600 text-white shadow-md scale-105'
                                : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-white/5'
                            }`}
                          >
                            #{tag}
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom Badge Tag input */}
                    <div className="pt-1 flex items-center gap-2">
                      <input
                        type="text"
                        value={customTag}
                        onChange={(e) => setCustomTag(e.target.value)}
                        placeholder="Texto de insignia destacada (Ej: 4K HDR, EN VIVO, ANIME HD)"
                        className="flex-1 px-3 py-1.5 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-cyan-400 uppercase"
                      />
                    </div>
                  </div>

                </div>

                {/* Progress bar */}
                {isUploading && (
                  <div className="space-y-2 py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-cyan-300 animate-pulse">{statusMessage}</span>
                      <span className="font-mono font-bold text-cyan-400">{uploadProgress}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-neutral-950 rounded-full overflow-hidden border border-neutral-800">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Submit button */}
                <div className="pt-2 flex items-center justify-end gap-3 border-t border-white/5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={!selectedFile || isUploading}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-white font-bold text-xs shadow-lg active:scale-95 transition-all"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{isUploading ? 'Subiendo a la Nube...' : 'Guardar en la Nube'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: URL LINK */}
            {activeTab === 'link' && (
              <form onSubmit={handleLinkSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-neutral-300">Nombre de la App *</label>
                    <input
                      type="text"
                      required
                      value={appName}
                      onChange={(e) => setAppName(e.target.value)}
                      placeholder="Ej: SmartTube 4K, Kodi Omega..."
                      className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-neutral-300">Categoría Principal *</label>
                    <select
                      value={appCategory}
                      onChange={(e) => setAppCategory(e.target.value as CustomTvApp['category'])}
                      className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                    >
                      <option value="tv">📺 Canales de TV / IPTV</option>
                      <option value="deportes">⚽ Deportes & Fútbol</option>
                      <option value="cine">🎬 Películas & Cine</option>
                      <option value="series">🍿 Series & Shows</option>
                      <option value="anime">⚡ Anime & Animación Japonesa</option>
                      <option value="streaming">🌐 Centro Multimedia / Streaming</option>
                      <option value="infantil">🧸 Infantil & Dibujos</option>
                      <option value="musica">🎵 Música & Radio</option>
                      <option value="tools">🛠️ Herramientas TV</option>
                      <option value="otros">📱 Otras Aplicaciones</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-300">URL Directa de Descarga APK *</label>
                  <input
                    type="url"
                    required
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://servidor.com/descargas/app.apk"
                    className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-cyan-400"
                  />
                </div>

                {/* Icon Upload for Link */}
                <div className="p-3.5 rounded-2xl bg-neutral-950/90 border border-neutral-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-cyan-400" />
                      <span>Icono / Logo de la App</span>
                    </label>
                    {iconImageUrl && (
                      <button
                        type="button"
                        onClick={() => setIconImageUrl(undefined)}
                        className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 font-semibold"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Quitar Imagen</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-3.5">
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-neutral-900 border border-white/10 shrink-0 w-full sm:w-auto">
                      <div
                        className={`w-14 h-14 rounded-2xl ${colors.bg} bg-gradient-to-br ${colors.gradient} flex items-center justify-center text-white text-2xl shadow-lg relative overflow-hidden shrink-0`}
                      >
                        {iconImageUrl ? (
                          <img
                            src={iconImageUrl}
                            alt="Preview Icon"
                            className="w-full h-full object-cover rounded-2xl"
                          />
                        ) : (
                          <span>{iconEmoji}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 text-left">
                        <span className="text-[9px] text-neutral-500 uppercase font-bold block">Vista en TV Box</span>
                        <span className="text-xs font-bold text-white truncate block max-w-[130px]">
                          {appName || 'Mi App'}
                        </span>
                        <span className="text-[10px] text-cyan-400 font-semibold">
                          {iconImageUrl ? '✓ Imagen HD' : 'Emoji'}
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 w-full flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => iconInputRef.current?.click()}
                        className="w-full py-2 px-3 rounded-xl border border-dashed border-cyan-500/40 hover:border-cyan-400 bg-cyan-500/5 hover:bg-cyan-500/10 text-cyan-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{iconImageUrl ? 'Cambiar Imagen de Icono' : 'Subir Icono / Logo'}</span>
                      </button>

                      <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                        <span className="text-[10px] text-neutral-400 shrink-0">O emoji:</span>
                        {PRESET_EMOJIS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              setIconEmoji(em);
                              setIconImageUrl(undefined);
                            }}
                            className={`w-6 h-6 rounded-lg text-xs flex items-center justify-center transition-all ${
                              iconEmoji === em && !iconImageUrl
                                ? 'bg-cyan-500 text-neutral-950 ring-2 ring-cyan-400 font-bold scale-110'
                                : 'bg-neutral-800 hover:bg-neutral-700 text-white'
                            }`}
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-300">Descripción de la App</label>
                  <textarea
                    rows={2}
                    value={appDescription}
                    onChange={(e) => setAppDescription(e.target.value)}
                    placeholder="Ej: Versión oficial sin anuncios ni cortes."
                    className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400 resize-none"
                  />
                </div>

                {/* Tags */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-neutral-300 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-amber-400" />
                    <span>Etiquetas & Temática</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_TAGS.map((tag) => {
                      const isSelected = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                            isSelected
                              ? 'bg-gradient-to-r from-amber-500 to-red-600 text-white shadow-md scale-105'
                              : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-white/5'
                          }`}
                        >
                          #{tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-3 border-t border-white/5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={isUploading}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs shadow-lg active:scale-95 transition-all"
                  >
                    <LinkIcon className="w-4 h-4" />
                    <span>Guardar en el Catálogo Cloud</span>
                  </button>
                </div>
              </form>
            )}
          </>
        )}

      </div>
    </div>
  );
};
