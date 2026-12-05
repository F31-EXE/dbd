import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { TAG_LABELS } from '../core/advisor';
import { iconCandidates } from '../core/perkIcons';
import { usePerkEdit } from './perkEdit';
import type { Perk } from '../core/types';
import { radius, softShadow, useTheme, type Theme } from './theme';

export type IconName = React.ComponentProps<typeof Feather>['name'];

export function useStyles() {
  const t = useTheme();
  return useMemo(() => makeStyles(t), [t]);
}

/** Крупный заголовок экрана: «Hi, David 👋 / Explore the world». */
export function ScreenHeader({ title, subtitle, right, onTitlePress }: { title: string; subtitle?: string; right?: React.ReactNode; onTitlePress?: () => void }) {
  const s = useStyles();
  return (
    <View style={s.header}>
      <View style={{ flex: 1 }}>
        <Text style={s.headerTitle} onPress={onTitlePress} suppressHighlighting>{title}</Text>
        {subtitle ? <Text style={s.headerSub}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Круглая кнопка 50×50 (в макете — аватар справа сверху). */
export function RoundButton({ icon, onPress, glass, size = 50 }: { icon: IconName; onPress?: () => void; glass?: boolean; size?: number }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => [{
      width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
      backgroundColor: glass ? 'rgba(255,255,255,0.22)' : t.surface2, opacity: pressed ? 0.7 : 1,
    }]}>
      <Feather name={icon} size={size * 0.44} color={glass ? '#fff' : t.textStrong} />
    </Pressable>
  );
}

/** Поле поиска: рамка 2px, скругление 20, справа разделитель и иконка фильтра. */
export function SearchBar({ onFilter, filterActive, ...props }: TextInputProps & { onFilter?: () => void; filterActive?: boolean }) {
  const t = useTheme();
  const s = useStyles();
  return (
    <View style={s.search}>
      <Feather name="search" size={18} color={t.muted} style={{ marginRight: 10 }} />
      <TextInput placeholderTextColor={t.muted} style={s.searchInput} {...props} />
      {onFilter && (
        <>
          <View style={s.searchDivider} />
          <Pressable onPress={onFilter} hitSlop={10} style={{ paddingHorizontal: 18 }}>
            <Feather name="sliders" size={20} color={filterActive ? t.accent : t.text} />
          </Pressable>
        </>
      )}
    </View>
  );
}
/** Старое имя — обычное поле ввода в том же стиле. */
export const Search = (props: TextInputProps) => <SearchBar {...props} />;

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const s = useStyles();
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      {action ? <Pressable onPress={onAction} hitSlop={8}><Text style={s.sectionAction}>{action}</Text></Pressable> : null}
    </View>
  );
}

/** «Пилюля»: активная — тёмная с тенью, неактивная — светло-серая. */
export function Chip({ label, active, onPress, small, icon }: { label: string; active?: boolean; onPress?: () => void; small?: boolean; icon?: IconName }) {
  const t = useTheme();
  const s = useStyles();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[small ? s.tag : s.pill, active && s.pillActive]}>
      {icon ? <Feather name={icon} size={small ? 11 : 15} color={active ? t.onPrimary : t.muted} style={{ marginRight: 6 }} /> : null}
      <Text style={[small ? s.tagText : s.pillText, active && { color: t.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

export function PillRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8 }}>
      {children}
    </ScrollView>
  );
}

export function Segment<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: IconName }[]; onChange: (v: T) => void }) {
  return (
    <PillRow>
      {options.map((o) => <Chip key={o.value} label={o.label} icon={o.icon} active={value === o.value} onPress={() => onChange(o.value)} />)}
    </PillRow>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const s = useStyles();
  return <View style={[s.card, style]}>{children}</View>;
}

/** Основная кнопка как «Book Now»: тёмная, высота 58, скругление 20. */
export function Button({ title, onPress, kind = 'primary', disabled, icon }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost'; disabled?: boolean; icon?: IconName }) {
  const t = useTheme();
  const s = useStyles();
  const color = kind === 'primary' ? t.onPrimary : t.textStrong;
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [s.btn, kind === 'ghost' && s.btnGhost, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={[s.btnText, { color }]}>{title}</Text>
      {icon ? <Feather name={icon} size={20} color={color} style={{ marginLeft: 12 }} /> : null}
    </Pressable>
  );
}

/** Плитка-характеристика: серый квадрат 34×34 с иконкой и подпись (как «8 hours», «4.5»). */
export function StatTile({ icon, label }: { icon: IconName; label: string }) {
  const t = useTheme();
  const s = useStyles();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={s.tile}><Feather name={icon} size={17} color={t.text} /></View>
      <Text style={s.tileLabel}>{label}</Text>
    </View>
  );
}

