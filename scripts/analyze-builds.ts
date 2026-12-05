// Ищет в интернете актуальные мета-сборки Dead by Daylight с помощью Claude
// (веб-поиск на стороне Anthropic) и обновляет data/builds.json.
// Запуск: ANTHROPIC_API_KEY=... node scripts/analyze-builds.ts
import Anthropic from '@anthropic-ai/sdk';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolvePerkId, slug } from '../src/core/merge.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const perks: { id: string; name: string; role: string; aliases?: string[] }[] = read('perks.json').perks;
const characters: { killers: { id: string; name: string }[] } = read('characters.json');
const buildsFile = read('builds.json');

const killerNames = characters.killers.map((k) => k.name).join(', ');
const perkNames = (role: string) => perks.filter((p) => p.role === role).map((p) => p.name).join('; ');
const today = new Date().toISOString().slice(0, 10);

const prompt = `Сегодня ${today}. Ты помогаешь мобильному приложению-помощнику для игроков Dead by Daylight.

Задача: найди в интернете АКТУАЛЬНЫЕ для текущего патча мета-сборки перков (nightlight.gg статистика, otzdarva, hens333, reddit r/deadbydaylight, тир-листы, патчноуты). Учитывай последние баффы/нерфы — если перк недавно ослаблен, не рекомендуй его.

Нужно:
- для 25 самых популярных убийц — по 1-2 сборки на каждого;
- 4-6 универсальных сборок убийцы (character: "any");
- 8-10 сборок выжившего (character: "any") для разных стилей: новичок, погони, генераторы, лечение, стелс, анти-туннель, соло-очередь.

Убийцы (используй эти английские имена): ${killerNames}.
Названия перков — ТОЛЬКО официальные английские. Известные перки выживших: ${perkNames('survivor')}.
Известные перки убийц: ${perkNames('killer')}.
Можно использовать и новые перки, если их нет в списке, — точным официальным названием.

Ответ в самом конце дай одним блоком \`\`\`json со структурой:
{"builds":[{"role":"killer"|"survivor","character":"The Nurse"|"any","name":"короткое название по-русски","style":"regression|info|chase|lethal|hex|endgame|beginner|gen|heal|stealth|anti-tunnel|solo|totem","perks":["4 английских названия"],"why":"1-2 предложения по-русски, почему это работает","source":"название сайта/автора"}]}`;

const client = new Anthropic();
const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: prompt }];
let final: Anthropic.Beta.BetaMessage | undefined;

// web search может приостановить ход (pause_turn) — продолжаем до конца
for (let i = 0; i < 6; i++) {
  const stream = client.beta.messages.stream({
    model: 'claude-opus-5-5',
    max_tokens: 64000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'high' },
    tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 30 }],
    messages,
  });
  final = await stream.finalMessage();
  if (final.stop_reason === 'pause_turn') {
    messages.push({ role: 'assistant', content: final.content });
    continue;
  }
  break;
}
if (!final) throw new Error('no response');
if (final.stop_reason === 'refusal') throw new Error(`refusal: ${final.stop_details?.explanation ?? ''}`);

const text = final.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text').map((b) => b.text).join('\n');
const m = text.match(/```json\s*([\s\S]*?)```/) ?? text.match(/(\{[\s\S]*"builds"[\s\S]*\})/);
if (!m) throw new Error('JSON with builds not found in response');
const parsed = JSON.parse(m[1]) as { builds: any[] };

const killerId = (name: string): string | undefined => {
  if (!name || name.toLowerCase() === 'any') return 'any';
  const k = slug(name.replace(/^The\s+/i, ''));
  return characters.killers.find((c) => c.id === k || slug(c.name.replace(/^The\s+/i, '')) === k)?.id;
};

const web: any[] = [];
const unknownPerks = new Set<string>();
for (const [i, b] of (parsed.builds ?? []).entries()) {
  const role = b.role === 'survivor' ? 'survivor' : b.role === 'killer' ? 'killer' : null;
  const character = role === 'survivor' ? 'any' : killerId(String(b.character ?? 'any'));
  if (!role || !character || !Array.isArray(b.perks)) continue;
  const ids: string[] = [];
  for (const name of b.perks.slice(0, 4)) {
    const id = resolvePerkId(String(name), perks);
    // перк из чужой роли — ошибка модели, пропускаем
    if (id && perks.find((p) => p.id === id)?.role === role) ids.push(id);
    else unknownPerks.add(String(name));
  }
  if (ids.length < 3) continue;
  web.push({
    id: `web-${role[0]}-${character}-${i}`,
    role, character,
    name: String(b.name ?? 'Сборка').slice(0, 60),
    style: String(b.style ?? ''),
    perks: ids,
    why: String(b.why ?? '').slice(0, 300),
    source: `интернет: ${String(b.source ?? 'разные источники').slice(0, 40)}`,
  });
}
if (web.length < 10) throw new Error(`too few valid builds (${web.length}) — keeping old data`);
if (unknownPerks.size) console.warn('unknown perks (запустите update-data.ts, чтобы подтянуть новые):', [...unknownPerks].join(', '));

// оставляем собственные (встроенные) сборки, заменяем найденные ранее в интернете
const curated = buildsFile.builds.filter((b: { source?: string }) => !b.source?.startsWith('интернет'));
writeFileSync(new URL('../data/builds.json', import.meta.url), JSON.stringify({
  updated: new Date().toISOString(),
  source: 'встроенные сборки + анализ интернет-источников',
  builds: [...web, ...curated],
}, null, 1) + '\n');
console.log(`builds: ${web.length} from web + ${curated.length} curated`);
