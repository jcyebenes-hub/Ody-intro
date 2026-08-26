import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import multer from 'multer';

const app = express();
const PORT = 3000;

// Ensure upload directory exists
const UPLOADS_DIR = path.join(process.cwd(), 'uploads', 'apks');
const DB_FILE = path.join(process.cwd(), 'uploads', 'cloud_apks.json');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Setup Multer for APK uploads with disk storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const cleanOrig = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e4);
    cb(null, `${uniqueSuffix}-${cleanOrig}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 250 * 1024 * 1024 } // Support up to 250MB APKs
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

interface CloudApkRecord {
  id: string;
  name: string;
  category: 'tv' | 'deportes' | 'cine' | 'series' | 'anime' | 'streaming' | 'infantil' | 'musica' | 'tools' | 'otros';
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
  compatibility: 'tv' | 'mobile' | 'universal';
  storedFilePath?: string;
  uploadedAt: number;
}

// Initial default cloud repository apps (empty - only user uploaded apps)
const DEFAULT_CLOUD_APPS: CloudApkRecord[] = [];

function getCloudApks(): CloudApkRecord[] {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        // Filter out any legacy dummy apps
        const dummyIds = [
          'cloud-magis-tv',
          'cloud-tivimate',
          'cloud-smarttube',
          'cloud-deportes-4k',
          'cloud-kodi-omega',
          'cloud-stremio',
        ];
        const realUploaded = parsed.filter((item: CloudApkRecord) => !dummyIds.includes(item.id));
        return realUploaded;
      }
    }
  } catch (err) {
    console.error('Error reading cloud apks db:', err);
  }
  return [];
}

function saveCloudApks(records: CloudApkRecord[]): void {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(records, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving cloud apks db:', err);
  }
}

// API Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', serverTime: new Date().toISOString() });
});

// GET list of all cloud APKs
app.get('/api/apks', (req, res) => {
  const apks = getCloudApks();
  res.json({ success: true, apks });
});

// UPLOAD an APK file to the Cloud server
app.post('/api/apks/upload', upload.single('apkFile'), (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ success: false, error: 'No se ha subido ningún archivo APK.' });
    }

    const { name, category, description, packageName, version, tag, tags, iconEmoji, iconImageUrl } = req.body;
    const cleanName = (name && name.trim()) || file.originalname.replace(/\.apk$/i, '').replace(/[-_.]+/g, ' ');
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1) + ' MB';
    const appCategory = category || 'tv';

    const categoryNames: Record<string, string> = {
      tv: 'IPTV & Canales',
      deportes: 'Deportes & Fútbol',
      cine: 'Cine & Películas',
      series: 'Series & Shows',
      anime: 'Anime & Animación',
      streaming: 'Centro Multimedia',
      infantil: 'Infantil & Familia',
      musica: 'Música & Radio',
      tools: 'Herramientas TV',
      otros: 'Otras Apps',
    };

    let parsedTags: string[] = [];
    if (tags) {
      if (Array.isArray(tags)) {
        parsedTags = tags;
      } else if (typeof tags === 'string') {
        try {
          parsedTags = JSON.parse(tags);
        } catch {
          parsedTags = tags.split(',').map((t: string) => t.trim()).filter(Boolean);
        }
      }
    }

    const newId = `cloud_uploaded_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const downloadUrl = `/api/apks/${newId}/download`;

    const newRecord: CloudApkRecord = {
      id: newId,
      name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
      category: appCategory,
      categoryName: categoryNames[appCategory] || 'Aplicación TV',
      color: appCategory === 'deportes' ? 'from-emerald-600 to-teal-800' :
             appCategory === 'cine' ? 'from-rose-600 to-red-900' :
             appCategory === 'series' ? 'from-blue-600 to-indigo-900' :
             appCategory === 'anime' ? 'from-purple-600 to-pink-700' :
             appCategory === 'streaming' ? 'from-sky-600 to-blue-800' :
             appCategory === 'infantil' ? 'from-yellow-500 to-amber-700' :
             appCategory === 'musica' ? 'from-emerald-600 to-teal-900' : 'from-amber-600 to-red-600',
      iconBg: appCategory === 'deportes' ? 'bg-emerald-600' :
              appCategory === 'cine' ? 'bg-rose-700' :
              appCategory === 'series' ? 'bg-blue-700' :
              appCategory === 'anime' ? 'bg-purple-600' :
              appCategory === 'streaming' ? 'bg-sky-600' :
              appCategory === 'infantil' ? 'bg-yellow-600' :
              appCategory === 'musica' ? 'bg-emerald-600' : 'bg-amber-600',
      tag: tag || (parsedTags.length > 0 ? parsedTags[0].toUpperCase() : 'NUBE PROPIA'),
      tags: parsedTags,
      description: description || `Archivo APK subido al servidor Ody Cloud (${sizeMb}).`,
      packageName: packageName || `com.ody.${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app'}.tv`,
      iconEmoji: iconEmoji || (appCategory === 'deportes' ? '⚽' : appCategory === 'cine' ? '🎬' : appCategory === 'series' ? '🍿' : appCategory === 'anime' ? '⚡' : '📺'),
      iconImageUrl: iconImageUrl || undefined,
      isInstalled: false,
      apkFileName: file.originalname,
      apkFileSize: sizeMb,
      version: version || 'v1.0.0',
      cloudDownloadUrl: downloadUrl,
      sourceName: 'Servidor Ody Nube',
      compatibility: 'universal',
      storedFilePath: file.path,
      uploadedAt: Date.now()
    };

    const current = getCloudApks();
    const updated = [newRecord, ...current];
    saveCloudApks(updated);

    res.json({ success: true, app: newRecord });
  } catch (err: any) {
    console.error('Error uploading APK:', err);
    res.status(500).json({ success: false, error: err.message || 'Error en el servidor al subir APK.' });
  }
});

