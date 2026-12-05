import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { analyzeBuild, STYLES, suggestBuild, type Analysis, type Pick } from '../core/advisor';
import type { Role } from '../core/types';
import { Button, Card, Chip, Dim, H, PerkIcon, perkTitle, PerkRow, ScreenHeader, Search, Segment } from '../ui/components';
import { useTheme } from '../ui/theme';
import { KillerPicker, ThemeToggle, type AppState } from './shared';

export function AdvisorScreen({ app }: { app: AppState }) {
  const C = useTheme();
  const [mode, setMode] = useState<'suggest' | 'check'>('suggest');
  const [role, setRole] = useState<Role>('killer');
  const [killerId, setKillerId] = useState('any');
  const [styles, setStyles] = useState<string[]>([]);
  const [picks, setPicks] = useState<Pick[] | null>(null);

  const [selected, setSelected] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);

  const killer = app.ds.characters.killers.find((k) => k.id === killerId);
  const perks = app.ds.perks.perks;
  const builds = app.ds.builds.builds;

  const reset = () => { setPicks(null); setAnalysis(null); };

  const run = () => setPicks(suggestBuild({ perks, builds, role, killer: role === 'killer' ? killer : undefined, styles, locked: selected.filter((id) => app.perkMap.get(id)?.role === role) }));

  const saveSuggested = () => {
    if (!picks) return;
    const name = role === 'killer' ? `Моя: ${killer ? (killer.ru ?? killer.name) : 'убийца'}` : 'Моя: выживший';
    app.setMyBuilds([...app.myBuilds, { id: `my-${Date.now()}`, role, character: role === 'killer' ? killerId : 'any', name, style: styles.join(','), perks: picks.map((p) => p.perk.id), why: 'Собрано в конструкторе', source: 'конструктор' }]);
    Alert.alert('Сохранено в «Мои сборки»');
  };

  const searchResults = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    return perks.filter((p) => p.role === role && !selected.includes(p.id) && [p.name, p.ru, ...(p.aliases ?? [])].some((x) => x?.toLowerCase().includes(query))).slice(0, 8);
  }, [q, perks, role, selected]);

  const toggleStyle = (id: string) => { setStyles(styles.includes(id) ? styles.filter((x) => x !== id) : [...styles, id]); reset(); };

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
      <ScreenHeader title="Советник 🧠" subtitle="Подбор и проверка сборки" right={<ThemeToggle app={app} />} />
      <Segment value={mode} onChange={(m) => { setMode(m); reset(); }} options={[{ value: 'suggest', label: 'Подобрать сборку' }, { value: 'check', label: 'Проверить свою' }]} />
      <Segment value={role} onChange={(r) => { setRole(r); setStyles([]); setSelected([]); reset(); }} options={[{ value: 'killer', label: 'Убийца' }, { value: 'survivor', label: 'Выживший' }]} />
      {role === 'killer' && (
        <>
          <Dim style={{ marginBottom: 4 }}>Убийца:</Dim>
          <KillerPicker killers={app.ds.characters.killers} value={killerId} onChange={(id) => { setKillerId(id); reset(); }} />
        </>
      )}

      {mode === 'suggest' ? (
        <>
          <Dim style={{ marginBottom: 4 }}>Как хотите играть? (можно несколько)</Dim>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, marginVertical: 6 }}>
            {STYLES[role].map((st) => <Chip key={st.id} label={st.label} active={styles.includes(st.id)} onPress={() => toggleStyle(st.id)} />)}
          </View>
          <Button title="Подобрать 4 перка" icon="zap" onPress={run} />
          {picks && (
            <Card>
              <H>Рекомендация</H>
              {picks.map((p) => <PerkRow key={p.perk.id} perk={p.perk} note={p.reason} />)}
              <Button kind="ghost" icon="bookmark" title="Сохранить в «Мои сборки»" onPress={saveSuggested} />
            </Card>
          )}
          <Dim>Подбор учитывает силу перков, ваш стиль, особенности убийцы и то, как часто перк встречается в актуальных сборках из интернета.</Dim>
        </>
      ) : (
        <>
          <Dim style={{ marginBottom: 4 }}>Ваши перки ({selected.length}/4) — нажмите ✕ чтобы убрать:</Dim>
          {selected.map((id) => {
            const p = app.perkMap.get(id)!;
            return (
              <PerkRow key={id} perk={p} right={
                <Pressable hitSlop={10} onPress={() => { setSelected(selected.filter((x) => x !== id)); setAnalysis(null); }}>
                  <Text style={{ color: C.bad, fontSize: 16, marginLeft: 8 }}>✕</Text>
                </Pressable>
              } />
            );
          })}
          {selected.length < 4 && (
            <View style={{ marginTop: 8 }}>
              <Search placeholder="Добавить перк: начните вводить название" value={q} onChangeText={setQ} />
              {searchResults.map((p) => (
                <Pressable key={p.id} onPress={() => { setSelected([...selected, p.id]); setQ(''); setAnalysis(null); }} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderBottomWidth: 1, borderColor: C.surface2 }}>
                  <PerkIcon perk={p} size={34} />
                  <Text style={{ color: C.text, fontSize: 15 }}>{perkTitle(p)} <Text style={{ color: C.muted }}>{p.ru ? `· ${p.name}` : ''}</Text></Text>
                </Pressable>
              ))}
            </View>
          )}
          <Button title="Проанализировать" icon="bar-chart-2" disabled={!selected.length} onPress={() => setAnalysis(analyzeBuild({ perks, builds, role, selected, killer: role === 'killer' ? killer : undefined }))} />
          {analysis && <AnalysisView a={analysis} />}
        </>
      )}
    </ScrollView>
  );
}

function AnalysisView({ a }: { a: Analysis }) {
  const C = useTheme();
  const color = a.score >= 70 ? C.good : a.score >= 45 ? C.warn : C.bad;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Text style={{ color, fontSize: 34, fontWeight: '800', marginRight: 12 }}>{a.score}</Text>
        <Text style={{ color: C.textStrong, fontSize: 20, fontWeight: '600' }}>{a.verdict}</Text>
      </View>
      {a.good.map((g) => <Text key={g} style={{ color: C.good, marginBottom: 4 }}>✓ {g}</Text>)}
      {a.warnings.map((w) => <Text key={w} style={{ color: C.warn, marginBottom: 4 }}>⚠ {w}</Text>)}
      {a.suggestions.length > 0 && <H>Что поменять</H>}
      {a.suggestions.map((sg) => (
        <PerkRow key={sg.perk.id} perk={sg.perk} note={`${sg.instead ? `Вместо «${perkTitle(sg.instead)}» — ` : 'Добавьте — '}${sg.why}`} />
      ))}
    </Card>
  );
}
