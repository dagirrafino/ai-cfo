'use client';

import { MessageCircleQuestion } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import { PAGES } from './navigation';

/** Ctrl K: go to a page, find transactions or ask a question. */
export function CommandMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (open) setText('');
  }, [open]);
  useEffect(() => setIndex(0), [text]);

  const query = text.trim();
  const Transactions = PAGES[2].icon;
  const items = [
    ...PAGES.filter((p) => p.name.toLowerCase().includes(query.toLowerCase())).map((p) => ({
      label: p.name,
      href: p.href as string,
      icon: p.icon,
    })),
    ...(query
      ? [
          {
            label: `Ask “${query}”`,
            href: `/ask?q=${encodeURIComponent(query)}`,
            icon: MessageCircleQuestion,
          },
          {
            label: `Find transactions with “${query}”`,
            href: `/transactions?q=${encodeURIComponent(query)}`,
            icon: Transactions,
          },
        ]
      : []),
  ];
  const go = (href: string | undefined) => {
    if (!href) return;
    onClose();
    router.push(href);
  };

  return (
    <Dialog open={open} onClose={onClose} title="Search or ask">
      <Input
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="A page, a company or a question"
        aria-label="Search or ask"
        role="combobox"
        aria-expanded="true"
        aria-controls="commands"
        aria-activedescendant={`command-${index}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter') go(items[index]?.href);
          const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          setIndex((i) => (i + step + items.length) % items.length);
        }}
      />
      <ul
        id="commands"
        role="listbox"
        aria-label="Results"
        className="-mx-2 mt-3 max-h-80 overflow-y-auto"
      >
        {items.map(({ label, href, icon: Icon }, i) => (
          <li
            key={href}
            id={`command-${i}`}
            role="option"
            aria-selected={i === index}
            onClick={() => go(href)}
            onPointerMove={() => setIndex(i)}
            className={cn(
              'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm',
              i === index && 'bg-muted',
            )}
          >
            <Icon className="text-muted-foreground size-[18px] shrink-0" />
            <span className="min-w-0 truncate">{label}</span>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
