import type { MediaDownloadItem, SocialExtractResponse, TranscriptLine } from '@/engines/social';
import { isSafePublicMediaUrl, sanitizeFilename, signDownloadUrl } from './signing';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';

export class SocialError extends Error {
  public readonly status: number;

  constructor(message: string, status = 422) {
    super(message);
    this.name = 'SocialError';
    this.status = status;
  }
}

interface RawDownloadItem {
  label: string;
  kind: 'video' | 'audio' | 'image';
  target_url: string;
  filename: string;
}

interface ExtractedDraft {
  platform: 'youtube' | 'tiktok' | 'instagram';
  title: string;
  author: string | null;
  thumbnail_url: string | null;
  downloads: RawDownloadItem[];
  transcript: TranscriptLine[];
  notice: string | null;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 15000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function detectPlatform(url: URL): 'youtube' | 'tiktok' | 'instagram' | null {
  const host = url.hostname.toLowerCase();
  if (host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com')) {
    return 'youtube';
  }
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    return 'tiktok';
  }
  if (host === 'instagram.com' || host.endsWith('.instagram.com') || host === 'ddinstagram.com') {
    return 'instagram';
  }
  return null;
}

export function shortcodeToMediaId(shortcode: string): bigint | null {
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const clean = shortcode.split('?')[0] ?? shortcode;
  if (!clean || clean.length > 20) return null;

  let id = BigInt(0);
  const base64 = BigInt(64);
  for (const ch of clean) {
    const pos = ALPHABET.indexOf(ch);
    if (pos < 0) return null;
    id = id * base64 + BigInt(pos);
  }
  return id;
}

function decodeHtmlEntities(s: string): string {
  const basic = s
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&nbsp;', ' ');

  return basic.replace(/&#(x?[0-9a-fA-F]+);/g, (full, code: string) => {
    const num = code.startsWith('x') || code.startsWith('X')
      ? Number.parseInt(code.slice(1), 16)
      : Number.parseInt(code, 10);
    if (!Number.isFinite(num) || num <= 0 || num > 0x10ffff) return full;
    try {
      return String.fromCodePoint(num);
    } catch {
      return full;
    }
  });
}

function truncateTitle(s: string, maxChars: number): string {
  const firstLine = (s.split(/\r?\n/)[0] ?? s).trim();
  const chars = Array.from(firstLine);
  if (chars.length <= maxChars) return firstLine;
  return `${chars.slice(0, maxChars).join('')}…`;
}

function formatHmsMs(ms: number): string {
  const totalSecs = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function normalizeVttTime(raw: string): string {
  const main = raw.trim().split('.')[0] ?? '00:00:00';
  const parts = main.split(':');
  if (parts.length === 2) {
    return `00:${parts[0]}:${parts[1]}`;
  }
  return main;
}

export function parseWebvtt(vtt: string): TranscriptLine[] {
  const out: TranscriptLine[] = [];
  const lines = vtt.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    const arrowIdx = trimmed.indexOf('-->');
    if (arrowIdx === -1) continue;

    const left = trimmed.slice(0, arrowIdx);
    const right = trimmed.slice(arrowIdx + 3).trim().split(/\s+/)[0] ?? '00:00:04';
    const start = normalizeVttTime(left);
    const end = normalizeVttTime(right);

    const textParts: string[] = [];
    while (i + 1 < lines.length) {
      i++;
      const nextLine = lines[i].trim();
      if (!nextLine) break;
      textParts.push(nextLine);
    }

    const joined = textParts.join(' ');
    if (joined) {
      out.push({ start, end, text: decodeHtmlEntities(joined) });
    }
  }

  return out;
}

function extractXmlAttr(attrs: string, name: string): string | null {
  const needle = `${name}="`;
  const pos = attrs.indexOf(needle);
  if (pos === -1) return null;
  const start = pos + needle.length;
  const end = attrs.indexOf('"', start);
  if (end === -1) return null;
  return attrs.slice(start, end);
}

function parseSimpleXmlTranscript(xml: string): TranscriptLine[] {
  const out: TranscriptLine[] = [];
  let cursor = 0;

  while (true) {
    const tagStart = xml.indexOf('<text', cursor);
    if (tagStart === -1) break;
    const gt = xml.indexOf('>', tagStart);
    if (gt === -1) break;
    const attrs = xml.slice(tagStart + 5, gt);
    const close = xml.indexOf('</text>', gt + 1);
    if (close === -1) break;
    const body = xml.slice(gt + 1, close);

    const startSec = Number.parseFloat(extractXmlAttr(attrs, 'start') ?? '0') || 0;
    const durSec = Number.parseFloat(extractXmlAttr(attrs, 'dur') ?? '3') || 3;
    const cleaned = decodeHtmlEntities(body.replaceAll('\n', ' ')).trim();
    if (cleaned) {
      out.push({
        start: formatHmsMs(startSec * 1000),
        end: formatHmsMs((startSec + durSec) * 1000),
        text: cleaned,
      });
    }

    cursor = close + 7;
  }

  return out;
}

