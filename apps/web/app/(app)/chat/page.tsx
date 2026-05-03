import type { Metadata } from 'next';
import { EmptyState } from '@/components/shared/empty-state';
import { MessageSquare } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Chat',
};

export default function ChatPage() {
  return (
    <EmptyState
      icon={<MessageSquare className="h-8 w-8" />}
      title="Ask Your CFO — coming in Phase 2"
      description="Once the AI service is wired and the tool catalog is populated, you can ask questions in natural language with verified numbers."
    />
  );
}
