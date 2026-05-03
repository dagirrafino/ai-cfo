export type MessageRole = 'user' | 'assistant' | 'system' | 'tool';

export interface Citation {
  toolName: string;
  toolUseId: string;
  numericValue: number | string;
  sourceTransactionIds: string[];
  label: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  citations: Citation[];
  toolCalls?: unknown;
  tokensUsed?: number;
  model?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  workspaceId: string;
  userId: string;
  title: string | null;
  startedAt: string;
  lastMessageAt: string;
  archived: boolean;
}
