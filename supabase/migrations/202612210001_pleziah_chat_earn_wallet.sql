-- Pleziah Chat, Wallet, Rewards and 1st/15th payout foundation.
-- Payment activation remains gated until the provider approves this business model.
create extension if not exists pgcrypto;

create table if not exists public.pleziah_ai_models (
 id text primary key check(id ~ '^[a-z0-9-]{1,40}$'), display_name text not null,
 age integer check(age between 18 and 99), age_verified boolean not null default false,
 is_published boolean not null default true, is_online boolean not null default false,
 photo_url text, bio text not null default '', created_at timestamptz not null default now()
);
insert into public.pleziah_ai_models(id,display_name) values
 ('fay','Fay'),('jane','Jane'),('kate','Kate'),('kelly','Kelly'),('mariah','Mariah'),
 ('marya','Marya'),('maya','Maya'),('mercie','Mercie'),('nicki','Nicki'),
 ('phylis','Phylis'),('precious','Precious'),('regina','Regina'),('sharon','Sharon')
on conflict(id) do nothing;

create table if not exists public.pleziah_chat_packages(
 id text primary key, display_name text not null, price_usd numeric(10,2) not null check(price_usd>0),
 message_credits integer not null check(message_credits>0),
 billing_type text not null default 'one_time' check(billing_type in('one_time','monthly')),
 is_active boolean not null default true, sort_order integer not null default 0
);
insert into public.pleziah_chat_packages values
 ('starter','Starter',4.99,100,'one_time',true,1),
 ('plus','Premium',13.99,350,'one_time',true,2),
 ('pro','Elite',29.99,900,'one_time',true,3),
 ('basic-monthly','Basic Monthly',4.99,100,'monthly',true,4),
 ('plus-monthly','Premium Monthly',9.99,250,'monthly',true,5),
 ('premium-monthly','Elite Monthly',13.99,350,'monthly',true,6)
on conflict(id) do nothing;

create table if not exists public.pleziah_country_settings(
 country_code char(2) primary key,country_name text not null,currency_code char(3) not null default 'USD',
 fx_to_usd numeric(18,8),enabled boolean not null default false,payout_methods text[] not null default '{}',
 updated_at timestamptz not null default now()
);
insert into public.pleziah_country_settings(country_code,country_name,currency_code,enabled,payout_methods) values
 ('KE','Kenya','KES',true,array['PayPal','M-Pesa']),('NG','Nigeria','NGN',true,array['PayPal','Bank transfer']),
 ('ZA','South Africa','ZAR',true,array['PayPal','Bank transfer']),('ZZ','Other countries','USD',true,array['PayPal'])
on conflict(country_code) do nothing;

create table if not exists public.pleziah_chat_wallets(
 user_id uuid primary key references auth.users(id) on delete cascade,
 chat_credits integer not null default 0 check(chat_credits>=0),
 rewards_pending_usd numeric(14,2) not null default 0 check(rewards_pending_usd>=0),
 rewards_available_usd numeric(14,2) not null default 0 check(rewards_available_usd>=0),
 rewards_reserved_usd numeric(14,2) not null default 0 check(rewards_reserved_usd>=0),
 country_code char(2) not null default 'ZZ',currency_code char(3) not null default 'USD',
 updated_at timestamptz not null default now()
);
create table if not exists public.pleziah_chat_purchases(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 package_id text not null references public.pleziah_chat_packages(id),provider text not null,
 provider_order_id text not null unique,provider_capture_id text unique,
 amount_usd numeric(10,2) not null,currency_code char(3) not null default 'USD',
 country_code char(2) not null default 'ZZ',credits_granted integer not null,
 status text not null default 'pending' check(status in('pending','paid','failed','refunded','disputed')),
 created_at timestamptz not null default now(),paid_at timestamptz
);
create table if not exists public.pleziah_chat_subscriptions(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 package_id text not null references public.pleziah_chat_packages(id),provider text not null,
 provider_subscription_id text not null unique,
 status text not null default 'pending' check(status in('pending','active','past_due','cancelled','expired')),
 current_period_start timestamptz,current_period_end timestamptz,cancel_at_period_end boolean not null default false,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table if not exists public.pleziah_ai_conversations(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 model_id text not null references public.pleziah_ai_models(id),video_id text,title text not null default 'New conversation',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),last_message_at timestamptz not null default now()
);
create index if not exists pleziah_ai_conversations_user_idx on public.pleziah_ai_conversations(user_id,last_message_at desc);
create table if not exists public.pleziah_ai_messages(
 id uuid primary key default gen_random_uuid(),conversation_id uuid not null references public.pleziah_ai_conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,request_id uuid not null,
 role text not null check(role in('user','assistant')),content text not null check(length(content) between 1 and 4000),
 provider text,created_at timestamptz not null default now(),unique(user_id,request_id,role)
);
create index if not exists pleziah_ai_messages_history_idx on public.pleziah_ai_messages(conversation_id,created_at);

