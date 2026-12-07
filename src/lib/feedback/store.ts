import { generateUniqueFunnyName } from './names';

export type FeedbackCategory = 'saran' | 'fitur' | 'bug' | 'lainnya';

export interface FeedbackReply {
  id: string;
  author: string;
  isAdmin: boolean;
  message: string;
  createdAt: string;
}

export interface FeedbackPost {
  id: number;
  author: string;
  category: FeedbackCategory;
  message: string;
  createdAt: string;
  replies: FeedbackReply[];
}

export interface FeedbackListResponse {
  posts: FeedbackPost[];
  storageMode: 'github' | 'memory';
}

const VALID_CATEGORIES: FeedbackCategory[] = ['saran', 'fitur', 'bug', 'lainnya'];

export function normalizeCategory(raw: unknown): FeedbackCategory {
  if (typeof raw === 'string' && VALID_CATEGORIES.includes(raw as FeedbackCategory)) {
    return raw as FeedbackCategory;
  }
  return 'saran';
}

const FEEDBACK_META_PREFIX = '<!-- shrimphub-feedback:';
const REPLY_META_PREFIX = '<!-- shrimphub-reply:';

export function formatFeedbackIssueBody(author: string, category: FeedbackCategory, message: string): string {
  const meta = JSON.stringify({ author, category });
  return `${FEEDBACK_META_PREFIX}${meta} -->\n\n${message.trim()}`;
}

export function parseFeedbackIssueBody(
  rawBody: string | null | undefined,
  fallbackAuthor: string,
): { author: string; category: FeedbackCategory; message: string } {
  const body = (rawBody ?? '').trim();
  if (body.startsWith(FEEDBACK_META_PREFIX)) {
    const endIdx = body.indexOf('-->');
    if (endIdx !== -1) {
      const jsonStr = body.slice(FEEDBACK_META_PREFIX.length, endIdx).trim();
      const rest = body.slice(endIdx + 3).trim();
      try {
        const parsed = JSON.parse(jsonStr) as { author?: string; category?: unknown };
        return {
          author: parsed.author?.trim() || fallbackAuthor,
          category: normalizeCategory(parsed.category),
          message: rest,
        };
      } catch {
        // Fall through to plain body
      }
    }
  }
  return {
    author: fallbackAuthor,
    category: 'saran',
    message: body,
  };
}

export function formatReplyCommentBody(author: string, message: string): string {
  const meta = JSON.stringify({ author });
  return `${REPLY_META_PREFIX}${meta} -->\n\n${message.trim()}`;
}

export function parseReplyCommentBody(
  rawBody: string | null | undefined,
  githubUserLogin?: string,
): { author: string; isAdmin: boolean; message: string } {
  const body = (rawBody ?? '').trim();
  if (body.startsWith(REPLY_META_PREFIX)) {
    const endIdx = body.indexOf('-->');
    if (endIdx !== -1) {
      const jsonStr = body.slice(REPLY_META_PREFIX.length, endIdx).trim();
      const rest = body.slice(endIdx + 3).trim();
      try {
        const parsed = JSON.parse(jsonStr) as { author?: string };
        return {
          author: parsed.author?.trim() || 'Pengunjung Anonim',
          isAdmin: false,
          message: rest,
        };
      } catch {
        // Fall through
      }
    }
  }

  return {
    author: githubUserLogin ? `Pemilik ShrimpHub (@${githubUserLogin})` : 'Pemilik ShrimpHub',
    isAdmin: true,
    message: body,
  };
}

// Simple in-memory rate limiter per IP (max 12 writes per 10 minutes)
const rateBuckets = new Map<string, number[]>();

export function checkFeedbackRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const maxRequests = 12;
  const prev = (rateBuckets.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (prev.length >= maxRequests) {
    rateBuckets.set(ip, prev);
    return false;
  }
  prev.push(now);
  rateBuckets.set(ip, prev);
  return true;
}

// Local dev fallback store when GITHUB_TOKEN is not yet configured
const memoryPosts: FeedbackPost[] = [
  {
    id: 1,
    author: 'Teddy Bear Santai #4821',
    category: 'saran',
    message:
      'Halo! Ini papan feedback publik ShrimpHub. Tulis saran, request fitur baru, atau lapor bug secara anonim — setiap kiriman otomatis mendapat nama lucu yang unik.',
    createdAt: new Date().toISOString(),
    replies: [
      {
        id: 'seed-reply-1',
        author: 'Pemilik ShrimpHub',
        isAdmin: true,
        message: 'Terima kasih sudah mampir! Semua masukan di sini langsung terbaca dan bisa dibalas oleh pengguna lain juga.',
        createdAt: new Date().toISOString(),
      },
    ],
  },
];

function getGithubConfig(): { token: string; repo: string } | null {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) return null;
  const repo = process.env.GITHUB_REPO?.trim() || 'bilalshansdy04/shrimp-hub-utility-next';
  return { token, repo };
}

interface GithubIssue {
  number: number;
  title: string;
  body: string | null;
  created_at: string;
  comments: number;
  pull_request?: unknown;
  user?: { login?: string };
}

