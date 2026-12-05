import type { Build, Character, Perk, Role } from './types';

export const TAG_LABELS: Record<string, string> = {
  chase: 'Погоня', exhaust: 'Изнурение', heal: 'Лечение', info: 'Информация', stealth: 'Стелс',
  gen: 'Генераторы', 'anti-tunnel': 'Анти-туннель', 'second-chance': 'Второй шанс', 'anti-slug': 'Анти-слаг',
  totem: 'Тотемы', altruism: 'Помощь', solo: 'Соло', endgame: 'Эндгейм',
  regression: 'Регресс генов', hex: 'Hex', scourge: 'Крюк-бич', hook: 'Крюки', lethal: 'Убойность',
  'anti-loop': 'Анти-луп',
};

export interface Style { id: string; label: string; tags: string[] }

export const STYLES: Record<Role, Style[]> = {
  killer: [
    { id: 'regression', label: 'Замедление генераторов', tags: ['regression', 'scourge'] },
    { id: 'info', label: 'Поиск выживших', tags: ['info'] },
    { id: 'chase', label: 'Быстрые погони', tags: ['chase', 'anti-loop'] },
    { id: 'lethal', label: 'Ваншоты / Беззащитность', tags: ['lethal'] },
    { id: 'hex', label: 'Тотемы (Hex)', tags: ['hex'] },
    { id: 'endgame', label: 'Эндгейм', tags: ['endgame'] },
  ],
  survivor: [
    { id: 'chase', label: 'Погони', tags: ['chase', 'exhaust'] },
    { id: 'gen', label: 'Ремонт генераторов', tags: ['gen'] },
    { id: 'heal', label: 'Лечение / поддержка', tags: ['heal', 'altruism'] },
    { id: 'stealth', label: 'Стелс', tags: ['stealth'] },
    { id: 'anti-tunnel', label: 'Против туннеля', tags: ['anti-tunnel', 'second-chance', 'anti-slug'] },
    { id: 'solo', label: 'Соло-очередь', tags: ['solo', 'info'] },
    { id: 'totem', label: 'Тотемы', tags: ['totem'] },
  ],
};

const TIER_SCORE: Record<string, number> = { S: 4, A: 3, B: 2, C: 1 };

/** Популярность перка в собранных сборках (в т.ч. найденных в интернете). */
export function popularity(builds: Build[], role: Role, character?: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const b of builds) {
    if (b.role !== role) continue;
    const w = character && b.character === character ? 3 : b.character === 'any' ? 1 : 0.5;
    for (const p of b.perks) m.set(p, (m.get(p) ?? 0) + w);
  }
  return m;
}

/** Бонусы под особенности силы убийцы. */
function killerBonus(perk: Perk, killer?: Character): number {
  if (!killer) return 0;
  const t = new Set(killer.tags);
  let b = 0;
  if (t.has('mobility') && perk.tags.includes('regression')) b += 1;
  if ((t.has('antiloop') || t.has('mobility') || t.has('ranged')) && perk.tags.includes('anti-loop')) b -= 2;
  if (!t.has('antiloop') && !t.has('ranged') && perk.tags.includes('anti-loop')) b += 1;
  if (t.has('stealth') && (perk.tags.includes('lethal') || perk.id === 'starstruck')) b += 1.5;
  if (t.has('instadown') && perk.tags.includes('lethal')) b -= 1;
  if (t.has('setup') && perk.tags.includes('regression')) b += 0.5;
  if ((t.has('stealth') || t.has('ranged')) && perk.tags.includes('info')) b += 0.5;
  return b;
}

export interface Pick { perk: Perk; score: number; reason: string }

function conflicts(perk: Perk, chosen: Perk[]): string | null {
  if (perk.tags.includes('exhaust') && chosen.some((p) => p.tags.includes('exhaust')))
    return 'Два перка на Изнурение не работают вместе';
  if (perk.tags.includes('hex') && chosen.filter((p) => p.tags.includes('hex')).length >= 2) return 'Слишком много тотемов';
  if (perk.tags.includes('scourge') && chosen.filter((p) => p.tags.includes('scourge')).length >= 2) return 'Хватит крюков-бичей';
  return null;
}