create table if not exists public.pleziah_reward_funds(
 id uuid primary key default gen_random_uuid(),source_type text not null check(source_type in('sponsor','advertising','creator_revenue','owner_funding','other')),
 source_reference text not null unique,amount_usd numeric(14,2) not null check(amount_usd>0),
 remaining_usd numeric(14,2) not null check(remaining_usd>=0 and remaining_usd<=amount_usd),
 verified_at timestamptz not null default now(),created_at timestamptz not null default now()
);
create table if not exists public.pleziah_reward_ledger(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 conversation_id uuid references public.pleziah_ai_conversations(id) on delete set null,request_id uuid not null,
 amount_usd numeric(12,2) not null check(amount_usd=0.25),
 status text not null default 'pending_funding' check(status in('pending_funding','available','reserved','paid','void')),
 source_fund_id uuid references public.pleziah_reward_funds(id),provider text,created_at timestamptz not null default now(),
 released_at timestamptz,unique(user_id,request_id)
);
create index if not exists pleziah_reward_ledger_user_idx on public.pleziah_reward_ledger(user_id,status,created_at);

create table if not exists public.pleziah_withdrawal_requests(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 gross_amount_usd numeric(14,2) not null check(gross_amount_usd>=100),
 platform_fee_usd numeric(14,2) not null check(platform_fee_usd>=0),
 statutory_tax_usd numeric(14,2) not null default 0 check(statutory_tax_usd>=0),
 net_amount_usd numeric(14,2) not null check(net_amount_usd>0),platform_fee_rate numeric(6,5) not null default 0.05,
 payout_method text not null check(payout_method in('PayPal','M-Pesa','Bank transfer')),
 payout_destination text not null check(length(trim(payout_destination)) between 4 and 180),
 country_code char(2) not null default 'ZZ',scheduled_for date not null,
 status text not null default 'scheduled' check(status in('scheduled','processing','paid','failed','rejected','cancelled')),
 provider_batch_id text,provider_item_id text,failure_reason text,created_at timestamptz not null default now(),processed_at timestamptz
);
create index if not exists pleziah_withdrawals_schedule_idx on public.pleziah_withdrawal_requests(scheduled_for,status);
create table if not exists public.pleziah_payout_batches(
 id uuid primary key default gen_random_uuid(),scheduled_for date not null unique,
 status text not null default 'queued' check(status in('queued','processing','paid','partial','failed')),
 total_gross_usd numeric(14,2) not null default 0,total_fees_usd numeric(14,2) not null default 0,
 total_net_usd numeric(14,2) not null default 0,provider_batch_id text unique,
 created_at timestamptz not null default now(),completed_at timestamptz
);

