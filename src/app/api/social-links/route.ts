import { NextRequest, NextResponse } from 'next/server';
import { extractSocialLink, SocialError } from '@/lib/social/extractor';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  let body: { url?: unknown };
  try {
    body = (await request.json()) as { url?: unknown };
  } catch {
    return NextResponse.json(
      { message: 'Format permintaan tidak valid (JSON diperlukan).' },
      { status: 422 },
    );
  }

  const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
  if (!rawUrl) {
    return NextResponse.json(
      { message: 'Masukkan tautan YouTube, TikTok, atau Instagram terlebih dahulu.' },
      { status: 422 },
    );
  }

  try {
    const data = await extractSocialLink(rawUrl, request.nextUrl.origin);
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    if (err instanceof SocialError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { message: 'Gagal memproses tautan media. Coba lagi beberapa saat.' },
      { status: 422 },
    );
  }
}
