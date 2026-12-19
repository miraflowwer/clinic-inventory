import { MAX_RECEIPT_IMAGE_WIDTH, RECEIPT_JPEG_QUALITY } from '../constants/config';

export async function compressReceiptImage(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read receipt photo.'));
      el.src = objectUrl;
    });

    const scale =
      img.width > MAX_RECEIPT_IMAGE_WIDTH
        ? MAX_RECEIPT_IMAGE_WIDTH / img.width
        : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not prepare image canvas.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL('image/jpeg', RECEIPT_JPEG_QUALITY);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
