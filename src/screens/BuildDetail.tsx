import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { analyzeBuild, STYLES, TAG_LABELS } from '../core/advisor';
import type { Build } from '../core/types';
import { Button, Dim, PerkRow, RoundButton, StatTile } from '../ui/components';
import { radius, softShadow, useTheme } from '../ui/theme';
import { characterName, type AppState } from './shared';

/** Экран сборки по мотивам экрана «Andes Mountain» из макета. */
export function BuildDetail({ build, app, onBack }: { build: Build; app: AppState; onBack: () => void }) {
  const t = useTheme();
  const [tab, setTab] = useState<'overview' | 'perks'>('perks');
  const saved = app.myBuilds.some((m) => m.id === build.id);
  const killer = app.ds.characters.killers.find((k) => k.id === build.character);
  const a = useMemo(() => analyzeBuild({ perks: app.ds.perks.perks, builds: app.ds.builds.builds, role: build.role, selected: build.perks, killer }), [app.ds, build, killer]);
  const style = (STYLES[build.role].find((s) => s.id === build.style)?.label ?? TAG_LABELS[build.style] ?? build.style ?? '—').split(' ')[0];

  const toggleSave = () => {
    if (saved) app.setMyBuilds(app.myBuilds.filter((m) => m.id !== build.id));
    else { app.setMyBuilds([...app.myBuilds, build]); Alert.alert('Сохранено', `«${build.name}» в «Моих сборках»`); }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }}>
        <View style={{ height: 400, borderRadius: radius.card, ...softShadow(t, true) }}>
          <LinearGradient colors={build.role === 'killer' ? t.hero : t.heroAlt} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radius.card }]} />
          <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', paddingBottom: 60 }]}>
            <Feather name={build.role === 'killer' ? 'crosshair' : 'shield'} size={170} color="rgba(255,255,255,0.12)" />
          </View>
          <View style={{ position: 'absolute', top: 18, left: 18 }}><RoundButton glass icon="chevron-left" size={44} onPress={onBack} /></View>
          <View style={{ position: 'absolute', top: 18, right: 18 }}><RoundButton glass icon={saved ? 'check' : 'bookmark'} size={44} onPress={toggleSave} /></View>
          <View style={[styles.glass, { backgroundColor: t.glass }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={2}>{build.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
                <Feather name={build.role === 'killer' ? 'crosshair' : 'users'} size={18} color={t.onHeroMuted} />
                <Text style={styles.sub}>{characterName(app, build)}</Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.sub, { marginLeft: 0, fontSize: 15 }]}>Оценка</Text>
              <Text style={styles.score}>{a.score}</Text>
            </View>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 28 }}>
          {(['perks', 'overview'] as const).map((k) => (
            <Pressable key={k} onPress={() => setTab(k)} style={{ marginRight: 30 }}>
              <Text style={tab === k ? { color: t.textStrong, fontSize: 22, fontWeight: '600' } : { color: t.muted, fontSize: 16, fontWeight: '600', paddingBottom: 2 }}>
                {k === 'perks' ? 'Перки' : 'Обзор'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 22, rowGap: 10, columnGap: 12 }}>
          <StatTile icon={build.role === 'killer' ? 'crosshair' : 'users'} label={build.role === 'killer' ? 'Убийца' : 'Выживший'} />
          <StatTile icon="activity" label={style} />
          <StatTile icon="star" label={a.verdict.split(' ')[0]} />
        </View>

        {tab === 'perks' ? (
          <View style={{ marginTop: 14 }}>
            {build.perks.map((id) => {
              const p = app.perkMap.get(id);
              return p ? <PerkRow key={id} perk={p} /> : <Dim key={id} style={{ marginTop: 8 }}>{id} — нет в базе, обновите данные</Dim>;
            })}
          </View>
        ) : (
          <View style={{ marginTop: 22 }}>
            {build.why ? <Text style={{ color: t.muted, fontSize: 17, lineHeight: 23, fontWeight: '500' }}>{build.why}</Text> : null}
            <View style={{ marginTop: 16 }}>
              {a.good.map((g) => <Text key={g} style={{ color: t.good, fontSize: 15, marginBottom: 6 }}>✓ {g}</Text>)}
              {a.warnings.map((w) => <Text key={w} style={{ color: t.warn, fontSize: 15, marginBottom: 6 }}>⚠ {w}</Text>)}
            </View>
            {build.source ? <Dim style={{ marginTop: 10 }}>Источник: {build.source}</Dim> : null}
          </View>
        )}
      </ScrollView>
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: 8 }}>
        <Button title={saved ? 'Убрать из моих' : 'Сохранить сборку'} icon={saved ? 'x' : 'bookmark'} onPress={toggleSave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glass: { position: 'absolute', left: 20, right: 20, bottom: 26, borderRadius: radius.glass, padding: 16, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  title: { color: '#fff', fontSize: 23, fontWeight: '600' },
  sub: { color: '#cac8c8', fontSize: 16, marginLeft: 8 },
  score: { color: '#fff', fontSize: 28, fontWeight: '600', marginTop: 4 },
});
