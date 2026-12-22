/**
 * Client-side canvas JPEG compression for job Before/After photos and Photo-to-Quote uploads.
 * Keeps images compact so Firestore cloud sync (max ~890 KB per workspace doc) and localStorage stay healthy.
 */
export async function compressImageFile(
  file: File,
  options?: { maxWidth?: number; quality?: number; maxBytes?: number }
): Promise<{ dataUrl: string; mimeType: string }> {
  const maxWidth = options?.maxWidth ?? 800;
  const startQuality = options?.quality ?? 0.68;
  const maxBytes = options?.maxBytes ?? 140_000;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: String(reader.result), mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        let quality = startQuality;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > maxBytes * 1.37 && quality > 0.32) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve({ dataUrl, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