function extractBalancedJsonAfter(haystack: string, marker: string): string | null {
  const markerPos = haystack.indexOf(marker);
  if (markerPos === -1) return null;
  const openIdx = haystack.indexOf('{', markerPos + marker.length);
  if (openIdx === -1) return null;

  let depth = 0;
  let inStr = false;
  let escaped = false;

  for (let i = openIdx; i < haystack.length; i++) {
    const ch = haystack[i];
    if (inStr) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inStr = false;
    } else if (ch === '"') {
      inStr = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return haystack.slice(openIdx, i + 1);
      }
    }
  }
  return null;
}

function extractScriptById(html: string, id: string): string | null {
  const needle = `id="${id}"`;
  const pos = html.indexOf(needle);
  if (pos === -1) return null;
  const gt = html.indexOf('>', pos);
  if (gt === -1) return null;
  const close = html.indexOf('</script>', gt + 1);
  if (close === -1) return null;
  return html.slice(gt + 1, close).trim();
}

function extractMetaProperty(html: string, prop: string): string | null {
  for (const marker of [`property="${prop}"`, `name="${prop}"`]) {
    const pos = html.indexOf(marker);
    if (pos === -1) continue;
    const tagStart = html.lastIndexOf('<', pos);
    const tagEnd = html.indexOf('>', pos);
    const tag = html.slice(tagStart === -1 ? pos : tagStart, tagEnd === -1 ? html.length : tagEnd + 1);
    const contentPos = tag.indexOf('content="');
    if (contentPos === -1) continue;
    const valStart = contentPos + 9;
    const valEnd = tag.indexOf('"', valStart);
    if (valEnd !== -1) {
      return tag.slice(valStart, valEnd);
    }
  }
  return null;
}

async function extractViaUpstream(
  upstreamUrl: string,
  upstreamKey: string | undefined,
  sourceUrl: string,
  platform: 'youtube' | 'tiktok' | 'instagram',
): Promise<ExtractedDraft> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': BROWSER_UA,
  };
  if (upstreamKey?.trim()) {
    headers.Authorization = `Api-Key ${upstreamKey.trim()}`;
  }

  const resp = await fetchWithTimeout(
    upstreamUrl,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ url: sourceUrl, downloadMode: 'auto' }),
    },
    20000,
  );
  if (!resp.ok) {
    throw new SocialError('Upstream error');
  }

  const data = (await resp.json()) as {
    url?: string;
    filename?: string;
    picker?: Array<{ url?: string; type?: string }>;
  };

  const downloads: RawDownloadItem[] = [];
  if (typeof data.url === 'string' && data.url) {
    downloads.push({
      label: 'Unduh Media Utama',
      kind: 'video',
      target_url: data.url,
      filename: data.filename || 'shrimphub-video.mp4',
    });
  }

  if (Array.isArray(data.picker)) {
    data.picker.forEach((item, idx) => {
      if (typeof item?.url === 'string' && item.url) {
        const isVideo = item.type === 'video';
        const ext = isVideo ? 'mp4' : 'jpg';
        downloads.push({
          label: `Slide #${idx + 1} (${ext.toUpperCase()})`,
          kind: isVideo ? 'video' : 'image',
          target_url: item.url,
          filename: `${platform}-slide-${idx + 1}.${ext}`,
        });
      }
    });
  }

  if (downloads.length === 0) {
    throw new SocialError('Upstream kosong');
  }

  return {
    platform,
    title: `Media ${platform}`,
    author: null,
    thumbnail_url: null,
    downloads,
    transcript: [],
    notice: null,
  };
}

function cleanYtId(candidate: string): string | null {
  const match = /^[a-zA-Z0-9_-]+/.exec(candidate);
  if (!match) return null;
  return match[0].length >= 6 ? match[0] : null;
}

function parseYoutubeVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const seg = url.pathname.split('/').filter(Boolean)[0];
    return seg ? cleanYtId(seg) : null;
  }

  const v = url.searchParams.get('v');
  if (v) return cleanYtId(v);

  const segs = url.pathname.split('/').filter(Boolean);
  if (segs.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(segs[0])) {
    return cleanYtId(segs[1]);
  }
  return null;
}

