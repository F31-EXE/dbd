import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { TAG_LABELS } from '../core/advisor';
import type { Role } from '../core/types';
import { Chip, Dim, PerkRow, PillRow, ScreenHeader, SearchBar, Segment } from '../ui/components';
import { ThemeToggle, type AppState } from './shared';

export function PerksScreen({ app }: { app: AppState }) {
  const [role, setRole] = useState<Role | 'all'>('all');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [showTags, setShowTags] = useState(false);

  const perks = app.ds.perks.perks;
  const tags = useMemo(() => {
    const set = new Set<string>();
    perks.filter((p) => role === 'all' || p.role === role).forEach((p) => p.tags.forEach((t) => set.add(t)));
    return [...set].sort((a, b) => (TAG_LABELS[a] ?? a).localeCompare(TAG_LABELS[b] ?? b, 'ru'));
  }, [perks, role]);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return perks
      .filter((p) => role === 'all' || p.role === role)
      .filter((p) => !tag || p.tags.includes(tag))
      .filter((p) => !query || [p.name, p.ru, p.owner, p.ruDesc, p.desc, ...(p.aliases ?? [])].some((x) => x?.toLowerCase().includes(query)))
      .sort((a, b) => (a.ru ?? a.name).localeCompare(b.ru ?? b.name, 'ru'));
  }, [perks, role, tag, q]);

  return (
    <FlatList
      data={list}
      keyExtractor={(p) => p.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
      ListHeaderComponent={
        <View>
          <ScreenHeader title="Перки 📖" subtitle={`${perks.length} перков с описаниями`} right={<ThemeToggle app={app} />} />
          <SearchBar placeholder="Название, персонаж, эффект" value={q} onChangeText={setQ} onFilter={() => setShowTags(!showTags)} filterActive={!!tag} />
          <Segment value={role} onChange={(r) => { setRole(r); setTag(null); }}
            options={[{ value: 'all', label: 'Все' }, { value: 'survivor', label: 'Выжившие' }, { value: 'killer', label: 'Убийцы' }]} />
          {(showTags || tag) && (
            <PillRow>
              {tags.map((t) => <Chip key={t} label={TAG_LABELS[t] ?? t} active={tag === t} onPress={() => setTag(tag === t ? null : t)} />)}
            </PillRow>
          )}
          <Dim style={{ marginTop: 6 }}>Найдено: {list.length}</Dim>
        </View>
      }
      renderItem={({ item }) => <PerkRow perk={item} />}
    />
  );
}
