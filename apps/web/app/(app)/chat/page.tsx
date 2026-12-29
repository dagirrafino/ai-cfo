'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { MessageList, type ChatMessage } from '@/components/chat/message-list';
import { MessageInput } from '@/components/chat/message-input';

const SUGGESTED_PROMPTS = [
  'What is my current runway?',
  'How much did I burn last month?',
  'Am I cash-flow positive?',
  'What were my top expenses this month?',
  "How's my MRR trend?",
];

const CONV_KEY = 'ai-cfo-conversation-id';

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [convId, setConvId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // ── Load existing conversation from localStorage on mount ────────────────
  useEffect(() => {
    const stored = localStorage.getItem(CONV_KEY);
    if (stored) {
      setConvId(stored);
      fetch(`/api/chat?conversation_id=${stored}`)
        .then((r) => r.json())
        .then((data) => {
          if (data.messages?.length > 0) {
            setMessages(
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              data.messages.map((m: any) => ({
                id: m.id,
                role: m.role as 'user' | 'assistant',
                content: m.content,
                citations: m.citations ?? [],
              })),
            );
          }
        })
        .catch(() => {
          // stale conversation — start fresh
          localStorage.removeItem(CONV_KEY);
          setConvId(null);
        });
    }
    setHydrated(true);
  }, []);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      setInput('');
      setLoading(true);

      // Optimistic user message
      const userMsg: ChatMessage = { role: 'user', content: trimmed };
      const pendingMsg: ChatMessage = { role: 'assistant', content: '', pending: true };
      setMessages((prev) => [...prev, userMsg, pendingMsg]);

      abortRef.current = new AbortController();

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: trimmed, conversation_id: convId }),
          signal: abortRef.current.signal,
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error ?? `Error ${res.status}`);
        }

        // Persist new conversation ID
        if (data.conversation_id && data.conversation_id !== convId) {
          setConvId(data.conversation_id);
          localStorage.setItem(CONV_KEY, data.conversation_id);
        }

        const assistantMsg: ChatMessage = {
          role: 'assistant',
          content: data.content,
          citations: data.citations ?? [],
          tool_calls: data.tool_calls ?? [],
        };

        setMessages((prev) => [...prev.slice(0, -1), assistantMsg]);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          setMessages((prev) => prev.slice(0, -1)); // remove pending
          return;
        }
        const msg = err instanceof Error ? err.message : 'Something went wrong.';
        const errMsg: ChatMessage = {
          role: 'assistant',
          content: `⚠️ ${msg}`,
        };
        setMessages((prev) => [...prev.slice(0, -1), errMsg]);
      } finally {
        setLoading(false);
      }
    },
    [loading, convId],
  );

  const isEmpty = messages.length === 0;

  if (!hydrated) return null; // avoid SSR mismatch from localStorage

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col pb-4 md:pb-0">
      {/* Header */}
      <div className="shrink-0 border-b px-1 pb-3 pt-1">
        <h1 className="text-xl font-semibold">Ask Your CFO</h1>
        <p className="text-xs text-muted-foreground">
          All numbers come from your actual data — never invented.
        </p>
      </div>

      {/* Message area */}
      <div className="min-h-0 flex-1 overflow-y-auto px-1">
        {isEmpty ? (
          <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
            <div className="rounded-full border bg-muted p-4">
              <MessageSquare className="h-8 w-8 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium">What do you want to know?</p>
              <p className="mt-1 text-sm text-muted-foreground">
                I&apos;ll pull the numbers directly from your transactions.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => send(p)}
                  disabled={loading}
                  className="rounded-full border px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-foreground hover:text-foreground disabled:opacity-50"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <MessageList messages={messages} />
        )}
      </div>

      {/* Input */}
      <div className="shrink-0 pt-2">
        <MessageInput
          value={input}
          onChange={setInput}
          onSend={() => send(input)}
          disabled={loading}
          placeholder={loading ? 'Thinking…' : 'Ask your CFO…'}
        />
        <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
          Numbers are verified against your transaction data · Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}
