// Бесплатный анализ мета-сборок по открытым обсуждениям на Reddit (без API-ключей).
// Общий модуль: работает и в приложении (кнопка «Анализировать обсуждения»),
// и в GitHub Action (scripts/analyze-builds.ts). Без импортов — чтобы Node мог его загрузить напрямую.

type Role = 'survivor' | 'killer';
interface PerkRec { id: string; name: string; ru?: string; role: Role; tags: string[]; aliases?: string[] }
interface Killer { id: string; name: string; ru?: string }
export interface WebBuild { id: string; role: Role; character: string; name: string; style: string; perks: string[]; why: string; source: string }

type FetchLike = (url: string, init?: { headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

export interface AnalyzeOptions {
  perks: PerkRec[];
  killers: Killer[];
  fetch: FetchLike;
  base?: string;
  subs?: string[];
  delayMs?: number;
  /** искать отдельно по каждому убийце (дольше, но точнее) */
  perKiller?: boolean;
  log?: (line: string) => void;
  onProgress?: (fraction: number) => void;
}

export class RedditUnavailable extends Error {}

export async function analyzeDiscussions(opts: AnalyzeOptions): Promise<WebBuild[]> {
  const { perks, killers, onProgress } = opts;
  const fetchImpl = opts.fetch;
  const log = opts.log ?? (() => {});
  const BASE = (opts.base ?? 'https://www.reddit.com').replace(/\/+$/, '');
  const SUBS = opts.subs ?? ['deadbydaylight', 'DeadByDaylightKillers'];
  const DELAY = opts.delayMs ?? 2500;
  const perKiller = opts.perKiller ?? true;
  const UA = 'dbd-helper-build-analyzer/1.0 (open-source fan app)';
  const perkById = new Map(perks.map((p) => [p.id, p]));

  // ---------- распознавание перков ----------
  const ABBR: Record<string, string> = {
    DS: 'decisive-strike', BT: 'borrowed-time', OTR: 'off-the-record', DH: 'dead-hard', SB: 'sprint-burst',
    WoO: 'windows-of-opportunity', WOO: 'windows-of-opportunity', CoH: 'boon-circle-of-healing', MFT: 'made-for-this',
    AMN: 'any-means-necessary', NOED: 'hex-no-one-escapes-death', BBQ: 'barbecue-chilli', CI: 'corrupt-intervention',
    DMS: 'dead-man-s-switch', NWH: 'nowhere-to-hide', PGTW: 'pop-goes-the-weasel',
  };
  const SHORT: Record<string, string> = {
    'Pain Res': 'scourge-hook-pain-resonance', Grim: 'grim-embrace', Pop: 'pop-goes-the-weasel', Lethal: 'lethal-pursuer',
    Sloppy: 'sloppy-butcher', Undying: 'hex-undying', Ruin: 'hex-ruin', Devour: 'hex-devour-hope', Gift: 'scourge-hook-gift-of-pain',
    'Bbq': 'barbecue-chilli', 'Barbecue': 'barbecue-chilli', 'Windows': 'windows-of-opportunity', 'Circle': 'boon-circle-of-healing',
    'Exponential': 'boon-exponential', 'Lightweight': 'lightweight',
  };
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const flexible = (name: string) => esc(name).replace(/'/g, "'?").replace(/&/g, '(?:&|and)').replace(/\s+/g, '\\s+');

  interface Matcher { re: RegExp; id: string }
  const matchers: Matcher[] = [];
  for (const p of perks) {
    const names = new Set([p.name, ...(p.aliases ?? [])]);
    for (const n of [...names]) {
      const plain = n.replace(/^(Hex|Boon|Scourge Hook|Invocation):\s*/i, '');
      if (plain !== n && plain.length > 4) names.add(plain);
    }
    for (const n of names) {
      // однословные названия (Bond, Hope, Ruin…) — только с заглавной, чтобы не ловить обычные слова
      const oneWord = !/\s/.test(n);
      matchers.push({ re: new RegExp(`(?<![\\w])${flexible(n)}(?![\\w])`, oneWord ? 'g' : 'gi'), id: p.id });
    }
  }
  for (const [k, id] of Object.entries(ABBR)) if (perkById.has(id)) matchers.push({ re: new RegExp(`(?<![\\w])${esc(k)}(?![\\w])`, 'g'), id });
  for (const [k, id] of Object.entries(SHORT)) if (perkById.has(id)) matchers.push({ re: new RegExp(`(?<![\\w])${esc(k)}(?![\\w])`, 'g'), id });

  function findPerks(text: string): string[] {
    const t = text.replace(/[’`´]/g, "'");
    const found = new Set<string>();
    for (const m of matchers) { m.re.lastIndex = 0; if (m.re.test(t)) found.add(m.id); }
    return [...found];
  }

  // ---------- распознавание убийц ----------
  const KILLER_ALIASES: Record<string, string[]> = {
    trapper: ['Trapper'], wraith: ['Wraith'], hillbilly: ['Hillbilly', 'Billy'], nurse: ['Nurse'], shape: ['Myers', 'Shape', 'Michael'],
    hag: ['Hag'], doctor: ['Doctor', 'Doc'], huntress: ['Huntress'], cannibal: ['Bubba', 'Cannibal', 'Leatherface'], nightmare: ['Freddy', 'Nightmare'],
    pig: ['Pig', 'Amanda'], clown: ['Clown'], spirit: ['Spirit'], legion: ['Legion'], plague: ['Plague'], 'ghost-face': ['Ghostface', 'Ghost Face', 'GF'],
    demogorgon: ['Demogorgon', 'Demo'], oni: ['Oni'], deathslinger: ['Deathslinger', 'Slinger'], executioner: ['Pyramid Head', 'Executioner', 'PH'],
    blight: ['Blight'], twins: ['Twins'], trickster: ['Trickster'], nemesis: ['Nemesis'], cenobite: ['Pinhead', 'Cenobite'], artist: ['Artist'],
    onryo: ['Sadako', 'Onryo', 'Onryō'], dredge: ['Dredge'], mastermind: ['Wesker', 'Mastermind'], knight: ['Knight'], 'skull-merchant': ['Skull Merchant'],
    singularity: ['Singularity'], xenomorph: ['Xenomorph', 'Xeno', 'Alien'], 'good-guy': ['Chucky', 'Good Guy'], unknown: ['Unknown'],
    lich: ['Vecna', 'Lich'], 'dark-lord': ['Dracula', 'Dark Lord'], houndmaster: ['Houndmaster'], ghoul: ['Ghoul', 'Kaneki'], animatronic: ['Springtrap', 'Animatronic'],
  };
  const killerMatchers = killers.map((k) => {
    const names = new Set([...(KILLER_ALIASES[k.id] ?? []), k.name.replace(/^The\s+/i, '')]);
    return { id: k.id, re: new RegExp(`(?<![\\w])(?:${[...names].map(esc).join('|')})(?![\\w])`) };
  });
  function findKiller(text: string): string | undefined {
    const hits = killerMatchers.filter((k) => k.re.test(text));
    return hits.length === 1 ? hits[0].id : undefined; // несколько убийц в тексте — не уверены
  }

  // ---------- загрузка Reddit ----------
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let requests = 0;
  // Reddit иногда не пускает запросы без входа (403) или ограничивает частоту (429).
  // Пробуем запасные адреса; если Reddit не отвечает совсем — прекращаем анализ с понятной ошибкой.
  const bases = [BASE, ...['https://old.reddit.com', 'https://api.reddit.com'].filter((b) => opts.base == null && b !== BASE)];
  let baseIdx = 0;
  let okCount = 0;
  let failCount = 0;
  let lastError = '';
  async function getJson(path: string): Promise<any> {
    if (requests++) await sleep(DELAY);
    for (let attempt = 0; attempt < 3; attempt++) {
      let res: Awaited<ReturnType<FetchLike>>;
      try {
        res = await fetchImpl(bases[baseIdx] + path, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      } catch (e) {
        lastError = `нет соединения (${(e as Error)?.message ?? e})`;
        throw new Error(lastError);
      }
      if (res.status === 429) { lastError = 'слишком много запросов (429)'; await sleep(10000 * (attempt + 1)); continue; }
      if ((res.status === 403 || res.status === 401) && baseIdx < bases.length - 1 && okCount === 0) { baseIdx++; continue; }
      if (!res.ok) { lastError = `HTTP ${res.status}`; throw new Error(lastError); }
      try {
        const j = await res.json();
        okCount++;
        return j;
      } catch {
        lastError = 'Reddit вернул не данные, а страницу (вероятно, просит войти)';
        throw new Error(lastError);
      }
    }
    throw new Error(lastError || 'rate limited');
  }
  function noteFailure() {
    failCount++;
    if (okCount === 0 && failCount >= 3) {
      throw new RedditUnavailable(`Reddit не отвечает приложению: ${lastError}. Попробуйте позже или через другую сеть (Wi‑Fi/мобильный интернет). Сборки из базы продолжают обновляться автоматически.`);
    }
  }

  interface Post { id: string; title: string; text: string; score: number; sub: string }
  const posts = new Map<string, Post>();
  async function search(sub: string, q: string, t = 'month') {
    try {
      const j = await getJson(`/r/${sub}/search.json?q=${encodeURIComponent(q)}&restrict_sr=1&sort=top&t=${t}&limit=100&raw_json=1`);
      for (const c of j?.data?.children ?? []) {
        const d = c.data;
        if (d?.id && !posts.has(d.id)) posts.set(d.id, { id: d.id, title: d.title ?? '', text: d.selftext ?? '', score: d.score ?? 0, sub });
      }
    } catch (e) {
      log(`✗ поиск «${q}» в r/${sub}: ${(e as Error).message}`);
      noteFailure();
    }
  }

  interface Mention { role: Role; killer?: string; perks: string[]; weight: number }
  const mentions: Mention[] = [];

  function harvest(text: string, context: string, score: number) {
    if (typeof text !== 'string' || !text) return;
    // каждая строка/абзац — отдельный кандидат; плюс весь текст целиком для коротких постов
    const chunks = text.split(/\n{2,}|\n(?=\s*[-*•\d])/).concat(text.length < 600 ? [text] : []);
    const seen = new Set<string>();
    for (const chunk of chunks) {
      const ids = findPerks(chunk);
      if (ids.length < 3 || ids.length > 6) continue; // списки из 7+ перков — это тир-листы, а не сборки
      const kill = ids.filter((id) => perkById.get(id)?.role === 'killer');
      const surv = ids.filter((id) => perkById.get(id)?.role === 'survivor');
      const role: Role = kill.length >= surv.length ? 'killer' : 'survivor';
      const set = (role === 'killer' ? kill : surv).slice(0, 4);
      if (set.length < 3) continue;
      const key = [...set].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      const killer = role === 'killer' ? findKiller(chunk) ?? findKiller(context) : undefined;
      mentions.push({ role, killer, perks: set, weight: 1 + Math.log10(Math.max(1, score)) });
    }
  }

  const queries = ['build', 'perks', 'killer build', 'survivor build', 'meta build', 'best perks'];
  let step = 0;
  const total = SUBS.length * queries.length + (perKiller ? killers.length : 0) + 40;
  const tick = () => onProgress?.(Math.min(1, ++step / total));
  for (const sub of SUBS) for (const q of queries) { await search(sub, q); tick(); }
  if (perKiller) for (const k of killers) { tick(); await search(SUBS[0], `${(KILLER_ALIASES[k.id] ?? [k.name.replace(/^The /, '')])[0]} build`, 'year'); }
  log(`Найдено постов: ${posts.size}`);

  // комментарии к самым обсуждаемым постам про сборки
  const top = [...posts.values()].filter((p) => /build|perk/i.test(p.title)).sort((a, b) => b.score - a.score).slice(0, 40);
  for (const p of posts.values()) harvest(`${p.title}\n\n${p.text}`, p.title, p.score);
  for (const p of top) {
    tick();
    try {
      const j = await getJson(`/comments/${p.id}.json?limit=100&depth=2&sort=top&raw_json=1`);
      const walk = (nodes: any[]) => {
        for (const n of nodes ?? []) {
          const d = n?.data;
          if (d?.body) harvest(d.body, `${p.title}\n${d.body}`, d.score ?? 0);
          if (d?.replies?.data?.children) walk(d.replies.data.children);
        }
      };
      walk(j?.[1]?.data?.children ?? []);
    } catch (e) {
      log(`✗ комментарии ${p.id}: ${(e as Error).message}`);
      noteFailure();
    }
  }
  log(`Упоминаний сборок: ${mentions.length} (убийцы ${mentions.filter((m) => m.role === 'killer').length}, выжившие ${mentions.filter((m) => m.role === 'survivor').length})`);

  // ---------- агрегация ----------
  function assemble(ms: Mention[]): { perks: string[]; support: number } | null {
    if (ms.length < 3) return null;
    const freq = new Map<string, number>();
    const pair = new Map<string, number>();
    for (const m of ms) {
      for (const a of m.perks) {
        freq.set(a, (freq.get(a) ?? 0) + m.weight);
        for (const b of m.perks) if (a < b) pair.set(`${a}|${b}`, (pair.get(`${a}|${b}`) ?? 0) + m.weight);
      }
    }
    const co = (a: string, b: string) => pair.get(a < b ? `${a}|${b}` : `${b}|${a}`) ?? 0;
    const chosen: string[] = [];
    const candidates = [...freq.keys()];
    while (chosen.length < 4) {
      let best: string | undefined;
      let bestScore = -1;
      for (const c of candidates) {
        if (chosen.includes(c)) continue;
        const p = perkById.get(c)!;
        if (p.tags.includes('exhaust') && chosen.some((x) => perkById.get(x)!.tags.includes('exhaust'))) continue;
        const score = (freq.get(c) ?? 0) + 1.5 * chosen.reduce((s, x) => s + co(c, x), 0);
        if (score > bestScore) { bestScore = score; best = c; }
      }
      if (!best) break;
      chosen.push(best);
    }
    return chosen.length === 4 ? { perks: chosen, support: ms.length } : null;
  }

  const STYLE_BY_TAG: [string, string, string][] = [
    ['regression', 'regression', 'Регресс генераторов'], ['info', 'info', 'Информация'], ['lethal', 'lethal', 'Ваншоты'], ['hex', 'hex', 'Тотемы'],
    ['anti-loop', 'chase', 'Погони'], ['anti-tunnel', 'anti-tunnel', 'Анти-туннель'], ['gen', 'gen', 'Генераторы'], ['heal', 'heal', 'Лечение'],
    ['stealth', 'stealth', 'Стелс'], ['chase', 'chase', 'Погони'], ['exhaust', 'chase', 'Погони'], ['info', 'solo', 'Информация'],
  ];
  function styleOf(ids: string[]): { style: string; label: string } {
    const count = new Map<string, number>();
    for (const id of ids) for (const t of perkById.get(id)!.tags) count.set(t, (count.get(t) ?? 0) + 1);
    for (const [tag, style, label] of [...STYLE_BY_TAG].sort((a, b) => (count.get(b[0]) ?? 0) - (count.get(a[0]) ?? 0))) {
      if (count.get(tag)) return { style, label };
    }
    return { style: '', label: 'Мета' };
  }

  const web: WebBuild[] = [];
  const stamp = new Date().toISOString().slice(0, 10);
  const addBuild = (role: Role, character: string, ms: Mention[], title: (label: string) => string) => {
    const r = assemble(ms);
    if (!r) return;
    const st = styleOf(r.perks);
    web.push({
      id: `web-${role[0]}-${character}-${web.length}`, role, character, name: title(st.label), style: st.style, perks: r.perks,
      why: `Чаще всего эти перки берут вместе: ${r.support} упоминаний сборок в обсуждениях за последнее время.`,
      source: `интернет: Reddit, ${stamp}`,
    });
  };

  for (const k of killers) {
    const ms = mentions.filter((m) => m.role === 'killer' && m.killer === k.id);
    addBuild('killer', k.id, ms, () => `${k.ru ?? k.name.replace(/^The /, '')}: мета из обсуждений`);
  }
  addBuild('killer', 'any', mentions.filter((m) => m.role === 'killer'), (l) => `Мета убийц: ${l.toLowerCase()}`);
  // выжившие: общая мета + по стилям (группируем упоминания по преобладающему стилю)
  const surv = mentions.filter((m) => m.role === 'survivor');
  addBuild('survivor', 'any', surv, () => 'Мета выживших');
  const byStyle = new Map<string, Mention[]>();
  for (const m of surv) { const s = styleOf(m.perks).label; byStyle.set(s, [...(byStyle.get(s) ?? []), m]); }
  for (const [label, ms] of byStyle) addBuild('survivor', 'any', ms, () => `Выжившие: ${label.toLowerCase()}`);

  const uniq = new Map<string, WebBuild>();
  for (const b of web) { const key = `${b.role}|${b.character}|${[...b.perks].sort().join()}`; if (!uniq.has(key)) uniq.set(key, b); }
  onProgress?.(1);
  return [...uniq.values()];
}
