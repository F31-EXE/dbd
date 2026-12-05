import { Feather } from '@expo/vector-icons';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { analyzeBuild } from '../core/advisor';
import type { Build, Role } from '../core/types';
import { Dim, HeroCard, PerkIconSet, ScreenHeader, SearchBar, SectionTitle, Segment, useStyles } from '../ui/components';
import { useTheme } from '../ui/theme';
import { BuildDetail } from './BuildDetail';
import { characterName, KillerPicker, ThemeToggle, type AppState } from './shared';

/** Компактная строка сборки для списков. */
export function BuildRow({ build, app, onPress }: { build: Build; app: AppState; onPress: () => void }) {
  const t = useTheme();
  const s = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.card, { flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.8 : 1 }]}>
      <View style={[s.tile, { width: 48, height: 48, borderRadius: 14, marginRight: 14 }]}>
        <Feather name={build.role === 'killer' ? 'crosshair' : 'shield'} size={22} color={t.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.textStrong, fontSize: 16, fontWeight: '600' }} numberOfLines={1}>{build.name}</Text>
        <Text style={{ color: t.muted, fontSize: 13, marginTop: 3 }} numberOfLines={1}>{characterName(app, build)}</Text>
        <Text style={{ color: t.text, fontSize: 13, marginTop: 5 }} numberOfLines={2}>
          {build.perks.map((id) => { const p = app.perkMap.get(id); return p?.ru ?? p?.name ?? id; }).join(' · ')}
        </Text>
        <View style={{ marginTop: 8 }}>
          <PerkIconSet perks={build.perks.map((id) => app.perkMap.get(id))} size={36} />
        </View>
      </View>
      <Feather name="chevron-right" size={20} color={t.muted} />
    </Pressable>
  );
}

export function BuildsScreen({ app }: { app: AppState }) {
  const [role, setRole] = useState<Role>('killer');
  const [killer, setKiller] = useState('any');
  const [q, setQ] = useState('');
  const [showKillers, setShowKillers] = useState(true);
  const [open, setOpen] = useState<Build | null>(null);
  const listRef = useRef<FlatList<Build>>(null);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    let b = app.ds.builds.builds.filter((x) => x.role === role);
    if (role === 'killer' && killer !== 'any') b = [...b.filter((x) => x.character === killer), ...b.filter((x) => x.character === 'any')];
    else if (role === 'killer') b = [...b].sort((x, y) => Number(x.character !== 'any') - Number(y.character !== 'any'));
    if (query) {
      b = b.filter((x) => [x.name, characterName(app, x), ...x.perks.flatMap((id) => [app.perkMap.get(id)?.ru, app.perkMap.get(id)?.name])]
        .some((v) => v?.toLowerCase().includes(query)));
    }
    return b;
  }, [app, role, killer, q]);

  const popular = useMemo(() => list.slice(0, 6).map((b) => ({
    b, score: analyzeBuild({ perks: app.ds.perks.perks, builds: app.ds.builds.builds, role: b.role, selected: b.perks }).score,
  })), [list, app.ds]);

  if (open) return <BuildDetail build={open} app={app} onBack={() => setOpen(null)} />;

  return (
    <FlatList
      ref={listRef}
      data={list}
      keyExtractor={(b) => b.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
      ListHeaderComponent={
        <View>
          <ScreenHeader title="Сборки 🔥" subtitle="Мета Dead by Daylight" right={<ThemeToggle app={app} />} />
          <SearchBar placeholder="Поиск сборок и перков" value={q} onChangeText={setQ}
            onFilter={role === 'killer' ? () => setShowKillers(!showKillers) : undefined} filterActive={killer !== 'any'} />
          <Segment value={role} onChange={(r) => { setRole(r); setKiller('any'); }}
            options={[{ value: 'killer', label: 'Убийца', icon: 'crosshair' }, { value: 'survivor', label: 'Выживший', icon: 'users' }]} />
          {role === 'killer' && showKillers && <KillerPicker killers={app.ds.characters.killers} value={killer} onChange={setKiller} />}

          {popular.length > 0 && (
            <>
              <SectionTitle title="Популярные" action="Все" onAction={() => listRef.current?.scrollToIndex({ index: 0, viewOffset: 40 })} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }}
                contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 24, gap: 20 }}>
                {popular.map(({ b, score }) => (
                  <HeroCard key={b.id} title={b.name} subtitle={characterName(app, b)} score={String(score)} killer={b.role === 'killer'}
                    icon={b.role === 'killer' ? 'crosshair' : 'shield'} onPress={() => setOpen(b)}
                    art={<PerkIconSet perks={b.perks.map((id) => app.perkMap.get(id))} size={70} grid />}
                    sub2={b.perks.map((id) => app.perkMap.get(id)?.ru ?? id).slice(0, 2).join(' · ') + '…'} />
                ))}
              </ScrollView>
            </>
          )}
          <SectionTitle title={`Все сборки · ${list.length}`} />
          <Dim style={{ marginBottom: 10 }}>Обновлено {new Date(app.ds.builds.updated).toLocaleDateString('ru-RU')}</Dim>
          {role === 'killer' && killer !== 'any' && !list.some((b) => b.character === killer) && (
            <Dim style={{ marginBottom: 10 }}>Для этого убийцы нет отдельных сборок — подойдут общие ниже или соберите свою в «Советнике».</Dim>
          )}
        </View>
      }
      onScrollToIndexFailed={() => {}}
      renderItem={({ item }) => <BuildRow build={item} app={app} onPress={() => setOpen(item)} />}
      ListEmptyComponent={<Dim>Ничего не найдено.</Dim>}
    />
  );
}
