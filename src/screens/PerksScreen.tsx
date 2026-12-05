import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { TAG_LABELS } from '../core/advisor';
import type { Role } from '../core/types';
import { Chip, Dim, PerkRow, Search, Segment } from '../ui/components';
import type { AppState } from './shared';

export function PerksScreen({ app }: { app: AppState }) {
  const [role, setRole] = useState<Role | 'all'>('all');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState<string | null>(null);

  const perks = app.ds.perks.perks;
  const tags = useMemo(() => {
    const set = new Set<string>();
    perks.filter((p) => role === 'all' || p.role === role).forEach((p) => p.tags.forEach((t) => set.add(t)));
    return [...set].sort();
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
      contentContainerStyle={{ padding: 12 }}
      ListHeaderComponent={
        <View>
          <Search placeholder="Поиск: название, персонаж, эффект…" value={q} onChangeText={setQ} />
          <Segment value={role} onChange={(r) => { setRole(r); setTag(null); }} options={[{ value: 'all', label: 'Все' }, { value: 'survivor', label: 'Выжившие' }, { value: 'killer', label: 'Убийцы' }]} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row' }}>
              {tags.map((t) => <Chip key={t} label={TAG_LABELS[t] ?? t} active={tag === t} onPress={() => setTag(tag === t ? null : t)} />)}
            </View>
          </ScrollView>
          <Dim style={{ marginVertical: 6 }}>Найдено перков: {list.length}</Dim>
        </View>
      }
      renderItem={({ item }) => <PerkRow perk={item} />}
    />
  );
}