interface YoutubePlayerResponse {
  videoDetails?: { title?: string; author?: string; shortDescription?: string };
  streamingData?: {
    formats?: Array<{ url?: string; mimeType?: string; qualityLabel?: string }>;
    adaptiveFormats?: Array<{ url?: string; mimeType?: string }>;
  };
  captions?: {
    playerCaptionsTracklistRenderer?: {
      captionTracks?: Array<{ languageCode?: string; baseUrl?: string }>;
    };
  };
}

async function fetchYoutubeInnertube(videoId: string): Promise<YoutubePlayerResponse | null> {
  try {
    const resp = await fetchWithTimeout('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip',
        'Accept-Language': 'id,en-US;q=0.9,en;q=0.8',
      },
      body: JSON.stringify({
        videoId,
        context: {
          client: {
            clientName: 'ANDROID',
            clientVersion: '20.10.38',
            androidSdkVersion: 34,
            hl: 'id',
            gl: 'ID',
          },
        },
        contentCheckOk: true,
        racyCheckOk: true,
      }),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as YoutubePlayerResponse;
  } catch {
    return null;
  }
}

async function fetchYoutubeWatchPlayerResponse(videoId: string): Promise<YoutubePlayerResponse | null> {
  try {
    const resp = await fetchWithTimeout(`https://www.youtube.com/watch?v=${videoId}&hl=id`, {
      headers: {
        'User-Agent': BROWSER_UA,
        Cookie: 'CONSENT=YES+cb',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8',
      },
    });
    if (!resp.ok) return null;
    const html = await resp.text();
    const jsonStr =
      extractBalancedJsonAfter(html, 'ytInitialPlayerResponse =') ??
      extractBalancedJsonAfter(html, 'ytInitialPlayerResponse=');
    if (!jsonStr) return null;
    return JSON.parse(jsonStr) as YoutubePlayerResponse;
  } catch {
    return null;
  }
}

async function fetchYoutubeCaptions(baseUrl: string): Promise<TranscriptLine[]> {
  try {
    const sep = baseUrl.includes('?') ? '&' : '?';
    const resp = await fetchWithTimeout(`${baseUrl}${sep}fmt=json3`, {
      headers: { 'User-Agent': BROWSER_UA },
    });
    if (!resp.ok) return [];
    const text = await resp.text();
    try {
      const val = JSON.parse(text) as {
        events?: Array<{
          tStartMs?: number;
          dDurationMs?: number;
          segs?: Array<{ utf8?: string }>;
        }>;
      };
      if (Array.isArray(val.events)) {
        const out: TranscriptLine[] = [];
        for (const ev of val.events) {
          if (!Array.isArray(ev.segs)) continue;
          const startMs = ev.tStartMs ?? 0;
          const durMs = ev.dDurationMs ?? 3000;
          const combined = ev.segs
            .map((s) => s.utf8 ?? '')
            .join('')
            .replaceAll('\n', ' ')
            .trim();
          if (combined) {
            out.push({
              start: formatHmsMs(startMs),
              end: formatHmsMs(startMs + durMs),
              text: combined,
            });
          }
        }
        if (out.length > 0) return out;
      }
    } catch {
      // Fallback to XML caption parsing
    }
    return parseSimpleXmlTranscript(text);
  } catch {
    return [];
  }
}

