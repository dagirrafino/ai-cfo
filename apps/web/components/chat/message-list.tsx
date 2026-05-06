'use client';

import { useEffect, useRef } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export interface Citation {
  tool_name: string;
  metric: string;
  value: string | number | null;
  currency?: string;
  computed_at?: string;
  source_count?: number;
  assumptions?: string[];
}

export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
  tool_calls?: string[];
  pending?: boolean;
}

function ToolBadge({ name }: { name: string }) {
  const labels: Record<string, string> = {
    get_runway: '⏱ Runway',
    get_cash_balance: '💰 Cash',
    get_burn_rate: '🔥 Burn',
    get_mrr: '📈 MRR',
    search_transactions: '🔍 Transactions',
  };
  return (
    <Badge variant="secondary" className="text-[10px] font-mono">
      {labels[name] ?? name}
    </Badge>
  );
}

function CitationPill({ citation }: { citation: Citation }) {
  const valueStr =
    citation.value !== null && citation.value !== undefined
      ? String(citation.value)
      : '—';

  return (
    <div className="group relative inline-block">
      <span className="cursor-help rounded border border-dashed border-muted-foreground/40 px-1 py-0.5 text-[11px] text-muted-foreground hover:bg-muted transition-colors">
        {citation.metric}: {valueStr}
      </span>
      {citation.assumptions && citation.assumptions.length > 0 && (
        <div className="absolute bottom-full left-0 z-10 mb-1 hidden w-56 rounded border bg-popover p-2 text-[11px] text-popover-foreground shadow-md group-hover:block">
          {citation.assumptions.map((a, i) => (
            <p key={i} className="mb-0.5 last:mb-0">{a}</p>
          ))}
          {citation.source_count !== undefined && citation.source_count > 0 && (
            <p className="mt-1 text-muted-foreground">
              Based on {citation.source_count} transaction{citation.source_count !== 1 ? 's' : ''}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ThinkingDots() {
  return (
    <div className="flex items-center gap-1 px-1 py-0.5">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 animate-bounce"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </div>
  );
}

export function MessageList({ messages }: { messages: ChatMessage[] }) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (messages.length === 0) return null;

  return (
    <div className="flex flex-col gap-4 py-4">
      {messages.map((msg, idx) => (
        <div
          key={msg.id ?? idx}
          className={cn(
            'flex w-full',
            msg.role === 'user' ? 'justify-end' : 'justify-start',
          )}
        >
          <div
            className={cn(
              'max-w-[80%] rounded-xl px-4 py-3 text-sm',
              msg.role === 'user'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-foreground',
            )}
          >
            {msg.pending ? (
              <ThinkingDots />
            ) : (
              <>
                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>

                {/* Tool call badges */}
                {msg.tool_calls && msg.tool_calls.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {msg.tool_calls.map((t, i) => (
                      <ToolBadge key={i} name={t} />
                    ))}
                  </div>
                )}

                {/* Citations */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.citations.map((c, i) => (
                      <CitationPill key={i} citation={c} />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
