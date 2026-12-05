import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  loadDataset, loadLastUpdate, loadMyBuilds, loadSettings, saveMyBuilds, saveSettings,
  DEFAULT_SETTINGS, seedDataset, updateDataset, type Settings,
} from './src/core/store';
import type { Build, Dataset } from './src/core/types';
import { AdvisorScreen } from './src/screens/AdvisorScreen';
import { BuildsScreen } from './src/screens/BuildsScreen';
import { MoreScreen } from './src/screens/MoreScreen';
import { PerksScreen } from './src/screens/PerksScreen';
import type { AppState } from './src/screens/shared';
import { C } from './src/ui/theme';

type Tab = 'builds' | 'perks' | 'advisor' | 'more';
const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'builds', icon: '⚔', label: 'Сборки' },
  { id: 'perks', icon: '📖', label: 'Перки' },
  { id: 'advisor', icon: '🧠', label: 'Советник' },
  { id: 'more', icon: '☰', label: 'Ещё' },
];
const DAY = 24 * 60 * 60 * 1000;

export default function App() {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('builds');
  const [ds, setDs] = useState<Dataset>(seedDataset);
  const [myBuilds, setMyBuildsState] = useState<Build[]>([]);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [lastUpdate, setLastUpdate] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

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

  const app: AppState = useMemo(() => ({
    ds,
    setDs,
    myBuilds,
    setMyBuilds: (b) => { setMyBuildsState(b); saveMyBuilds(b); },
    settings,
    setSettings: (s) => { setSettingsState(s); saveSettings(s); },
    perkMap: new Map(ds.perks.perks.map((p) => [p.id, p])),
  }), [ds, myBuilds, settings]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'bottom']}>
        <StatusBar style="light" />
        <View style={{ paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.border, flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: C.accent, fontSize: 20, fontWeight: '900', letterSpacing: 1 }}>DBD</Text>
          <Text style={{ color: C.text, fontSize: 18, fontWeight: '700', marginLeft: 6 }}>Помощник</Text>
          <View style={{ flex: 1 }} />
          {toast && <Text style={{ color: C.good, fontSize: 12 }}>{toast}</Text>}
        </View>
        <View style={{ flex: 1 }}>
          {!ready ? (
            <ActivityIndicator color={C.accent} style={{ marginTop: 40 }} />
          ) : tab === 'builds' ? <BuildsScreen app={app} />
            : tab === 'perks' ? <PerksScreen app={app} />
            : tab === 'advisor' ? <AdvisorScreen app={app} />
            : <MoreScreen app={app} lastUpdate={lastUpdate} onUpdated={refreshLast} />}
        </View>
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: C.border, backgroundColor: C.card }}>
          {TABS.map((t) => (
            <Pressable key={t.id} onPress={() => setTab(t.id)} style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}>
              <Text style={{ fontSize: 18, opacity: tab === t.id ? 1 : 0.5 }}>{t.icon}</Text>
              <Text style={{ color: tab === t.id ? C.accent : C.dim, fontSize: 11, fontWeight: '600' }}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