async function extractYoutube(url: URL): Promise<ExtractedDraft> {
  const videoId = parseYoutubeVideoId(url);
  if (!videoId) {
    throw new SocialError('ID video YouTube tidak ditemukan pada tautan tersebut.');
  }

  let player = await fetchYoutubeInnertube(videoId);
  if (!player?.videoDetails?.title) {
    player = await fetchYoutubeWatchPlayerResponse(videoId);
  }
  if (!player) {
    throw new SocialError('Gagal memuat metadata video YouTube. Pastikan video bersifat publik.');
  }

  const title = player.videoDetails?.title || 'Video YouTube';
  const author = player.videoDetails?.author ?? null;
  const shortDesc = player.videoDetails?.shortDescription ?? '';
  const thumbnail_url = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const downloads: RawDownloadItem[] = [];
  for (const fmt of player.streamingData?.formats ?? []) {
    if (!fmt.url || !fmt.mimeType?.startsWith('video/mp4')) continue;
    const quality = fmt.qualityLabel || 'MP4';
    downloads.push({
      label: `Video MP4 (${quality})`,
      kind: 'video',
      target_url: fmt.url,
      filename: `youtube-${videoId}-${quality}.mp4`,
    });
  }

  for (const fmt of player.streamingData?.adaptiveFormats ?? []) {
    if (!fmt.url || !fmt.mimeType) continue;
    if (fmt.mimeType.startsWith('audio/mp4') || fmt.mimeType.startsWith('audio/webm')) {
      const ext = fmt.mimeType.startsWith('audio/mp4') ? 'm4a' : 'webm';
      downloads.push({
        label: `Audio (${ext.toUpperCase()})`,
        kind: 'audio',
        target_url: fmt.url,
        filename: `youtube-${videoId}-audio.${ext}`,
      });
      break;
    }
  }

  let tracks = player.captions?.playerCaptionsTracklistRenderer?.captionTracks;
  if (!tracks?.length) {
    const watchPlayer = await fetchYoutubeWatchPlayerResponse(videoId);
    tracks = watchPlayer?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
  }

  let transcript: TranscriptLine[] = [];
  if (tracks?.length) {
    const chosen =
      tracks.find((t) => t.languageCode === 'id' || t.languageCode?.startsWith('id-')) ??
      tracks.find((t) => t.languageCode === 'en' || t.languageCode?.startsWith('en-')) ??
      tracks[0];
    if (chosen?.baseUrl) {
      transcript = await fetchYoutubeCaptions(chosen.baseUrl);
    }
  }

  if (transcript.length === 0 && shortDesc.trim()) {
    transcript.push({ start: '00:00:00', end: '00:00:10', text: shortDesc });
  }

  return {
    platform: 'youtube',
    title,
    author,
    thumbnail_url,
    downloads,
    transcript,
    notice: null,
  };
}

function resolveTikwmUrl(u: string): string {
  if (u.startsWith('http://') || u.startsWith('https://')) return u;
  const prefix = u.startsWith('/') ? '' : '/';
  return `https://www.tikwm.com${prefix}${u}`;
}

