import type { Build, Character, Dataset, Perk } from '../core/types';
import type { Settings } from '../core/store';
import { Chip, PillRow, RoundButton } from '../ui/components';
import type { ThemeMode } from '../ui/theme';

export interface AppState {
  /** данные с правками игрока */
  ds: Dataset;
  /** данные без правок — для обновлений и кэша */
  rawDs: Dataset;
  setDs: (d: Dataset) => void;
  /** сколько перков исправлено админом */
  editedCount: number;
  /** вошёл ли админ (может исправлять перки для всех) */
  admin: { login: string } | null;
  loginAdmin: (token: string, login: string) => Promise<void>;
  logoutAdmin: () => Promise<void>;
  myBuilds: Build[];
  setMyBuilds: (b: Build[]) => void;
  settings: Settings;
  setSettings: (s: Settings) => void;
  perkMap: Map<string, Perk>;
  themeMode: ThemeMode;
  isDark: boolean;
  setThemeMode: (m: ThemeMode) => void;
}

export function KillerPicker({ killers, value, onChange, allowAny = true }: { killers: Character[]; value: string; onChange: (id: string) => void; allowAny?: boolean }) {
  return (
    <PillRow>
      {allowAny && <Chip label="Любой" active={value === 'any'} onPress={() => onChange('any')} />}
      {killers.map((k) => (
        <Chip key={k.id} label={k.ru ?? k.name.replace(/^The /, '')} active={value === k.id} onPress={() => onChange(k.id)} />
      ))}
    </PillRow>
  );
}

/** Круглая кнопка в шапке: переключает светлую/тёмную тему. */
export function ThemeToggle({ app }: { app: AppState }) {
  return <RoundButton icon={app.isDark ? 'sun' : 'moon'} onPress={() => app.setThemeMode(app.isDark ? 'light' : 'dark')} />;
}

export function characterName(app: AppState, b: Build) {
  if (b.role === 'survivor') return 'Выживший';
  const k = app.ds.characters.killers.find((x) => x.id === b.character);
  return k ? (k.ru ?? k.name.replace(/^The /, '')) : 'Любой убийца';
}
