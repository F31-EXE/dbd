// Обновляет data/builds.json по открытым обсуждениям сборок на Reddit (бесплатно, без ключей).
// Запуск: node scripts/analyze-builds.ts
// Переменные: REDDIT_BASE (по умолчанию https://www.reddit.com), DBD_SUBREDDITS, ANALYZE_DELAY_MS.
import { readFileSync, writeFileSync } from 'node:fs';
import { analyzeDiscussions } from '../src/core/discussions.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const buildsFile = read('builds.json');

const fresh = await analyzeDiscussions({
  perks: read('perks.json').perks,
  killers: read('characters.json').killers,
  fetch: (url, init) => fetch(url, init),
  base: process.env.REDDIT_BASE,
  subs: process.env.DBD_SUBREDDITS?.split(',').map((s) => s.trim()).filter(Boolean),
  delayMs: process.env.ANALYZE_DELAY_MS ? Number(process.env.ANALYZE_DELAY_MS) : undefined,
  log: (l) => console.log(l),
});

if (fresh.length < 3) {
  console.warn(`too few builds found (${fresh.length}) — keeping old data`);
  process.exit(0);
}
const curated = buildsFile.builds.filter((b: { source?: string }) => !b.source?.startsWith('интернет'));
writeFileSync(new URL('../data/builds.json', import.meta.url), JSON.stringify({
  updated: new Date().toISOString(),
  source: 'встроенные сборки + анализ обсуждений на Reddit',
  builds: [...fresh, ...curated],
}, null, 1) + '\n');
console.log(`builds: ${fresh.length} from discussions + ${curated.length} curated`);
