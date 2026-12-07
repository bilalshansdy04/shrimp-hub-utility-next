import crypto from 'node:crypto';
import net from 'node:net';

function getSigningSecret(): string {
  return (
    process.env.SIGNING_SECRET?.trim() ||
    process.env.APP_KEY?.trim() ||
    'shrimphub-dev-signing-secret'
  );
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 169 && b === 254) return true; // link-local
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true; // multicast/reserved
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // unique local
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true; // link-local
  }
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice(7);
    if (net.isIPv4(v4)) return isPrivateIpv4(v4);
  }
  return false;
}

export function isSafePublicMediaUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }

  let hostname = parsed.hostname.toLowerCase();
  if (hostname.startsWith('[') && hostname.endsWith(']')) {
    hostname = hostname.slice(1, -1);
  }

  const ipVersion = net.isIP(hostname);
  if (ipVersion === 4) {
    return !isPrivateIpv4(hostname);
  }
  if (ipVersion === 6) {
    return !isPrivateIpv6(hostname);
  }

  return (
    hostname !== 'localhost' &&
    !hostname.endsWith('.local') &&
    !hostname.endsWith('.internal') &&
    hostname.includes('.')
  );
}

export function sanitizeFilename(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9\-_.]/g, '-');
  const trimmed = cleaned.replace(/^[-.]+|[-.]+$/g, '');
  return trimmed.length > 0 ? trimmed : 'shrimphub-media.mp4';
}

export function refererForMediaUrl(target: string): string {
  const lower = target.toLowerCase();
  if (lower.includes('tiktok') || lower.includes('ibytedtos') || lower.includes('muscdn') || lower.includes('tikwm')) {
    return 'https://www.tiktok.com/';
  }
  if (lower.includes('instagram') || lower.includes('fbcdn')) {
    return 'https://www.instagram.com/';
  }
  return 'https://www.youtube.com/';
}

function computeHmac(target: string, filename: string, expires: string): string {
  const payload = `${target}\n${filename}\n${expires}`;
  return crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex');
}

export function signDownloadUrl(
  origin: string,
  target: string,
  filename: string,
  ttlSeconds = 1800,
): string {
  const expires = String(Math.floor(Date.now() / 1000) + ttlSeconds);
  const signature = computeHmac(target, filename, expires);
  const url = new URL('/api/social-downloads', origin);
  url.searchParams.set('target', target);
  url.searchParams.set('filename', filename);
  url.searchParams.set('expires', expires);
  url.searchParams.set('signature', signature);
  return url.toString();
}

export function verifyDownloadSignature(
  target: string,
  filename: string,
  expires: string,
  signature: string,
): boolean {
  if (!target || !filename || !expires || !signature) {
    return false;
  }
  const expNum = Number.parseInt(expires, 10);
  if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expected = computeHmac(target, filename, expires);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signature, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
