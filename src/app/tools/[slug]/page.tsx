import type { Metadata } from 'next';
import ToolClient from '@/components/ToolClient';
import { findToolBySlug } from '@/data/tools';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const found = findToolBySlug(slug);
  if (!found) {
    return {
      title: 'Alat tidak ditemukan — ShrimpHub',
    };
  }
  return {
    title: `${found.tool.name} — ShrimpHub`,
    description: found.tool.summary,
  };
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ToolClient slug={slug} />;
}
