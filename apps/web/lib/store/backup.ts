import { z } from 'zod';
import { CATEGORY_IDS } from '../finance/categories';
import { isValidDay } from '../finance/dates';
import { CURRENCIES } from '../finance/money';
import type { Workspace } from '../finance/types';

const id = z.string().min(1).max(100);
const text = z.string().max(2_000);
const day = z.string().refine(isValidDay, 'not a valid date');
const cents = z.number().int().refine(Number.isSafeInteger);
const category = z.enum(CATEGORY_IDS);
/** Links are shown in the app, so only paths inside it are allowed. */
const link = z.object({
  label: text,
  href: z
    .string()
    .regex(/^\/(?!\/)/)
    .max(2_000),
});

const schema = z.object({
  version: z.literal(1),
  isSample: z.boolean(),
  company: z.object({
    name: z.string().max(100),
    currency: z.enum(CURRENCIES),
    balance: z.object({ date: day, amount: cents }).nullable(),
  }),
  transactions: z.array(
    z.object({
      id,
      date: day,
      description: text,
      amount: cents,
      category,
      categoryLocked: z.boolean().optional(),
      importId: id.optional(),
    }),
  ),
  rules: z.array(z.object({ id, contains: z.string().min(1).max(200), category })),
  imports: z.array(
    z.object({ id, fileName: text, importedAt: z.string().max(40), count: z.number().int() }),
  ),
  scenarios: z.array(
    z.object({
      id,
      name: text,
      adjustments: z.array(
        z.object({
          id,
          kind: z.enum([
            'monthly_cost',
            'monthly_saving',
            'monthly_revenue',
            'revenue_growth',
            'one_off_cost',
            'one_off_income',
          ]),
          label: text,
          value: z.number().finite(),
          startMonth: z.number().int().min(1).max(120),
        }),
      ),
    }),
  ),
  decisions: z.array(
    z.object({
      id,
      title: text,
      reason: text,
      date: day,
      metric: z.enum(['revenue', 'costs', 'net']),
      expectedChange: cents,
      reviewDate: day,
      outcome: text.optional(),
    }),
  ),
  chat: z.array(
    z.object({
      id,
      role: z.enum(['user', 'assistant']),
      text: z.string().max(20_000),
      sources: z.array(link).optional(),
      notes: z.array(text).optional(),
      suggestions: z.array(text).optional(),
    }),
  ),
  lastBackupAt: z.string().max(40).optional(),
});

export const toBackup = (workspace: Workspace): string =>
  JSON.stringify({ app: 'ai-cfo', ...workspace }, null, 1);

/** Reads a backup file. Throws a message that can be shown as it is. */
export function fromBackup(content: string): Workspace {
  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch {
    throw new Error('This is not an AI CFO backup file.');
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(
      issue?.path.length
        ? `This backup can't be read: ${issue.path.join('.')} ${issue.message.toLowerCase()}.`
        : 'This is not an AI CFO backup file.',
    );
  }
  return result.data as Workspace;
}
