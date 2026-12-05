import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  clearAdmin, loadAdmin, loadDataset, loadLastUpdate, loadMyBuilds, loadSettings, publishOverride, saveAdmin, saveMyBuilds, saveSettings,
  DEFAULT_SETTINGS, seedDataset, updateDataset, type Settings,
} from './src/core/store';
import { applyOverrides } from './src/core/overrides';
import { setIconBase } from './src/core/perkIcons';
import type { Build, Dataset, Perk } from './src/core/types';
import { AdvisorScreen } from './src/screens/AdvisorScreen';
import { BuildsScreen } from './src/screens/BuildsScreen';
import { MoreScreen } from './src/screens/MoreScreen';
import { PerkEditor, type EditorResult } from './src/screens/PerkEditor';
import { PerksScreen } from './src/screens/PerksScreen';
import type { AppState } from './src/screens/shared';
import type { IconName } from './src/ui/components';
import { PerkEditContext } from './src/ui/perkEdit';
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
  const [admin, setAdmin] = useState<{ token: string; login: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  const isDark = settings.themeMode === 'dark' || (settings.themeMode === 'system' && system === 'dark');
  const theme = isDark ? dark : light;
  setIconBase(settings.dataUrl);

  const refreshLast = useCallback(() => loadLastUpdate().then(setLastUpdate), []);

  useEffect(() => {
    (async () => {
      const [d, mb, st, lu, ad] = await Promise.all([loadDataset(), loadMyBuilds(), loadSettings(), loadLastUpdate(), loadAdmin()]);
      setDs(d); setMyBuildsState(mb); setSettingsState(st); setLastUpdate(lu); setAdmin(ad);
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

  // данные с исправлениями админа поверх базы
  const view: Dataset = useMemo(() => {
    const perks = applyOverrides(ds.perks.perks, ds.overrides, settings.dataUrl);
    return perks === ds.perks.perks ? ds : { ...ds, perks: { ...ds.perks, perks } };
  }, [ds, settings.dataUrl]);

  const app: AppState = useMemo(() => {
    const setSettings = (s: Settings) => { setSettingsState(s); saveSettings(s); };
    return {
      ds: view,
      rawDs: ds,
      setDs,
      myBuilds,
      setMyBuilds: (b) => { setMyBuildsState(b); saveMyBuilds(b); },
      settings,
      setSettings,
      perkMap: new Map(view.perks.perks.map((p) => [p.id, p])),
      editedCount: Object.keys(ds.overrides?.perks ?? {}).length,
      admin: admin ? { login: admin.login } : null,
      loginAdmin: async (token, login) => { await saveAdmin(token, login); setAdmin({ token, login }); },
      logoutAdmin: async () => { await clearAdmin(); setAdmin(null); },
      themeMode: settings.themeMode,
      isDark,
      setThemeMode: (m) => setSettings({ ...settings, themeMode: m }),
    };
  }, [ds, view, myBuilds, settings, isDark, admin]);

  // админ: публикация исправления для всех игроков (ошибку покажет редактор)
  const publish = async (id: string, r: EditorResult | null) => {
    if (!admin) throw new Error('Нужен вход администратора');
    const next = await publishOverride({
      token: admin.token, login: admin.login, settings, ds, perkId: id,
      fields: r ? r.override : {}, image: r ? r.image : null,
    });
    setDs(next);
    setEditing(null);
    setToast('Опубликовано для всех');
    setTimeout(() => setToast(null), 2500);
  };
  const editingPerk: Perk | undefined = editing ? app.perkMap.get(editing) : undefined;

  return (
    <ThemeContext.Provider value={theme}>
      <PerkEditContext.Provider value={admin ? (p) => setEditing(p.id) : null}>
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
        {editingPerk && (
          <PerkEditor key={editingPerk.id} perk={editingPerk} onClose={() => setEditing(null)}
            onSave={(r) => publish(editingPerk.id, r)} onReset={() => publish(editingPerk.id, null)} />
        )}
      </SafeAreaProvider>
      </PerkEditContext.Provider>
    </ThemeContext.Provider>
  );
}
