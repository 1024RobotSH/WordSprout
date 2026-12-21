/**
 * 家长自定义词（S50）：按档案保存在本地 kv 表，不进入课程/知识点体系。
 */
import { db } from './storage/db';

export interface CustomWord {
  id: string;
  word: string;
  meaningZh: string;
  emoji?: string;
  createdAt: string;
}

const keyOf = (profileId: string) => `customWords_${profileId}`;

export async function loadCustomWords(profileId: string): Promise<CustomWord[]> {
  const row = await db.kv.get(keyOf(profileId));
  return Array.isArray(row?.value) ? (row.value as CustomWord[]) : [];
}

async function saveCustomWords(profileId: string, list: CustomWord[]): Promise<void> {
  await db.kv.put({ key: keyOf(profileId), value: list });
}

export async function addCustomWord(
  profileId: string,
  input: { word: string; meaningZh: string; emoji?: string },
): Promise<CustomWord[] | null> {
  const word = input.word.trim();
  if (!word) return null;
  const list = await loadCustomWords(profileId);
  if (list.some((w) => w.word.toLowerCase() === word.toLowerCase())) return list;
  const next: CustomWord[] = [
    ...list,
    {
      id: `custom_${Date.now()}`,
      word,
      meaningZh: input.meaningZh.trim(),
      emoji: input.emoji?.trim() || '⭐',
      createdAt: new Date().toISOString(),
    },
  ];
  await saveCustomWords(profileId, next);
  return next;
}

export async function removeCustomWord(profileId: string, id: string): Promise<CustomWord[]> {
  const list = await loadCustomWords(profileId);
  const next = list.filter((w) => w.id !== id);
  await saveCustomWords(profileId, next);
  return next;
}
