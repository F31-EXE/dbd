export type Role = 'survivor' | 'killer';
export type Tier = 'S' | 'A' | 'B' | 'C';

export interface Perk {
  id: string;
  name: string;
  ru?: string;
  role: Role;
  tier?: Tier;
  tags: string[];
  /** Краткое описание на русском (встроенная база) */
  ruDesc?: string;
  /** Официальное описание из игры (подтягивается обновлением) */
  desc?: string;
  /** Чей это перк */
  owner?: string;
  aliases?: string[];
  /** Путь к иконке из API игры, напр. UI/Icons/Perks/iconPerks_adrenaline.png */
  image?: string;
  /** Общий перк (не принадлежит персонажу) */
  common?: boolean;
  /** Картинка, загруженная админом (URL) */
  customImage?: string;
  /** Перк исправлен админом */
  edited?: boolean;
  /** Значения из базы до правок админа */
  original?: { ru?: string; ruDesc?: string; desc?: string; owner?: string; common?: boolean };
}

export interface Build {
  id: string;
  role: Role;
  /** id убийцы или 'any' */
  character: string;
  name: string;
  style: string;
  perks: string[];
  why: string;
  source?: string;
}

export interface Character {
  id: string;
  name: string;
  ru?: string;
  tags: string[];
}

export interface PerksFile { updated: string; source?: string; perks: Perk[] }
export interface BuildsFile { updated: string; source?: string; builds: Build[] }
export interface CharactersFile { updated: string; killers: Character[]; survivors: Character[] }

export interface Dataset {
  perks: PerksFile;
  builds: BuildsFile;
  characters: CharactersFile;
  /** исправления перков от админа (data/overrides.json) */
  overrides: import('./overrides').OverridesFile;
}