// ADD remote URL link as Cloud APK
app.post('/api/apks/link', (req, res) => {
  try {
    const { name, url, category, description, packageName, version, tag, tags, iconEmoji, iconImageUrl } = req.body;
    if (!name || !url) {
      return res.status(400).json({ success: false, error: 'Nombre y URL de descarga son obligatorios.' });
    }

    const appCategory = category || 'tv';
    const categoryNames: Record<string, string> = {
      tv: 'IPTV & Canales',
      deportes: 'Deportes & Fútbol',
      cine: 'Cine & Películas',
      series: 'Series & Shows',
      anime: 'Anime & Animación',
      streaming: 'Centro Multimedia',
      infantil: 'Infantil & Familia',
      musica: 'Música & Radio',
      tools: 'Herramientas TV',
      otros: 'Otras Apps',
    };

    let parsedTags: string[] = [];
    if (tags) {
      if (Array.isArray(tags)) {
        parsedTags = tags;
      } else if (typeof tags === 'string') {
        try {
          parsedTags = JSON.parse(tags);
        } catch {
          parsedTags = tags.split(',').map((t: string) => t.trim()).filter(Boolean);
        }
      }
    }

    const newId = `cloud_link_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    const newRecord: CloudApkRecord = {
      id: newId,
      name: name.trim(),
      category: appCategory,
      categoryName: categoryNames[appCategory] || 'Aplicación TV',
      color: appCategory === 'deportes' ? 'from-emerald-600 to-teal-800' :
             appCategory === 'cine' ? 'from-rose-600 to-red-900' :
             appCategory === 'series' ? 'from-blue-600 to-indigo-900' :
             appCategory === 'anime' ? 'from-purple-600 to-pink-700' : 'from-amber-600 to-red-600',
      iconBg: appCategory === 'deportes' ? 'bg-emerald-600' :
              appCategory === 'cine' ? 'bg-rose-700' :
              appCategory === 'series' ? 'bg-blue-700' :
              appCategory === 'anime' ? 'bg-purple-600' : 'bg-amber-600',
      tag: tag || (parsedTags.length > 0 ? parsedTags[0].toUpperCase() : 'ENLACE NUBE'),
      tags: parsedTags,
      description: description || `Enlace directo en la nube listo para descargar e instalar.`,
      packageName: packageName || `com.ody.${name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app'}.tv`,
      iconEmoji: iconEmoji || (appCategory === 'deportes' ? '⚽' : appCategory === 'cine' ? '🎬' : appCategory === 'series' ? '🍿' : appCategory === 'anime' ? '⚡' : '📺'),
      iconImageUrl: iconImageUrl || undefined,
      isInstalled: false,
      apkFileName: `${name.toLowerCase().replace(/\s+/g, '_')}.apk`,
      apkFileSize: 'En la Nube',
      version: version || 'v1.0.0',
      cloudDownloadUrl: url.trim(),
      sourceName: 'Enlace Directo Nube',
      compatibility: 'universal',
      uploadedAt: Date.now()
    };

    const current = getCloudApks();
    const updated = [newRecord, ...current];
    saveCloudApks(updated);

    res.json({ success: true, app: newRecord });
  } catch (err: any) {
    console.error('Error linking APK:', err);
    res.status(500).json({ success: false, error: err.message || 'Error en el servidor al registrar enlace.' });
  }
});

// DOWNLOAD APK binary with correct Android MIME header
app.get('/api/apks/:id/download', (req, res) => {
  try {
    const { id } = req.params;
    const apks = getCloudApks();
    const target = apks.find((a) => a.id === id);

    if (!target) {
      return res.status(404).send('Aplicación no encontrada en la nube.');
    }

    if (target.storedFilePath && fs.existsSync(target.storedFilePath)) {
      const fileName = target.apkFileName || `${target.name}.apk`;
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      return res.sendFile(path.resolve(target.storedFilePath));
    }

    if (target.cloudDownloadUrl && target.cloudDownloadUrl.startsWith('http')) {
      return res.redirect(target.cloudDownloadUrl);
    }

    return res.status(404).send('Archivo binario no disponible en el almacenamiento.');
  } catch (err: any) {
    console.error('Error downloading APK:', err);
    res.status(500).send('Error al descargar archivo APK.');
  }
});

// DELETE APK from cloud
app.delete('/api/apks/:id', (req, res) => {
  try {
    const { id } = req.params;
    const apks = getCloudApks();
    const target = apks.find((a) => a.id === id);

    if (target && target.storedFilePath && fs.existsSync(target.storedFilePath)) {
      try {
        fs.unlinkSync(target.storedFilePath);
      } catch (e) {
        console.warn('Could not delete file from disk:', e);
      }
    }

    const filtered = apks.filter((a) => a.id !== id);
    saveCloudApks(filtered);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Servidor Ody TV & Nube APKs corriendo en http://0.0.0.0:${PORT}`);
  });
}

startServer();
