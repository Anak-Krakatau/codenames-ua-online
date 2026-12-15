import { GoogleGenAI } from '@google/genai';
import { Team } from '../shared/types';

export interface BotClueRequest {
  team: Team;
  teamWords: string[];
  enemyWords: string[];
  neutralWords: string[];
  assassinWord: string | null;
  allUnrevealedWords: string[];
  previousClues: string[];
}

export interface BotClueResult {
  word: string;
  count: number;
  targets: string[];
  source: 'gemini' | 'offline';
}

function getApiKey(): string | null {
  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  return key.length > 0 ? key : null;
}

export function isGeminiConfigured(): boolean {
  return getApiKey() !== null;
}

function normalizeWord(word: string): string {
  return word.trim().toLocaleLowerCase('uk-UA').replace(/[’'`]/g, "'");
}

function isClueValid(
  candidate: string,
  allUnrevealedWords: string[],
  previousClues: string[]
): boolean {
  const cleaned = candidate.trim();
  if (!cleaned || /\s/.test(cleaned) || cleaned.length < 2 || cleaned.length > 28) {
    return false;
  }
  // Must contain letters (Ukrainian/Latin)
  if (!/[а-яіїєґa-z]/i.test(cleaned)) {
    return false;
  }
  const norm = normalizeWord(cleaned);
  for (const w of allUnrevealedWords) {
    const nw = normalizeWord(w);
    if (norm === nw) return false;
    // Avoid trivial prefix/substring copies of board words
    if (norm.length >= 4 && nw.length >= 4 && (norm.includes(nw) || nw.includes(norm))) {
      return false;
    }
  }
  for (const prev of previousClues) {
    if (normalizeWord(prev) === norm) return false;
  }
  return true;
}

function cleanSingleWord(raw: string): string {
  // Strip quotes, punctuation, take first token if model returned extra characters
  const stripped = raw
    .trim()
    .replace(/[«»"“”()[\]{}.,!?:;]/g, '')
    .split(/\s+/)[0] || '';
  return stripped.trim();
}

let cachedClient: { apiKey: string; ai: GoogleGenAI } | null = null;

function getClient(): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  if (!cachedClient || cachedClient.apiKey !== apiKey) {
    cachedClient = { apiKey, ai: new GoogleGenAI({ apiKey }) };
  }
  return cachedClient.ai;
}

function getThinkingLevel(): 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' {
  const raw = process.env.GEMINI_THINKING_LEVEL?.trim().toLowerCase();
  if (raw === 'minimal' || raw === 'low' || raw === 'medium' || raw === 'high' || raw === 'xhigh') {
    return raw;
  }
  return 'medium';
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms (${label})`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

async function callGeminiForClues(
  req: BotClueRequest,
  model: string,
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high' | 'xhigh'
): Promise<Array<{ word: string; count: number; targets: string[] }>> {
  const ai = getClient();
  if (!ai) return [];

  const maxCount = Math.min(3, Math.max(1, req.teamWords.length));

  const systemInstruction = [
    'Ти — майстерний, винахідливий і дуже розумний Капітан у грі «Кодові імена» (Codenames) українською мовою.',
    'Твоя мета — придумати таку підказку, щоб живі гравці твоєї команди одразу сказали «Точно!» і безпомилково вгадали саме ТВОЇ слова.',
    'Поверни JSON із масивом candidates (рівно 3 різні варіанти: від найвлучнішої комбінації на 2–3 слова до найбезпечнішого запасного варіанту).',
    'Для кожного варіанту спочатку обери конкретні targets зі списку СВОЇХ слів, а потім підбери для них слово-підказку word і число count = кількість targets.',
    'КРИТИЧНІ ПРАВИЛА:',
    '1. Підказка — ОДНЕ природне українське слово (без пробілів, дефісів із двох слів, цифр; найкраще — яскравий конкретний іменник або прикметник).',
    '2. ЗАБОРОНЕНО слова з поля, спільнокореневі/однокореневі до будь-якого невідкритого слова на полі та вже використані підказки.',
    '3. БЕЗПЕКА: категорично перевір, щоб підказка НЕ асоціювалась навіть віддалено зі словом УБИВЦІ і була набагато ближчою до твоїх targets, ніж до будь-якого слова СУПЕРНИКА чи МИРНИХ.',
    '4. Уникай розмитих, занадто загальних слів («Річ», «Предмет», «Світ», «Життя», «Явище», «Ідея», «Штука», «Об’єкт»). Обирай яскраві, влучні асоціації.',
    `5. count від 1 до ${maxCount}: прагни об’єднати 2–3 свої слова сильним, зрозумілим зв’язком; якщо будь-яка пара ризикована — дай бездоганну підказку на 1 слово.`,
  ].join('\n');

  const prompt = [
    `Твоя команда: ${req.team === 'red' ? 'ЧЕРВОНІ' : 'СИНІ'}.`,
    `СВОЇ СЛОВА (треба вгадати): ${req.teamWords.join(', ')}`,
    `СЛОВА СУПЕРНИКА (уникати!): ${req.enemyWords.join(', ') || 'немає'}`,
    `МИРНІ СЛОВА (уникати): ${req.neutralWords.join(', ') || 'немає'}`,
    `СЛОВО УБИВЦІ (СМЕРТЕЛЬНО НЕБЕЗПЕЧНО — НІЯКОГО ЗВ’ЯЗКУ!): ${req.assassinWord || 'немає'}`,
    req.previousClues.length > 0
      ? `Вже використані підказки (не повторювати): ${req.previousClues.join(', ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await withTimeout(
    ai.interactions.create({
      model,
      system_instruction: systemInstruction,
      input: prompt,
      store: false,
      generation_config: {
        thinking_level: thinkingLevel,
        max_output_tokens: 1536,
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            candidates: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  targets: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Точні слова твоєї команди з поля, які об’єднує ця підказка',
                  },
                  word: {
                    type: 'string',
                    description: 'Одне яскраве українське слово-підказка без пробілів',
                  },
                  count: {
                    type: 'integer',
                    description: `Кількість слів у targets (від 1 до ${maxCount})`,
                  },
                },
                required: ['targets', 'word', 'count'],
              },
            },
          },
          required: ['candidates'],
        },
      },
    }),
    20000,
    model
  );

  const text = interaction.output_text?.trim();
  if (!text) return [];

  const parsed = JSON.parse(text) as {
    candidates?: Array<{ targets?: unknown; word?: unknown; count?: unknown }>;
    word?: unknown;
    count?: unknown;
  };

  const rawList = Array.isArray(parsed.candidates)
    ? parsed.candidates
    : parsed.word !== undefined
      ? [{ word: parsed.word, count: parsed.count }]
      : [];

  const teamWordByNorm = new Map<string, string>();
  for (const w of req.teamWords) {
    teamWordByNorm.set(normalizeWord(w), w);
  }

  const results: Array<{ word: string; count: number; targets: string[] }> = [];
  for (const item of rawList) {
    const word = cleanSingleWord(String(item?.word ?? ''));
    if (!word) continue;

    // Ground targets & count against actual unrevealed team words on the board
    const targets: string[] = [];
    const seenTargets = new Set<string>();
    if (Array.isArray((item as { targets?: unknown }).targets)) {
      for (const t of (item as { targets?: unknown[] }).targets ?? []) {
        const normT = normalizeWord(String(t ?? ''));
        const exact = teamWordByNorm.get(normT);
        if (exact && !seenTargets.has(normT)) {
          seenTargets.add(normT);
          targets.push(exact);
        }
      }
    }

    const rawCount = Number(item?.count);
    const baseCount =
      targets.length > 0
        ? targets.length
        : Number.isFinite(rawCount)
          ? Math.round(rawCount)
          : 1;
    const count = Math.max(1, Math.min(maxCount, baseCount));
    results.push({ word, count, targets: targets.slice(0, maxCount) });
  }

  return results;
}

