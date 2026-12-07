'use client';

import Link from 'next/link';
import {
    ArrowRight,
    ChevronDown,
    FileText,
    Film,
    Image as ImageIcon,
    Menu,
    Search,
    Video,
    Wand2,
    Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TOOL_GROUPS, type ToolGroup, type ToolGroupId } from '../data/tools';

interface GroupedNavbarProps {
    activeGroupId?: string;
    activeToolSlug?: string;
    onOpenSearch?: () => void;
}

const GROUP_ICONS: Record<ToolGroupId, typeof FileText> = {
    dokumen: FileText,
    transkrip: Video,
    downloader: Film,
    gambar: ImageIcon,
    utilitas: Wrench,
};

function groupToolsBySubGroup(group: ToolGroup): Array<{ title: string; items: ToolGroup['tools'] }> {
    const hasSubGroups = group.tools.some((t) => Boolean(t.subGroup));
    if (!hasSubGroups) {
        return [{ title: group.headline, items: group.tools }];
    }

    const buckets = new Map<string, ToolGroup['tools']>();
    for (const tool of group.tools) {
        const key = tool.subGroup ?? 'Lainnya';
        const list = buckets.get(key) ?? [];
        list.push(tool);
        buckets.set(key, list);
    }

    return Array.from(buckets.entries()).map(([title, items]) => ({ title, items }));
}

