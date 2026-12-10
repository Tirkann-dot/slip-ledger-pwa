export interface PreparedSlipImage {
  imageHash: string;
  aiBase64: string;
  aiMimeType: 'image/jpeg';
  thumbnailDataUrl: string;
}

/** Computes a SHA-256 hex digest of an uploaded file for exact duplicate detection. */
export async function computeFileHash(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic fingerprint if crypto.subtle is unavailable on non-HTTPS LAN IP
  const view = new Uint8Array(buffer);
  let h1 = 0xdeadbeef ^ view.length;
  let h2 = 0x41c6ce57 ^ view.length;
  const step = Math.max(1, Math.floor(view.length / 4096));
  for (let i = 0; i < view.length; i += step) {
    const ch = view[i];
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb-${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}-${view.length}`;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้'));
    };
    img.src = objectUrl;
  });
}

function resizeToJpegDataUrl(img: HTMLImageElement, maxDimension: number, quality: number): string {
  const { naturalWidth: w, naturalHeight: h } = img;
  const scale = Math.min(1, maxDimension / Math.max(w, h));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ไม่สามารถประมวลผลรูปภาพได้');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Computes exact SHA-256 hash, creates a high-clarity JPEG for Gemini Vision,
 * and creates a compact thumbnail for local IndexedDB storage.
 */
export async function prepareSlipImage(file: File): Promise<PreparedSlipImage> {
  const [imageHash, img] = await Promise.all([computeFileHash(file), loadImageElement(file)]);
  const aiDataUrl = resizeToJpegDataUrl(img, 1280, 0.86);
  const thumbnailDataUrl = resizeToJpegDataUrl(img, 540, 0.72);
  const aiBase64 = aiDataUrl.split(',')[1] ?? '';

  return {
    imageHash,
    aiBase64,
    aiMimeType: 'image/jpeg',
    thumbnailDataUrl,
  };
}
