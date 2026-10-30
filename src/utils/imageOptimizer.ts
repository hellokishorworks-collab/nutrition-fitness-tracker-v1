/**
 * Client-Side Image Optimizer and Validation Utility
 *
 * Enforces cost controls, lowers bandwidth usage, and improves mobile responsiveness
 * by downscaling camera captures before sending to Gemini multimodal API.
 */

export interface CompressionResult {
  dataUrl: string;
  originalSizeKb: number;
  compressedSizeKb: number;
  savingsPercent: number;
  mimeType: string;
}

export const MAX_IMAGE_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB maximum input (accommodates high-res smartphone camera RAW/HDR photos)
export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

/**
 * Validates and downscales an image file client-side.
 * Resolves with optimized base64 data URL and compression statistics.
 */
export async function optimizeFoodImage(
  file: File,
  maxDimension: number = 1280,
  quality: number = 0.80
): Promise<CompressionResult> {
  // 1. Validate file format if mimeType is specified
  const mimeType = file.type?.toLowerCase() || '';
  if (mimeType && !ALLOWED_MIME_TYPES.includes(mimeType) && !mimeType.startsWith('image/')) {
    throw new Error(
      `Unsupported format (${mimeType || 'unknown'}). Please choose a standard camera photo (JPEG, PNG, WEBP, or HEIC).`
    );
  }

  // 2. Validate input size limit (up to 50MB to support modern mobile camera captures)
  if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
    throw new Error(
      `Image is too large (${(file.size / (1024 * 1024)).toFixed(1)}MB). Please select a photo under 50MB.`
    );
  }

  const originalSizeKb = Math.round(file.size / 1024);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (readerEvent) => {
      const img = new Image();

      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Downscale while preserving aspect ratio if dimensions exceed maximum
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          // Fallback to original reader result if canvas 2D context fails
          resolve({
            dataUrl: readerEvent.target?.result as string,
            originalSizeKb,
            compressedSizeKb: originalSizeKb,
            savingsPercent: 0,
            mimeType: file.type || 'image/jpeg',
          });
          return;
        }

        // Draw and export compressed JPEG
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        let approxBinarySize = Math.round((compressedDataUrl.length * 3) / 4);

        // Adaptive second pass if image is still over 1.2MB
        if (approxBinarySize > 1.2 * 1024 * 1024) {
          compressedDataUrl = canvas.toDataURL('image/jpeg', 0.65);
          approxBinarySize = Math.round((compressedDataUrl.length * 3) / 4);
        }

        const compressedSizeKb = Math.round(approxBinarySize / 1024);
        const savingsPercent = Math.max(
          0,
          Math.round(((originalSizeKb - compressedSizeKb) / Math.max(1, originalSizeKb)) * 100)
        );

        resolve({
          dataUrl: compressedDataUrl,
          originalSizeKb,
          compressedSizeKb,
          savingsPercent,
          mimeType: 'image/jpeg',
        });
      };

      img.onerror = () => {
        reject(new Error('Failed to load image for compression. Please choose a valid image file.'));
      };

      img.src = readerEvent.target?.result as string;
    };

    reader.onerror = () => {
      reject(new Error('Failed to read image file from your device.'));
    };

    reader.readAsDataURL(file);
  });
}
