import { useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { analyzeOnDevice, DEFAULT_SETTINGS, resetCache, seedDataset, updateDataset } from '../core/store';
import type { Build } from '../core/types';
import { Button, Card, Dim, H, ScreenHeader, Search, SectionTitle, Segment, StatTile } from '../ui/components';
import { useTheme, type ThemeMode } from '../ui/theme';
import { BuildDetail } from './BuildDetail';
import { BuildRow } from './BuildsScreen';
import { ThemeToggle, type AppState } from './shared';

export function MoreScreen({ app, lastUpdate, onUpdated }: { app: AppState; lastUpdate: string | null; onUpdated: () => void }) {
  const t = useTheme();
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [dataUrl, setDataUrl] = useState(app.settings.dataUrl);
  const [apiUrl, setApiUrl] = useState(app.settings.apiUrl);
  const [open, setOpen] = useState<Build | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [aLog, setALog] = useState<string[]>([]);

  if (open) return <BuildDetail build={open} app={app} onBack={() => setOpen(null)} />;

  const update = async () => {
    setBusy(true);
    setLog(['Обновляю…']);
    try {
      const r = await updateDataset(app.ds, app.settings);
      setLog(r.lines);
      if (r.ok) { app.setDs(r.dataset); onUpdated(); }
    } finally {
      setBusy(false);
    }
  };

  const analyze = async () => {
    setProgress(0);
    setALog(['Ищу обсуждения сборок…']);
    const lines: string[] = [];
    try {
      const r = await analyzeOnDevice(app.ds, setProgress, (l) => { lines.push(l); setALog([...lines].slice(-4)); });
      app.setDs(r.dataset);
      setALog([...lines.slice(-3), r.found ? `✓ Найдено сборок: ${r.found} — смотрите вкладку «Сборки»` : '✗ Сборок не найдено, попробуйте позже']);
    } catch (e: any) {
      setALog([`✗ ${e?.message ?? e}`]);
    } finally {
      setProgress(null);
    }
  };

  const perks = app.ds.perks.perks;
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
      <ScreenHeader title="Профиль 👋" subtitle="Мои сборки и настройки" right={<ThemeToggle app={app} />} />

      <SectionTitle title={`Мои сборки · ${app.myBuilds.length}`} />
      {app.myBuilds.length === 0 && <Dim style={{ marginVertical: 8 }}>Нажмите закладку на любой сборке или сохраните сборку из «Советника».</Dim>}
      <View style={{ marginTop: 8 }}>
        {app.myBuilds.map((b) => <BuildRow key={b.id} build={b} app={app} onPress={() => setOpen(b)} />)}
      </View>

      <SectionTitle title="Тема" />
      <Segment<ThemeMode> value={app.themeMode} onChange={app.setThemeMode}
        options={[{ value: 'system', label: 'Как в системе', icon: 'smartphone' }, { value: 'light', label: 'Дневная', icon: 'sun' }, { value: 'dark', label: 'Тёмная', icon: 'moon' }]} />

      <SectionTitle title="Данные" />
      <Card style={{ marginTop: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 }}>
          <StatTile icon="book-open" label={`${perks.length} перков`} />
          <StatTile icon="layers" label={`${app.ds.builds.builds.length} сборок`} />
        </View>
        <Dim>Сборки от {new Date(app.ds.builds.updated).toLocaleDateString('ru-RU')} · обновление: {lastUpdate ? new Date(lastUpdate).toLocaleString('ru-RU') : 'ещё не было'}</Dim>
        <Button title={busy ? 'Обновляю…' : 'Обновить сейчас'} icon="refresh-cw" disabled={busy} onPress={update} />
        {log.map((l, i) => <Text key={i} style={{ color: l.startsWith('✗') ? t.bad : l.startsWith('✓') ? t.good : t.muted, fontSize: 13, marginTop: 3 }}>{l}</Text>)}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
          <Text style={{ color: t.text, flex: 1, fontSize: 15 }}>Обновлять автоматически раз в сутки</Text>
          <Switch value={app.settings.autoUpdate} onValueChange={(v) => app.setSettings({ ...app.settings, autoUpdate: v })}
            trackColor={{ true: t.primary, false: t.surface2 }} thumbColor={t.dark ? '#888' : '#fff'} />
        </View>
      </Card>

      <Card>
        <H>Анализ обсуждений</H>
        <Dim>Приложение прочитает свежие обсуждения сборок на Reddit, найдёт упоминания перков и соберёт самые популярные сочетания для каждого убийцы и для выживших. Бесплатно, занимает 2–3 минуты.</Dim>
        {progress !== null && (
          <View style={{ height: 8, borderRadius: 4, backgroundColor: t.surface2, marginTop: 14, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(progress * 100)}%`, height: '100%', backgroundColor: t.primary }} />
          </View>
        )}
        <Button title={progress !== null ? `Анализирую… ${Math.round(progress * 100)}%` : 'Анализировать обсуждения'} icon="trending-up" disabled={progress !== null} onPress={analyze} />
        {aLog.map((l, i) => <Text key={i} style={{ color: l.startsWith('✗') ? t.bad : l.startsWith('✓') ? t.good : t.muted, fontSize: 13, marginTop: 3 }}>{l}</Text>)}
      </Card>

      <Card>
        <H>Источники</H>
        <Dim style={{ marginBottom: 8 }}>Сборки (обновляются еженедельно анализом обсуждений сборок в интернете):</Dim>
        <Search value={dataUrl} onChangeText={setDataUrl} autoCapitalize="none" autoCorrect={false} />
        <Dim style={{ marginBottom: 8 }}>API с официальными описаниями перков:</Dim>
        <Search value={apiUrl} onChangeText={setApiUrl} autoCapitalize="none" autoCorrect={false} />
        <Button kind="ghost" title="Сохранить источники" onPress={() => { app.setSettings({ ...app.settings, dataUrl: dataUrl.trim(), apiUrl: apiUrl.trim() }); Alert.alert('Сохранено'); }} />
        <Button kind="ghost" title="Сбросить к стандартным" onPress={() => { setDataUrl(DEFAULT_SETTINGS.dataUrl); setApiUrl(DEFAULT_SETTINGS.apiUrl); app.setSettings({ ...app.settings, dataUrl: DEFAULT_SETTINGS.dataUrl, apiUrl: DEFAULT_SETTINGS.apiUrl }); }} />
        <Button kind="ghost" title="Очистить кэш данных" onPress={async () => { await resetCache(); app.setDs(seedDataset()); Alert.alert('Кэш очищен', 'Используется встроенная база'); }} />
      </Card>
      <Dim style={{ textAlign: 'center', marginVertical: 12 }}>DBD Помощник · неофициальное фан-приложение</Dim>
    </ScrollView>
  );
}
