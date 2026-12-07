'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useRef } from 'react';
import CommandPalette from './CommandPalette';
import GroupedNavbar from './GroupedNavbar';
import ImageWorkspace from './workspaces/ImageWorkspace';
import SocialWorkspace from './workspaces/SocialWorkspace';
import UtilitiesWorkspace from './workspaces/UtilitiesWorkspace';
import { findToolBySlug } from '../data/tools';

const PdfWorkspace = dynamic(() => import('./workspaces/PdfWorkspace'), { ssr: false });
const ScanWorkspace = dynamic(() => import('./workspaces/ScanWorkspace'), { ssr: false });

interface ToolClientProps {
    slug: string;
}

export default function ToolClient({ slug }: ToolClientProps) {
    const searchDialogRef = useRef<HTMLDialogElement>(null);
    const found = findToolBySlug(slug);

    const openSearch = () => {
        searchDialogRef.current?.showModal();
    };

    if (!found) {
        return (
            <div data-surface="workspace" className="min-h-screen" style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
                <GroupedNavbar onOpenSearch={openSearch} />
                <main className="mx-auto max-w-[1280px] px-6 py-20">
                    <h1 className="text-[28px] font-medium">Alat tidak ditemukan</h1>
                    <p className="mt-2 text-[14px]" style={{ color: 'var(--text-secondary)' }}>
                        Alat dengan slug <code className="font-mono">{slug}</code> belum terdaftar.
                    </p>
                    <Link href="/" className="mt-6 inline-flex items-center gap-2 text-[14px] font-medium" style={{ color: 'var(--color-accent)' }}>
                        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>Kembali ke beranda</span>
                    </Link>
                </main>
                <CommandPalette dialogRef={searchDialogRef} />
            </div>
        );
    }

    const { group, tool } = found;

    return (
        <>
            <div data-surface="workspace" className="min-h-screen" style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
                <GroupedNavbar activeGroupId={group.id} activeToolSlug={tool.slug} onOpenSearch={openSearch} />

                <main className="mx-auto max-w-[1280px] px-6 py-8">
                    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--text-muted)' }}>
                                <Link href="/" className="hover:underline">
                                    ShrimpHub
                                </Link>
                                <span aria-hidden="true">/</span>
                                <span>{group.label}</span>
                            </div>
                            <h1 className="mt-1 text-[28px] font-medium leading-[1.15]">{tool.name}</h1>
                            <p className="mt-1 text-[14px]" style={{ color: 'var(--text-secondary)' }}>
                                {tool.summary}
                            </p>
                        </div>

                        <span
                            className="rounded-[4px] border px-2.5 py-1 font-mono text-[12px]"
                            style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: 'var(--bg-card)',
                                color: 'var(--text-secondary)',
                            }}
                        >
                            Engine: {tool.engine}
                        </span>
                    </div>

                    {group.id === 'dokumen' &&
                        (tool.slug === 'scan-dokumen' ? (
                            <ScanWorkspace key={tool.slug} tool={tool} />
                        ) : (
                            <PdfWorkspace key={tool.slug} tool={tool} />
                        ))}
                    {group.id === 'gambar' && <ImageWorkspace key={tool.slug} tool={tool} />}
                    {group.id === 'utilitas' && <UtilitiesWorkspace key={tool.slug} tool={tool} />}
                    {(group.id === 'transkrip' || group.id === 'downloader') && (
                        <SocialWorkspace key={tool.slug} tool={tool} groupId={group.id} />
                    )}
                </main>
            </div>

            <CommandPalette dialogRef={searchDialogRef} />
        </>
    );
}
