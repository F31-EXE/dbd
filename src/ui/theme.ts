import { createContext, useContext } from 'react';

// Палитры по мотивам макета (Figma: Mobile app UI Template):
// светлый фон, почти чёрные акценты, серые подписи, «пилюли», крупные скругления.
export interface Theme {
  dark: boolean;
  bg: string;
  surface: string;      // карточки
  surface2: string;     // неактивные «пилюли», плитки иконок (#ededed)
  border: string;       // рамка поиска (#d2d2d2)
  text: string;         // #2f2f2f
  textStrong: string;   // #1b1b1b
  muted: string;        // #888
  faint: string;        // #c5c5c5
  primary: string;      // тёмная кнопка / активная пилюля
  onPrimary: string;
  accent: string;       // красная точка под активной вкладкой
  hero: [string, string];      // фон «фото»-карточек убийцы
  heroAlt: [string, string];   // фон карточек выжившего
  glass: string;        // стеклянная плашка rgba(29,29,29,0.4)
  onHero: string;
  onHeroMuted: string;  // #cac8c8
  good: string;
  warn: string;
  bad: string;
  shadow: string;
  tier: Record<string, string>;
}

const tier = { S: '#ff4d5a', A: '#ff9f43', B: '#4dabf7', C: '#9aa0a6' };

export const light: Theme = {
  dark: false,
  bg: '#ffffff',
  surface: '#ffffff',
  surface2: '#f4f4f4',
  border: '#d2d2d2',
  text: '#2f2f2f',
  textStrong: '#1b1b1b',
  muted: '#888888',
  faint: '#c5c5c5',
  primary: '#1b1b1b',
  onPrimary: '#ffffff',
  accent: '#ff3b30',
  hero: ['#4a0d12', '#141414'],
  heroAlt: ['#1d3a5c', '#121820'],
  glass: 'rgba(29,29,29,0.45)',
  onHero: '#ffffff',
  onHeroMuted: '#cac8c8',
  good: '#2e9d4b',
  warn: '#c98a00',
  bad: '#e5484d',
  shadow: '#000000',
  tier,
};

export const dark: Theme = {
  dark: true,
  bg: '#0f0f10',
  surface: '#1a1a1c',
  surface2: '#252528',
  border: '#3a3a3e',
  text: '#e9e9ea',
  textStrong: '#ffffff',
  muted: '#9a9a9f',
  faint: '#6b6b70',
  primary: '#f2f2f2',
  onPrimary: '#111111',
  accent: '#ff453a',
  hero: ['#6b121a', '#1a1a1c'],
  heroAlt: ['#24476e', '#16191f'],
  glass: 'rgba(15,15,15,0.5)',
  onHero: '#ffffff',
  onHeroMuted: '#cac8c8',
  good: '#3fb950',
  warn: '#e3b341',
  bad: '#f85149',
  shadow: '#000000',
  tier,
};

export type ThemeMode = 'system' | 'light' | 'dark';

export const ThemeContext = createContext<Theme>(light);
export const useTheme = () => useContext(ThemeContext);

export const radius = { pill: 18, card: 30, field: 20, tile: 8, glass: 15 };

/** Мягкая тень как в макете (shadow 0 13 26 rgba(0,0,0,.12)). */
export const softShadow = (t: Theme, strong = false) => ({
  shadowColor: t.shadow,
  shadowOffset: { width: 0, height: strong ? 13 : 6 },
  shadowOpacity: t.dark ? 0.5 : strong ? 0.18 : 0.08,
  shadowRadius: strong ? 20 : 12,
  elevation: strong ? 10 : 3,
});