async function extractTiktok(url: URL): Promise<ExtractedDraft> {
  let title = 'Video TikTok';
  let author: string | null = null;
  let thumbnail_url: string | null = null;
  const downloads: RawDownloadItem[] = [];
  let transcript: TranscriptLine[] = [];

  try {
    const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url.toString())}&hd=1`;
    const resp = await fetchWithTimeout(apiUrl, { headers: { 'User-Agent': BROWSER_UA } });
    if (resp.ok) {
      const payload = (await resp.json()) as {
        code?: number;
        data?: {
          id?: string;
          title?: string;
          author?: { nickname?: string; unique_id?: string };
          cover?: string;
          images?: string[];
          hdplay?: string;
          play?: string;
          music?: string;
        };
      };
      if (payload.code === 0 && payload.data) {
        const d = payload.data;
        const itemId = d.id || 'video';
        if (d.title?.trim()) title = d.title.trim();
        author = d.author?.nickname || d.author?.unique_id || null;
        thumbnail_url = d.cover ?? null;

        if (Array.isArray(d.images) && d.images.length > 0) {
          d.images.forEach((imgUrl, idx) => {
            if (typeof imgUrl === 'string' && imgUrl) {
              downloads.push({
                label: `Slide Foto #${idx + 1}`,
                kind: 'image',
                target_url: resolveTikwmUrl(imgUrl),
                filename: `tiktok-${itemId}-slide-${idx + 1}.jpg`,
              });
            }
          });
        } else {
          const videoUrl = d.hdplay || d.play;
          if (videoUrl) {
            downloads.push({
              label: 'Video MP4 (Tanpa Watermark)',
              kind: 'video',
              target_url: resolveTikwmUrl(videoUrl),
              filename: `tiktok-${itemId}.mp4`,
            });
          }
        }

        if (d.music) {
          downloads.push({
            label: 'Audio MP3',
            kind: 'audio',
            target_url: resolveTikwmUrl(d.music),
            filename: `tiktok-${itemId}-audio.mp3`,
          });
        }
      }
    }
  } catch {
    // Fallback to page scraping
  }

  try {
    const pageResp = await fetchWithTimeout(url.toString(), {
      headers: {
        'User-Agent': BROWSER_UA,
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8',
      },
    });
    if (pageResp.ok) {
      const html = await pageResp.text();
      const rehydrationStr = extractScriptById(html, '__UNIVERSAL_DATA_FOR_REHYDRATION__');
      if (rehydrationStr) {
        const parsed = JSON.parse(rehydrationStr) as {
          __DEFAULT_SCOPE__?: {
            'webapp.video-detail'?: {
              itemInfo?: {
                itemStruct?: {
                  id?: string;
                  desc?: string;
                  author?: { nickname?: string };
                  video?: {
                    playAddr?: string;
                    claInfo?: { captionInfos?: Array<{ language?: string; url?: string }> };
                    subtitleInfos?: Array<{ LanguageCodeName?: string; Url?: string }>;
                  };
                };
              };
            };
          };
        };
        const item = parsed.__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct;
        if (item) {
          const itemId = item.id || 'video';
          if (title === 'Video TikTok' && item.desc?.trim()) title = item.desc.trim();
          if (!author && item.author?.nickname) author = item.author.nickname;
          if (downloads.length === 0 && item.video?.playAddr) {
            downloads.push({
              label: 'Video MP4',
              kind: 'video',
              target_url: item.video.playAddr,
              filename: `tiktok-${itemId}.mp4`,
            });
          }

          const caps = item.video?.claInfo?.captionInfos ?? [];
          const subs = item.video?.subtitleInfos ?? [];
          const candidates = [
            ...caps.map((c) => ({ lang: (c.language || '').toLowerCase(), url: c.url })),
            ...subs.map((s) => ({ lang: (s.LanguageCodeName || '').toLowerCase(), url: s.Url })),
          ].filter((c): c is { lang: string; url: string } => typeof c.url === 'string' && c.url.startsWith('http'));

          const vttCandidate =
            candidates.find((c) => c.lang.startsWith('ind') || c.lang.startsWith('id')) ??
            candidates.find((c) => c.lang.startsWith('eng') || c.lang.startsWith('en')) ??
            candidates[0];

          if (vttCandidate) {
            const vttResp = await fetchWithTimeout(vttCandidate.url, { headers: { 'User-Agent': BROWSER_UA } }, 12000);
            if (vttResp.ok) {
              transcript = parseWebvtt(await vttResp.text());
            }
          }
        }
      }
    }
  } catch {
    // Ignore HTML fallback error
  }

  if (transcript.length === 0 && title !== 'Video TikTok' && title.trim()) {
    transcript.push({ start: '00:00:00', end: '00:00:08', text: title });
  }

  if (downloads.length === 0 && transcript.length === 0) {
    throw new SocialError('Gagal mengambil data video TikTok. Pastikan tautan mengarah ke video publik.');
  }

  return {
    platform: 'tiktok',
    title,
    author,
    thumbnail_url,
    downloads,
    transcript,
    notice: null,
  };
}

function parseInstagramShortcode(url: URL): string | null {
  const segs = url.pathname.split('/').filter(Boolean);
  for (let i = 0; i < segs.length; i++) {
    if (['p', 'reel', 'reels', 'tv'].includes(segs[i]) && i + 1 < segs.length) {
      return segs[i + 1] || null;
    }
  }
  return null;
}

interface IgCandidate {
  url?: string;
  width?: number;
  height?: number;
}

interface IgMediaNode {
  user?: { username?: string };
  caption?: { text?: string };
  display_uri?: string;
  display_url?: string;
  video_url?: string;
  video_versions?: IgCandidate[];
  image_versions2?: { candidates?: IgCandidate[] };
  carousel_media?: IgMediaNode[];
}

function bestInstagramMediaUrl(candidates?: IgCandidate[]): string | null {
  if (!Array.isArray(candidates)) return null;
  let bestSized: { area: number; url: string } | null = null;
  let firstValid: string | null = null;

  for (const c of candidates) {
    if (typeof c?.url !== 'string' || !c.url.startsWith('http')) continue;
    if (!firstValid) firstValid = c.url;
    const area = (c.width ?? 0) * (c.height ?? 0);
    if (area > 0 && (!bestSized || area > bestSized.area)) {
      bestSized = { area, url: c.url };
    }
  }

  return bestSized?.url ?? firstValid;
}

function bestInstagramVideo(node: IgMediaNode): string | null {
  const fromVersions = bestInstagramMediaUrl(node.video_versions);
  if (fromVersions) return fromVersions;
  return typeof node.video_url === 'string' && node.video_url.startsWith('http') ? node.video_url : null;
}

function bestInstagramImage(node: IgMediaNode): string | null {
  const fromVersions = bestInstagramMediaUrl(node.image_versions2?.candidates);
  if (fromVersions) return fromVersions;
  const fallback = node.display_uri ?? node.display_url;
  return typeof fallback === 'string' && fallback.startsWith('http') ? fallback : null;
}

