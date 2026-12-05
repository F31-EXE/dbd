import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import type { Build, Role } from '../core/types';
import { Card, Dim, PerkRow, Segment } from '../ui/components';
import { C } from '../ui/theme';
import { KillerPicker, type AppState } from './shared';

export function BuildCard({ build, app, onSave, onDelete }: { build: Build; app: AppState; onSave?: () => void; onDelete?: () => void }) {
  const ch = app.ds.characters.killers.find((k) => k.id === build.character);
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.text, fontSize: 16, fontWeight: '700' }}>{build.name}</Text>
          <Dim>{ch ? (ch.ru ?? ch.name) : build.role === 'killer' ? 'Любой убийца' : 'Выживший'}{build.source ? ` · ${build.source}` : ''}</Dim>
        </View>
        {onSave && (
          <Pressable onPress={onSave} hitSlop={10}><Text style={{ color: C.warn, fontSize: 20 }}>☆</Text></Pressable>
        )}
        {onDelete && (
          <Pressable onPress={onDelete} hitSlop={10}><Text style={{ color: C.bad, fontSize: 18 }}>✕</Text></Pressable>
        )}
      </View>
      {build.why ? <Text style={{ color: C.dim, marginTop: 6, fontSize: 13 }}>{build.why}</Text> : null}
      {build.perks.map((id) => {
        const p = app.perkMap.get(id);
        return p ? <PerkRow key={id} perk={p} /> : <Dim key={id} style={{ marginTop: 6 }}>{id} (нет в базе — обновите данные)</Dim>;
      })}
    </Card>
  );
}

export function BuildsScreen({ app }: { app: AppState }) {
  const [role, setRole] = useState<Role>('killer');
  const [killer, setKiller] = useState('any');

  const list = useMemo(() => {
    const b = app.ds.builds.builds.filter((x) => x.role === role);
    if (role === 'survivor') return b;
    if (killer === 'any') return [...b].sort((x, y) => Number(x.character !== 'any') - Number(y.character !== 'any'));
    return [...b.filter((x) => x.character === killer), ...b.filter((x) => x.character === 'any')];
  }, [app.ds.builds, role, killer]);

  const save = (b: Build) => {
    if (app.myBuilds.some((m) => m.id === b.id)) return Alert.alert('Уже в «Моих сборках»');
    app.setMyBuilds([...app.myBuilds, b]);
    Alert.alert('Сохранено', `«${b.name}» добавлена в «Мои сборки»`);
  };

  return (
    <FlatList
      data={list}
      keyExtractor={(b) => b.id}
      contentContainerStyle={{ padding: 12 }}
      ListHeaderComponent={
        <View>
          <Segment value={role} onChange={setRole} options={[{ value: 'killer', label: 'Убийца' }, { value: 'survivor', label: 'Выживший' }]} />
          {role === 'killer' && <KillerPicker killers={app.ds.characters.killers} value={killer} onChange={setKiller} />}
          <Dim style={{ marginBottom: 8 }}>
            Обновлено: {new Date(app.ds.builds.updated).toLocaleDateString('ru-RU')} · нажмите на перк, чтобы увидеть описание
          </Dim>
          {role === 'killer' && killer !== 'any' && !list.some((b) => b.character === killer) && (
            <Dim style={{ marginBottom: 8, color: C.warn }}>Для этого убийцы нет отдельных сборок — подойдут общие ниже, или соберите свою в «Конструкторе».</Dim>
          )}
        </View>
      }
      renderItem={({ item }) => <BuildCard build={item} app={app} onSave={() => save(item)} />}
      ListEmptyComponent={<Dim>Сборок нет.</Dim>}
    />
  );
}

