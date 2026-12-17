import { WordPackId, WordPackInfo } from '../../shared/types';
import { CLASSIC_WORDS } from './classic';
import { ADULT18_WORDS } from './adult18';
import { VULGAR_WORDS } from './vulgar';
import { IT_GEEK_WORDS } from './itGeek';
import { POP_CULTURE_WORDS } from './popCulture';

function dedupeWords(words: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of words) {
    const cleaned = raw.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLocaleLowerCase('uk-UA');
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result;
}

const PACK_DATA: Record<
  WordPackId,
  { name: string; description: string; badge: string; words: string[] }
> = {
  classic: {
    name: 'Класика',
    description: 'Найкращі іменники для класичних асоціацій',
    badge: 'UA',
    words: dedupeWords(CLASSIC_WORDS),
  },
  adult18: {
    name: '18+ Вечірка',
    description: 'Пікантні та сміливі слова для дорослої компанії',
    badge: '18+',
    words: dedupeWords(ADULT18_WORDS),
  },
  vulgar: {
    name: 'Вульгарина',
    description: 'Жорсткий жаргон, брудні словечка та 18+ треш без цензури',
    badge: '🔞',
    words: dedupeWords(VULGAR_WORDS),
  },
  itGeek: {
    name: 'IT / Гік',
    description: 'Код, дедлайни, геймінг, стартапи та технології',
    badge: 'IT',
    words: dedupeWords(IT_GEEK_WORDS),
  },
  popCulture: {
    name: 'Поп-культура',
    description: 'Фільми, серіали, ігри, музика та інтернет-меми',
    badge: 'POP',
    words: dedupeWords(POP_CULTURE_WORDS),
  },
};

const AVAILABLE_PACKS: WordPackInfo[] = (Object.keys(PACK_DATA) as WordPackId[]).map(
  (id) => ({
    id,
    name: PACK_DATA[id].name,
    description: PACK_DATA[id].description,
    badge: PACK_DATA[id].badge,
    wordCount: PACK_DATA[id].words.length,
  })
);

export function getAvailablePacks(): WordPackInfo[] {
  return AVAILABLE_PACKS;
}

export function parseCustomWords(text: string): string[] {
  if (!text || !text.trim()) return [];
  const tokens = text
    .split(/[\n,;]+/g)
    .map((w) => w.trim().replace(/\s+/g, ' '))
    .filter((w) => w.length >= 2 && w.length <= 28);
  return dedupeWords(tokens);
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function sampleBoardWords(
  selectedPacks: WordPackId[],
  customWordsText: string,
  count = 25
): { ok: true; words: string[] } | { ok: false; error: string } {
  const pool: string[] = [];

  for (const packId of selectedPacks) {
    const pack = PACK_DATA[packId];
    if (pack) {
      pool.push(...pack.words);
    }
  }

  const customWords = parseCustomWords(customWordsText);
  pool.push(...customWords);

  const uniquePool = dedupeWords(pool);

  if (uniquePool.length < count) {
    return {
      ok: false,
      error: `Недостатньо унікальних слів (${uniquePool.length}/${count}). Обери хоча б один словник або додай більше власних слів.`,
    };
  }

  // If custom words were explicitly added alongside packs, prioritize giving a good mix
  // while still keeping full randomness across the combined pool.
  const sampled = shuffleArray(uniquePool).slice(0, count);
  return { ok: true, words: sampled };
}