function findPolarisMediaNode(val: unknown): IgMediaNode | null {
  if (!val || typeof val !== 'object') return null;
  if (Array.isArray(val)) {
    for (const child of val) {
      const found = findPolarisMediaNode(child);
      if (found) return found;
    }
    return null;
  }

  const obj = val as Record<string, unknown>;
  const polaris = obj.xig_polaris_media as Record<string, unknown> | undefined;
  if (polaris && typeof polaris === 'object') {
    const unlocked = polaris.if_not_gated_logged_out;
    if (unlocked && typeof unlocked === 'object') {
      return unlocked as IgMediaNode;
    }
    if (polaris.carousel_media || polaris.image_versions2 || polaris.video_versions) {
      return polaris as unknown as IgMediaNode;
    }
  }

  for (const child of Object.values(obj)) {
    const found = findPolarisMediaNode(child);
    if (found) return found;
  }
  return null;
}

export function extractPolarisMediaFromHtml(html: string): IgMediaNode | null {
  let cursor = 0;
  const marker = '<script type="application/json"';
  while (true) {
    const start = html.indexOf(marker, cursor);
    if (start === -1) break;
    const gt = html.indexOf('>', start + marker.length);
    if (gt === -1) break;
    const close = html.indexOf('</script>', gt + 1);
    if (close === -1) break;

    const body = html.slice(gt + 1, close);
    cursor = close + '</script>'.length;

    if (!body.includes('xig_polaris_media')) continue;
    try {
      const parsed = JSON.parse(body) as unknown;
      const node = findPolarisMediaNode(parsed);
      if (node) return node;
    } catch {
      // Ignore malformed script tag
    }
  }
  return null;
}

function populateInstagramFromMediaJson(
  item: IgMediaNode,
  shortcode: string,
  state: {
    title: string;
    author: string | null;
    thumbnail_url: string | null;
    captionText: string;
    downloads: RawDownloadItem[];
  },
): void {
  if (!state.author && item.user?.username) {
    state.author = item.user.username;
  }
  if (!state.captionText && item.caption?.text?.trim()) {
    state.captionText = item.caption.text.trim();
    state.title = truncateTitle(state.captionText, 72);
  }
  if (!state.thumbnail_url) {
    state.thumbnail_url = bestInstagramImage(item);
  }

  if (Array.isArray(item.carousel_media) && item.carousel_media.length > 0) {
    item.carousel_media.forEach((slide, idx) => {
      const vUrl = bestInstagramVideo(slide);
      if (vUrl) {
        state.downloads.push({
          label: `Slide #${idx + 1} (MP4)`,
          kind: 'video',
          target_url: vUrl,
          filename: `ig-${shortcode}-slide-${idx + 1}.mp4`,
        });
      } else {
        const iUrl = bestInstagramImage(slide);
        if (iUrl) {
          state.downloads.push({
            label: `Slide #${idx + 1} (JPG)`,
            kind: 'image',
            target_url: iUrl,
            filename: `ig-${shortcode}-slide-${idx + 1}.jpg`,
          });
        }
      }
    });
  } else {
    const vUrl = bestInstagramVideo(item);
    if (vUrl) {
      state.downloads.push({
        label: 'Video / Reels MP4',
        kind: 'video',
        target_url: vUrl,
        filename: `ig-${shortcode}.mp4`,
      });
    } else {
      const iUrl = bestInstagramImage(item);
      if (iUrl) {
        state.downloads.push({
          label: 'Gambar Resolusi Penuh (JPG)',
          kind: 'image',
          target_url: iUrl,
          filename: `ig-${shortcode}.jpg`,
        });
      }
    }
  }
}

