create extension if not exists pgcrypto;

create table if not exists shops (
  id uuid primary key default gen_random_uuid(),
  telegram_chat_id bigint unique not null,
  name text,
  language text not null default 'en' check (language in ('en', 'hi', 'kn')),
  onboarding_step text not null default 'language' check (onboarding_step in ('language', 'name', 'ready')),
  created_at timestamptz not null default now()
);

create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  batch_id uuid not null,
  type text not null check (type in ('sale', 'expense', 'credit_given', 'credit_received')),
  item text,
  quantity numeric(12, 3) check (quantity is null or quantity > 0),
  amount numeric(12, 2) not null check (amount > 0),
  party_name text,
  note text,
  source text not null default 'text' check (source in ('text', 'voice')),
  created_at timestamptz not null default now()
);

create index if not exists entries_shop_created_idx on entries (shop_id, created_at desc);
create index if not exists entries_shop_type_created_idx on entries (shop_id, type, created_at desc);
create index if not exists entries_shop_batch_idx on entries (shop_id, batch_id);
create index if not exists entries_shop_party_idx on entries (shop_id, lower(party_name)) where party_name is not null;

-- pending_entries.source is an implementation addition so saved entries keep the
-- source of the message that created them even after the draft is gone.
create table if not exists pending_entries (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  parsed_json jsonb not null,
  transcript text,
  source text not null default 'text' check (source in ('text', 'voice')),
  status text not null default 'pending' check (status in ('clarifying', 'pending', 'saved', 'cancelled', 'expired')),
  clarification_question text,
  clarification_attempts int not null default 0 check (clarification_attempts between 0 and 2),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create unique index if not exists pending_entries_one_open_idx
  on pending_entries (shop_id) where status in ('clarifying', 'pending');
create index if not exists pending_entries_expires_idx on pending_entries (expires_at);

create table if not exists processed_updates (
  update_id bigint primary key,
  chat_id bigint,
  kind text not null default 'other' check (kind in ('text', 'voice', 'command', 'callback', 'other')),
  created_at timestamptz not null default now()
);

create index if not exists processed_updates_chat_created_idx on processed_updates (chat_id, created_at);

create table if not exists summary_runs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  summary_date date not null,
  sent_at timestamptz not null default now(),
  unique (shop_id, summary_date)
);

alter table shops enable row level security;
alter table entries enable row level security;
alter table pending_entries enable row level security;
alter table processed_updates enable row level security;
alter table summary_runs enable row level security;