alter table public.pleziah_ai_models enable row level security;
alter table public.pleziah_chat_packages enable row level security;
alter table public.pleziah_country_settings enable row level security;
alter table public.pleziah_chat_wallets enable row level security;
alter table public.pleziah_chat_purchases enable row level security;
alter table public.pleziah_chat_subscriptions enable row level security;
alter table public.pleziah_ai_conversations enable row level security;
alter table public.pleziah_ai_messages enable row level security;
alter table public.pleziah_reward_funds enable row level security;
alter table public.pleziah_reward_ledger enable row level security;
alter table public.pleziah_withdrawal_requests enable row level security;
alter table public.pleziah_payout_batches enable row level security;
drop policy if exists pleziah_models_public_read on public.pleziah_ai_models;
create policy pleziah_models_public_read on public.pleziah_ai_models for select to anon,authenticated using(is_published);
drop policy if exists pleziah_packages_public_read on public.pleziah_chat_packages;
create policy pleziah_packages_public_read on public.pleziah_chat_packages for select to anon,authenticated using(is_active);
drop policy if exists pleziah_country_settings_public_read on public.pleziah_country_settings;
create policy pleziah_country_settings_public_read on public.pleziah_country_settings for select to anon,authenticated using(enabled);
drop policy if exists pleziah_wallet_read_own on public.pleziah_chat_wallets;
create policy pleziah_wallet_read_own on public.pleziah_chat_wallets for select to authenticated using(user_id=auth.uid() or public.is_pleziah_admin());
drop policy if exists pleziah_purchase_read_own on public.pleziah_chat_purchases;
create policy pleziah_purchase_read_own on public.pleziah_chat_purchases for select to authenticated using(user_id=auth.uid() or public.is_pleziah_admin());
drop policy if exists pleziah_subscriptions_read_own on public.pleziah_chat_subscriptions;
create policy pleziah_subscriptions_read_own on public.pleziah_chat_subscriptions for select to authenticated using(user_id=auth.uid() or public.is_pleziah_admin());
drop policy if exists pleziah_conversations_read_own on public.pleziah_ai_conversations;
create policy pleziah_conversations_read_own on public.pleziah_ai_conversations for select to authenticated using(user_id=auth.uid() or public.is_pleziah_admin());
drop policy if exists pleziah_messages_read_own on public.pleziah_ai_messages;
create policy pleziah_messages_read_own on public.pleziah_ai_messages for select to authenticated using(user_id=auth.uid() or public.is_pleziah_admin());
drop policy if exists pleziah_rewards_read_own on public.pleziah_reward_ledger;
create policy pleziah_rewards_read_own on public.pleziah_reward_ledger for select to authenticated using(user_id=auth.uid() or public.is_pleziah_admin());
drop policy if exists pleziah_withdrawals_read_own on public.pleziah_withdrawal_requests;
create policy pleziah_withdrawals_read_own on public.pleziah_withdrawal_requests for select to authenticated using(user_id=auth.uid() or public.is_pleziah_admin());
drop policy if exists pleziah_funds_admin_read on public.pleziah_reward_funds;
create policy pleziah_funds_admin_read on public.pleziah_reward_funds for select to authenticated using(public.is_pleziah_admin());
drop policy if exists pleziah_batches_admin_read on public.pleziah_payout_batches;
create policy pleziah_batches_admin_read on public.pleziah_payout_batches for select to authenticated using(public.is_pleziah_admin());
revoke all on table public.pleziah_ai_models,public.pleziah_chat_packages,public.pleziah_country_settings,public.pleziah_chat_wallets,public.pleziah_chat_purchases,public.pleziah_chat_subscriptions,public.pleziah_ai_conversations,public.pleziah_ai_messages,public.pleziah_reward_funds,public.pleziah_reward_ledger,public.pleziah_withdrawal_requests,public.pleziah_payout_batches from PUBLIC,anon,authenticated;
grant select on public.pleziah_ai_models,public.pleziah_chat_packages,public.pleziah_country_settings to anon,authenticated;
grant select on public.pleziah_chat_wallets,public.pleziah_chat_purchases,public.pleziah_chat_subscriptions,public.pleziah_ai_conversations,public.pleziah_ai_messages,public.pleziah_reward_funds,public.pleziah_reward_ledger,public.pleziah_withdrawal_requests,public.pleziah_payout_batches to authenticated;

