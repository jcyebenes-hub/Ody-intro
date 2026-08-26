import React, { useEffect, useState } from 'react';
import { 
  Play, 
  ExternalLink, 
  Download, 
  RotateCcw, 
  X, 
  Tv, 
  ShieldCheck, 
  Gamepad2, 
  Sparkles,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  FileCode,
  Flame,
  Info
} from 'lucide-react';
import { CustomTvApp } from '../types';
import { launchNativeAndroidApp } from '../utils/cloudSync';
import { triggerNativeApkDownload, getApkFromVault } from '../utils/apkVault';
import { ensureAbsoluteUrl } from '../utils/url';
import { getExecutionPermissions, requestScreenWakeLock, getDeviceInfo } from '../utils/permissionHelper';

interface AppExecutionModalProps {
  app: CustomTvApp | null;
  onClose: () => void;
  onReinstallRequest?: (app: CustomTvApp) => void;
  onRequestPermissions?: () => void;
  deviceLabel: string;
}

export const AppExecutionModal: React.FC<AppExecutionModalProps> = ({
  app,
  onClose,
  onReinstallRequest,
  onRequestPermissions,
  deviceLabel,
}) => {
  const [hasLaunched, setHasLaunched] = useState(false);
  const [hasVaultBinary, setHasVaultBinary] = useState(false);
  const [permissionsState, setPermissionsState] = useState(getExecutionPermissions());
  const deviceInfo = getDeviceInfo();

  useEffect(() => {
    if (app) {
      setHasLaunched(true);
      setPermissionsState(getExecutionPermissions());
      requestScreenWakeLock();

      // Check if binary is in vault
      getApkFromVault(app.id).then((rec) => {
        setHasVaultBinary(!!rec);
      });

      // Auto trigger the Android Intent or Web URL immediately
      launchNativeAndroidApp(app.packageName || '', app.appUrl);
    }
  }, [app]);

  if (!app) return null;

  const handleLaunchAgain = () => {
    requestScreenWakeLock();
    launchNativeAndroidApp(app.packageName || '', app.appUrl);
  };

  const handleOpenApkInstaller = async () => {
    try {
      const vaultRecord = await getApkFromVault(app.id);
      if (vaultRecord && vaultRecord.blob) {
        triggerNativeApkDownload(vaultRecord.blob, vaultRecord.fileName || `${app.name}.apk`);
      } else if (app.apkDownloadUrl) {
        triggerNativeApkDownload(app.apkDownloadUrl, app.apkFileName || `${app.name}.apk`);
      } else {
        window.location.href = `/api/apks/${app.id}/download`;
      }
    } catch (e) {
      console.warn('Install trigger error:', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl flex items-center justify-center p-3 sm:p-6 animate-fadeIn overflow-y-auto">
      <div className="w-full max-w-lg bg-neutral-900/95 border border-white/15 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 text-center relative overflow-hidden my-auto max-h-[95vh] overflow-y-auto">
        
        {/* Glow backdrop */}
        <div className="absolute -top-32 -left-32 w-64 h-64 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-64 h-64 bg-emerald-600/15 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-neutral-300 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* App Icon Large */}
        <div className="relative mx-auto w-20 h-20 sm:w-24 sm:h-24">
          <div className={`w-full h-full rounded-3xl ${app.iconBg || 'bg-amber-600'} bg-gradient-to-br ${app.color || 'from-amber-600 to-red-600'} flex items-center justify-center text-white text-3xl sm:text-4xl shadow-2xl overflow-hidden`}>
            {app.iconImageUrl ? (
              <img
                src={app.iconImageUrl}
                alt={app.name}
                className="w-full h-full object-cover rounded-3xl"
              />
            ) : app.iconEmoji ? (
              <span>{app.iconEmoji}</span>
            ) : (
              <Tv className="w-10 h-10 sm:w-12 sm:h-12" />
            )}
          </div>
          <div className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-emerald-500 text-neutral-950 ring-4 ring-neutral-900 shadow-md">
            <Play className="w-4 h-4 fill-current" />
          </div>
        </div>

        {/* App Title and Status */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider">
            <Gamepad2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>EJECUTANDO EN {deviceLabel.toUpperCase()}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight pt-1">
            {app.name}
          </h2>
          <p className="text-xs text-neutral-400 max-w-sm mx-auto line-clamp-2">
            {app.description}
          </p>
        </div>

        {/* Permission and Execution Indicators */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
          <div className="p-2.5 rounded-xl bg-neutral-950 border border-emerald-500/30 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] text-neutral-400 block font-semibold">Permisos Lanzador</span>
              <span className="text-xs font-bold text-emerald-300 truncate block">Autorizados ✓</span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-neutral-950 border border-amber-500/30 flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] text-neutral-400 block font-semibold">Pantalla TV</span>
              <span className="text-xs font-bold text-amber-300 truncate block">Wake Lock Activo</span>
            </div>
          </div>
        </div>

        {/* Package info */}
        {app.packageName && (
          <div className="p-2 rounded-xl bg-neutral-950/80 border border-white/10 text-[11px] font-mono text-amber-300 truncate max-w-sm mx-auto flex items-center justify-between px-3">
            <span className="text-neutral-500 font-sans text-[10px] uppercase font-bold">Paquete Android:</span>
            <span className="font-semibold">{app.packageName}</span>
          </div>
        )}

        {/* Status card */}
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center gap-2.5 text-emerald-300 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Llamada de ejecución nativa enviada al sistema.</span>
        </div>

        {/* Action buttons */}
        <div className="space-y-2 pt-1">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
            {/* Re-trigger launch */}
            <button
              type="button"
              onClick={handleLaunchAgain}
              className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-neutral-950 font-black text-xs sm:text-sm shadow-xl active:scale-95 transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Abrir App de Nuevo</span>
            </button>

            {/* Direct Package Installer Opener */}
            <button
              type="button"
              onClick={handleOpenApkInstaller}
              className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-bold transition-all"
              title="Abrir el paquete APK descargado para instalarlo"
            >
              <FileCode className="w-4 h-4" />
              <span>Abrir Instalador .APK</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {/* Web fallback if appUrl */}
            {app.appUrl && (
              <a
                href={ensureAbsoluteUrl(app.appUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Modo Web</span>
              </a>
            )}

            {/* Check/manage permissions */}
            {onRequestPermissions && (
              <button
                type="button"
                onClick={onRequestPermissions}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-300 text-xs font-semibold"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Gestor de Permisos</span>
              </button>
            )}
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-neutral-400 hover:text-white transition-colors underline decoration-dotted"
          >
            Volver a la Consola Ody
          </button>
        </div>

      </div>
    </div>
  );
};
