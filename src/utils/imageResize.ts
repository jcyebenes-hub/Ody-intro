/**
 * Utility to process, resize, and compress app icon images to a crisp, lightweight square data URL
 */
export async function resizeAppIcon(
  file: File,
  targetSize = 160
): Promise<string> {
  return new Promise((resolve, reject) => {
    // Validate file is an image
    if (!file.type.startsWith('image/') && !file.name.match(/\.(png|jpe?g|webp|svg|gif|bmp|ico)$/i)) {
      reject(new Error('El archivo seleccionado no es una imagen válida'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const canvas = document.createElement('canvas');
      canvas.width = targetSize;
      canvas.height = targetSize;

      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) {
        reject(new Error('No se pudo inicializar el contexto de imagen'));
        return;
      }

      // High-quality image rendering
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Center crop to 1:1 square
      const srcWidth = img.naturalWidth || img.width;
      const srcHeight = img.naturalHeight || img.height;
      let cropX = 0;
      let cropY = 0;
      let cropWidth = srcWidth;
      let cropHeight = srcHeight;

      if (srcWidth > srcHeight) {
        cropWidth = srcHeight;
        cropX = (srcWidth - srcHeight) / 2;
      } else if (srcHeight > srcWidth) {
        cropHeight = srcWidth;
        cropY = (srcHeight - srcWidth) / 2;
      }

      ctx.clearRect(0, 0, targetSize, targetSize);
      ctx.drawImage(
        img,
        cropX,
        cropY,
        cropWidth,
        cropHeight,
        0,
        0,
        targetSize,
        targetSize
      );

      // Try WebP compression first for ultra-light storage footprint (< 8 KB)
      try {
        const webpData = canvas.toDataURL('image/webp', 0.88);
        if (webpData && webpData.startsWith('data:image/webp')) {
          resolve(webpData);
          return;
        }
      } catch {
        // Fallback to PNG
      }

      // PNG fallback with transparency
      try {
        const pngData = canvas.toDataURL('image/png');
        resolve(pngData);
      } catch (err) {
        reject(err || new Error('Error al generar la imagen reducida'));
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo cargar el archivo de imagen'));
    };

    img.src = objectUrl;
  });
}
