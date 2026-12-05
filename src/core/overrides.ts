import type { Perk } from './types';

/**
 * Исправления перков от админа: название, описания (RU/EN), персонаж и картинка.
 * Хранятся в репозитории (data/overrides.json) и приходят всем игрокам при обновлении.
 * Отдельно от данных перков — поэтому автоматические обновления их не затирают.
 */
export interface PerkOverride {
  ru?: string;
  ruDesc?: string;
  desc?: string;
  owner?: string;
  common?: boolean;
  /** путь к картинке относительно папки данных (perk-images/x.png?v=…) */
  image?: string;
  updated?: string;
  by?: string;
}
export interface OverridesFile { updated: string; perks: Record<string, PerkOverride> }

export const emptyOverrides = (): OverridesFile => ({ updated: '1970-01-01T00:00:00Z', perks: {} });

const clean = (s?: string) => (s && s.trim() ? s.trim() : undefined);

/** Пустые поля = «как в базе». Возвращает undefined, если исправлять нечего. */
export function normalizeOverride(o: PerkOverride): PerkOverride | undefined {
  const r: PerkOverride = {
    ru: clean(o.ru), ruDesc: clean(o.ruDesc), desc: clean(o.desc), owner: clean(o.owner),
    common: o.common || undefined, image: clean(o.image), by: o.by,
  };
  if (!r.ru && !r.ruDesc && !r.desc && !r.owner && !r.common && !r.image) return undefined;
  for (const k of Object.keys(r) as (keyof PerkOverride)[]) if (r[k] === undefined) delete r[k];
  return { ...r, updated: new Date().toISOString() };
}

export function imageUrl(path: string, dataUrl: string): string {
  if (/^(https?:|data:|file:)/i.test(path)) return path;
  return dataUrl.replace(/\/+$/, '') + '/' + path.replace(/^\/+/, '');
}

/** Накладывает исправления админа на перки из базы. */
export function applyOverrides(perks: Perk[], file: OverridesFile | undefined, dataUrl: string): Perk[] {
  const map = file?.perks ?? {};
  if (!Object.keys(map).length) return perks;
  return perks.map((p) => {
    const o = map[p.id];
    if (!o) return p;
    return {
      ...p,
      ru: o.ru ?? p.ru,
      ruDesc: o.ruDesc ?? p.ruDesc,
      desc: o.desc ?? p.desc,
      owner: o.common ? undefined : o.owner ?? p.owner,
      common: o.common ? true : o.owner ? undefined : p.common,
      customImage: o.image ? imageUrl(o.image, dataUrl) : undefined,
      edited: true,
      original: { ru: p.ru, ruDesc: p.ruDesc, desc: p.desc, owner: p.owner, common: p.common },
    };
  });
}
