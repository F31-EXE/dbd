import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { TAG_LABELS } from '../core/advisor';
import type { Perk } from '../core/types';
import { C } from './theme';

export function Chip({ label, active, onPress, small }: { label: string; active?: boolean; onPress?: () => void; small?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, small && s.chipSmall, active && s.chipActive]}>
      <Text style={[s.chipText, small && { fontSize: 11 }, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Segment<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.segment}>
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.segItem, value === o.value && s.segActive]}>
          <Text style={[s.segText, value === o.value && { color: '#fff' }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({ title, onPress, kind = 'primary', disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost'; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [s.btn, kind === 'ghost' && s.btnGhost, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={[s.btnText, kind === 'ghost' && { color: C.text }]}>{title}</Text>
    </Pressable>
  );
}

export function Search(props: TextInputProps) {
  return <TextInput placeholderTextColor={C.dim} style={s.input} {...props} />;
}

export function H({ children }: { children: React.ReactNode }) {
  return <Text style={s.h}>{children}</Text>;
}
export function Dim({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[s.dim, style]}>{children}</Text>;
}

export function TierBadge({ tier }: { tier?: string }) {
  if (!tier) return null;
  return (
    <View style={[s.tier, { backgroundColor: C.tier[tier] ?? C.dim }]}>
      <Text style={s.tierText}>{tier}</Text>
    </View>
  );
}

export function perkTitle(p: Perk) {
  return p.ru ?? p.name;
}

/** Карточка перка: по нажатию раскрывается описание. */
export function PerkRow({ perk, note, defaultOpen, onLongPress, right }: { perk: Perk; note?: string; defaultOpen?: boolean; onLongPress?: () => void; right?: React.ReactNode }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [official, setOfficial] = useState(false);
  const text = official ? perk.desc : perk.ruDesc ?? perk.desc;
  return (
    <Pressable onPress={() => setOpen(!open)} onLongPress={onLongPress} style={s.perk}>
      <View style={s.perkHead}>
        <TierBadge tier={perk.tier} />
        <View style={{ flex: 1 }}>
          <Text style={s.perkName}>{perkTitle(perk)}</Text>
          {perk.ru ? <Text style={s.perkEn}>{perk.name}{perk.owner ? ` · ${perk.owner}` : ''}</Text> : perk.owner ? <Text style={s.perkEn}>{perk.owner}</Text> : null}
        </View>
        {right}
        <Text style={s.caret}>{open ? '▲' : '▼'}</Text>
      </View>
      {note ? <Text style={s.note}>{note}</Text> : null}
      {open && (
        <View style={{ marginTop: 8 }}>
          <Text style={s.desc}>{text || 'Описание появится после обновления данных.'}</Text>
          <View style={s.tags}>
            {perk.tags.map((t) => <Chip key={t} small label={TAG_LABELS[t] ?? t} />)}
          </View>
          {perk.ruDesc && perk.desc ? (
            <Pressable onPress={() => setOfficial(!official)}>
              <Text style={s.link}>{official ? 'Показать краткое описание (RU)' : 'Показать официальный текст из игры'}</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

export const s = StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: C.card2, borderWidth: 1, borderColor: C.border, marginRight: 6, marginBottom: 6 },
  chipSmall: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  chipActive: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.dim, fontSize: 13 },
  segment: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 10, padding: 3, marginBottom: 10 },
  segItem: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segActive: { backgroundColor: C.accent },
  segText: { color: C.dim, fontWeight: '600' },
  card: { backgroundColor: C.card, borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  btn: { backgroundColor: C.accent, borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginVertical: 6 },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.border },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  input: { backgroundColor: C.card, color: C.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: C.border, marginBottom: 10 },
  h: { color: C.text, fontSize: 17, fontWeight: '700', marginBottom: 6 },
  dim: { color: C.dim, fontSize: 13 },
  tier: { width: 24, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  tierText: { color: '#000', fontWeight: '800', fontSize: 12 },
  perk: { backgroundColor: C.card2, borderRadius: 10, padding: 10, marginTop: 6 },
  perkHead: { flexDirection: 'row', alignItems: 'center' },
  perkName: { color: C.text, fontSize: 15, fontWeight: '600' },
  perkEn: { color: C.dim, fontSize: 11, marginTop: 1 },
  caret: { color: C.dim, fontSize: 10, marginLeft: 8 },
  note: { color: C.warn, fontSize: 12, marginTop: 6 },
  desc: { color: C.text, fontSize: 14, lineHeight: 20 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  link: { color: '#6cb6ff', fontSize: 13, marginTop: 4 },
});
