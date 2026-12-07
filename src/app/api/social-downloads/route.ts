import { NextRequest, NextResponse } from 'next/server';
import {
  isSafePublicMediaUrl,
  refererForMediaUrl,
  sanitizeFilename,
  verifyDownloadSignature,
} from '@/lib/social/signing';

export const runtime = 'nodejs';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const target = searchParams.get('target') ?? '';
  const filenameParam = searchParams.get('filename') ?? 'shrimphub-media.mp4';
  const expires = searchParams.get('expires') ?? '';
  const signature = searchParams.get('signature') ?? '';

  if (!verifyDownloadSignature(target, filenameParam, expires, signature)) {
    return NextResponse.json(
      { message: 'Tautan unduhan tidak valid atau sudah kedaluwarsa.' },
      { status: 403 },
    );
  }

  if (!isSafePublicMediaUrl(target)) {
    return NextResponse.json(
      { message: 'Tautan unduhan tidak aman atau ditolak.' },
      { status: 403 },
    );
  }

  const upstream = await fetch(target, {
    headers: {
      'User-Agent': BROWSER_UA,
      Referer: refererForMediaUrl(target),
      Accept: '*/*',
    },
  });

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json(
      { message: `Server sumber media mengembalikan status ${upstream.status}.` },
      { status: 502 },
    );
  }

  const safeFilename = sanitizeFilename(filenameParam);
  const headers = new Headers();
  const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
  const contentLength = upstream.headers.get('content-length');
  headers.set('Content-Type', contentType);
  if (contentLength) {
    headers.set('Content-Length', contentLength);
  }
  headers.set('Content-Disposition', `attachment; filename="${safeFilename}"`);
  headers.set('Cache-Control', 'no-store');

  return new Response(upstream.body, {
    status: 200,
    headers,
  });
}
