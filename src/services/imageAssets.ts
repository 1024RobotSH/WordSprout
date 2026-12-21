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

const APPROVED_IMAGES = new Map(
  (imageManifestJson as unknown as { images: ImageRow[] }).images
    .filter((i) => i.status === 'approved')
    .map((i) => [i.imageId, i] as const),
);

/** 已审核图片张数（离线资源统计用） */
export function approvedImageCount(): number {
  return APPROVED_IMAGES.size;
}

export function resolveImageSrc(imageId: string | null | undefined): string | null {
  if (!imageId) return null;
  const row = APPROVED_IMAGES.get(imageId);
  if (!row) return null;
  return `${import.meta.env.BASE_URL}images/${row.file}`;
}
