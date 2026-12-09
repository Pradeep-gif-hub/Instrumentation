import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import { readSession } from './authHandler.ts';
import { semesterFolderId } from './semesterFolders.ts';

const CACHE_MS = 60 * 1000;
const PDF_PROXY_LIMIT = 4_000_000;

type NotesResponse = {
  status: (code: number) => NotesResponse;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
  send: (body: Buffer) => void;
};

type NotesRequest = {
  method?: string;
  headers: IncomingHttpHeaders;
  url?: string;
  query?: Record<string, unknown>;
};

type NoteKind = 'folder' | 'file';

type StoredItem = {
  id: string;
  name: string;
  kind: NoteKind;
};

export type NoteItem = {
  ref: string;
  name: string;
  kind: NoteKind;
};

type Listing = { title: string; items: StoredItem[] };
type NoteRef = { id: string; name: string; kind: NoteKind };

const cache = new Map<string, { at: number; listing: Listing }>();

function notesSecret(): string {
  return process.env.SESSION_SECRET || 'instrumenta-dev-session';
}

function signRef(item: StoredItem): string {
  const body = Buffer.from(JSON.stringify({ id: item.id, name: item.name, kind: item.kind })).toString('base64url');
  const mac = createHmac('sha256', notesSecret()).update(`note:${body}`).digest('base64url');
  return `${body}.${mac}`;
}

function readRef(token: string): NoteRef | null {
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = createHmac('sha256', notesSecret()).update(`note:${body}`).digest('base64url');
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as NoteRef;
    if (!payload?.id || (payload.kind !== 'file' && payload.kind !== 'folder')) return null;
    if (!/^[a-zA-Z0-9_-]{10,80}$/.test(payload.id)) return null;
    return payload;
  } catch {
    return null;
  }
}

function decodeText(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseFolderEmbed(html: string): Listing {
  const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
  const title = decodeText(titleMatch?.[1] ?? '');
  const items: StoredItem[] = [];
  const entryRe =
    /<div class="flip-entry" id="entry-([^"]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]*)<\/div>/g;
  for (const match of html.matchAll(entryRe)) {
    const href = match[2];
    const name = decodeText(match[3]);
    if (!name) continue;
    if (href.includes('/folders/')) {
      const id = href.match(/\/folders\/([a-zA-Z0-9_-]+)/)?.[1];
      if (id) items.push({ id, name, kind: 'folder' });
    } else if (href.includes('/file/d/')) {
      const id = href.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)?.[1];
      if (id) items.push({ id, name, kind: 'file' });
    }
  }
  return sortListing({ title, items });
}

function classifyDriveLabel(label: string): { name: string; kind: NoteKind } | null {
  if (label.endsWith(' Shared folder')) {
    const name = label.slice(0, -' Shared folder'.length).trim();
    return name ? { name, kind: 'folder' } : null;
  }
  if (label.endsWith(' PDF Shared')) {
    const name = label.slice(0, -' PDF Shared'.length).trim();
    return name ? { name, kind: 'file' } : null;
  }
  const typed = label.match(/^(.*) ([A-Z][A-Za-z0-9.+-]*) Shared$/);
  if (!typed?.[1]) return null;
  const name = typed[1].trim();
  return name ? { name, kind: 'file' } : null;
}

export function parseFolderPage(html: string): Listing {
  const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
  const title = decodeText(titleMatch?.[1] ?? '')
    .replace(/\s+[–-]\s+Google Drive\s*$/i, '')
    .trim();
  const items: StoredItem[] = [];
  const seen = new Set<string>();
  const cardRe =
    /class="JxSEve" aria-label="([^"]+)"[^>]*ssk='5:[^:]+:([a-zA-Z0-9_-]+)-0(?:-\d+)?'/g;
  for (const match of html.matchAll(cardRe)) {
    const classified = classifyDriveLabel(decodeText(match[1]));
    const id = match[2];
    if (!classified || seen.has(id) || !/^[a-zA-Z0-9_-]{10,80}$/.test(id)) continue;
    seen.add(id);
    items.push({ id, name: classified.name, kind: classified.kind });
  }
  return sortListing({ title, items });
}

function sortListing(listing: Listing): Listing {
  listing.items.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
    return a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' });
  });
  return listing;
}

function mergeListings(listings: Listing[]): Listing {
  const byId = new Map<string, StoredItem>();
  for (const listing of listings) {
    for (const item of listing.items) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
  }
  const title = listings.find((listing) => listing.title && !/google drive/i.test(listing.title))?.title || listings.find((listing) => listing.title)?.title || '';
  return sortListing({ title, items: [...byId.values()] });
}

function queryValue(req: NotesRequest, key: string): string {
  const fromQuery = req.query?.[key];
  if (typeof fromQuery === 'string') return fromQuery;
  const raw = req.url ?? '';
  const search = raw.includes('?') ? raw.slice(raw.indexOf('?')) : '';
  return new URLSearchParams(search).get(key) ?? '';
}

function toPublic(listing: Listing): { title: string; items: NoteItem[] } {
  return {
    title: listing.title,
    items: listing.items.map((item) => ({ ref: signRef(item), name: item.name, kind: item.kind })),
  };
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!response.ok) throw new Error('folder');
  return response.text();
}

