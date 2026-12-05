// Иконки перков из игры лежат в репозитории с данными: data/perk-icons/<id>.png
// (скачаны с вики игры, обновляются вместе с данными). Сайт dbd.tricky.lol
// закрывает свои картинки от сторонних приложений, поэтому его не используем.
// Если в репозитории иконки ещё нет (новый перк) — пробуем вики напрямую.

let dataBase = 'https://raw.githubusercontent.com/f31-exe/dbd/main/data/';

/** Адрес данных из настроек (https://raw.githubusercontent.com/<owner>/<repo>/main/data/). */
export function setIconBase(dataUrl: string) {
  if (/^https?:\/\//i.test(dataUrl)) dataBase = dataUrl.replace(/\/*$/, '/');
}

/** "/Game/UI/.../T_UI_iconsPerks_SilentShadow" → "SilentShadow" */
function stemOf(image: string): string {
  return image.split('/').pop()!.replace(/\.(png|webp)$/i, '').replace(/^(T_UI_)?icons?Perks?_/i, '');
}

export function iconCandidates(perk: { id: string; image?: string }): { url: string }[] {
  const list = [{ url: `${dataBase}perk-icons/${encodeURIComponent(perk.id)}.png` }];
  if (perk.image && !/^https?:/i.test(perk.image)) {
    const stem = stemOf(perk.image);
    if (stem) list.push({ url: `https://deadbydaylight.wiki.gg/images/IconPerks_${stem}.png` });
  } else if (perk.image) list.push({ url: perk.image });
  return list;
}
