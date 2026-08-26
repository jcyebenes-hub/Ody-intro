import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Tv,
  Smartphone,
  Sparkles,
  X,
  AlertTriangle,
  Play,
  Download,
  Eye,
  Settings,
  ChevronDown,
  ChevronUp,
  Flame,
  HelpCircle,
  Radio
} from 'lucide-react';
import {
  getExecutionPermissions,
  saveExecutionPermissions,
  requestScreenWakeLock,
  requestPersistentStorage,
  getDeviceInfo,
  ExecutionPermissionsState
} from '../utils/permissionHelper';

interface AppPermissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPermissionsGranted?: () => void;
  pendingAppName?: string;
  sourceContext?: 'launch' | 'install' | 'manual';
}

export const AppPermissionModal: React.FC<AppPermissionModalProps> = ({
  isOpen,
  onClose,
  onPermissionsGranted,
  pendingAppName,
  sourceContext = 'launch',
}) => {
  const [permissions, setPermissions] = useState<ExecutionPermissionsState>(getExecutionPermissions());
  const [showGuide, setShowGuide] = useState(false);
  const [activeGuideTab, setActiveGuideTab] = useState<'android_tv' | 'fire_tv' | 'mobile'>('android_tv');
  const [isGranting, setIsGranting] = useState(false);
  const [grantSuccess, setGrantSuccess] = useState(false);

  const deviceInfo = getDeviceInfo();

  useEffect(() => {
    if (isOpen) {
      setPermissions(getExecutionPermissions());
      setGrantSuccess(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGrantAll = async () => {
    setIsGranting(true);

    try {
      // 1. Request real browser APIs
      await requestScreenWakeLock();
      await requestPersistentStorage();

      // 2. Persist granted state
      const updated = saveExecutionPermissions({
        granted: true,
        intentLauncher: true,
        wakeLockEnabled: true,
        autoLaunchConfirmed: true,
      });
      setPermissions(updated);

      setGrantSuccess(true);

      setTimeout(() => {
        setIsGranting(false);
        if (onPermissionsGranted) {
          onPermissionsGranted();
        }
        onClose();
      }, 700);
    } catch (e) {
      console.warn('Error granting permissions:', e);
      setIsGranting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-3 sm:p-5 animate-fadeIn overflow-y-auto">
      <div className="w-full max-w-xl bg-neutral-900 border border-emerald-500/30 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 relative my-auto max-h-[95vh] overflow-y-auto">
        
        {/* Glow backdrop */}
        <div className="absolute -top-20 -left-20 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-neutral-950 shadow-lg shadow-emerald-950/40">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
                <span>Permisos de Ejecución Ody TV</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                  AUTORIZACIÓN
                </span>
              </h2>
              <p className="text-xs text-neutral-400">
                Permite a Ody ejecutar e instalar aplicaciones descargadas desde la nube.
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

        {/* Pending App Banner if triggered during launch */}
        {pendingAppName && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-red-500/15 to-transparent border border-amber-500/30 flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 shrink-0">
              <Play className="w-4 h-4 fill-current" />
            </div>
            <div className="min-w-0 flex-1 text-left">
              <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider block">
                Solicitud de Lanzamiento
              </span>
              <span className="text-xs font-bold text-white truncate block">
                Ejecutar "{pendingAppName}" en tu dispositivo
              </span>
            </div>
          </div>
        )}

        {/* Device Detection Badge */}
        <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-neutral-950/80 border border-white/5 text-xs text-neutral-400">
          <div className="flex items-center gap-2">
            {deviceInfo.isAndroidTv ? (
              <Tv className="w-4 h-4 text-cyan-400" />
            ) : (
              <Smartphone className="w-4 h-4 text-emerald-400" />
            )}
            <span>
              Entorno: <strong className="text-white">{deviceInfo.isAndroidTv ? 'Android TV / TV Box' : deviceInfo.isAndroid ? 'Android Móvil / Tablet' : 'Navegador Web / Smart TV'}</strong>
            </span>
          </div>
          <span className="font-mono text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
            Nativo Compatible
          </span>
        </div>

        {/* Permissions list */}
        <div className="space-y-2.5">
          {/* Permission 1: App Launcher */}
          <div className="p-3.5 rounded-2xl bg-neutral-950 border border-emerald-500/20 flex items-start gap-3 text-left">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0 mt-0.5">
              <Play className="w-4 h-4 fill-current" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-xs">Lanzador Directo de Apps (Android Intents)</span>
                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                  Requerido ✓
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                Permite a Ody abrir y ejecutar cualquier paquete APK instalado en tu televisor (Magis TV, IPTV Smarters, Kodi, etc.) con 1 toque sin salir del menú.
              </p>
            </div>
          </div>

          {/* Permission 2: Unknown Sources Installation */}
          <div className="p-3.5 rounded-2xl bg-neutral-950 border border-cyan-500/20 flex items-start gap-3 text-left">
            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 shrink-0 mt-0.5">
              <Download className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-xs">Instalación Directa de APKs (Fuentes Desconocidas)</span>
                <span className="text-[10px] font-bold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-md">
                  Habilitado ✓
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                Autoriza la descarga directa de paquetes binarios desde tu servidor Cloud para que Android los instale de forma segura.
              </p>
            </div>
          </div>

          {/* Permission 3: Wake Lock */}
          <div className="p-3.5 rounded-2xl bg-neutral-950 border border-amber-500/20 flex items-start gap-3 text-left">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 shrink-0 mt-0.5">
              <Flame className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-xs">Mantener Pantalla Activa (Wake Lock TV)</span>
                <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md">
                  Recomendado
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                Evita que el televisor o la pantalla del móvil se apaguen o entren en reposo mientras disfrutas de tus canales, series o partidos.
              </p>
            </div>
          </div>
        </div>

        {/* Collapsible Android TV / Fire TV Guide */}
        <div className="rounded-2xl bg-neutral-950/60 border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowGuide(!showGuide)}
            className="w-full p-3 flex items-center justify-between text-xs text-neutral-300 hover:text-white font-semibold transition-colors"
          >
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-cyan-400" />
              <span>¿Cómo permitir "Orígenes Desconocidos" en tu Android TV?</span>
            </div>
            {showGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showGuide && (
            <div className="p-4 pt-1 space-y-3 border-t border-white/5 text-xs text-neutral-300 animate-fadeIn">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveGuideTab('android_tv')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    activeGuideTab === 'android_tv'
                      ? 'bg-cyan-500 text-neutral-950'
                      : 'bg-neutral-800 text-neutral-400'
                  }`}
                >
                  Android TV / Google TV
                </button>
                <button
                  type="button"
                  onClick={() => setActiveGuideTab('fire_tv')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    activeGuideTab === 'fire_tv'
                      ? 'bg-cyan-500 text-neutral-950'
                      : 'bg-neutral-800 text-neutral-400'
                  }`}
                >
                  Fire TV Stick
                </button>
                <button
                  type="button"
                  onClick={() => setActiveGuideTab('mobile')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    activeGuideTab === 'mobile'
                      ? 'bg-cyan-500 text-neutral-950'
                      : 'bg-neutral-800 text-neutral-400'
                  }`}
                >
                  Android Móvil
                </button>
              </div>

              {activeGuideTab === 'android_tv' && (
                <ol className="list-decimal list-inside space-y-1 text-neutral-400 text-[11px] pl-1">
                  <li>Ve a <strong className="text-white">Ajustes / Configuración</strong> en tu Android TV.</li>
                  <li>Selecciona <strong className="text-white">Seguridad y restricciones</strong> (o Aplicaciones &gt; Acceso especial).</li>
                  <li>Entra en <strong className="text-white">Instalar aplicaciones desconocidas</strong>.</li>
                  <li>Activa el interruptor en tu <strong className="text-emerald-400">Navegador / Ody TV</strong> para autorizarlo.</li>
                </ol>
              )}

              {activeGuideTab === 'fire_tv' && (
                <ol className="list-decimal list-inside space-y-1 text-neutral-400 text-[11px] pl-1">
                  <li>Ve a <strong className="text-white">Configuración &gt; Mi Fire TV</strong>.</li>
                  <li>Entra en <strong className="text-white">Opciones para desarrolladores</strong>.</li>
                  <li>Activa <strong className="text-white">Depuración ADB</strong> y <strong className="text-emerald-400">Apps de fuentes desconocidas</strong> en "Activado".</li>
                </ol>
              )}

              {activeGuideTab === 'mobile' && (
                <ol className="list-decimal list-inside space-y-1 text-neutral-400 text-[11px] pl-1">
                  <li>Al descargar el APK, pulsa sobre la notificación o el archivo descargado.</li>
                  <li>Si aparece el aviso de seguridad, pulsa en <strong className="text-white">Configuración</strong>.</li>
                  <li>Marca la casilla <strong className="text-emerald-400">Confiar en esta fuente</strong> e instala la app.</li>
                </ol>
              )}
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="pt-2 flex items-center justify-end gap-3 border-t border-white/5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleGrantAll}
            disabled={isGranting}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-neutral-950 font-black text-xs sm:text-sm shadow-xl shadow-emerald-950/40 active:scale-95 transition-all"
          >
            {grantSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>¡Permisos Autorizados!</span>
              </>
            ) : isGranting ? (
              <>
                <span className="w-4 h-4 border-2 border-neutral-950 border-t-transparent rounded-full animate-spin" />
                <span>Autorizando...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Autorizar Permisos y Ejecutar</span>
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};
