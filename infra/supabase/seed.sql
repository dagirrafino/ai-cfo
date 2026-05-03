-- =============================================================
-- seed.sql
-- System categories used by all workspaces. Run after migrations.
-- =============================================================

insert into public.categories (workspace_id, name, type, is_system, color) values
  -- Income
  (null, 'Revenue',                  'income',   true, '#16a34a'),
  (null, 'Refunds',                  'income',   true, '#dc2626'),
  (null, 'Other Income',             'income',   true, '#0891b2'),

  -- COGS
  (null, 'Cost of Goods Sold',       'cogs',     true, '#9a3412'),
  (null, 'Hosting & Infrastructure', 'cogs',     true, '#9a3412'),
  (null, 'Payment Processing Fees',  'cogs',     true, '#9a3412'),

  -- Expenses
  (null, 'Salaries & Wages',         'expense',  true, '#7c3aed'),
  (null, 'Contractors',              'expense',  true, '#7c3aed'),
  (null, 'Software & Subscriptions', 'expense',  true, '#2563eb'),
  (null, 'Marketing & Advertising',  'expense',  true, '#db2777'),
  (null, 'Office & Operations',      'expense',  true, '#475569'),
  (null, 'Travel',                   'expense',  true, '#475569'),
  (null, 'Meals & Entertainment',    'expense',  true, '#475569'),
  (null, 'Professional Services',    'expense',  true, '#475569'),
  (null, 'Bank Fees & Interest',     'expense',  true, '#475569'),
  (null, 'Taxes',                    'expense',  true, '#a16207'),
  (null, 'Other Expense',            'expense',  true, '#64748b'),

  -- Transfers
  (null, 'Internal Transfer',        'transfer', true, '#94a3b8'),
  (null, 'Owner Distribution',       'transfer', true, '#94a3b8'),
  (null, 'Owner Contribution',       'transfer', true, '#94a3b8')
on conflict do nothing;