async function extractInstagram(url: URL): Promise<ExtractedDraft> {
  const shortcode = parseInstagramShortcode(url);
  if (!shortcode) {
    throw new SocialError(
      'Kode postingan/Reels Instagram tidak ditemukan. Gunakan tautan seperti instagram.com/reel/... atau instagram.com/p/...',
    );
  }

  const pathKind = url.pathname.includes('/reel') ? 'reel' : 'p';
  const imgIndex = url.searchParams.get('img_index');

  const state = {
    title: `Instagram ${shortcode}`,
    author: null as string | null,
    thumbnail_url: null as string | null,
    captionText: '',
    downloads: [] as RawDownloadItem[],
  };
  let ogVideoFallback: string | null = null;
  let ogImageFallback: string | null = null;
  let looksLikeCarousel = false;

  const sessionId = process.env.INSTAGRAM_SESSION_ID?.trim();
  if (sessionId) {
    const mediaId = shortcodeToMediaId(shortcode);
    if (mediaId !== null) {
      try {
        const resp = await fetchWithTimeout(`https://i.instagram.com/api/v1/media/${mediaId.toString()}/info/`, {
          headers: {
            'User-Agent': 'Instagram 275.0.0.27.98 Android',
            'X-IG-App-ID': '936619743392459',
            Cookie: `sessionid=${sessionId}`,
          },
        });
        if (resp.ok) {
          const payload = (await resp.json()) as { items?: IgMediaNode[] };
          if (payload.items?.[0]) {
            populateInstagramFromMediaJson(payload.items[0], shortcode, state);
          }
        }
      } catch {
        // Fallback to public SSR
      }
    }
  }

  // Source 1: Public Instagram Polaris SSR HTML
  if (state.downloads.length === 0) {
    try {
      const ssrResp = await fetchWithTimeout(`https://www.instagram.com/${pathKind}/${shortcode}/`, {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
        },
      });
      if (ssrResp.ok) {
        const ssrHtml = await ssrResp.text();
        const mediaNode = extractPolarisMediaFromHtml(ssrHtml);
        if (mediaNode) {
          populateInstagramFromMediaJson(mediaNode, shortcode, state);
        }
      }
    } catch {
      // Fallback to OpenGraph + kkinstagram
    }
  }

  // Source 2: OpenGraph metadata & kkinstagram fallback
  if (state.downloads.length === 0) {
    try {
      const ogResp = await fetchWithTimeout(`https://www.instagram.com/${pathKind}/${shortcode}/`, {
        headers: {
          'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
          'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8',
        },
      });
      if (ogResp.ok) {
        const ogHtml = await ogResp.text();
        const rawTitle = extractMetaProperty(ogHtml, 'og:title');
        if (rawTitle) {
          const decoded = decodeHtmlEntities(rawTitle.trim());
          if (decoded) state.title = truncateTitle(decoded, 72);
        }
        const rawDesc = extractMetaProperty(ogHtml, 'og:description');
        if (rawDesc) {
          const decodedDesc = decodeHtmlEntities(rawDesc.trim());
          if (decodedDesc) {
            const sep = decodedDesc.includes(' on ')
              ? ' on '
              : decodedDesc.includes(' pada ')
                ? ' pada '
                : null;
            if (sep) {
              const idx = decodedDesc.indexOf(sep);
              const userPart = decodedDesc.slice(0, idx).trim();
              const rest = decodedDesc.slice(idx + sep.length);
              if (userPart && !userPart.includes(' ')) {
                state.author = userPart;
              }
              const qStart = rest.indexOf('"');
              const qEnd = rest.lastIndexOf('"');
              if (qStart !== -1 && qEnd > qStart) {
                state.captionText = rest.slice(qStart + 1, qEnd).trim();
              }
            }
            if (!state.captionText) state.captionText = decodedDesc;
            if (state.captionText) state.title = truncateTitle(state.captionText, 72);
          }
        }

        const rawVideo =
          extractMetaProperty(ogHtml, 'og:video') ?? extractMetaProperty(ogHtml, 'og:video:secure_url');
        if (rawVideo) {
          const v = decodeHtmlEntities(rawVideo);
          if (v.startsWith('http')) ogVideoFallback = v;
        }
        const rawImage = extractMetaProperty(ogHtml, 'og:image');
        if (rawImage) {
          const img = decodeHtmlEntities(rawImage);
          if (img.startsWith('http')) {
            ogImageFallback = img;
            if (img.includes('Q0FST1VTRUxfSVRFTS') || img.includes('CAROUSEL_ITEM')) {
              looksLikeCarousel = true;
            }
            if (!state.thumbnail_url) state.thumbnail_url = img;
          }
        }
      }
    } catch {
      // Continue to kkinstagram
    }

    try {
      const kkUrl = `https://www.kkinstagram.com/${pathKind}/${shortcode}/${imgIndex ? `?img_index=${encodeURIComponent(imgIndex)}` : ''}`;
      const kkResp = await fetchWithTimeout(
        kkUrl,
        {
          headers: { 'User-Agent': 'TelegramBot (like TwitterBot)' },
          redirect: 'manual',
        },
        10000,
      );
      const rawLoc = kkResp.headers.get('location');
      if (rawLoc) {
        const loc = decodeHtmlEntities(rawLoc.trim());
        if (loc.includes('Q0FST1VTRUxfSVRFTS') || loc.includes('CAROUSEL_ITEM')) {
          looksLikeCarousel = true;
        }
        if (loc.startsWith('https://') && !loc.includes('kkclip.com') && isSafePublicMediaUrl(loc)) {
          const pathOnly = (loc.split('?')[0] ?? loc).toLowerCase();
          const isVideo = pathOnly.endsWith('.mp4') || loc.includes('/o1/v/') || pathOnly.includes('video');
          state.downloads.push({
            label: isVideo ? 'Video / Reels MP4' : 'Gambar Resolusi Penuh (JPG)',
            kind: isVideo ? 'video' : 'image',
            target_url: loc,
            filename: `ig-${shortcode}.${isVideo ? 'mp4' : 'jpg'}`,
          });
        }
      }
    } catch {
      // Fallback below
    }
  }

  if (state.downloads.length === 0) {
    if (ogVideoFallback) {
      state.downloads.push({
        label: 'Video / Reels MP4',
        kind: 'video',
        target_url: ogVideoFallback,
        filename: `ig-${shortcode}.mp4`,
      });
    } else if (ogImageFallback) {
      state.downloads.push({
        label: 'Gambar Postingan (JPG)',
        kind: 'image',
        target_url: ogImageFallback,
        filename: `ig-${shortcode}.jpg`,
      });
    }
  }

  const notice =
    looksLikeCarousel && state.downloads.length === 1 && !sessionId
      ? 'Postingan ini berupa carousel multi-foto. Instagram membatasi slide ke-2 dst. tanpa INSTAGRAM_SESSION_ID pada env server.'
      : null;

  const transcript: TranscriptLine[] = [];
  if (state.captionText) {
    transcript.push({ start: '00:00:00', end: '00:00:10', text: state.captionText });
  }

  if (state.downloads.length === 0 && transcript.length === 0) {
    throw new SocialError(
      'Gagal mengambil media dari Instagram. Pastikan postingan/Reels bersifat publik.',
    );
  }

  return {
    platform: 'instagram',
    title: state.title,
    author: state.author,
    thumbnail_url: state.thumbnail_url,
    downloads: state.downloads,
    transcript,
    notice,
  };
}