export default function GroupedNavbar({ activeGroupId, activeToolSlug, onOpenSearch }: GroupedNavbarProps) {
    const [openGroupId, setOpenGroupId] = useState<ToolGroupId | null>(null);
    const [mobileOpen, setMobileOpen] = useState(false);
    const headerRef = useRef<HTMLElement>(null);

    const openGroup = TOOL_GROUPS.find((g) => g.id === openGroupId) ?? null;

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setOpenGroupId(null);
                setMobileOpen(false);
                onOpenSearch?.();
            } else if (event.key === 'Escape') {
                setOpenGroupId(null);
                setMobileOpen(false);
            }
        };

        const handlePointerDown = (event: PointerEvent) => {
            if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
                setOpenGroupId(null);
                setMobileOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('pointerdown', handlePointerDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('pointerdown', handlePointerDown);
        };
    }, [onOpenSearch]);

    const toggleGroup = (id: ToolGroupId) => {
        setOpenGroupId((prev) => (prev === id ? null : id));
    };

    return (
        <header
            ref={headerRef}
            onMouseLeave={() => setOpenGroupId(null)}
            className="sticky top-0 z-40 h-14 border-b"
            style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-hairline)',
            }}
        >
            <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-4 px-6">
                <div className="flex items-center gap-6">
                    <Link
                        href="/"
                        onClick={() => setOpenGroupId(null)}
                        className="flex items-center gap-2 text-[17px] font-semibold tracking-tight"
                        style={{ color: 'var(--text-primary)' }}
                    >
                        <img
                            src="/logo-shrimp.svg"
                            alt=""
                            width={28}
                            height={28}
                            className="h-7 w-7 shrink-0"
                            aria-hidden="true"
                        />
                        <span>ShrimpHub</span>
                    </Link>

                    <nav aria-label="Navigasi grup alat" className="hidden md:block">
                        <ul className="flex items-center gap-1">
                            {TOOL_GROUPS.map((group) => {
                                const isOpen = openGroupId === group.id;
                                const isActive =
                                    activeGroupId === group.id &&
                                    !(group.id === 'dokumen' && activeToolSlug === 'scan-dokumen');
                                return (
                                    <li key={group.id} className="contents">
                                        <button
                                            type="button"
                                            aria-expanded={isOpen}
                                            onMouseEnter={() => setOpenGroupId(group.id)}
                                            onClick={() => toggleGroup(group.id)}
                                            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 text-[14px] font-medium transition-colors lg:px-3"
                                            style={{
                                                color:
                                                    isOpen || isActive
                                                        ? 'var(--color-accent)'
                                                        : 'var(--text-primary)',
                                                backgroundColor: isOpen ? 'var(--bg-raised)' : 'transparent',
                                            }}
                                        >
                                            <span>{group.label}</span>
                                            <ChevronDown
                                                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                                                    isOpen ? 'rotate-180' : ''
                                                }`}
                                                strokeWidth={1.5}
                                                aria-hidden="true"
                                            />
                                        </button>
                                        {group.id === 'dokumen' && (
                                            <Link
                                                href="/tools/scan-dokumen"
                                                onMouseEnter={() => setOpenGroupId(null)}
                                                onClick={() => setOpenGroupId(null)}
                                                className="inline-flex h-9 items-center whitespace-nowrap rounded-[8px] px-2.5 text-[14px] font-medium transition-colors hover:bg-[var(--bg-raised)] lg:px-3"
                                                style={{
                                                    color:
                                                        activeToolSlug === 'scan-dokumen'
                                                            ? 'var(--color-accent)'
                                                            : 'var(--text-primary)',
                                                }}
                                            >
                                                Scan dokumen
                                            </Link>
                                        )}
                                    </li>
                                );
                            })}
                            <li>
                                <Link
                                    href="/feedback"
                                    onMouseEnter={() => setOpenGroupId(null)}
                                    onClick={() => setOpenGroupId(null)}
                                    className="inline-flex h-9 items-center whitespace-nowrap rounded-[8px] px-2.5 text-[14px] font-medium transition-colors hover:bg-[var(--bg-raised)] lg:px-3"
                                    style={{
                                        color:
                                            activeToolSlug === 'feedback'
                                                ? 'var(--color-accent)'
                                                : 'var(--text-primary)',
                                    }}
                                >
                                    Feedback
                                </Link>
                            </li>
                        </ul>
                    </nav>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            setOpenGroupId(null);
                            onOpenSearch?.();
                        }}
                        className="inline-flex h-9 items-center gap-2 rounded-[8px] border px-3 text-[13px] transition-colors hover:bg-[var(--bg-raised)]"
                        style={{
                            borderColor: 'var(--border-hairline)',
                            backgroundColor: 'var(--bg-page)',
                            color: 'var(--text-secondary)',
                        }}
                    >
                        <Search className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span className="hidden lg:inline">Cari alat</span>
                        <kbd
                            className="hidden rounded-[4px] px-1.5 py-0.5 font-mono text-[11px] lg:inline"
                            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
                        >
                            Ctrl+K
                        </kbd>
                    </button>

                    <button
                        type="button"
                        aria-expanded={mobileOpen}
                        onClick={() => setMobileOpen((prev) => !prev)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-2.5 text-[13px] md:hidden"
                        style={{
                            borderColor: 'var(--border-hairline)',
                            backgroundColor: 'var(--bg-page)',
                            color: 'var(--text-primary)',
                        }}
                    >
                        <Menu className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>Menu</span>
                    </button>
                </div>
            </div>

            {/* LottieFiles-style full-width mega menu anchored directly below header */}
            {openGroup && (
                <div
                    className="hidden border-b md:block"
                    style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-hairline)',
                        boxShadow: 'var(--shadow-float)',
                    }}
                >
                    <div className="mx-auto max-w-[1280px] px-6 py-7">
                        <div className="mb-5 flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-hairline)' }}>
                            <div>
                                <div className="text-[14px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                    {openGroup.headline}
                                </div>
                                <div className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
                                    {openGroup.description}
                                </div>
                            </div>

                            <Link
                                href={`/tools/${openGroup.tools[0].slug}`}
                                onClick={() => setOpenGroupId(null)}
                                className="inline-flex items-center gap-1.5 text-[13px] font-medium"
                                style={{ color: 'var(--color-accent)' }}
                            >
                                <span>Buka {openGroup.label}</span>
                                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                            </Link>
                        </div>

                        {(() => {
                            const columns = groupToolsBySubGroup(openGroup);
                            const GroupIcon = GROUP_ICONS[openGroup.id] ?? Wand2;

                            if (columns.length === 1) {
                                return (
                                    <div className="grid grid-cols-2 gap-x-8 gap-y-2 lg:grid-cols-3">
                                        {columns[0].items.map((tool) => (
                                            <Link
                                                key={tool.slug}
                                                href={`/tools/${tool.slug}`}
                                                onClick={() => setOpenGroupId(null)}
                                                className="group flex items-start gap-3 rounded-[8px] p-2.5 transition-colors hover:bg-[var(--bg-raised)]"
                                            >
                                                <GroupIcon
                                                    className="mt-0.5 h-4 w-4 shrink-0"
                                                    style={{ color: 'var(--text-muted)' }}
                                                    strokeWidth={1.5}
                                                    aria-hidden="true"
                                                />
                                                <div>
                                                    <div
                                                        className="text-[14px] font-medium"
                                                        style={{ color: 'var(--text-primary)' }}
                                                    >
                                                        {tool.name}
                                                    </div>
                                                    <div
                                                        className="mt-0.5 text-[12px] leading-[18px]"
                                                        style={{ color: 'var(--text-muted)' }}
                                                    >
                                                        {tool.summary}
                                                    </div>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                );
                            }

                            return (
                                <div className="grid grid-cols-2 gap-8 lg:grid-cols-5">
                                    {columns.map((col) => (
                                        <div key={col.title}>
                                            <div
                                                className="mb-2.5 px-2 text-[12px] font-medium"
                                                style={{ color: 'var(--text-muted)' }}
                                            >
                                                {col.title}
                                            </div>
                                            <ul className="space-y-1">
                                                {col.items.map((tool) => (
                                                    <li key={tool.slug}>
                                                        <Link
                                                            href={`/tools/${tool.slug}`}
                                                            onClick={() => setOpenGroupId(null)}
                                                            className="flex items-start gap-2.5 rounded-[8px] p-2 transition-colors hover:bg-[var(--bg-raised)]"
                                                        >
                                                            <GroupIcon
                                                                className="mt-0.5 h-4 w-4 shrink-0"
                                                                style={{ color: 'var(--text-muted)' }}
                                                                strokeWidth={1.5}
                                                                aria-hidden="true"
                                                            />
                                                            <div>
                                                                <div
                                                                    className="text-[13px] font-medium leading-[18px]"
                                                                    style={{ color: 'var(--text-primary)' }}
                                                                >
                                                                    {tool.name}
                                                                </div>
                                                                <div
                                                                    className="mt-0.5 text-[12px] leading-[16px]"
                                                                    style={{ color: 'var(--text-muted)' }}
                                                                >
                                                                    {tool.summary}
                                                                </div>
                                                            </div>
                                                        </Link>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    ))}
                                </div>
                            );
                        })()}
                    </div>
                </div>
            )}

            {/* Mobile drawer */}
            {mobileOpen && (
                <div
                    className="max-h-[calc(100dvh-3.5rem)] overflow-auto border-b p-4 md:hidden"
                    style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-hairline)',
                        boxShadow: 'var(--shadow-float)',
                    }}
                >
                    {TOOL_GROUPS.map((group) => (
                        <div key={group.id} className="mb-4 last:mb-0">
                            <div className="px-2 py-1 text-[12px] font-medium" style={{ color: 'var(--text-muted)' }}>
                                {group.label}
                            </div>
                            <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                                {group.tools.map((tool) => (
                                    <li key={tool.slug}>
                                        <Link
                                            href={`/tools/${tool.slug}`}
                                            onClick={() => setMobileOpen(false)}
                                            className="block rounded-[8px] px-2 py-1.5 text-[14px]"
                                            style={{ color: 'var(--text-primary)' }}
                                        >
                                            {tool.name}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                    <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
                        <Link
                            href="/feedback"
                            onClick={() => setMobileOpen(false)}
                            className="block rounded-[8px] px-2 py-2 text-[14px] font-medium"
                            style={{ color: 'var(--color-accent)' }}
                        >
                            Feedback &amp; Saran Publik
                        </Link>
                    </div>
                </div>
            )}
        </header>
    );
}
