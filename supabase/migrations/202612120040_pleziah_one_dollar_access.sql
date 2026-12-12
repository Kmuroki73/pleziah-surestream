-- Pleziah one-dollar DM and feed access purchases.
create table if not exists public.pleziah_dm_payments (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 creator_id uuid references public.pleziah_creators(id) on delete set null,
 product_type text not null check (product_type in ('creator_dm','feed_pass')),
 paypal_order_id text not null unique,
 paypal_capture_id text not null,
 amount numeric(8,2) not null check (amount=1.00),
 currency text not null default 'USD' check (currency='USD'),
 recipient_email text not null,
 status text not null default 'COMPLETED',
 created_at timestamptz not null default now()
);
alter table public.pleziah_dm_payments enable row level security;
grant select on public.pleziah_dm_payments to authenticated;
drop policy if exists "Members can view own Pleziah DM payments" on public.pleziah_dm_payments;
create policy "Members can view own Pleziah DM payments" on public.pleziah_dm_payments for select to authenticated using (auth.uid()=user_id);
