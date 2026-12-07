'use client';

import { CheckCircle2, MessageSquare, Send, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FeedbackCategory, FeedbackPost } from '@/lib/feedback/store';
import CommandPalette from './CommandPalette';
import GroupedNavbar from './GroupedNavbar';

const CATEGORY_META: Record<FeedbackCategory, { label: string }> = {
    saran: { label: 'Saran' },
    fitur: { label: 'Request fitur' },
    bug: { label: 'Lapor bug' },
    lainnya: { label: 'Lainnya' },
};

function formatDate(iso: string): string {
    try {
        return new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(new Date(iso));
    } catch {
        return iso;
    }
}

function getInitials(name: string): string {
    const words = name.replace(/#\d+/, '').trim().split(/\s+/);
    return ((words[0]?.[0] ?? 'U') + (words[1]?.[0] ?? '')).toUpperCase();
}

export default function FeedbackClient() {
    const searchDialogRef = useRef<HTMLDialogElement>(null);

    const [posts, setPosts] = useState<FeedbackPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [filterCategory, setFilterCategory] = useState<'semua' | FeedbackCategory>('semua');

    // Composer state (no name input: name is generated randomly & uniquely on server)
    const [category, setCategory] = useState<FeedbackCategory>('saran');
    const [message, setMessage] = useState('');
    const [honeypot, setHoneypot] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [assignedAuthor, setAssignedAuthor] = useState<string | null>(null);

    // Reply state per post
    const [openReplyPostId, setOpenReplyPostId] = useState<number | null>(null);
    const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
    const [replyBusyId, setReplyBusyId] = useState<number | null>(null);
    const [replyError, setReplyError] = useState<Record<number, string | null>>({});

    const openSearch = () => {
        searchDialogRef.current?.showModal();
    };

    const loadPosts = async () => {
        setLoading(true);
        setLoadError(null);
        try {
            const res = await fetch('/api/feedback', { cache: 'no-store' });
            if (!res.ok) {
                const payload = (await res.json().catch(() => ({}))) as { message?: string };
                throw new Error(payload.message || `Gagal memuat feedback (HTTP ${res.status}).`);
            }
            const data = (await res.json()) as { posts: FeedbackPost[] };
            setPosts(data.posts);
        } catch (err) {
            setLoadError(err instanceof Error ? err.message : 'Gagal memuat daftar feedback.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadPosts();
    }, []);

    const handleSubmitPost = async (e: React.FormEvent) => {
        e.preventDefault();
        if (submitting || message.trim().length < 4) return;
        setSubmitting(true);
        setSubmitError(null);
        setAssignedAuthor(null);

        try {
            const res = await fetch('/api/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ category, message: message.trim(), website: honeypot }),
            });
            const payload = (await res.json()) as { post?: FeedbackPost; message?: string };
            if (!res.ok || !payload.post) {
                throw new Error(payload.message || 'Gagal mengirim feedback.');
            }
            setPosts((prev) => [payload.post!, ...prev]);
            setAssignedAuthor(payload.post.author);
            setMessage('');
        } catch (err) {
            setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim feedback.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmitReply = async (postId: number) => {
        const draft = (replyDrafts[postId] ?? '').trim();
        if (!draft || replyBusyId === postId) return;
        setReplyBusyId(postId);
        setReplyError((prev) => ({ ...prev, [postId]: null }));

        try {
            const res = await fetch(`/api/feedback/${postId}/replies`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: draft, website: '' }),
            });
            const payload = (await res.json()) as {
                reply?: FeedbackPost['replies'][number];
                message?: string;
            };
            if (!res.ok || !payload.reply) {
                throw new Error(payload.message || 'Gagal mengirim balasan.');
            }
            setPosts((prev) =>
                prev.map((p) => (p.id === postId ? { ...p, replies: [...p.replies, payload.reply!] } : p)),
            );
            setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
        } catch (err) {
            setReplyError((prev) => ({
                ...prev,
                [postId]: err instanceof Error ? err.message : 'Gagal mengirim balasan.',
            }));
        } finally {
            setReplyBusyId(null);
        }
    };

    const filteredPosts =
        filterCategory === 'semua' ? posts : posts.filter((p) => p.category === filterCategory);

    return (
        <>
            <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
                <GroupedNavbar activeToolSlug="feedback" onOpenSearch={openSearch} />

                <main className="mx-auto max-w-[920px] px-6 py-12">
                    <div className="shrimp-fade-up mb-8">
                        <p
                            className="mb-3 inline-flex items-center gap-2 rounded-[4px] border px-2.5 py-1 text-[12px] font-medium"
                            style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: 'var(--bg-card)',
                                color: 'var(--text-secondary)',
                            }}
                        >
                            <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                            <span>100% Anonim · Nama samaran lucu otomatis &amp; tidak pernah sama</span>
                        </p>
                        <h1 className="font-serif text-[36px] leading-[1.08] tracking-[-0.02em] md:text-[48px]">
                            Papan Feedback &amp; Saran Publik
                        </h1>
                        <p className="mt-3 max-w-[38rem] text-[15px] leading-[24px]" style={{ color: 'var(--text-secondary)' }}>
                            Punya ide fitur baru, menemukan kendala, atau sekadar mau kasih masukan? Tulis langsung tanpa
                            login — saat terkirim kamu otomatis mendapat nama samaran acak yang unik, dan pengguna lain
                            bisa ikut membalas.
                        </p>
                    </div>

                    {/* Anonymous Composer Card */}
                    <form
                        onSubmit={(e) => void handleSubmitPost(e)}
                        className="mb-10 space-y-4 rounded-[16px] border p-6"
                        style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-hairline)',
                            boxShadow: 'var(--shadow-sm)',
                        }}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[14px] font-medium">Tulis feedback baru</span>
                            <div className="flex flex-wrap gap-1.5">
                                {(['saran', 'fitur', 'bug', 'lainnya'] as const).map((cat) => {
                                    const active = category === cat;
                                    return (
                                        <button
                                            key={cat}
                                            type="button"
                                            onClick={() => setCategory(cat)}
                                            className="h-8 rounded-[8px] border px-3 text-[12px] font-medium transition-colors"
                                            style={{
                                                borderColor: active ? 'var(--color-accent)' : 'var(--border-hairline)',
                                                backgroundColor: active ? 'var(--color-accent)' : 'var(--bg-page)',
                                                color: active ? 'var(--color-accent-fg)' : 'var(--text-secondary)',
                                            }}
                                        >
                                            {CATEGORY_META[cat].label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Hidden honeypot field */}
                        <input
                            type="text"
                            tabIndex={-1}
                            autoComplete="off"
                            value={honeypot}
                            onChange={(e) => setHoneypot(e.target.value)}
                            className="sr-only"
                            aria-hidden="true"
                        />

                        <textarea
                            rows={4}
                            value={message}
                            onChange={(e) => {
                                setMessage(e.target.value);
                                setSubmitError(null);
                            }}
                            maxLength={1000}
                            placeholder="Ceritakan saran, kendala, atau fitur yang ingin kamu lihat di ShrimpHub..."
                            className="w-full rounded-[10px] border p-3.5 text-[14px] leading-[22px] outline-none focus:border-[var(--color-accent)]"
                            style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: 'var(--bg-page)',
                                color: 'var(--text-primary)',
                            }}
                        />

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                                Identitasmu akan muncul sebagai nama acak lucu saat dikirim ({message.trim().length}/1000)
                            </span>
                            <button
                                type="submit"
                                disabled={submitting || message.trim().length < 4}
                                className="inline-flex h-10 items-center gap-2 rounded-[8px] px-5 text-[14px] font-medium transition-opacity disabled:opacity-40"
                                style={{
                                    backgroundColor: 'var(--color-accent)',
                                    color: 'var(--color-accent-fg)',
                                }}
                            >
                                <Send className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                <span>{submitting ? 'Mengirim...' : 'Kirim feedback'}</span>
                            </button>
                        </div>

                        {assignedAuthor && (
                            <div
                                role="status"
                                className="flex items-center gap-2 rounded-[8px] border px-3 py-2 text-[13px]"
                                style={{
                                    borderColor: 'var(--border-hairline)',
                                    backgroundColor: 'var(--bg-page)',
                                    color: 'var(--color-positive)',
                                }}
                            >
                                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                <span>
                                    Feedback terkirim sebagai <strong>{assignedAuthor}</strong>
                                </span>
                            </div>
                        )}

                        {submitError && (
                            <p
                                className="rounded-[8px] border px-3 py-2 text-[13px]"
                                style={{ borderColor: 'var(--color-negative)', color: 'var(--color-negative)' }}
                            >
                                {submitError}
                            </p>
                        )}
                    </form>

                    {/* Filter Tabs */}
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-1.5">
                            {(['semua', 'saran', 'fitur', 'bug', 'lainnya'] as const).map((tab) => {
                                const active = filterCategory === tab;
                                return (
                                    <button
                                        key={tab}
                                        type="button"
                                        onClick={() => setFilterCategory(tab)}
                                        className="h-8 rounded-[8px] border px-3 text-[12px] font-medium transition-colors"
                                        style={{
                                            borderColor: active ? 'var(--color-accent)' : 'var(--border-hairline)',
                                            backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                                            color: active ? 'var(--color-accent)' : 'var(--text-secondary)',
                                        }}
                                    >
                                        {tab === 'semua' ? 'Semua' : CATEGORY_META[tab].label}
                                    </button>
                                );
                            })}
                        </div>
                        <span className="font-mono text-[12px]" style={{ color: 'var(--text-muted)' }}>
                            {filteredPosts.length} kiriman
                        </span>
                    </div>

                    {/* Feedback List */}
                    {loading ? (
                        <div
                            className="rounded-[12px] border p-8 text-center text-[14px]"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
                        >
                            Memuat feedback...
                        </div>
                    ) : loadError ? (
                        <div
                            className="rounded-[12px] border p-6 text-[14px]"
                            style={{ borderColor: 'var(--color-negative)', backgroundColor: 'var(--bg-card)', color: 'var(--color-negative)' }}
                        >
                            {loadError}
                        </div>
                    ) : filteredPosts.length === 0 ? (
                        <div
                            className="rounded-[12px] border p-8 text-center text-[14px]"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
                        >
                            Belum ada feedback pada kategori ini. Jadilah yang pertama menulis di atas.
                        </div>
                    ) : (
                        <ul className="space-y-4">
                            {filteredPosts.map((post) => {
                                const isReplyOpen = openReplyPostId === post.id;
                                return (
                                    <li
                                        key={post.id}
                                        className="rounded-[14px] border p-5"
                                        style={{
                                            backgroundColor: 'var(--bg-card)',
                                            borderColor: 'var(--border-hairline)',
                                            boxShadow: 'var(--shadow-sm)',
                                        }}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5">
                                                <span
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border font-mono text-[11px] font-medium"
                                                    style={{
                                                        borderColor: 'var(--border-hairline)',
                                                        backgroundColor: 'var(--bg-page)',
                                                        color: 'var(--color-accent)',
                                                    }}
                                                >
                                                    {getInitials(post.author)}
                                                </span>
                                                <div>
                                                    <div className="text-[14px] font-medium">{post.author}</div>
                                                    <div className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                                        {formatDate(post.createdAt)}
                                                    </div>
                                                </div>
                                            </div>
                                            <span
                                                className="rounded-[4px] border px-2 py-0.5 font-mono text-[11px]"
                                                style={{
                                                    borderColor: 'var(--border-hairline)',
                                                    backgroundColor: 'var(--bg-page)',
                                                    color: 'var(--text-secondary)',
                                                }}
                                            >
                                                {CATEGORY_META[post.category].label}
                                            </span>
                                        </div>

                                        <p
                                            className="mt-3.5 text-[14px] leading-[22px] whitespace-pre-wrap"
                                            style={{ color: 'var(--text-primary)' }}
                                        >
                                            {post.message}
                                        </p>

                                        {/* Replies section */}
                                        {post.replies.length > 0 && (
                                            <ul
                                                className="mt-4 space-y-2.5 border-l-2 pl-4"
                                                style={{ borderColor: 'var(--border-hairline)' }}
                                            >
                                                {post.replies.map((reply) => (
                                                    <li
                                                        key={reply.id}
                                                        className="rounded-[10px] border p-3"
                                                        style={{
                                                            borderColor: reply.isAdmin
                                                                ? 'var(--color-accent)'
                                                                : 'var(--border-hairline)',
                                                            backgroundColor: 'var(--bg-page)',
                                                        }}
                                                    >
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-[13px] font-medium">{reply.author}</span>
                                                                {reply.isAdmin && (
                                                                    <span
                                                                        className="rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] font-medium"
                                                                        style={{
                                                                            backgroundColor: 'var(--color-accent)',
                                                                            color: 'var(--color-accent-fg)',
                                                                        }}
                                                                    >
                                                                        Admin
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                                                {formatDate(reply.createdAt)}
                                                            </span>
                                                        </div>
                                                        <p
                                                            className="mt-1.5 text-[13px] leading-[20px] whitespace-pre-wrap"
                                                            style={{ color: 'var(--text-secondary)' }}
                                                        >
                                                            {reply.message}
                                                        </p>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}

                                        <div className="mt-4 flex items-center justify-between">
                                            <button
                                                type="button"
                                                onClick={() => setOpenReplyPostId(isReplyOpen ? null : post.id)}
                                                className="inline-flex items-center gap-1.5 text-[12px] font-medium transition-colors hover:underline"
                                                style={{ color: 'var(--color-accent)' }}
                                            >
                                                <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                                <span>
                                                    {isReplyOpen
                                                        ? 'Tutup balasan'
                                                        : post.replies.length > 0
                                                          ? `Balas (${post.replies.length} balasan)`
                                                          : 'Tulis balasan'}
                                                </span>
                                            </button>
                                        </div>

                                        {isReplyOpen && (
                                            <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
                                                <div className="flex gap-2">
                                                    <input
                                                        type="text"
                                                        value={replyDrafts[post.id] ?? ''}
                                                        onChange={(e) =>
                                                            setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                                                        }
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                                e.preventDefault();
                                                                void handleSubmitReply(post.id);
                                                            }
                                                        }}
                                                        maxLength={600}
                                                        placeholder="Tulis balasan anonim (nama acak dibuat otomatis)..."
                                                        className="h-9 flex-1 rounded-[8px] border px-3 text-[13px] outline-none focus:border-[var(--color-accent)]"
                                                        style={{
                                                            borderColor: 'var(--border-hairline)',
                                                            backgroundColor: 'var(--bg-page)',
                                                        }}
                                                    />
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            replyBusyId === post.id ||
                                                            (replyDrafts[post.id] ?? '').trim().length < 2
                                                        }
                                                        onClick={() => void handleSubmitReply(post.id)}
                                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-3.5 text-[13px] font-medium disabled:opacity-40"
                                                        style={{
                                                            backgroundColor: 'var(--color-accent)',
                                                            color: 'var(--color-accent-fg)',
                                                        }}
                                                    >
                                                        <span>{replyBusyId === post.id ? '...' : 'Kirim'}</span>
                                                    </button>
                                                </div>
                                                {replyError[post.id] && (
                                                    <p className="text-[12px]" style={{ color: 'var(--color-negative)' }}>
                                                        {replyError[post.id]}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </main>
            </div>

            <CommandPalette dialogRef={searchDialogRef} />
        </>
    );
}
