/**
 * POST /api/chat
 *
 * 1. Auth + workspace guard
 * 2. Get-or-create conversation record in Supabase
 * 3. Persist the user message
 * 4. Load recent history (last 20 messages)
 * 5. Call the AI service  POST /internal/ai/chat
 * 6. Persist the assistant response
 * 7. Return the response to the browser
 *
 * If the AI service is unavailable the user gets a clear 503.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getUserWorkspace } from '@/lib/actions/workspace';
import { serverEnv } from '@/lib/env';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface ChatBody {
  message: string;
  conversation_id?: string;
}

interface MessageRow {
  id: string;
  role: string;
  content: string;
  citations: unknown;
  created_at: string;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const workspace = await getUserWorkspace();
  if (!workspace) {
    return NextResponse.json({ error: 'No workspace found' }, { status: 400 });
  }

  const body = (await request.json()) as ChatBody;
  const { message, conversation_id } = body;

  if (!message?.trim()) {
    return NextResponse.json({ error: 'message is required' }, { status: 400 });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;

  // ── Get or create conversation ───────────────────────────────────────────
  let convId = conversation_id;

  if (!convId) {
    const { data: newConv } = await db
      .from('conversations')
      .insert({
        workspace_id: workspace.id,
        user_id: user.id,
        title: message.slice(0, 80),
      })
      .select('id')
      .single();
    convId = newConv?.id;
  }

  if (!convId) {
    return NextResponse.json({ error: 'Failed to create conversation' }, { status: 500 });
  }

  // ── Persist user message ─────────────────────────────────────────────────
  await db.from('messages').insert({
    conversation_id: convId,
    role: 'user',
    content: message,
  });

  // ── Load recent history for context ─────────────────────────────────────
  const { data: historyRows } = await db
    .from('messages')
    .select('id, role, content, citations, created_at')
    .eq('conversation_id', convId)
    .order('created_at', { ascending: true })
    .limit(20);

  const history = (historyRows as MessageRow[] ?? [])
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    // Exclude the message we just inserted (last row) — the AI service
    // receives it as the top-level `message` field, not in history
    .slice(0, -1)
    .map((m) => ({ role: m.role, content: m.content }));

  // ── Call AI service ──────────────────────────────────────────────────────
  const aiUrl = serverEnv.AI_SERVICE_URL;
  const apiKey = serverEnv.INTERNAL_API_KEY;

  let aiResponse: Response;
  try {
    aiResponse = await fetch(`${aiUrl}/internal/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'X-Internal-Key': apiKey } : {}),
      },
      body: JSON.stringify({
        workspace_id: workspace.id,
        user_id: user.id,
        message,
        history,
        workspace: {
          name: workspace.name,
          vertical: workspace.vertical,
          currency: workspace.base_currency ?? 'USD',
        },
      }),
      signal: AbortSignal.timeout(55_000),
    });
  } catch {
    // AI service unreachable
    return NextResponse.json(
      {
        error:
          'AI service is not running. Start it with: cd services/ai && uvicorn app.main:app --port 8002',
      },
      { status: 503 },
    );
  }

  if (!aiResponse.ok) {
    const detail = await aiResponse.text().catch(() => 'unknown error');
    return NextResponse.json(
      { error: `AI service returned ${aiResponse.status}: ${detail}` },
      { status: 502 },
    );
  }

  const result = (await aiResponse.json()) as {
    content: string;
    citations: unknown[];
    tool_calls: string[];
    verification_ok: boolean;
    issues: string[];
    error: string | null;
  };

  // ── Persist assistant response ───────────────────────────────────────────
  await db.from('messages').insert({
    conversation_id: convId,
    role: 'assistant',
    content: result.content,
    citations: result.citations ?? [],
    metadata: {
      tool_calls: result.tool_calls,
      verification_ok: result.verification_ok,
      issues: result.issues,
    },
  });

  return NextResponse.json({
    content: result.content,
    citations: result.citations ?? [],
    tool_calls: result.tool_calls ?? [],
    verification_ok: result.verification_ok,
    conversation_id: convId,
  });
}

// ── GET /api/chat?conversation_id=xxx ── load history ────────────────────────
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const convId = request.nextUrl.searchParams.get('conversation_id');
  if (!convId) return NextResponse.json({ messages: [] });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (supabase as any)
    .from('messages')
    .select('id, role, content, citations, created_at')
    .eq('conversation_id', convId)
    .order('created_at', { ascending: true })
    .limit(50);

  return NextResponse.json({ messages: data ?? [], conversation_id: convId });
}