/** Подбирает 4 перка под роль, убийцу и стиль игры. */
export function suggestBuild(opts: {
  perks: Perk[]; builds: Build[]; role: Role; killer?: Character; styles: string[]; exclude?: string[]; locked?: string[];
}): Pick[] {
  const { perks, builds, role, killer, styles } = opts;
  const chosenStyles = STYLES[role].filter((s) => styles.includes(s.id));
  const styleTags = new Set(chosenStyles.flatMap((s) => s.tags));
  const wantsHex = styles.includes('hex');
  const pop = popularity(builds, role, killer?.id);
  const maxPop = Math.max(1, ...pop.values());
  const exclude = new Set(opts.exclude ?? []);

  const scored = perks
    .filter((p) => p.role === role && !exclude.has(p.id))
    .map((p) => {
      // +3 за каждый выбранный стиль, под который подходит перк
      const match = chosenStyles.filter((st) => st.tags.some((t) => p.tags.includes(t))).length;
      const popScore = ((pop.get(p.id) ?? 0) / maxPop) * 3;
      const hexPenalty = p.tags.includes('hex') && !wantsHex ? 3 : 0;
      const score = match * 3 + (TIER_SCORE[p.tier ?? 'B'] ?? 2) + popScore + killerBonus(p, killer) - hexPenalty;
      const reasons: string[] = [];
      if (match) reasons.push(`подходит под стиль: ${p.tags.filter((t) => styleTags.has(t)).map((t) => TAG_LABELS[t] ?? t).join(', ')}`);
      if (popScore >= 1.5) reasons.push('часто встречается в мета-сборках');
      if (p.tier === 'S') reasons.push('один из сильнейших перков');
      if (killerBonus(p, killer) > 0) reasons.push(`хорошо сочетается с силой: ${killer?.ru ?? killer?.name}`);
      return { perk: p, score, reason: reasons.join('; ') || 'универсальный выбор' };
    })
    .sort((a, b) => b.score - a.score);

  const chosen: Pick[] = [];
  for (const id of opts.locked ?? []) {
    const s = scored.find((x) => x.perk.id === id);
    if (s) chosen.push({ ...s, reason: 'выбран вами' });
  }
  const tagCount = new Map<string, number>();
  for (const c of chosen) for (const t of c.perk.tags) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);

  for (const s of scored) {
    if (chosen.length >= 4) break;
    if (chosen.some((c) => c.perk.id === s.perk.id)) continue;
    if (conflicts(s.perk, chosen.map((c) => c.perk))) continue;
    // разнообразие: штраф, если основная категория уже занята 2+ раза
    const main = s.perk.tags[0];
    if (main && (tagCount.get(main) ?? 0) >= 2 && scored.length > 8) continue;
    chosen.push(s);
    for (const t of s.perk.tags) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
  }
  return chosen;
}

export interface Analysis {
  score: number; // 0..100
  verdict: string;
  good: string[];
  warnings: string[];
  suggestions: { perk: Perk; instead?: Perk; why: string }[];
}

