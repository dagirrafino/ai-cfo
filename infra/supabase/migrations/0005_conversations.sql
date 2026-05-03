-- =============================================================
-- 0005_conversations.sql
-- Conversations + messages for the AI Chat (Ask Your CFO).
-- =============================================================

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  title text,
  started_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  archived boolean not null default false
);

create index idx_conversations_workspace
  on public.conversations(workspace_id, last_message_at desc)
  where archived = false;

create index idx_conversations_user on public.conversations(user_id, last_message_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system', 'tool')),
  content text not null,
  tool_calls jsonb,
  citations jsonb,
  metadata jsonb not null default '{}'::jsonb,
  tokens_used int,
  model text,
  created_at timestamptz not null default now()
);

create index idx_messages_conversation on public.messages(conversation_id, created_at);

-- Bump last_message_at on the parent conversation when a message lands
create or replace function public.bump_conversation_last_message_at()
returns trigger
language plpgsql
as $$
begin
  update public.conversations
    set last_message_at = new.created_at
    where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_bump_conversation
  after insert on public.messages
  for each row execute function public.bump_conversation_last_message_at();
