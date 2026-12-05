import { Feather } from '@expo/vector-icons';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PerkOverride } from '../core/overrides';
import type { Perk } from '../core/types';
import { Button, Dim, PerkIcon, perkOwner, Segment, useStyles } from '../ui/components';
import { useTheme } from '../ui/theme';

export interface EditorResult {
  override: PerkOverride;
  /** новая картинка (data URI), null — убрать свою картинку, undefined — не менять */
  image?: string | null;
}

/** Уменьшаем картинку до 256×256 PNG — для иконки больше не нужно, а хранилище не раздувается. */
async function pickImage(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Нет доступа к фото', 'Разрешите доступ к галерее в настройках телефона.');
    return null;
  }
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  if (res.canceled || !res.assets?.length) return null;
  const ref = await ImageManipulator.manipulate(res.assets[0].uri).resize({ width: 256, height: 256 }).renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.PNG, base64: true });
  return out.base64 ? `data:image/png;base64,${out.base64}` : out.uri;
}

export function PerkEditor({ perk, onSave, onReset, onClose }: {
  perk: Perk;
  /** публикует исправление; ошибка показывается в редакторе */
  onSave: (r: EditorResult) => Promise<void>;
  onReset: () => Promise<void>;
  onClose: () => void;
}) {
  const t = useTheme();
  const s = useStyles();
  const orig = perk.original ?? { ru: perk.ru, ruDesc: perk.ruDesc, desc: perk.desc, owner: perk.owner, common: perk.common };
  const [lang, setLang] = useState<'ru' | 'en'>('ru');
  const [ru, setRu] = useState(perk.ru ?? '');
  const [ruDesc, setRuDesc] = useState(perk.ruDesc ?? '');
  const [desc, setDesc] = useState(perk.desc ?? '');
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const [owner, setOwner] = useState(perk.owner ?? '');
  const [common, setCommon] = useState(!!perk.common);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shownImage = image === undefined ? perk.customImage : image ?? undefined;
  const previewPerk: Perk = { ...perk, customImage: shownImage };

  const choose = async () => {
    try {
      setBusy(true);
      const img = await pickImage();
      if (img) setImage(img);
    } catch (e: any) {
      Alert.alert('Не удалось загрузить картинку', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const run = async (fn: () => Promise<void>) => {
    setSaving(true);
    setError(null);
    try { await fn(); } catch (e: any) { setError(String(e?.message ?? e)); } finally { setSaving(false); }
  };

  const save = () => {
    // сохраняем только то, что отличается от базы
    const diff = (v: string, o?: string) => (v.trim() && v.trim() !== (o ?? '').trim() ? v : undefined);
    run(() => onSave({
      override: {
        ru: diff(ru, orig.ru), ruDesc: diff(ruDesc, orig.ruDesc), desc: diff(desc, orig.desc),
        owner: common ? undefined : diff(owner, orig.owner), common: common && !orig.common ? true : undefined,
      },
      image,
    }));
  };

  const input = { color: t.text, fontSize: 16, borderWidth: 2, borderColor: t.border, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: t.bg } as const;
  const curText = lang === 'ru' ? ruDesc : desc;
  const setCur = lang === 'ru' ? setRuDesc : setDesc;
  const origText = lang === 'ru' ? orig.ruDesc : orig.desc;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 }}>
            <Text style={{ color: t.text, fontSize: 24, fontWeight: '700', flex: 1 }}>Исправить перк</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Закрыть"
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="x" size={20} color={t.textStrong} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
            <View style={[s.card, { flexDirection: 'row', alignItems: 'center' }]}>
              <PerkIcon perk={previewPerk} size={84} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.textStrong, fontSize: 18, fontWeight: '600' }}>{ru || perk.name}</Text>
                <Dim>{perk.name}</Dim>
                <Dim>{perkOwner({ ...perk, owner: common ? undefined : owner.trim() || undefined, common })}</Dim>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, gap: 8 }}>
                  <Pressable onPress={choose} disabled={busy} style={[s.tag, { paddingVertical: 8, paddingHorizontal: 12, marginRight: 0, marginBottom: 0 }]}>
                    <Feather name="image" size={14} color={t.text} style={{ marginRight: 6 }} />
                    <Text style={{ color: t.text, fontWeight: '600' }}>{busy ? 'Загрузка…' : shownImage ? 'Заменить' : 'Своя картинка'}</Text>
                  </Pressable>
                  {shownImage ? (
                    <Pressable onPress={() => setImage(null)} style={[s.tag, { paddingVertical: 8, paddingHorizontal: 12, marginRight: 0, marginBottom: 0 }]}>
                      <Feather name="trash-2" size={14} color={t.bad} style={{ marginRight: 6 }} />
                      <Text style={{ color: t.bad, fontWeight: '600' }}>Убрать</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>

            <Text style={[s.sectionTitle, { fontSize: 17, marginTop: 8, marginBottom: 8 }]}>Название на русском</Text>
            <TextInput value={ru} onChangeText={setRu} placeholder={orig.ru ?? perk.name} placeholderTextColor={t.muted} style={input} />

            <Text style={[s.sectionTitle, { fontSize: 17, marginTop: 18, marginBottom: 8 }]}>Персонаж</Text>
            {!common && (
              <TextInput value={owner} onChangeText={setOwner} placeholder="Например: Meg Thomas или The Trapper" placeholderTextColor={t.muted} style={input} />
            )}
            <Pressable onPress={() => setCommon(!common)} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
              <Feather name={common ? 'check-square' : 'square'} size={20} color={t.textStrong} />
              <Text style={{ color: t.text, fontSize: 15, marginLeft: 8 }}>Общий перк (есть у всех, не принадлежит персонажу)</Text>
            </Pressable>

            <Text style={[s.sectionTitle, { fontSize: 17, marginTop: 18 }]}>Описание</Text>
            <Segment value={lang} onChange={setLang} options={[{ value: 'ru', label: 'Русский' }, { value: 'en', label: 'English' }]} />
            <TextInput
              value={curText}
              onChangeText={setCur}
              multiline
              textAlignVertical="top"
              placeholder={lang === 'ru' ? 'Опишите, что делает перк' : 'Official description in English'}
              placeholderTextColor={t.muted}
              style={[input, { minHeight: 170, lineHeight: 22 }]}
            />
            {origText && curText !== origText ? (
              <Pressable onPress={() => setCur(origText)} style={{ marginTop: 8 }}>
                <Text style={s.link}>Вернуть исходный текст</Text>
              </Pressable>
            ) : null}

            {error ? <Text style={{ color: t.bad, fontSize: 14, marginTop: 12 }}>Не удалось опубликовать: {error}</Text> : null}
            <Button title={saving ? 'Публикую…' : 'Сохранить для всех'} icon="upload-cloud" disabled={saving || busy} onPress={save} />
            <Dim style={{ textAlign: 'center' }}>Исправление увидят все игроки при следующем обновлении данных.</Dim>
            {perk.edited ? (
              <Button kind="ghost" title="Вернуть как в базе" icon="rotate-ccw" disabled={saving} onPress={() =>
                Alert.alert('Убрать исправления?', 'Вернутся название, персонаж, описания и картинка из базы — у всех игроков.', [
                  { text: 'Отмена', style: 'cancel' },
                  { text: 'Вернуть', style: 'destructive', onPress: () => run(onReset) },
                ])} />
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