interface GithubComment {
  id: number;
  body: string | null;
  created_at: string;
  user?: { login?: string };
}

async function githubFetch(path: string, token: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ShrimpHub-Feedback',
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  });
}

export async function listFeedbackPosts(): Promise<FeedbackListResponse> {
  const cfg = getGithubConfig();
  if (!cfg) {
    return {
      posts: [...memoryPosts].sort((a, b) => b.id - a.id),
      storageMode: 'memory',
    };
  }

  const res = await githubFetch(
    `/repos/${cfg.repo}/issues?labels=feedback&state=open&sort=created&direction=desc&per_page=30`,
    cfg.token,
  );
  if (!res.ok) {
    throw new Error(`Gagal memuat feedback dari GitHub (HTTP ${res.status}).`);
  }

  const issues = ((await res.json()) as GithubIssue[]).filter((i) => !i.pull_request);

  const posts = await Promise.all(
    issues.map(async (issue): Promise<FeedbackPost> => {
      const parsed = parseFeedbackIssueBody(issue.body, `Pengunjung #${issue.number}`);
      let replies: FeedbackReply[] = [];

      if (issue.comments > 0) {
        const cRes = await githubFetch(
          `/repos/${cfg.repo}/issues/${issue.number}/comments?per_page=50`,
          cfg.token,
        );
        if (cRes.ok) {
          const comments = (await cRes.json()) as GithubComment[];
          replies = comments.map((c) => {
            const parsedReply = parseReplyCommentBody(c.body, c.user?.login);
            return {
              id: String(c.id),
              author: parsedReply.author,
              isAdmin: parsedReply.isAdmin,
              message: parsedReply.message,
              createdAt: c.created_at,
            };
          });
        }
      }

      return {
        id: issue.number,
        author: parsed.author,
        category: parsed.category,
        message: parsed.message || issue.title,
        createdAt: issue.created_at,
        replies,
      };
    }),
  );

  return { posts, storageMode: 'github' };
}

function collectExistingNames(posts: FeedbackPost[]): Set<string> {
  const names = new Set<string>();
  for (const p of posts) {
    names.add(p.author);
    for (const r of p.replies) {
      names.add(r.author);
    }
  }
  return names;
}

export async function createFeedbackPost(input: {
  category: FeedbackCategory;
  message: string;
}): Promise<FeedbackPost> {
  const existing = await listFeedbackPosts().catch(() => ({ posts: memoryPosts, storageMode: 'memory' as const }));
  const author = generateUniqueFunnyName(collectExistingNames(existing.posts));
  const cleanMessage = input.message.trim();

  const cfg = getGithubConfig();
  if (!cfg) {
    const nextId = (memoryPosts.reduce((max, p) => Math.max(max, p.id), 0) || 0) + 1;
    const post: FeedbackPost = {
      id: nextId,
      author,
      category: input.category,
      message: cleanMessage,
      createdAt: new Date().toISOString(),
      replies: [],
    };
    memoryPosts.unshift(post);
    return post;
  }

  const titlePreview = cleanMessage.split(/\r?\n/)[0].slice(0, 68);
  const res = await githubFetch(`/repos/${cfg.repo}/issues`, cfg.token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: `[${input.category.toUpperCase()}] ${titlePreview}`,
      body: formatFeedbackIssueBody(author, input.category, cleanMessage),
      labels: ['feedback'],
    }),
  });

  if (!res.ok) {
    throw new Error(`Gagal menyimpan feedback ke GitHub (HTTP ${res.status}).`);
  }

  const created = (await res.json()) as GithubIssue;
  return {
    id: created.number,
    author,
    category: input.category,
    message: cleanMessage,
    createdAt: created.created_at,
    replies: [],
  };
}

export async function createFeedbackReply(postId: number, message: string): Promise<FeedbackReply> {
  const existing = await listFeedbackPosts().catch(() => ({ posts: memoryPosts, storageMode: 'memory' as const }));
  const author = generateUniqueFunnyName(collectExistingNames(existing.posts));
  const cleanMessage = message.trim();

  const cfg = getGithubConfig();
  if (!cfg) {
    const target = memoryPosts.find((p) => p.id === postId);
    if (!target) {
      throw new Error('Feedback tidak ditemukan.');
    }
    const reply: FeedbackReply = {
      id: `reply-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      author,
      isAdmin: false,
      message: cleanMessage,
      createdAt: new Date().toISOString(),
    };
    target.replies.push(reply);
    return reply;
  }

  const res = await githubFetch(`/repos/${cfg.repo}/issues/${postId}/comments`, cfg.token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      body: formatReplyCommentBody(author, cleanMessage),
    }),
  });

  if (!res.ok) {
    throw new Error(`Gagal mengirim balasan ke GitHub (HTTP ${res.status}).`);
  }

  const created = (await res.json()) as GithubComment;
  return {
    id: String(created.id),
    author,
    isAdmin: false,
    message: cleanMessage,
    createdAt: created.created_at,
  };
}
