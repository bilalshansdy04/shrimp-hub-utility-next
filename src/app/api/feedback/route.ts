import { NextRequest, NextResponse } from 'next/server';
import {
  checkFeedbackRateLimit,
  createFeedbackPost,
  listFeedbackPosts,
  normalizeCategory,
} from '@/lib/feedback/store';

export const runtime = 'nodejs';

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}

export async function GET() {
  try {
    const data = await listFeedbackPosts();
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Gagal memuat daftar feedback.' },
      { status: 502 },
    );
  }
}

export async function POST(request: NextRequest) {
  let body: { category?: unknown; message?: unknown; website?: unknown };
  try {
    body = (await request.json()) as { category?: unknown; message?: unknown; website?: unknown };
  } catch {
    return NextResponse.json({ message: 'Permintaan tidak valid.' }, { status: 422 });
  }

  // Honeypot anti-bot check
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return NextResponse.json({ message: 'Permintaan ditolak.' }, { status: 400 });
  }

  const ip = getClientIp(request);
  if (!checkFeedbackRateLimit(ip)) {
    return NextResponse.json(
      { message: 'Terlalu banyak kiriman dalam waktu singkat. Coba lagi beberapa menit lagi.' },
      { status: 429 },
    );
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (message.length < 4) {
    return NextResponse.json(
      { message: 'Tulis pesan feedback minimal 4 karakter.' },
      { status: 422 },
    );
  }
  if (message.length > 1000) {
    return NextResponse.json(
      { message: 'Pesan feedback maksimal 1000 karakter.' },
      { status: 422 },
    );
  }

  try {
    const post = await createFeedbackPost({
      category: normalizeCategory(body.category),
      message,
    });
    return NextResponse.json({ post }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Gagal mengirim feedback.' },
      { status: 502 },
    );
  }
}