export function H({ children }: { children: React.ReactNode }) {
  const s = useStyles();
  return <Text style={s.h}>{children}</Text>;
}
export function Dim({ children, style }: { children: React.ReactNode; style?: object }) {
  const s = useStyles();
  return <Text style={[s.dim, style]}>{children}</Text>;
}

export function TierBadge({ tier }: { tier?: string }) {
  const t = useTheme();
  const s = useStyles();
  if (!tier) return null;
  return (
    <View style={[s.tile, { marginRight: 12 }]}>
      <Text style={{ color: t.tier[tier] ?? t.muted, fontWeight: '800', fontSize: 15 }}>{tier}</Text>
    </View>
  );
}

/** Иконки перков сборки: сеткой 2×2 (для карточки) или в ряд. */
export function PerkIconSet({ perks, size = 64, grid }: { perks: (Perk | undefined)[]; size?: number; grid?: boolean }) {
  const items = perks.filter(Boolean) as Perk[];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: grid ? (size + 12) * 2 : undefined, justifyContent: grid ? 'center' : 'flex-start' }}>
      {items.map((p) => <PerkIcon key={p.id} perk={p} size={size} />)}
    </View>
  );
}

/**
 * Иконка перка из игры в «ромбе», как в игре. Пока грузится или если не нашлась — плитка с тиром.
 * Тир при этом виден маленьким значком в углу иконки.
 */
