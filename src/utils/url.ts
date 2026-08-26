/**
 * URL normalization and safe external link utility
 */
export function ensureAbsoluteUrl(url?: string): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  
  // If already starts with http://, https://, market://, intent://
  if (/^(https?|market|intent):\/\//i.test(trimmed)) {
    return trimmed;
  }
  
  // If starts with www. or domain name without protocol
  return `https://${trimmed}`;
}

export function safeOpenExternalUrl(url?: string): boolean {
  const absoluteUrl = ensureAbsoluteUrl(url);
  if (!absoluteUrl) return false;
  
  try {
    const win = window.open(absoluteUrl, '_blank', 'noopener,noreferrer');
    if (win) {
      win.focus();
      return true;
    }
  } catch (e) {
    console.error('Failed to open external URL:', e);
  }
  return false;
}
