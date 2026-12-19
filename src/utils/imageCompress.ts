import { MAX_RECEIPT_IMAGE_WIDTH, RECEIPT_JPEG_QUALITY } from '../constants/config';

const RECEIPT_THUMB_MAX_WIDTH = 180;
const RECEIPT_THUMB_QUALITY = 0.68;

export interface CompressedReceiptResult {
  imageDataUrl: string;
  thumbnailDataUrl: string;
}

export function createThumbnailFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  maxWidth: number = RECEIPT_THUMB_MAX_WIDTH,
  quality: number = RECEIPT_THUMB_QUALITY
): string {
  const scale = sourceCanvas.width > maxWidth ? maxWidth / sourceCanvas.width : 1;
  const width = Math.max(1, Math.round(sourceCanvas.width * scale));
  const height = Math.max(1, Math.round(sourceCanvas.height * scale));

  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = width;
  thumbCanvas.height = height;
  const ctx = thumbCanvas.getContext('2d');
  if (!ctx) {
    return sourceCanvas.toDataURL('image/jpeg', quality);
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(sourceCanvas, 0, 0, width, height);
  return thumbCanvas.toDataURL('image/jpeg', quality);
}

async function decodeImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement fallback
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read receipt photo.'));
      el.src = objectUrl;
    });
    return {
      width: img.width,
      height: img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function compressReceiptImageWithThumbnail(
  file: File
): Promise<CompressedReceiptResult> {
  const source = await decodeImageSource(file);
  try {
    const scale =
      source.width > MAX_RECEIPT_IMAGE_WIDTH
        ? MAX_RECEIPT_IMAGE_WIDTH / source.width
        : 1;
    const width = Math.max(1, Math.round(source.width * scale));
    const height = Math.max(1, Math.round(source.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not prepare image canvas.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    source.draw(ctx, width, height);

    const imageDataUrl = canvas.toDataURL('image/jpeg', RECEIPT_JPEG_QUALITY);
    const thumbnailDataUrl = createThumbnailFromCanvas(canvas);
    return { imageDataUrl, thumbnailDataUrl };
  } finally {
    source.cleanup();
  }
}

export async function compressReceiptImage(file: File): Promise<string> {
  const { imageDataUrl } = await compressReceiptImageWithThumbnail(file);
  return imageDataUrl;
}