/** Анализ сборки игрока: слабые места и что заменить. */
export function analyzeBuild(opts: { perks: Perk[]; builds: Build[]; role: Role; selected: string[]; killer?: Character }): Analysis {
  const { perks, builds, role, killer } = opts;
  const sel = opts.selected.map((id) => perks.find((p) => p.id === id)).filter(Boolean) as Perk[];
  const tags = new Set(sel.flatMap((p) => p.tags));
  const good: string[] = [];
  const warnings: string[] = [];
  const missing: string[] = [];

  if (sel.length < 4) warnings.push(`Выбрано ${sel.length} из 4 перков — пустой слот лучше занять.`);
  const exhaust = sel.filter((p) => p.tags.includes('exhaust'));
  if (exhaust.length > 1) warnings.push(`Несколько перков на Изнурение (${exhaust.map((p) => p.ru ?? p.name).join(', ')}) — одновременно работает только один.`);
  const hex = sel.filter((p) => p.tags.includes('hex'));
  if (hex.length >= 2) warnings.push('Много Hex-перков: если выжившие чистят тотемы, сборка быстро «развалится».');

  if (role === 'killer') {
    const reg = sel.filter((p) => p.tags.includes('regression')).length;
    if (reg === 0) { warnings.push('Нет замедления генераторов — выжившие быстро их починят.'); missing.push('regression'); }
    else if (reg >= 2) good.push(`Замедление генераторов: ${reg} перка.`);
    if (!tags.has('info') && !(killer?.tags.includes('info'))) { warnings.push('Нет перков на информацию — будет сложно находить выживших.'); missing.push('info'); }
    else if (tags.has('info')) good.push('Есть информация о позициях выживших.');
    if (killer && !killer.tags.includes('antiloop') && !killer.tags.includes('mobility') && !killer.tags.includes('ranged') && !tags.has('anti-loop') && !tags.has('chase'))
      { warnings.push('Ваш убийца слаб в погонях, а перков на погоню нет.'); missing.push('anti-loop'); }
  } else {
    if (!tags.has('chase') && !tags.has('exhaust') && !tags.has('stealth')) { warnings.push('Нечем спасаться в погоне — добавьте перк на Изнурение или стелс.'); missing.push('chase'); }
    else good.push('Есть инструменты для погони/ухода.');
    if (!tags.has('anti-tunnel') && !tags.has('second-chance') && !tags.has('anti-slug')) { warnings.push('Нет «второго шанса» — против туннеля и слага будет тяжело.'); missing.push('anti-tunnel'); }
    else good.push('Есть защита от туннеля / второй шанс.');
    if (!tags.has('info')) { warnings.push('Нет информационных перков (особенно важно в соло).'); missing.push('info'); }
    if (tags.has('gen')) good.push('Ускоряете ремонт генераторов.');
  }

  const pop = popularity(builds, role, killer?.id);
  const maxPop = Math.max(1, ...pop.values());
  const metaShare = sel.reduce((s, p) => s + (pop.get(p.id) ?? 0) / maxPop, 0) / 4;
  const tierAvg = sel.reduce((s, p) => s + (TIER_SCORE[p.tier ?? 'B'] ?? 2), 0) / Math.max(1, sel.length);
  let score = Math.round(tierAvg * 15 + metaShare * 20 + good.length * 5 - warnings.length * 8);
  score = Math.max(0, Math.min(100, score));

  // предложения: для каждой «дыры» — лучший перк, заменить самый слабый
  const suggestions: Analysis['suggestions'] = [];
  const weakestOrder = [...sel].sort((a, b) =>
    (TIER_SCORE[a.tier ?? 'B'] + (pop.get(a.id) ?? 0) / maxPop) - (TIER_SCORE[b.tier ?? 'B'] + (pop.get(b.id) ?? 0) / maxPop));
  const used = new Set(sel.map((p) => p.id));
  if (exhaust.length > 1) {
    const drop = exhaust.sort((a, b) => (TIER_SCORE[a.tier ?? 'B']) - (TIER_SCORE[b.tier ?? 'B']))[0];
    weakestOrder.splice(weakestOrder.indexOf(drop), 1);
    weakestOrder.unshift(drop);
  }
  for (const tag of missing) {
    const cand = perks
      .filter((p) => p.role === role && !used.has(p.id) && p.tags.includes(tag) && !(p.tags.includes('exhaust') && exhaust.length > 0))
      .sort((a, b) => (TIER_SCORE[b.tier ?? 'B'] + (pop.get(b.id) ?? 0) / maxPop) - (TIER_SCORE[a.tier ?? 'B'] + (pop.get(a.id) ?? 0) / maxPop))[0];
    if (!cand) continue;
    used.add(cand.id);
    const instead = sel.length >= 4 ? weakestOrder.shift() : undefined;
    suggestions.push({ perk: cand, instead, why: `закрывает слабое место: ${TAG_LABELS[tag] ?? tag}` });
  }

  const verdict = score >= 80 ? 'Отличная сборка' : score >= 60 ? 'Хорошая сборка' : score >= 40 ? 'Можно улучшить' : 'Слабая сборка';
  return { score, verdict, good, warnings, suggestions };
}
