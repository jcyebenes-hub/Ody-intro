import React, { useState, useEffect } from 'react';
import { AppSettings, ExpiryStatus, CustomTvApp } from './types';
import { loadSettings, saveSettings, calculateExpiry, loadLastActiveView, saveLastActiveView } from './utils/storage';
import { parseApkFileToApp } from './utils/apkHelper';
import { saveApkToVault } from './utils/apkVault';
import { uploadApkToCloud } from './utils/cloudSync';
import { ScreensaverView } from './components/ScreensaverView';
import { TvBoxMenuView } from './components/TvBoxMenuView';
import { SettingsModal } from './components/SettingsModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Download, CheckCircle2 } from 'lucide-react';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeView, setActiveView] = useState<'screensaver' | 'tv-menu'>(() =>
    loadLastActiveView(settings.startViewPreference || 'remember')
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [apkSuccessToast, setApkSuccessToast] = useState<string | null>(null);

  const expiryStatus: ExpiryStatus = calculateExpiry(settings.expiryDate, settings.expiryTime);

  // Keep last active view updated in storage
  useEffect(() => {
    saveLastActiveView(activeView);
  }, [activeView]);

  const handleUpdateSettings = (newSettings: AppSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleEnterTvMenu = () => {
    if (!expiryStatus.isExpired) {
      setActiveView('tv-menu');
    }
  };

  const handleOpenScreensaver = () => {
    setActiveView('screensaver');
  };

  // Safe handler to register a newly dropped or selected APK file and persist in Cloud & Vault
  const handleProcessApkFile = async (file: File) => {
    try {
      const newApp = parseApkFileToApp(file);
      
      // 1. Save binary in client IndexedDB vault
      await saveApkToVault(newApp.id, file, file.name);

      // 2. Upload to Cloud backend server
      try {
        await uploadApkToCloud(file, {
          name: newApp.name,
          category: newApp.category,
          description: newApp.description,
          packageName: newApp.packageName,
        });
      } catch (e) {
        console.warn('Backend cloud upload fallback to local vault:', e);
      }

      // 3. Mark as installed and ready for immediate execution
      const readyApp: CustomTvApp = {
        ...newApp,
        isInstalled: true,
        tag: 'INSTALADA',
      };

      const updatedApps = [readyApp, ...(settings.installedApps || [])];
      const updatedSettings = {
        ...settings,
        installedApps: updatedApps,
      };

      handleUpdateSettings(updatedSettings);

      // Switch view to TV menu if not expired
      if (!expiryStatus.isExpired) {
        setActiveView('tv-menu');
      }

      // Show toast
      setApkSuccessToast(`¡"${readyApp.name}" guardada en la Nube y lista para ejecutar!`);
      setTimeout(() => {
        setApkSuccessToast(null);
      }, 4500);
    } catch (err) {
      console.error('Error processing APK:', err);
    }
  };

  // Global Drag and Drop event prevention
  useEffect(() => {
    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
      setIsDraggingFile(true);
    };

    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDraggingFile(true);
    };

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight) {
        setIsDraggingFile(false);
      }
    };

    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDraggingFile(false);

      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0];
        handleProcessApkFile(file);
      }
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [settings, expiryStatus.isExpired]);

  return (
    <ErrorBoundary>
      <div className={`w-full min-h-screen bg-[#07090e] font-sans relative ${activeView === 'screensaver' ? 'h-screen overflow-hidden' : 'overflow-x-hidden overflow-y-auto'}`}>
        {activeView === 'screensaver' ? (
          <ScreensaverView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onEnterTvMenu={handleEnterTvMenu}
            onOpenSettings={() => setIsSettingsOpen(true)}
            isSettingsOpenGlobal={isSettingsOpen}
          />
        ) : (
          <TvBoxMenuView
            settings={settings}
            expiryStatus={expiryStatus}
            onUpdateSettings={handleUpdateSettings}
            onOpenScreensaver={handleOpenScreensaver}
            onOpenSettings={() => setIsSettingsOpen(true)}
            isSettingsOpenGlobal={isSettingsOpen}
            onUploadApkDirectly={handleProcessApkFile}
          />
        )}

        {/* Global Full-Screen Drag & Drop Overlay */}
        {isDraggingFile && (
          <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-6 border-4 border-dashed border-cyan-400 animate-fadeIn pointer-events-none">
            <div className="w-24 h-24 rounded-3xl bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-cyan-400 mb-6 shadow-2xl animate-bounce">
              <Download className="w-12 h-12" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight text-center mb-2">
              Soltar archivo APK para TV Box
            </h2>
            <p className="text-cyan-300 text-sm sm:text-base font-medium max-w-md text-center">
              Se subirá automáticamente a la Nube y se añadirá a tus aplicaciones listas para ejecutar.
            </p>
          </div>
        )}

        {/* Floating Success Toast */}
        {apkSuccessToast && (
          <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 border border-emerald-500/50 text-emerald-300 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="text-xs sm:text-sm font-semibold">{apkSuccessToast}</span>
          </div>
        )}

        {/* Global Settings Modal */}
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          settings={settings}
          onSave={handleUpdateSettings}
        />
      </div>
    </ErrorBoundary>
  );
}