// Offline thematic clue bank so Bot Captain still works smoothly even without GEMINI_API_KEY
const OFFLINE_CLUSTERS: Array<{ clue: string; keywords: string[] }> = [
  { clue: 'Космос', keywords: ['астронавт', 'галактика', 'зірка', 'комета', 'марс', 'метеор', 'місяць', 'небо', 'орбіта', 'планета', 'ракета', 'венера', 'інтерстеллар'] },
  { clue: 'Море', keywords: ['акула', 'берег', 'вітрило', 'вода', 'водолаз', 'гавань', 'дайвер', 'затока', 'катер', 'кит', 'корабель', 'корал', 'краб', 'круїз', 'маяк', 'медуза', 'моряк', 'мушля', 'океан', 'острів', 'пляж', 'порт', 'прилив', 'човен', 'яхта'] },
  { clue: 'Тварина', keywords: ['акула', 'бджола', 'бик', 'бобер', 'ведмідь', 'верблюд', 'вовк', 'ворон', 'голуб', 'динозавр', 'жаба', 'жирафа', 'зебра', 'змія', 'качка', 'кенгуру', 'кит', 'кінь', 'кіт', 'кобра', 'комар', 'корова', 'крокодил', 'кролик', 'лев', 'лелека', 'лисиця', 'лось', 'мавпа', 'мамонт', 'метелик', 'миша', 'морж', 'мураха', 'олень', 'орел', 'оса', 'павук', 'панда', 'папуга', 'пелікан', 'пес', 'пінгвін', 'птах', 'тигр'] },
  { clue: 'Смакота', keywords: ['апельсин', 'банан', 'борщ', 'виноград', 'вишня', 'горіх', 'груша', 'десерт', 'кава', 'кавун', 'какао', 'картопля', 'кетчуп', 'кухар', 'кухня', 'лимон', 'макарони', 'мандарин', 'масло', 'мед', 'молоко', 'морква', 'морозиво', 'обід', 'огірок', 'перець', 'персик', 'печиво', 'пиріг', 'піца', 'помідор', 'пончик', 'пшениця'] },
  { clue: 'Алкоголь', keywords: ['абсент', 'бармен', 'бурбон', 'вино', 'віскі', 'джин', 'коктейль', 'коньяк', 'лікер', 'мартіні', 'пиво', 'пляшка', 'похмілля', 'пунш', 'ром', 'текіла', 'тост', 'шампанське', 'шот', 'бухло', 'перегар', 'бодун', 'алкаш'] },
  { clue: 'Зброя', keywords: ['армія', 'бомба', 'броня', 'гармата', 'граната', 'кинджал', 'куля', 'лазер', 'лезо', 'лук', 'меч', 'міна', 'ніж', 'пістолет', 'порох', 'приціл', 'стріла', 'танк', 'щит'] },
  { clue: 'Програміст', keywords: ['алгоритм', 'антивірус', 'баг', 'база', 'бекенд', 'бінарник', 'бот', 'браузер', 'вайфай', 'гітхаб', 'дані', 'дебаг', 'дедлайн', 'деплой', 'докер', 'домен', 'драйвер', 'інтернет', 'кеш', 'код', 'коміт', 'консоль', 'лінукс', 'лог', 'масив', 'нейромережа', 'ноутбук', 'пароль', 'піксель', 'пітон', 'прод', 'процесор', 'реліз', 'рефакторинг', 'сайт', 'сервер', 'скрипт', 'сокет', 'токен', 'фронтенд', 'хакер', 'хмара', 'шифр', 'ядро'] },
  { clue: 'Кіно', keywords: ['аватар', 'барбі', 'бетмен', 'блокбастер', 'ведьмак', 'гаррі', 'голівуд', 'джокер', 'дюна', 'кадр', 'камера', 'кіно', 'марвел', 'матриця', 'нетфлікс', 'нолан', 'оскар', 'постер', 'прем', 'ремейк', 'серіал', 'спойлер', 'сюжет', 'тарантіно', 'титанік', 'трейлер', 'фільм', 'хорор', 'шрек'] },
  { clue: 'Музика', keywords: ['арфа', 'барабан', 'блюз', 'вініл', 'гітара', 'голос', 'греммі', 'джаз', 'диригент', 'кавер', 'караоке', 'кліп', 'концерт', 'мелодія', 'мікрофон', 'нота', 'опера', 'оркестр', 'піаніно', 'пісня', 'плейлист', 'реп', 'рок', 'саундтрек', 'спотіфай', 'хіт'] },
  { clue: 'Романтика', keywords: ['весілля', 'губи', 'коханець', 'кохання', 'любов', 'обійми', 'обручка', 'пасія', 'побачення', 'поцілунок', 'пристрасть', 'ревнощі', 'роман', 'романтика', 'свічка', 'серце', 'флірт', 'шампанське'] },
  { clue: 'Магія', keywords: ['ангел', 'вампір', 'відьма', 'гендальф', 'гоґвортс', 'демон', 'джин', 'дракон', 'дух', 'ельф', 'єдиноріг', 'зомбі', 'казка', 'маг', 'магія', 'міф', 'монстр', 'мумія', 'оракул', 'пекло', 'привид', 'пророк', 'фея', 'фентезі'] },
  { clue: 'Гроші', keywords: ['бабло', 'банк', 'біткоїн', 'долар', 'золото', 'казино', 'кредит', 'крипта', 'куш', 'лотерея', 'майнінг', 'мільйонер', 'монета', 'навар', 'покер', 'рулетка', 'ставка', 'хабар', 'штраф'] },
  { clue: 'Транспорт', keywords: ['велосипед', 'вертоліт', 'вокзал', 'гараж', 'гелікоптер', 'двигун', 'дорога', 'катер', 'колесо', 'корабель', 'лімузин', 'літак', 'локомотив', 'машина', 'метро', 'мотор', 'мотоцикл', 'педаль', 'пілот', 'поїзд', 'потяг', 'човен', 'яхта'] },
  { clue: 'Місто', keywords: ['альпи', 'антактида', 'африка', 'берлін', 'бермуди', 'вулиця', 'греція', 'європа', 'єгипет', 'індія', 'італія', 'київ', 'китай', 'лондон', 'львів', 'майдан', 'мексика', 'міст', 'нью-йорк', 'одеса', 'париж', 'токіо'] },
  { clue: 'Вулиця', keywords: ['базар', 'бандос', 'барига', 'бидло', 'блат', 'братани', 'гопник', 'двіж', 'двіжуха', 'зона', 'кєнти', 'кіпіш', 'коріш', 'мент', 'мусор', 'общак', 'пахан', 'пацан', 'понти', 'разборка', 'стрілка', 'фраєр', 'шмон', 'шпана', 'шухер'] },
  { clue: 'Треш', keywords: ['бардак', 'блядство', 'бляха', 'бодун', 'бред', 'відстій', 'гаплик', 'гівно', 'дно', 'дурка', 'жесть', 'зашквар', 'кабзда', 'капець', 'кріндж', 'лажа', 'облом', 'пиздець', 'пофіг', 'срач', 'стьоб', 'угар', 'фейл', 'фігня', 'хлам', 'хрінь', 'хуйня'] },
  { clue: 'Інтим', keywords: ['анал', 'бдсм', 'бікіні', 'білизна', 'вагіна', 'вібратор', 'декольте', 'ділдо', 'еротика', 'кайданки', 'камасутра', 'клітор', 'корсет', 'куні', 'латекс', 'ліжко', 'мінет', 'оргазм', 'оргія', 'панчохи', 'піська', 'попа', 'порно', 'презерватив', 'секс', 'сіськи', 'смазка', 'сперма', 'срака', 'стриптиз', 'труси', 'фетиш', 'цицьки', 'член'] },
];

