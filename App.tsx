import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  loadDataset, loadLastUpdate, loadMyBuilds, loadSettings, saveMyBuilds, saveSettings,
  DEFAULT_SETTINGS, seedDataset, updateDataset, type Settings,
} from './src/core/store';
import { setIconBase } from './src/core/perkIcons';
import type { Build, Dataset } from './src/core/types';
import { AdvisorScreen } from './src/screens/AdvisorScreen';
import { BuildsScreen } from './src/screens/BuildsScreen';
import { MoreScreen } from './src/screens/MoreScreen';
import { PerksScreen } from './src/screens/PerksScreen';
import type { AppState } from './src/screens/shared';
import type { IconName } from './src/ui/components';
import { dark, light, ThemeContext } from './src/ui/theme';

type Tab = 'builds' | 'perks' | 'advisor' | 'more';
const TABS: { id: Tab; icon: IconName; label: string }[] = [
  { id: 'builds', icon: 'home', label: 'Сборки' },
  { id: 'perks', icon: 'book-open', label: 'Перки' },
  { id: 'advisor', icon: 'zap', label: 'Советник' },
  { id: 'more', icon: 'user', label: 'Профиль' },
];
const DAY = 24 * 60 * 60 * 1000;

export default function App() {
  const system = useColorScheme();
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('builds');
  const [ds, setDs] = useState<Dataset>(seedDataset);
  const [myBuilds, setMyBuildsState] = useState<Build[]>([]);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [lastUpdate, setLastUpdate] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isDark = settings.themeMode === 'dark' || (settings.themeMode === 'system' && system === 'dark');
  const theme = isDark ? dark : light;
  setIconBase(settings.apiUrl);

  const refreshLast = useCallback(() => loadLastUpdate().then(setLastUpdate), []);

  useEffect(() => {
    (async () => {
      const [d, mb, st, lu] = await Promise.all([loadDataset(), loadMyBuilds(), loadSettings(), loadLastUpdate()]);
      setDs(d); setMyBuildsState(mb); setSettingsState(st); setLastUpdate(lu);
      setReady(true);
      // автообновление в фоне раз в сутки
      if (st.autoUpdate && (!lu || Date.now() - Date.parse(lu) > DAY)) {
        const r = await updateDataset(d, st);
        if (r.ok) {
          setDs(r.dataset);
          refreshLast();
          setToast('Данные обновлены');
          setTimeout(() => setToast(null), 2500);
        }
      }
    })();
  }, [refreshLast]);

  const app: AppState = useMemo(() => {
    const setSettings = (s: Settings) => { setSettingsState(s); saveSettings(s); };
    return {
      ds,
      setDs,
      myBuilds,
      setMyBuilds: (b) => { setMyBuildsState(b); saveMyBuilds(b); },
      settings,
      setSettings,
      perkMap: new Map(ds.perks.perks.map((p) => [p.id, p])),
      themeMode: settings.themeMode,
      isDark,
      setThemeMode: (m) => setSettings({ ...settings, themeMode: m }),
    };
  }, [ds, myBuilds, settings, isDark]);

  return (
    <ThemeContext.Provider value={theme}>
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['top', 'bottom']}>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <View style={{ flex: 1 }}>
            {!ready ? (
              <ActivityIndicator color={theme.textStrong} style={{ marginTop: 60 }} />
            ) : tab === 'builds' ? <BuildsScreen app={app} />
              : tab === 'perks' ? <PerksScreen app={app} />
              : tab === 'advisor' ? <AdvisorScreen app={app} />
              : <MoreScreen app={app} lastUpdate={lastUpdate} onUpdated={refreshLast} />}
          </View>
          {toast && (
            <View style={{ position: 'absolute', alignSelf: 'center', bottom: 90, backgroundColor: theme.primary, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 10 }}>
              <Text style={{ color: theme.onPrimary, fontWeight: '600' }}>{toast}</Text>
            </View>
          )}
          {/* Нижняя панель как в макете: иконки и красная точка под активной */}
          <View style={{ flexDirection: 'row', backgroundColor: theme.bg, paddingTop: 12, paddingBottom: 6 }}>
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <Pressable key={t.id} onPress={() => setTab(t.id)} accessibilityLabel={t.label} style={{ flex: 1, alignItems: 'center' }}>
                  <Feather name={t.icon} size={24} color={active ? theme.textStrong : theme.muted} />
                  <View style={{ width: 7, height: 7, borderRadius: 4, marginTop: 7, backgroundColor: active ? theme.accent : 'transparent' }} />
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </ThemeContext.Provider>
  );
}