export async function extractSocialLink(
  rawUrl: string,
  origin: string,
): Promise<SocialExtractResponse> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new SocialError('Tautan tidak valid. Pastikan diawali https:// atau http://.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new SocialError('Tautan tidak valid. Pastikan diawali https:// atau http://.');
  }

  if (!isSafePublicMediaUrl(parsed.toString())) {
    throw new SocialError('Platform belum didukung. Masukkan tautan publik dari YouTube, TikTok, atau Instagram.');
  }

  const platform = detectPlatform(parsed);
  if (!platform) {
    throw new SocialError('Platform belum didukung. Masukkan tautan publik dari YouTube, TikTok, atau Instagram.');
  }

  const upstreamUrl = process.env.SOCIAL_EXTRACTOR_URL?.trim();
  const upstreamKey = process.env.SOCIAL_EXTRACTOR_KEY?.trim();

  let draft: ExtractedDraft | null = null;
  if (upstreamUrl) {
    try {
      draft = await extractViaUpstream(upstreamUrl, upstreamKey, parsed.toString(), platform);
    } catch {
      draft = null;
    }
  }

  if (!draft) {
    if (platform === 'youtube') draft = await extractYoutube(parsed);
    else if (platform === 'tiktok') draft = await extractTiktok(parsed);
    else draft = await extractInstagram(parsed);
  }

  const signedDownloads: MediaDownloadItem[] = [];
  for (const item of draft.downloads) {
    if (!isSafePublicMediaUrl(item.target_url)) continue;
    const safeName = sanitizeFilename(item.filename);
    const downloadUrl = signDownloadUrl(origin, item.target_url, safeName);
    signedDownloads.push({
      label: item.label,
      kind: item.kind,
      download_url: downloadUrl,
      filename: safeName,
    });
  }

  if (signedDownloads.length === 0 && draft.transcript.length === 0) {
    throw new SocialError(
      'Tidak dapat menemukan media atau transkrip publik dari tautan tersebut. Pastikan konten bersifat publik.',
    );
  }

  return {
    platform: draft.platform,
    title: draft.title,
    author: draft.author,
    thumbnail_url: draft.thumbnail_url,
    downloads: signedDownloads,
    transcript: draft.transcript,
    notice: draft.notice,
  };
}
