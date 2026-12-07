import { NextRequest, NextResponse } from 'next/server';
import { checkFeedbackRateLimit, createFeedbackReply } from '@/lib/feedback/store';

export const runtime = 'nodejs';

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const postId = Number.parseInt(id, 10);
  if (!Number.isInteger(postId) || postId <= 0) {
    return NextResponse.json({ message: 'ID feedback tidak valid.' }, { status: 422 });
  }

  let body: { message?: unknown; website?: unknown };
  try {
    body = (await request.json()) as { message?: unknown; website?: unknown };
  } catch {
    return NextResponse.json({ message: 'Permintaan tidak valid.' }, { status: 422 });
  }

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
  if (message.length < 2) {
    return NextResponse.json({ message: 'Tulis balasan minimal 2 karakter.' }, { status: 422 });
  }
  if (message.length > 600) {
    return NextResponse.json({ message: 'Balasan maksimal 600 karakter.' }, { status: 422 });
  }

  try {
    const reply = await createFeedbackReply(postId, message);
    return NextResponse.json({ reply }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Gagal mengirim balasan.' },
      { status: 502 },
    );
  }
}