create or replace function public.pleziah_get_or_create_conversation(p_model_id text,p_video_id text default null,p_conversation_id uuid default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if not exists(select 1 from public.pleziah_ai_models where id=p_model_id and is_published and age_verified and is_online and age between 21 and 35) then raise exception 'This profile is awaiting adult-age verification'; end if;
 if p_conversation_id is not null then select id into v_id from public.pleziah_ai_conversations where id=p_conversation_id and user_id=auth.uid() and model_id=p_model_id; end if;
 if v_id is null then insert into public.pleziah_ai_conversations(user_id,model_id,video_id) values(auth.uid(),p_model_id,nullif(p_video_id,'')) returning id into v_id; end if;
 return v_id;
end; $$;
revoke all on function public.pleziah_get_or_create_conversation(text,text,uuid) from public,anon;
grant execute on function public.pleziah_get_or_create_conversation(text,text,uuid) to authenticated;

create or replace function public.pleziah_activate_chat_purchase(p_user_id uuid,p_package_id text,p_provider text,p_order_id text,p_capture_id text,p_country_code char(2) default 'ZZ')
returns jsonb language plpgsql security definer set search_path=public as $$
declare p public.pleziah_chat_packages; v_id uuid;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 select * into p from public.pleziah_chat_packages where id=p_package_id and is_active;
 if not found then raise exception 'Package unavailable'; end if;
 if exists(select 1 from public.pleziah_chat_purchases where provider_order_id=p_order_id and status='paid') then return jsonb_build_object('ok',true,'duplicate',true); end if;
 insert into public.pleziah_chat_purchases(user_id,package_id,provider,provider_order_id,provider_capture_id,amount_usd,currency_code,country_code,credits_granted,status,paid_at)
 values(p_user_id,p.id,p_provider,p_order_id,p_capture_id,p.price_usd,'USD',coalesce(p_country_code,'ZZ'),p.message_credits,'paid',now())
 on conflict(provider_order_id) do update set status='paid',provider_capture_id=excluded.provider_capture_id,paid_at=now() returning id into v_id;
 insert into public.pleziah_chat_wallets(user_id,chat_credits,country_code,currency_code) values(p_user_id,p.message_credits,coalesce(p_country_code,'ZZ'),'USD')
 on conflict(user_id) do update set chat_credits=public.pleziah_chat_wallets.chat_credits+excluded.chat_credits,country_code=excluded.country_code,updated_at=now();
 return jsonb_build_object('ok',true,'purchase_id',v_id,'credits',p.message_credits);
end; $$;
revoke all on function public.pleziah_activate_chat_purchase(uuid,text,text,text,text,char) from public,anon,authenticated;
grant execute on function public.pleziah_activate_chat_purchase(uuid,text,text,text,text,char) to service_role;

create or replace function public.pleziah_record_ai_exchange(p_user_id uuid,p_conversation_id uuid,p_request_id uuid,p_user_message text,p_assistant_message text,p_provider text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_wallet public.pleziah_chat_wallets; v_existing text;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 if length(trim(p_user_message))=0 or length(p_user_message)>2000 or length(trim(p_assistant_message))=0 or length(p_assistant_message)>4000 then raise exception 'Invalid message'; end if;
 perform 1 from public.pleziah_ai_conversations where id=p_conversation_id and user_id=p_user_id for update;
 if not found then raise exception 'Conversation not found'; end if;
 select * into v_wallet from public.pleziah_chat_wallets where user_id=p_user_id for update;
 if not found or v_wallet.chat_credits<1 then raise exception 'No chat credits remain'; end if;
 select content into v_existing from public.pleziah_ai_messages where user_id=p_user_id and request_id=p_request_id and role='assistant';
 if v_existing is not null then return jsonb_build_object('ok',true,'duplicate',true,'reply',v_existing,'pending_reward_usd',0); end if;
 insert into public.pleziah_ai_messages(conversation_id,user_id,request_id,role,content,provider) values(p_conversation_id,p_user_id,p_request_id,'user',trim(p_user_message),p_provider);
 insert into public.pleziah_ai_messages(conversation_id,user_id,request_id,role,content,provider) values(p_conversation_id,p_user_id,p_request_id,'assistant',trim(p_assistant_message),p_provider);
 update public.pleziah_chat_wallets set chat_credits=chat_credits-1,rewards_pending_usd=rewards_pending_usd+0.25,updated_at=now() where user_id=p_user_id;
 insert into public.pleziah_reward_ledger(user_id,conversation_id,request_id,amount_usd,status,provider) values(p_user_id,p_conversation_id,p_request_id,0.25,'pending_funding',p_provider) on conflict(user_id,request_id) do nothing;
 update public.pleziah_ai_conversations set updated_at=now(),last_message_at=now() where id=p_conversation_id;
 return jsonb_build_object('ok',true,'duplicate',false,'reply',trim(p_assistant_message),'pending_reward_usd',0.25,'reward_status','pending_funding');
end; $$;
revoke all on function public.pleziah_record_ai_exchange(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.pleziah_record_ai_exchange(uuid,uuid,uuid,text,text,text) to service_role;

create or replace function public.pleziah_add_reward_funding(p_source_type text,p_source_reference text,p_amount_usd numeric)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_id uuid;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 if p_amount_usd is null or p_amount_usd<=0 or length(trim(coalesce(p_source_reference,'')))<4 then raise exception 'Invalid reward funding'; end if;
 insert into public.pleziah_reward_funds(source_type,source_reference,amount_usd,remaining_usd) values(p_source_type,p_source_reference,p_amount_usd,p_amount_usd)
 on conflict(source_reference) do nothing returning id into v_id;
 return jsonb_build_object('ok',true,'fund_id',v_id,'duplicate',v_id is null);
end; $$;
revoke all on function public.pleziah_add_reward_funding(text,text,numeric) from public,anon,authenticated;
grant execute on function public.pleziah_add_reward_funding(text,text,numeric) to service_role;

create or replace function public.pleziah_release_funded_rewards(p_user_id uuid default null,p_limit integer default 500)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r record; f record; n integer:=0; total numeric(14,2):=0;
begin
 if not public.is_pleziah_admin() then raise exception 'Admin access required'; end if;
 for r in select * from public.pleziah_reward_ledger where status='pending_funding' and (p_user_id is null or user_id=p_user_id) order by created_at,id for update skip locked limit greatest(1,least(p_limit,2000))
 loop
  select * into f from public.pleziah_reward_funds where remaining_usd>=r.amount_usd order by created_at,id for update skip locked limit 1;
  if not found then exit; end if;
  update public.pleziah_reward_funds set remaining_usd=remaining_usd-r.amount_usd where id=f.id;
  update public.pleziah_reward_ledger set status='available',source_fund_id=f.id,released_at=now() where id=r.id;
  insert into public.pleziah_chat_wallets(user_id,rewards_available_usd) values(r.user_id,r.amount_usd)
  on conflict(user_id) do update set rewards_available_usd=public.pleziah_chat_wallets.rewards_available_usd+excluded.rewards_available_usd,rewards_pending_usd=greatest(0,public.pleziah_chat_wallets.rewards_pending_usd-excluded.rewards_available_usd),updated_at=now();
  n:=n+1; total:=total+r.amount_usd;
 end loop;
 return jsonb_build_object('ok',true,'released_count',n,'released_usd',total);
end; $$;
revoke all on function public.pleziah_release_funded_rewards(uuid,integer) from public,anon;
grant execute on function public.pleziah_release_funded_rewards(uuid,integer) to authenticated;

create or replace function public.pleziah_request_withdrawal(p_amount_usd numeric,p_payout_method text,p_payout_destination text,p_country_code char(2) default 'ZZ')
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_available numeric(14,2); v_id uuid; v_today date; v_schedule date; v_fee numeric(14,2); v_net numeric(14,2); v_count integer:=0; r record; v_needed integer;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if p_amount_usd is null or p_amount_usd<100 or round(p_amount_usd*4)<>p_amount_usd*4 then raise exception 'Minimum withdrawal is $100 and amounts must be in $0.25 increments'; end if;
 if p_payout_method not in('PayPal','M-Pesa','Bank transfer') or length(trim(coalesce(p_payout_destination,'')))<4 or length(trim(p_payout_destination))>180 then raise exception 'Enter valid payout details'; end if;
 select coalesce(sum(amount_usd),0) into v_available from public.pleziah_reward_ledger where user_id=auth.uid() and status='available';
 if v_available<p_amount_usd then raise exception 'Insufficient verified available rewards'; end if;
 v_today:=(now() at time zone 'Africa/Nairobi')::date;
 if extract(day from v_today)<15 then v_schedule:=date_trunc('month',v_today)::date+14; else v_schedule:=(date_trunc('month',v_today)+interval '1 month')::date; end if;
 v_fee:=round(p_amount_usd*0.05,2); v_net:=p_amount_usd-v_fee; v_needed:=round(p_amount_usd/0.25)::integer;
 insert into public.pleziah_withdrawal_requests(user_id,gross_amount_usd,platform_fee_usd,net_amount_usd,payout_method,payout_destination,country_code,scheduled_for)
 values(auth.uid(),p_amount_usd,v_fee,v_net,p_payout_method,trim(p_payout_destination),coalesce(p_country_code,'ZZ'),v_schedule) returning id into v_id;
 for r in select id from public.pleziah_reward_ledger where user_id=auth.uid() and status='available' order by created_at,id for update skip locked
 loop exit when v_count>=v_needed; update public.pleziah_reward_ledger set status='reserved' where id=r.id; v_count:=v_count+1; end loop;
 if v_count<>v_needed then raise exception 'Could not reserve the full withdrawal amount'; end if;
 update public.pleziah_chat_wallets set rewards_available_usd=rewards_available_usd-p_amount_usd,rewards_reserved_usd=rewards_reserved_usd+p_amount_usd,updated_at=now() where user_id=auth.uid();
 return jsonb_build_object('ok',true,'request_id',v_id,'scheduled_for',v_schedule,'gross_usd',p_amount_usd,'platform_fee_usd',v_fee,'net_usd',v_net,'status','scheduled');
end; $$;
revoke all on function public.pleziah_request_withdrawal(numeric,text,text,char) from public,anon;
grant execute on function public.pleziah_request_withdrawal(numeric,text,text,char) to authenticated;

create or replace function public.pleziah_create_due_payout_batch(p_date date default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_date date:=coalesce(p_date,(now() at time zone 'Africa/Nairobi')::date); v_id uuid;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' and not public.is_pleziah_admin() then raise exception 'Service role or admin required'; end if;
 if extract(day from v_date) not in(1,15) then raise exception 'Payout batches can only be created for the 1st or 15th'; end if;
 insert into public.pleziah_payout_batches(scheduled_for,status) values(v_date,'queued') on conflict(scheduled_for) do update set scheduled_for=excluded.scheduled_for returning id into v_id;
 update public.pleziah_payout_batches b set total_gross_usd=(select coalesce(sum(gross_amount_usd),0) from public.pleziah_withdrawal_requests where scheduled_for=v_date and status='scheduled'),
 total_fees_usd=(select coalesce(sum(platform_fee_usd),0) from public.pleziah_withdrawal_requests where scheduled_for=v_date and status='scheduled'),
 total_net_usd=(select coalesce(sum(net_amount_usd),0) from public.pleziah_withdrawal_requests where scheduled_for=v_date and status='scheduled') where b.id=v_id;
 return jsonb_build_object('ok',true,'batch_id',v_id,'scheduled_for',v_date);
end; $$;
revoke all on function public.pleziah_create_due_payout_batch(date) from public,anon;
grant execute on function public.pleziah_create_due_payout_batch(date) to authenticated;


create or replace function public.pleziah_admin_update_model_profile(
 p_model_id text,p_age integer,p_age_verified boolean,p_photo_url text default null,p_bio text default null
) returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if not public.is_pleziah_admin() then raise exception 'Admin access required'; end if;
 if p_age is null or p_age<21 or p_age>35 then raise exception 'Enter a verified model age between 21 and 35'; end if;
 update public.pleziah_ai_models set age=p_age,age_verified=p_age_verified,
  photo_url=coalesce(p_photo_url,photo_url),bio=coalesce(p_bio,bio)
 where id=p_model_id;
 if not found then raise exception 'Model profile not found'; end if;
 return jsonb_build_object('ok',true,'model_id',p_model_id,'age_verified',p_age_verified);
end; $$;
revoke all on function public.pleziah_admin_update_model_profile(text,integer,boolean,text,text) from public,anon;
grant execute on function public.pleziah_admin_update_model_profile(text,integer,boolean,text,text) to authenticated;

create or replace function public.pleziah_admin_set_model_availability(p_model_id text,p_is_online boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if not public.is_pleziah_admin() then raise exception 'Admin access required'; end if;
 update public.pleziah_ai_models set is_online=p_is_online where id=p_model_id and age_verified=true and age between 21 and 35;
 if not found then raise exception 'Verify the model age before enabling chat availability'; end if;
 return jsonb_build_object('ok',true,'model_id',p_model_id,'is_online',p_is_online);
end; $$;
revoke all on function public.pleziah_admin_set_model_availability(text,boolean) from public,anon;
grant execute on function public.pleziah_admin_set_model_availability(text,boolean) to authenticated;

create or replace function public.pleziah_run_payout_schedule()
returns void language plpgsql security definer set search_path=public as $$
begin
 perform set_config('request.jwt.claim.role','service_role',true);
 perform public.pleziah_create_due_payout_batch((now() at time zone 'Africa/Nairobi')::date);
end; $$;
revoke all on function public.pleziah_run_payout_schedule() from public,anon,authenticated;

-- If pg_cron is already enabled in this Supabase project, create the 1st/15th
-- batch automatically. This queues eligible requests; it does not send money.
do $$
begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
  perform cron.schedule('pleziah-payout-batches-1st-15th','0 6 1,15 * *','select public.pleziah_run_payout_schedule()');
 end if;
exception when undefined_function or undefined_table or invalid_schema_name then
 raise notice 'pg_cron is not enabled; configure the Pleziah 1st/15th scheduler in Supabase Cron.';
end $$;

comment on table public.pleziah_reward_ledger is 'Every $0.25 AI reply is pending until backed by verified reward funding; pending rewards are not withdrawable.';
comment on table public.pleziah_reward_funds is 'Ring-fenced, verified funding reserved for rewards.';
comment on table public.pleziah_withdrawal_requests is 'Payouts scheduled for the 1st and 15th. 5% proposed platform fee; statutory tax is separate.';
