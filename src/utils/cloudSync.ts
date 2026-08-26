import { CustomTvApp } from '../types';
import { executeAppPackage } from './permissionHelper';

export interface CloudApk {
  id: string;
  name: string;
  category: CustomTvApp['category'];
  categoryName: string;
  color: string;
  iconBg: string;
  tag: string;
  tags?: string[];
  description: string;
  packageName: string;
  iconEmoji: string;
  iconImageUrl?: string;
  isInstalled: boolean;
  apkFileName: string;
  apkFileSize: string;
  version: string;
  cloudDownloadUrl: string;
  sourceName: string;
  rating?: string;
  compatibility?: 'tv' | 'mobile' | 'universal';
  uploadedAt?: number;
}

/**
 * Fetches all available APKs in the Cloud repository from the backend server
 */
export async function fetchCloudApks(): Promise<CloudApk[]> {
  try {
    const res = await fetch('/api/apks');
    if (!res.ok) {
      throw new Error(`HTTP error ${res.status}`);
    }
    const data = await res.json();
    if (data.success && Array.isArray(data.apks)) {
      return data.apks;
    }
    return [];
  } catch (err) {
    console.warn('Could not fetch cloud apks from backend, using local fallback:', err);
    return [];
  }
}

/**
 * Uploads a physical APK file to the Cloud server
 */
export async function uploadApkToCloud(
  file: File,
  metadata?: {
    name?: string;
    category?: string;
    description?: string;
    packageName?: string;
    tag?: string;
    tags?: string[];
    iconEmoji?: string;
    iconImageUrl?: string;
  },
  onProgress?: (percent: number) => void
): Promise<CloudApk | null> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/apks/upload', true);

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 100);
          onProgress(pct);
        }
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          if (res.success && res.app) {
            resolve(res.app);
          } else {
            reject(new Error(res.error || 'Error al procesar archivo en el servidor.'));
          }
        } catch (e) {
          reject(new Error('Respuesta inválida del servidor.'));
        }
      } else {
        reject(new Error(`Error ${xhr.status}: ${xhr.statusText}`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Error de conexión con el servidor al subir el archivo.'));
    };

    const formData = new FormData();
    formData.append('apkFile', file);
    if (metadata?.name) formData.append('name', metadata.name);
    if (metadata?.category) formData.append('category', metadata.category);
    if (metadata?.description) formData.append('description', metadata.description);
    if (metadata?.packageName) formData.append('packageName', metadata.packageName);
    if (metadata?.tag) formData.append('tag', metadata.tag);
    if (metadata?.tags) formData.append('tags', JSON.stringify(metadata.tags));
    if (metadata?.iconEmoji) formData.append('iconEmoji', metadata.iconEmoji);
    if (metadata?.iconImageUrl) formData.append('iconImageUrl', metadata.iconImageUrl);

    xhr.send(formData);
  });
}

/**
 * Links a direct Cloud URL as an APK in the repository
 */
export async function linkCloudApkUrl(data: {
  name: string;
  url: string;
  category?: string;
  description?: string;
  tag?: string;
  tags?: string[];
  iconEmoji?: string;
  iconImageUrl?: string;
}): Promise<CloudApk | null> {
  try {
    const res = await fetch('/api/apks/link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    if (result.success && result.app) {
      return result.app;
    }
    throw new Error(result.error || 'Error al guardar enlace en la nube');
  } catch (err: any) {
    console.error('Error linking cloud APK:', err);
    throw err;
  }
}

/**
 * Deletes an APK from the cloud
 */
export async function deleteCloudApk(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/apks/${id}`, { method: 'DELETE' });
    const result = await res.json();
    return !!result.success;
  } catch {
    return false;
  }
}

/**
 * Triggers the native Android intent to launch an installed package
 */
export function launchNativeAndroidApp(packageName: string, appUrl?: string): void {
  try {
    executeAppPackage(packageName, { appUrl });
  } catch (err) {
    console.error('Error launching app:', err);
  }
}
