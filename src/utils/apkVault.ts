/**
 * IndexedDB storage for large APK binaries (.apk files)
 * Allows storing full APKs locally in the device's persistent storage without localStorage 5MB limit.
 */

const DB_NAME = 'OdyApkVaultDB';
const DB_VERSION = 1;
const STORE_NAME = 'apk_files';

export interface StoredApkRecord {
  appId: string;
  fileName: string;
  fileSize: string;
  blob: Blob;
  uploadedAt: number;
}

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported in this environment'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'appId' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Saves a binary APK file to IndexedDB
 */
export async function saveApkToVault(appId: string, file: File | Blob, fileName: string): Promise<boolean> {
  try {
    const db = await openVaultDB();
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1) + ' MB';

    const record: StoredApkRecord = {
      appId,
      fileName,
      fileSize: sizeMb,
      blob: file,
      uploadedAt: Date.now(),
    };

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const putRequest = store.put(record);

      putRequest.onsuccess = () => resolve(true);
      putRequest.onerror = () => reject(putRequest.error);
    });
  } catch (err) {
    console.error('Error saving APK to vault:', err);
    return false;
  }
}

/**
 * Retrieves a stored APK record from IndexedDB
 */
export async function getApkFromVault(appId: string): Promise<StoredApkRecord | null> {
  try {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const getRequest = store.get(appId);

      getRequest.onsuccess = () => resolve(getRequest.result || null);
      getRequest.onerror = () => reject(getRequest.error);
    });
  } catch (err) {
    console.error('Error reading APK from vault:', err);
    return null;
  }
}

/**
 * Checks if an APK is in local vault storage
 */
export async function hasApkInVault(appId: string): Promise<boolean> {
  try {
    const record = await getApkFromVault(appId);
    return !!record;
  } catch {
    return false;
  }
}

/**
 * Deletes an APK from the vault
 */
export async function deleteApkFromVault(appId: string): Promise<boolean> {
  try {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const delRequest = store.delete(appId);

      delRequest.onsuccess = () => resolve(true);
      delRequest.onerror = () => reject(delRequest.error);
    });
  } catch {
    return false;
  }
}

/**
 * Triggers a real native download / package installer intent for an APK file on Android / PC.
 */
export function triggerNativeApkDownload(blobOrUrl: Blob | string, fileName: string): void {
  try {
    let downloadUrl: string;
    let isCreatedBlob = false;

    if (typeof blobOrUrl === 'string') {
      downloadUrl = blobOrUrl;
    } else {
      downloadUrl = URL.createObjectURL(blobOrUrl);
      isCreatedBlob = true;
    }

    const cleanFileName = fileName.endsWith('.apk') ? fileName : `${fileName}.apk`;

    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = cleanFileName;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      document.body.removeChild(a);
      if (isCreatedBlob) {
        URL.revokeObjectURL(downloadUrl);
      }
    }, 1500);
  } catch (err) {
    console.error('Error triggering native APK download:', err);
  }
}