export function PerkIcon({ perk, size = 46 }: { perk: Perk; size?: number }) {
  const t = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- кандидаты зависят только от id и картинки
  const candidates = useMemo(() => iconCandidates(perk), [perk.id, perk.image]);
  const [idx, setIdx] = useState(0);
  const [ok, setOk] = useState(false);
  const cur = candidates[idx];
  const diamond = size * 0.7;
  if (perk.customImage) {
    return (
      <View style={{ width: size, height: size, marginRight: 12, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={{ uri: perk.customImage }} style={{ width: size * 0.92, height: size * 0.92, borderRadius: size * 0.22 }} contentFit="cover" />
        {perk.tier ? (
          <View style={{ position: 'absolute', right: -2, bottom: -2, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3,
            backgroundColor: t.tier[perk.tier] ?? t.muted, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: t.dark ? t.surface : t.bg }}>
            <Text style={{ color: '#000', fontSize: 9, fontWeight: '800' }}>{perk.tier}</Text>
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <View style={{ width: size, height: size, marginRight: 12, alignItems: 'center', justifyContent: 'center' }}>
      {!ok && <TierTile tier={perk.tier} size={Math.round(size * 0.8)} />}
      {cur && (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', opacity: ok ? 1 : 0 }]}>
          <View style={{
            position: 'absolute', width: diamond, height: diamond, borderRadius: 4, transform: [{ rotate: '45deg' }],
            backgroundColor: t.dark ? '#2d2838' : '#3a3346', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
          }} />
          <Image
            source={{ uri: cur.url }}
            style={{ width: size, height: size }}
            contentFit="contain"
            cachePolicy="disk"
            recyclingKey={perk.id}
            onLoad={() => setOk(true)}
            onError={() => { setOk(false); setIdx((i) => i + 1); }}
          />
          {perk.tier && ok ? (
            <View style={{ position: 'absolute', right: -2, bottom: -2, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3,
              backgroundColor: t.tier[perk.tier] ?? t.muted, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: t.dark ? t.surface : t.bg }}>
              <Text style={{ color: '#000', fontSize: 9, fontWeight: '800' }}>{perk.tier}</Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

function TierTile({ tier, size }: { tier?: string; size: number }) {
  const t = useTheme();
  const s = useStyles();
  return (
    <View style={[s.tile, { width: size, height: size, borderRadius: 8 }]}>
      <Text style={{ color: tier ? t.tier[tier] ?? t.muted : t.muted, fontWeight: '800', fontSize: size * 0.42 }}>{tier ?? '•'}</Text>
    </View>
  );
}

/** Чей перк: «Перк: Meg Thomas», «Общий перк (выжившие)». */
export function perkOwner(p: Perk): string {
  if (p.owner) return `Перк: ${p.owner}`;
  if (p.common) return p.role === 'killer' ? 'Общий перк убийц' : 'Общий перк выживших';
  return p.role === 'killer' ? 'Убийца · персонаж не указан' : 'Выживший · персонаж не указан';
}

export function perkTitle(p: Perk) {
  return p.ru ?? p.name;
}

/** Перк: по нажатию раскрывается описание (RU/EN) и кнопка «Изменить». */
export function PerkRow({ perk, note, defaultOpen, onLongPress, right }: { perk: Perk; note?: string; defaultOpen?: boolean; onLongPress?: () => void; right?: React.ReactNode }) {
  const t = useTheme();
  const s = useStyles();
  const edit = usePerkEdit();
  const [open, setOpen] = useState(!!defaultOpen);
  const [lang, setLang] = useState<'ru' | 'en'>('ru');
  const hasRu = !!perk.ruDesc;
  const hasEn = !!perk.desc;
  const shownLang = lang === 'en' && hasEn ? 'en' : hasRu ? 'ru' : 'en';
  const text = shownLang === 'en' ? perk.desc : perk.ruDesc;
  const who = perkOwner(perk);
  return (
    <Pressable onPress={() => setOpen(!open)} onLongPress={onLongPress ?? (edit ? () => edit(perk) : undefined)} style={s.perk}>
      <View style={s.perkHead}>
        <PerkIcon perk={perk} />
        <View style={{ flex: 1 }}>
          <Text style={s.perkName}>{perkTitle(perk)}</Text>
          {perk.ru ? <Text style={s.perkEn} numberOfLines={1}>{perk.name}</Text> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
            <Feather name={perk.common ? 'globe' : perk.role === 'killer' ? 'crosshair' : 'user'} size={11} color={t.muted} />
            <Text style={[s.perkEn, { marginTop: 0, marginLeft: 4, flexShrink: 1 }]} numberOfLines={1}>
              {who}{perk.edited ? ' · ✎ исправлено' : ''}
            </Text>
          </View>
        </View>
        {right}
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={t.muted} style={{ marginLeft: 8 }} />
      </View>
      {note ? <Text style={s.note}>{note}</Text> : null}
      {open && (
        <View style={{ marginTop: 10 }}>
          {hasRu && hasEn ? (
            <View style={{ flexDirection: 'row', marginBottom: 8 }}>
              {(['ru', 'en'] as const).map((l) => (
                <Pressable key={l} onPress={() => setLang(l)} style={[s.tag, shownLang === l && { backgroundColor: t.primary }]}>
                  <Text style={[s.tagText, shownLang === l && { color: t.onPrimary }]}>{l === 'ru' ? 'RU' : 'EN'}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <Text style={s.desc}>{text || 'Описание появится после обновления данных.'}</Text>
          <View style={s.tags}>
            {perk.tags.map((tg) => <Chip key={tg} small label={TAG_LABELS[tg] ?? tg} />)}
          </View>
          {edit ? (
            <Pressable onPress={() => edit(perk)} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginTop: 4 }}>
              <Feather name="edit-2" size={14} color={t.textStrong} />
              <Text style={{ color: t.textStrong, fontWeight: '600', marginLeft: 6 }}>Изменить (админ): картинка, перевод, персонаж</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

/** Большая карточка как в «Popular places»: градиент вместо фото + стеклянная плашка. */
export function HeroCard({ title, subtitle, sub2, score, killer, icon, onPress, width = 250, height = 330, topRight, art }: {
  title: string; subtitle?: string; sub2?: string; score?: string; killer?: boolean; icon: IconName; onPress?: () => void;
  width?: number | `${number}%`; height?: number; topRight?: React.ReactNode; art?: React.ReactNode;
}) {
  const t = useTheme();
  const s = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ width, height, borderRadius: radius.card, ...softShadow(t, true), opacity: pressed ? 0.92 : 1 }]}>
      <LinearGradient colors={killer ? t.hero : t.heroAlt} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radius.card }]} />
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', paddingBottom: 70 }]}>
        {art ?? <Feather name={icon} size={Math.min(height * 0.36, 130)} color="rgba(255,255,255,0.13)" />}
      </View>
      {topRight ? <View style={{ position: 'absolute', top: 14, right: 14 }}>{topRight}</View> : null}
      <View style={s.glass}>
        <Text style={s.glassTitle} numberOfLines={1}>{title}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
          {subtitle ? <Feather name={killer ? 'crosshair' : 'users'} size={14} color={t.onHeroMuted} /> : null}
          <Text style={s.glassSub} numberOfLines={1}>{subtitle}</Text>
          {score ? (
            <>
              <Feather name="star" size={13} color={t.onHeroMuted} style={{ marginLeft: 8 }} />
              <Text style={[s.glassSub, { flex: 0 }]}>{score}</Text>
            </>
          ) : null}
        </View>
        {sub2 ? <Text style={[s.glassSub, { marginLeft: 0, marginTop: 6 }]} numberOfLines={1}>{sub2}</Text> : null}
      </View>
    </Pressable>
  );
}

export const makeStyles = (t: Theme) => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 14, paddingBottom: 18 },
  headerTitle: { color: t.text, fontSize: 28, fontWeight: '700' },
  headerSub: { color: t.muted, fontSize: 17, fontWeight: '500', marginTop: 6, letterSpacing: 0.1 },
  search: { flexDirection: 'row', alignItems: 'center', height: 56, borderWidth: 2, borderColor: t.border, borderRadius: radius.field, paddingLeft: 18, marginBottom: 12, backgroundColor: t.bg },
  searchInput: { flex: 1, color: t.text, fontSize: 16, fontWeight: '500', height: '100%' },
  searchDivider: { width: 1.5, height: 30, backgroundColor: t.border },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 4 },
  sectionTitle: { color: t.text, fontSize: 20, fontWeight: '600' },
  sectionAction: { color: t.muted, fontSize: 15, fontWeight: '600' },
  pill: { flexDirection: 'row', alignItems: 'center', height: 48, paddingHorizontal: 22, borderRadius: radius.pill, backgroundColor: t.surface2, marginRight: 12 },
  pillActive: { backgroundColor: t.primary, ...softShadow(t, true), shadowOpacity: t.dark ? 0.4 : 0.22 },
  pillText: { color: t.dark ? t.muted : '#a8a8a8', fontSize: 15, fontWeight: '500' },
  tag: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: t.surface2, marginRight: 6, marginBottom: 6 },
  tagText: { color: t.muted, fontSize: 12, fontWeight: '500' },
  card: { backgroundColor: t.surface, borderRadius: 24, padding: 16, marginBottom: 14, ...softShadow(t), borderWidth: t.dark ? 1 : 0, borderColor: t.surface2 },
  btn: { flexDirection: 'row', backgroundColor: t.primary, borderRadius: radius.field, height: 58, alignItems: 'center', justifyContent: 'center', marginVertical: 8, ...softShadow(t, true) },
  btnGhost: { backgroundColor: t.surface2, shadowOpacity: 0, elevation: 0 },
  btnText: { fontWeight: '600', fontSize: 17 },
  tile: { width: 34, height: 34, borderRadius: 6, backgroundColor: t.dark ? t.surface2 : '#ededed', alignItems: 'center', justifyContent: 'center' },
  tileLabel: { color: t.dark ? t.muted : '#7e7e7e', fontSize: 16, fontWeight: '500', marginLeft: 8, flexShrink: 1 },
  h: { color: t.textStrong, fontSize: 20, fontWeight: '600', marginBottom: 8 },
  dim: { color: t.muted, fontSize: 14 },
  perk: { backgroundColor: t.dark ? t.surface : t.bg, borderRadius: 18, padding: 12, marginTop: 10, borderWidth: 1.5, borderColor: t.surface2 },
  perkHead: { flexDirection: 'row', alignItems: 'center' },
  perkName: { color: t.textStrong, fontSize: 16, fontWeight: '600' },
  perkEn: { color: t.muted, fontSize: 12, marginTop: 2 },
  note: { color: t.warn, fontSize: 13, marginTop: 8 },
  desc: { color: t.text, fontSize: 15, lineHeight: 21 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  link: { color: t.muted, fontSize: 13, fontWeight: '600', marginTop: 4, textDecorationLine: 'underline' },
  glass: { position: 'absolute', left: 16, right: 16, bottom: 18, borderRadius: radius.glass, backgroundColor: t.glass, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  glassTitle: { color: t.onHero, fontSize: 16, fontWeight: '600' },
  glassSub: { color: t.onHeroMuted, fontSize: 13, marginLeft: 6, flex: 1 },
});
