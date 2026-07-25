"use client";

/**
 * Longest edge we send to the API. Claude's high-resolution vision tier tops
 * out at 2576px, and plate characters are large enough that going higher only
 * costs tokens.
 */
const MAX_EDGE = 2576;
const JPEG_QUALITY = 0.85;

/**
 * Downscale a camera photo before upload. Modern phone cameras produce files
 * far larger than the API accepts, so this is load-bearing, not an
 * optimisation. Falls back to the original file if anything goes wrong — the
 * route will reject an oversized upload with a clear message.
 */
export async function resizeForUpload(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    const scale = Math.min(1, MAX_EDGE / Math.max(width, height));

    if (scale === 1 && file.size <= 4 * 1024 * 1024) {
      bitmap.close();
      return file;
    }

    const targetWidth = Math.round(width * scale);
    const targetHeight = Math.round(height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
    );
    if (!blob) return file;

    return new File([blob], "plate.jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}