const GENERIC_FALLBACK_CLUES = [
  'Асоціація', 'Символ', 'Класика', 'Мотив', 'Натяк',
  'Секрет', 'Знак', 'Шлях', 'Стихія', 'Сигнал',
  'Фокус', 'Ефект', 'Контраст', 'Імпульс', 'Шанс',
];

function generateOfflineClue(req: BotClueRequest): BotClueResult {
  const normEnemy = req.enemyWords.map(normalizeWord);
  const normAssassin = req.assassinWord ? normalizeWord(req.assassinWord) : null;

  let bestClue: { word: string; count: number; targets: string[]; score: number } | null = null;

  for (const cluster of OFFLINE_CLUSTERS) {
    if (!isClueValid(cluster.clue, req.allUnrevealedWords, req.previousClues)) {
      continue;
    }

    const matchesKeyword = (w: string) =>
      cluster.keywords.some((kw) => w.includes(kw) || kw.includes(w));

    // Skip if assassin matches this cluster
    if (normAssassin && matchesKeyword(normAssassin)) continue;

    const matchedTeamWords = req.teamWords.filter((w) => matchesKeyword(normalizeWord(w)));
    const teamHits = matchedTeamWords.length;
    if (teamHits === 0) continue;

    const enemyHits = normEnemy.filter(matchesKeyword).length;
    const score = teamHits * 3 - enemyHits * 4;

    if (!bestClue || score > bestClue.score) {
      bestClue = {
        word: cluster.clue,
        count: Math.min(teamHits, 3),
        targets: matchedTeamWords.slice(0, 3),
        score,
      };
    }
  }

  if (bestClue && bestClue.score > 0) {
    return {
      word: bestClue.word,
      count: bestClue.count,
      targets: bestClue.targets,
      source: 'offline',
    };
  }

  // Last-resort safe single-word clue
  for (const fallback of GENERIC_FALLBACK_CLUES) {
    if (isClueValid(fallback, req.allUnrevealedWords, req.previousClues)) {
      return { word: fallback, count: 1, targets: [], source: 'offline' };
    }
  }

  return { word: `Код${Math.floor(Math.random() * 90 + 10)}`, count: 1, targets: [], source: 'offline' };
}

export async function generateBotClue(req: BotClueRequest): Promise<BotClueResult> {
  if (isGeminiConfigured()) {
    const primaryModel = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
    const modelsToTry = Array.from(
      new Set([primaryModel, 'gemini-3.5-flash-lite'])
    );

    const primaryThinking = getThinkingLevel();
    for (let i = 0; i < modelsToTry.length; i++) {
      const model = modelsToTry[i];
      const level = i === 0 ? primaryThinking : 'low';
      try {
        const candidates = await callGeminiForClues(req, model, level);
        for (const candidate of candidates) {
          if (isClueValid(candidate.word, req.allUnrevealedWords, req.previousClues)) {
            return {
              word: candidate.word,
              count: candidate.count,
              targets: candidate.targets,
              source: 'gemini',
            };
          }
        }
      } catch (err) {
        console.error(`[AI Spymaster] Gemini call failed (${model}):`, err);
      }
    }
  }

  return generateOfflineClue(req);
}
