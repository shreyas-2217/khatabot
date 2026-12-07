-- Weekly insight digests per shop. The row doubles as the cron claim:
-- claim = insert on conflict do nothing; a row with a null digest is a run
-- left behind by a crash and can be adopted on retry. digest/key_numbers are
-- filled in by persist() once the digest has been sent.

create table if not exists insights (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  week_start date not null,
  digest text,
  key_numbers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists insights_shop_week_idx on insights (shop_id, week_start);
create index if not exists insights_shop_created_idx on insights (shop_id, created_at desc);

alter table insights enable row level security;
