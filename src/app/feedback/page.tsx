import type { Metadata } from 'next';
import FeedbackClient from '@/components/FeedbackClient';

export const metadata: Metadata = {
  title: 'Feedback & Saran — ShrimpHub',
  description:
    'Kirim saran, request fitur, atau lapor bug untuk ShrimpHub secara anonim dengan nama samaran unik.',
};

export default function FeedbackPage() {
  return <FeedbackClient />;
}
