import AsyncStorage from '@react-native-async-storage/async-storage';

// Иконки перков из игры подгружаются из интернета (не входят в приложение).
// API отдаёт путь вида "UI/Icons/Perks/DLC3/iconPerks_aceInTheHole.png";
// на сервере картинки встречаются по разным адресам — пробуем по очереди
// и запоминаем вариант, который сработал.

type Pattern = 'dbdassets' | 'assets' | 'root' | 'guess';
const KEY = 'dbd:icon-pattern:v1';

let base = 'https://dbd.tricky.lol';
let preferred: Pattern | null = null;
AsyncStorage.getItem(KEY).then((v) => { if (v) preferred = v as Pattern; }).catch(() => {});

/** Берём адрес сервера из настроек API (https://dbd.tricky.lol/api/ → https://dbd.tricky.lol). */
export function setIconBase(apiUrl: string) {
  const m = apiUrl.match(/^(https?:\/\/[^/]+)/i);
  if (m) base = m[1];
}

export function rememberPattern(p: Pattern) {
  if (preferred === p) return;
  preferred = p;
  AsyncStorage.setItem(KEY, p).catch(() => {});
}

const withPng = (s: string) => (/\.(png|webp)$/i.test(s) ? s : `${s}.png`);

/** Имя файла по названию перка: "Sprint Burst" → iconPerks_sprintBurst.png (догадка для перков без поля image). */
function guessFile(name: string): string {
  const words = name.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '').replace(/&/g, ' and ').split(/[^A-Za-z0-9]+/).filter(Boolean);
  const camel = words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join('');
  return `iconPerks_${camel}.png`;
}

export function iconCandidates(perk: { name: string; image?: string }): { url: string; pattern: Pattern }[] {
  const list: { url: string; pattern: Pattern }[] = [];
  if (perk.image) {
    if (/^https?:\/\//i.test(perk.image)) list.push({ url: withPng(perk.image), pattern: 'root' });
    else {
      const path = withPng(perk.image.replace(/^\/+/, ''));
      const file = path.split('/').pop()!;
      list.push({ url: `${base}/dbdassets/perks/${file}`, pattern: 'dbdassets' });
      list.push({ url: `${base}/assets/${path}`, pattern: 'assets' });
      list.push({ url: `${base}/${path}`, pattern: 'root' });
    }
  }
  list.push({ url: `${base}/dbdassets/perks/${guessFile(perk.name)}`, pattern: 'guess' });
  if (preferred) list.sort((a, b) => Number(b.pattern === preferred) - Number(a.pattern === preferred));
  return list;
}
