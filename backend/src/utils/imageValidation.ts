export interface DetectedImage {
  extension: string;
  mime: string;
}

/**
 * Identifies an image from its actual bytes. Client-supplied file names and
 * MIME headers are never trusted; SVG/HTML (which can execute scripts when
 * served same-origin) are deliberately not accepted.
 */
export function detectImage(buffer: Buffer): DetectedImage | null {
  if (!buffer || buffer.length < 4) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { extension: '.jpg', mime: 'image/jpeg' };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return { extension: '.png', mime: 'image/png' };
  }
  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString('ascii');
    if (header === 'GIF87a' || header === 'GIF89a') {
      return { extension: '.gif', mime: 'image/gif' };
    }
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { extension: '.webp', mime: 'image/webp' };
  }
  if (buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d) {
    return { extension: '.bmp', mime: 'image/bmp' };
  }
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (['heic', 'heix', 'hevc', 'hevx'].includes(brand)) {
      return { extension: '.heic', mime: 'image/heic' };
    }
    if (['mif1', 'msf1'].includes(brand)) {
      return { extension: '.heif', mime: 'image/heif' };
    }
  }
  return null;
}
