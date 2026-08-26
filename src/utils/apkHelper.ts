import { CustomTvApp } from '../types';

/**
 * Parses an uploaded APK file and generates a rich CustomTvApp metadata object
 */
export function parseApkFileToApp(file: File): CustomTvApp {
  const originalName = file.name || 'app.apk';
  const cleanName = originalName
    .replace(/\.apk$/i, '')
    .replace(/[-_.]+/g, ' ')
    .replace(/\b(v?\d+(\.\d+)*)\b/gi, '')
    .trim();

  const formattedName = cleanName
    ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1)
    : 'Nueva Aplicación';

  const sizeMb = (file.size / (1024 * 1024)).toFixed(1) + ' MB';
  const lower = originalName.toLowerCase();

  let category: CustomTvApp['category'] = 'deportes';
  let iconEmoji = '⚡';
  let color = 'from-amber-600 to-red-600';
  let iconBg = 'bg-amber-600';
  let tag = 'APK';
  let description = `Aplicación ${formattedName} cargada para TV Box Ody.`;

  if (
    lower.includes('iptv') ||
    lower.includes('tv') ||
    lower.includes('tdt') ||
    lower.includes('tivimate') ||
    lower.includes('player') ||
    lower.includes('tele')
  ) {
    category = 'tv';
    iconEmoji = '📺';
    color = 'from-amber-600 to-red-600';
    iconBg = 'bg-amber-600';
    tag = 'EN VIVO';
    description = `Reproductor de canales en directo y listas TV (${sizeMb}).`;
  } else if (
    lower.includes('futbol') ||
    lower.includes('sport') ||
    lower.includes('dazn') ||
    lower.includes('f1') ||
    lower.includes('laliga') ||
    lower.includes('moto') ||
    lower.includes('deporte') ||
    lower.includes('liga')
  ) {
    category = 'deportes';
    iconEmoji = '⚽';
    color = 'from-emerald-600 to-teal-800';
    iconBg = 'bg-emerald-600';
    tag = 'DEPORTES';
    description = `Retransmisiones de fútbol, carreras y deportes en directo (${sizeMb}).`;
  } else if (
    lower.includes('cine') ||
    lower.includes('movie') ||
    lower.includes('film') ||
    lower.includes('netflix') ||
    lower.includes('hbo') ||
    lower.includes('disney') ||
    lower.includes('peli')
  ) {
    category = 'cine';
    iconEmoji = '🎬';
    color = 'from-rose-600 to-red-900';
    iconBg = 'bg-rose-700';
    tag = 'CINE';
    description = `Catálogo de cine, estrenos y películas en alta definición (${sizeMb}).`;
  } else if (
    lower.includes('serie') ||
    lower.includes('show') ||
    lower.includes('prime') ||
    lower.includes('magis')
  ) {
    category = 'series';
    iconEmoji = '🍿';
    color = 'from-blue-600 to-indigo-900';
    iconBg = 'bg-blue-700';
    tag = 'SERIES';
    description = `Series de televisión, temporadas completas y novedades (${sizeMb}).`;
  } else if (
    lower.includes('kodi') ||
    lower.includes('stream') ||
    lower.includes('youtube') ||
    lower.includes('browser') ||
    lower.includes('media') ||
    lower.includes('smart')
  ) {
    category = 'streaming';
    iconEmoji = '🌐';
    color = 'from-sky-600 to-blue-800';
    iconBg = 'bg-sky-600';
    tag = 'STREAM';
    description = `Centro multimedia y streaming en TV Box (${sizeMb}).`;
  } else if (
    lower.includes('anime') ||
    lower.includes('crunchyroll') ||
    lower.includes('manga') ||
    lower.includes('otaku') ||
    lower.includes('animedroid')
  ) {
    category = 'anime';
    iconEmoji = '⚡';
    color = 'from-purple-600 to-pink-700';
    iconBg = 'bg-purple-600';
    tag = 'ANIME';
    description = `Series de animación japonesa, anime y manga (${sizeMb}).`;
  } else if (
    lower.includes('music') ||
    lower.includes('musica') ||
    lower.includes('spotify') ||
    lower.includes('radio')
  ) {
    category = 'musica';
    iconEmoji = '🎵';
    color = 'from-emerald-600 to-teal-900';
    iconBg = 'bg-emerald-600';
    tag = 'AUDIO';
    description = `Música, listas de reproducción y emisoras de radio (${sizeMb}).`;
  } else if (
    lower.includes('kid') ||
    lower.includes('infantil') ||
    lower.includes('dibujo') ||
    lower.includes('cartoon') ||
    lower.includes('nino')
  ) {
    category = 'infantil';
    iconEmoji = '🧸';
    color = 'from-yellow-500 to-amber-700';
    iconBg = 'bg-yellow-600';
    tag = 'INFANTIL';
    description = `Contenido para toda la familia y animación (${sizeMb}).`;
  }

  // Generate a clean Android package name
  const rawClean = originalName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const packageName = `com.ody.${rawClean.slice(0, 18) || 'tvapp'}.tv`;

  // Detect version if present in filename
  const versionMatch = originalName.match(/v?(\d+\.\d+(\.\d+)?)/i);
  const version = versionMatch ? `v${versionMatch[1]}` : 'v1.0.0';

  const newId = `app_apk_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  return {
    id: newId,
    name: formattedName,
    category,
    color,
    iconBg,
    tag,
    description,
    packageName,
    iconEmoji,
    isInstalled: false, // will trigger APK install dialog on first launch or auto-open
    apkFileName: originalName,
    apkFileSize: sizeMb,
    version,
  };
}
