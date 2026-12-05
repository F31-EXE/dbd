import { useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { DEFAULT_SETTINGS, resetCache, seedDataset, updateDataset } from '../core/store';
import { Button, Card, Dim, H, Search } from '../ui/components';
import { C } from '../ui/theme';
import { BuildCard } from './BuildsScreen';
import type { AppState } from './shared';

export function MoreScreen({ app, lastUpdate, onUpdated }: { app: AppState; lastUpdate: string | null; onUpdated: () => void }) {
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [dataUrl, setDataUrl] = useState(app.settings.dataUrl);
  const [apiUrl, setApiUrl] = useState(app.settings.apiUrl);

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

  const perks = app.ds.perks.perks;
  return (
    <ScrollView contentContainerStyle={{ padding: 12 }} keyboardShouldPersistTaps="handled">
      <Card>
        <H>Обновление данных</H>
        <Dim>Перков в базе: {perks.length} (выжившие {perks.filter((p) => p.role === 'survivor').length}, убийцы {perks.filter((p) => p.role === 'killer').length})</Dim>
        <Dim>Сборок: {app.ds.builds.builds.length} · версия сборок от {new Date(app.ds.builds.updated).toLocaleDateString('ru-RU')}</Dim>
        <Dim>Последнее обновление: {lastUpdate ? new Date(lastUpdate).toLocaleString('ru-RU') : 'ещё не было'}</Dim>
        <Button title={busy ? 'Обновляю…' : 'Обновить сейчас'} disabled={busy} onPress={update} />
        {log.map((l, i) => <Text key={i} style={{ color: l.startsWith('✗') ? C.bad : l.startsWith('✓') ? C.good : C.dim, fontSize: 13, marginTop: 2 }}>{l}</Text>)}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
          <Switch value={app.settings.autoUpdate} onValueChange={(v) => app.setSettings({ ...app.settings, autoUpdate: v })} />
          <Text style={{ color: C.text, marginLeft: 8, flex: 1 }}>Обновлять автоматически раз в сутки</Text>
        </View>
      </Card>

      <H>Мои сборки ({app.myBuilds.length})</H>
      {app.myBuilds.length === 0 && <Dim style={{ marginBottom: 10 }}>Нажмите ☆ на любой сборке или сохраните сборку из «Конструктора».</Dim>}
      {app.myBuilds.map((b) => (
        <BuildCard key={b.id} build={b} app={app} onDelete={() => app.setMyBuilds(app.myBuilds.filter((x) => x.id !== b.id))} />
      ))}

      <Card>
        <H>Источники</H>
        <Dim>Сборки (обновляются еженедельно анализом сайтов с мета-сборками):</Dim>
        <Search value={dataUrl} onChangeText={setDataUrl} autoCapitalize="none" autoCorrect={false} />
        <Dim>API с официальными описаниями перков:</Dim>
        <Search value={apiUrl} onChangeText={setApiUrl} autoCapitalize="none" autoCorrect={false} />
        <Button kind="ghost" title="Сохранить источники" onPress={() => { app.setSettings({ ...app.settings, dataUrl: dataUrl.trim(), apiUrl: apiUrl.trim() }); Alert.alert('Сохранено'); }} />
        <Button kind="ghost" title="Сбросить к стандартным" onPress={() => { setDataUrl(DEFAULT_SETTINGS.dataUrl); setApiUrl(DEFAULT_SETTINGS.apiUrl); app.setSettings({ ...app.settings, dataUrl: DEFAULT_SETTINGS.dataUrl, apiUrl: DEFAULT_SETTINGS.apiUrl }); }} />
        <Button kind="ghost" title="Очистить кэш данных" onPress={async () => { await resetCache(); app.setDs(seedDataset()); Alert.alert('Кэш очищен', 'Используется встроенная база'); }} />
      </Card>
      <Dim style={{ textAlign: 'center', marginVertical: 12 }}>DBD Помощник · неофициальное фан-приложение</Dim>
    </ScrollView>
  );
}
