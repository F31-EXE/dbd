// Публикация правок админа в репозиторий через GitHub API (бесплатно).
// Нужен токен GitHub с правом записи в репозиторий (fine-grained: Contents — Read and write).

export interface RepoRef { owner: string; repo: string; branch: string; dir: string }

/** https://raw.githubusercontent.com/OWNER/REPO/BRANCH/data/ → репозиторий, ветка, папка. */
export function repoFromDataUrl(dataUrl: string): RepoRef | null {
  const m = dataUrl.match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/?(.*)$/i);
  if (!m) return null;
  return { owner: m[1], repo: m[2], branch: m[3], dir: m[4].replace(/\/+$/, '') };
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    out += B64[a >> 2] + B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    out += b === undefined ? '=' : B64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    out += c === undefined ? '=' : B64[c & 63];
  }
  return out;
}
function base64ToBytes(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const n = [0, 1, 2, 3].map((k) => (i + k < clean.length ? B64.indexOf(clean[i + k]) : -1));
    out.push((n[0] << 2) | (n[1] >> 4));
    if (n[2] >= 0) out.push(((n[1] & 15) << 4) | (n[2] >> 2));
    if (n[3] >= 0) out.push(((n[2] & 3) << 6) | n[3]);
  }
  return new Uint8Array(out);
}
function utf8Encode(s: string): Uint8Array {
  const out: number[] = [];
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return new Uint8Array(out);
}
function utf8Decode(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length;) {
    const c = b[i++];
    let cp = c;
    if (c >= 0xf0) cp = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else if (c >= 0xe0) cp = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else if (c >= 0xc0) cp = ((c & 31) << 6) | (b[i++] & 63);
    s += String.fromCodePoint(cp);
  }
  return s;
}
export const utf8ToBase64 = (s: string) => bytesToBase64(utf8Encode(s));
export const base64ToUtf8 = (s: string) => utf8Decode(base64ToBytes(s));

export class GitHubError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

async function gh(token: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<any> {
  const res = await fetch(`https://api.github.com${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 404) throw new GitHubError('не найдено', 404);
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try { msg = (await res.json()).message ?? msg; } catch { /* тело не JSON */ }
    if (res.status === 401) msg = 'токен недействителен или истёк';
    if (res.status === 403) msg = `нет прав на запись (${msg})`;
    throw new GitHubError(msg, res.status);
  }
  return res.status === 204 ? null : res.json();
}

/** Проверяет токен: есть ли право записи в репозиторий. Возвращает логин. */
export async function checkAccess(token: string, r: RepoRef): Promise<string> {
  const repo = await gh(token, `/repos/${r.owner}/${r.repo}`);
  if (!repo?.permissions?.push) throw new GitHubError('у этого токена нет права записи в репозиторий', 403);
  try { return (await gh(token, '/user')).login ?? 'админ'; } catch { return 'админ'; }
}

const filePath = (r: RepoRef, name: string) => `/repos/${r.owner}/${r.repo}/contents/${[r.dir, name].filter(Boolean).join('/')}`;

export async function readFile(token: string, r: RepoRef, name: string): Promise<{ text: string; sha: string } | null> {
  try {
    const j = await gh(token, `${filePath(r, name)}?ref=${encodeURIComponent(r.branch)}`);
    return { text: base64ToUtf8(j.content ?? ''), sha: j.sha };
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) return null;
    throw e;
  }
}

/** Создаёт или обновляет файл (content — base64). */
export async function writeFile(token: string, r: RepoRef, name: string, base64: string, message: string, sha?: string) {
  if (sha === undefined) {
    try { sha = (await gh(token, `${filePath(r, name)}?ref=${encodeURIComponent(r.branch)}`)).sha; }
    catch (e) { if (!(e instanceof GitHubError && e.status === 404)) throw e; }
  }
  return gh(token, filePath(r, name), { method: 'PUT', body: { message, content: base64, branch: r.branch, ...(sha ? { sha } : {}) } });
}
