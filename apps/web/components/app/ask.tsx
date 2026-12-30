'use client';

import { ArrowUp, Square } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/layout';
import { type Answer, answer, STARTERS } from '@/lib/assistant/answer';
import { askModel, ModelError } from '@/lib/assistant/model';
import type { ChatMessage } from '@/lib/finance/types';
import { loadApiKey } from '@/lib/store/database';
import { newId } from '@/lib/utils';
import { RichText } from './rich-text';
import { useWorkspace } from './workspace';

const KEEP = 100;

export function Ask() {
  const { workspace, ledger, currency, change } = useWorkspace();
  const router = useRouter();
  const linked = useSearchParams().get('q');
  const [text, setText] = useState('');
  const [key, setKey] = useState<string | null | undefined>(undefined);
  const [waiting, setWaiting] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const { chat } = workspace;

  useEffect(() => {
    loadApiKey().then(
      (k) => setKey(k ?? null),
      () => setKey(null),
    );
    return () => request.current?.abort();
  }, []);

  const ask = useCallback(
    async (question: string) => {
      if (request.current) return;
      const controller = new AbortController();
      request.current = controller;
      setText('');
      setWaiting(question);
      let reply: Answer;
      try {
        reply =
          key && ledger.range
            ? await askModel({
                key,
                question,
                history: chat,
                ledger,
                company: workspace.company.name,
                currency,
                signal: controller.signal,
              })
            : answer(question, ledger, currency);
      } catch (error) {
        if (controller.signal.aborted) {
          request.current = null;
          setWaiting(null);
          return;
        }
        // The built-in answers still work when the language model does not.
        const local = answer(question, ledger, currency);
        const reason =
          error instanceof ModelError ? error.message : 'The language model could not answer.';
        reply = {
          ...local,
          notes: [`${reason} This is the built-in answer.`, ...(local.notes ?? [])],
        };
      }
      const messages: ChatMessage[] = [
        { id: newId(), role: 'user', text: question },
        { id: newId(), role: 'assistant', ...reply },
      ];
      await change((w) => ({ ...w, chat: [...w.chat, ...messages].slice(-KEEP) }));
      request.current = null;
      setWaiting(null);
    },
    [key, chat, ledger, currency, workspace.company.name, change],
  );

  // A question from another page arrives in the address, and is asked once.
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!linked || key === undefined || asked.current === linked) return;
    asked.current = linked;
    router.replace('/ask', { scroll: false });
    void ask(linked);
  }, [linked, key, ask, router]);
  useEffect(() => {
    if (!linked) asked.current = null;
  }, [linked]);

  useEffect(() => {
    if (chat.length || waiting) end.current?.scrollIntoView({ block: 'end' });
  }, [chat.length, waiting]);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-12.5rem)] max-w-3xl flex-col lg:min-h-[calc(100dvh-6.5rem)]">
      <PageHeader
        title="Ask"
        description="Every figure is worked out from your own transactions, and you can open the ones behind it."
      >
        {chat.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void change((w) => ({ ...w, chat: [] }))}
          >
            Clear
          </Button>
        )}
      </PageHeader>

      <div className="flex-1 space-y-6" aria-live="polite">
        {chat.length === 0 && !waiting && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {STARTERS.map((q) => (
              <li key={q}>
                <button
                  type="button"
                  onClick={() => void ask(q)}
                  className="bg-card hover:border-primary/50 h-full w-full rounded-xl border px-4 py-3.5 text-left text-[15px]"
                >
                  {q}
                </button>
              </li>
            ))}
          </ul>
        )}
        {chat.map((m, i) =>
          m.role === 'user' ? (
            <Question key={m.id}>{m.text}</Question>
          ) : (
            <Reply
              key={m.id}
              message={m}
              onAsk={i === chat.length - 1 && !waiting ? (q) => void ask(q) : undefined}
            />
          ),
        )}
        {waiting && (
          <>
            <Question>{waiting}</Question>
            <p className="text-muted-foreground animate-pulse text-[15px]">
              Looking at your numbers
            </p>
          </>
        )}
      </div>

      <div
        ref={end}
        className="bg-background sticky bottom-16 -mx-1 mt-6 px-1 pb-3 pt-2 lg:bottom-0 lg:pb-5"
      >
        <form
          className="bg-card focus-within:border-primary flex items-end gap-2 rounded-2xl border p-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) void ask(text.trim());
          }}
        >
          <textarea
            value={text}
            rows={1}
            maxLength={1000}
            aria-label="Your question"
            placeholder="Ask about your money"
            className="placeholder:text-muted-foreground max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2.5 py-2 text-[15px] [field-sizing:content] focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          {waiting ? (
            <Button
              size="icon"
              variant="outline"
              aria-label="Stop"
              onClick={() => request.current?.abort()}
            >
              <Square />
            </Button>
          ) : (
            <Button type="submit" size="icon" aria-label="Ask" disabled={!text.trim()}>
              <ArrowUp />
            </Button>
          )}
        </form>
        <p className="text-muted-foreground mt-2 text-center text-[12px]">
          {key ? (
            'Answered by a language model. Each figure is checked against your data first.'
          ) : (
            <>
              Answered on this device with fixed rules.{' '}
              <Link href="/settings#model" className="underline underline-offset-2">
                Connect a language model
              </Link>{' '}
              for free-form questions.
            </>
          )}
        </p>
      </div>
    </div>
  );
}

const Question = ({ children }: { children: React.ReactNode }) => (
  <p className="bg-primary text-primary-foreground ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md px-4 py-2.5 text-[15px]">
    {children}
  </p>
);

export function Reply({
  message: m,
  onAsk,
}: {
  message: Answer;
  onAsk?: (question: string) => void;
}) {
  return (
    <div className="max-w-[95%] text-[15px] leading-relaxed">
      <RichText text={m.text} />
      {!!m.notes?.length && (
        <p className="text-muted-foreground mt-2 text-[13px] leading-normal">{m.notes.join(' ')}</p>
      )}
      {!!m.sources?.length && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Sources">
          {m.sources.map((s) => (
            <li key={s.href + s.label}>
              <Link
                href={s.href}
                className="bg-card hover:border-primary/50 inline-flex min-h-8 items-center rounded-lg border px-3 py-1 text-[13px] font-medium leading-tight"
              >
                {s.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {onAsk && !!m.suggestions?.length && (
        <ul className="mt-4 flex flex-col items-start gap-1">
          {m.suggestions.map((q) => (
            <li key={q}>
              <button
                type="button"
                onClick={() => onAsk(q)}
                className="text-primary py-1 text-left text-sm font-medium underline-offset-4 hover:underline"
              >
                {q}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
