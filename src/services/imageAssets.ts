/**
 * 词卡图片资源解析（PRD 12.6）
 * 仅 approved 的图片进入运行时；未审核（draft/pending）或缺失时回退 Emoji 占位。
 */
import imageManifestJson from '@/data/curriculum/image-manifest.json';

interface ImageRow {
  imageId: string;
  file: string;
  status: 'draft' | 'pending' | 'approved' | 'deprecated';
}

const IMAGES = (imageManifestJson as unknown as { images: ImageRow[] }).images;

export function resolveImageSrc(imageId: string | null | undefined): string | null {
  if (!imageId) return null;
  const row = IMAGES.find((i) => i.imageId === imageId && i.status === 'approved');
  if (!row) return null;
  return `${import.meta.env.BASE_URL}images/${row.file}`;
}
