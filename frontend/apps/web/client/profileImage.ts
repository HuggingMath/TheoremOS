export async function profileImage(file: File, kind: 'avatar' | 'cover') {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
    throw new Error('Unsupported profile image');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const square = kind === 'avatar';
    const size = Math.min(bitmap.width, bitmap.height);
    const width = square ? size : bitmap.width;
    const height = square ? size : bitmap.height;
    const scale = square ? 256 / size : Math.min(1, 1920 / Math.max(width, height));
    const limit = square ? 49152 : 320 * 1024;
    // Keep the full cover frame so the same focal point can be used on desktop and mobile.
    for (const factor of [1, 0.75, 0.5, 0.33]) {
      canvas.width = Math.max(1, Math.round(width * scale * factor));
      canvas.height = Math.max(1, Math.round(height * scale * factor));
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        bitmap,
        (bitmap.width - width) / 2,
        (bitmap.height - height) / 2,
        width,
        height,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      for (const quality of [0.88, 0.72, 0.55]) {
        const image = canvas.toDataURL('image/jpeg', quality);
        if (image.startsWith('data:image/jpeg;') && image.length <= limit) return image;
      }
    }
    throw new Error('Profile image too large');
  } finally {
    bitmap.close();
  }
}