async function loadFolder(id: string): Promise<Listing> {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.listing;
  const encoded = encodeURIComponent(id);
  const [embed, page] = await Promise.allSettled([
    fetchText(`https://drive.google.com/embeddedfolderview?id=${encoded}`),
    fetchText(`https://drive.google.com/drive/folders/${encoded}`),
  ]);
  const listings: Listing[] = [];
  if (page.status === 'fulfilled') listings.push(parseFolderPage(page.value));
  if (embed.status === 'fulfilled') listings.push(parseFolderEmbed(embed.value));
  if (!listings.some((listing) => listing.items.length > 0)) throw new Error('folder');
  const listing = mergeListings(listings);
  cache.set(id, { at: Date.now(), listing });
  return listing;
}

async function fetchDriveFile(id: string): Promise<Response> {
  const first = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`, {
    redirect: 'follow',
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  const type = first.headers.get('content-type') || '';
  if (!type.includes('text/html')) return first;
  const html = await first.text();
  const action = html.match(/action="([^"]+)"/)?.[1]?.replace(/&amp;/g, '&');
  const uuid = html.match(/name="uuid" value="([^"]+)"/)?.[1];
  const confirm = html.match(/name="confirm" value="([^"]+)"/)?.[1] ?? 't';
  if (action && uuid) {
    const url = new URL(action);
    url.searchParams.set('id', id);
    url.searchParams.set('export', 'download');
    url.searchParams.set('confirm', confirm);
    url.searchParams.set('uuid', uuid);
    return fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0' } });
  }
  return fetch(
    `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`,
    { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0' } },
  );
}

function contentTypeFor(name: string, header: string | null): string {
  const raw = (header || '').split(';')[0].trim().toLowerCase();
  if (raw && raw !== 'application/octet-stream' && !raw.includes('text/html')) return raw;
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  return raw || 'application/octet-stream';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sendLargePdf(res: NotesResponse, file: NoteRef) {
  const src = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(file.id)}&export=download`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(file.name)}</title>
<style>
  html, body { margin: 0; background: #525659; color: #fff; font: 14px/1.4 sans-serif; }
  #status { padding: 16px; }
  canvas { display: block; margin: 12px auto; max-width: 100%; height: auto; background: #fff; }
</style>
</head>
<body>
<p id="status">Opening ${escapeHtml(file.name)}…</p>
<div id="pages"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
<script>
  const status = document.getElementById('status');
  const pages = document.getElementById('pages');
  const lib = window.pdfjsLib;
  if (!lib) {
    status.textContent = 'This note could not be opened. Try again.';
  } else {
    lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    lib.getDocument(${JSON.stringify(src)}).promise.then(async (doc) => {
      status.remove();
      for (let number = 1; number <= doc.numPages; number += 1) {
        const page = await doc.getPage(number);
        const viewport = page.getViewport({ scale: 1.35 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        pages.appendChild(canvas);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      }
    }).catch(() => {
      status.textContent = 'This note could not be opened. Try again.';
    });
  }
</script>
</body>
</html>`;
  const bytes = Buffer.from(html);
  res.status(200);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Length', String(bytes.length));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(bytes);
}

async function sendFile(res: NotesResponse, file: NoteRef) {
  const downloaded = await fetchDriveFile(file.id);
  const headerType = downloaded.headers.get('content-type');
  if (!downloaded.ok || (headerType || '').includes('text/html')) {
    res.status(502).json({ error: 'That note could not be opened. Try again.' });
    return;
  }
  const length = Number(downloaded.headers.get('content-length') || 0);
  const looksPdf = file.name.toLowerCase().endsWith('.pdf') || (headerType || '').includes('pdf');
  if (looksPdf && length > PDF_PROXY_LIMIT) {
    await downloaded.body?.cancel();
    sendLargePdf(res, file);
    return;
  }
  const bytes = Buffer.from(await downloaded.arrayBuffer());
  const type = contentTypeFor(file.name, headerType);
  const safeName = file.name.replace(/[\r\n"]/g, '') || 'note';
  res.status(200);
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Length', String(bytes.length));
  res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(bytes);
}

export async function handleNotesHttp(req: NotesRequest, res: NotesResponse) {
  if ((req.method || 'GET').toUpperCase() !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  if (!readSession(req.headers.cookie)) {
    res.status(401).json({ error: 'Sign in to read the notes.' });
    return;
  }

  const view = queryValue(req, 'view');
  if (view) {
    const file = readRef(view);
    if (!file || file.kind !== 'file') {
      res.status(403).json({ error: 'That note is not available.' });
      return;
    }
    try {
      await sendFile(res, file);
    } catch {
      res.status(502).json({ error: 'That note could not be opened. Try again.' });
    }
    return;
  }

  const refToken = queryValue(req, 'ref');
  const semester = queryValue(req, 'semester');
  let folderId = '';
  if (refToken) {
    const folder = readRef(refToken);
    if (!folder || folder.kind !== 'folder') {
      res.status(403).json({ error: 'That notes folder is not available.' });
      return;
    }
    folderId = folder.id;
  } else {
    folderId = semesterFolderId(semester) ?? '';
    if (!folderId) {
      res.status(503).json({ error: 'Notes are not available right now.' });
      return;
    }
  }

  try {
    const listing = await loadFolder(folderId);
    res.status(200);
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(toPublic(listing));
  } catch {
    res.status(502).json({ error: 'The notes could not be opened. Try again.' });
  }
}
