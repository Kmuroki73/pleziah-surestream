-- Pleziah monthly chat access, recurring PayPal entitlement and revised withdrawals.
-- PayPal activation stays blocked in Cloudflare until the exact business model is approved.

update public.pleziah_chat_packages
set display_name='Monthly Chat Membership',price_usd=4.99,message_credits=100,billing_type='monthly',is_active=true,sort_order=1
where id='basic-monthly';
update public.pleziah_chat_packages set is_active=false
where id in('starter','plus','pro','plus-monthly','premium-monthly');

create table if not exists public.pleziah_chat_subscription_payments(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 subscription_id text not null,
 provider_event_id text not null unique,
 amount_usd numeric(10,2) not null check(amount_usd=4.99),
 currency_code char(3) not null default 'USD',
 paid_at timestamptz not null default now()
);
alter table public.pleziah_chat_subscription_payments enable row level security;
revoke all on public.pleziah_chat_subscription_payments from public,anon,authenticated;
grant all on public.pleziah_chat_subscription_payments to service_role;

create or replace function public.pleziah_activate_chat_subscription(
 p_subscription_id text,p_event_id text,p_paid_at timestamptz default now(),p_period_end timestamptz default null
) returns jsonb language plpgsql security definer set search_path=public as $$
declare s public.pleziah_chat_subscriptions%rowtype; v_id uuid;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 select * into s from public.pleziah_chat_subscriptions where provider_subscription_id=p_subscription_id for update;
 if not found then raise exception 'Subscription not found'; end if;
 insert into public.pleziah_chat_subscription_payments(user_id,subscription_id,provider_event_id,amount_usd,paid_at)
 values(s.user_id,p_subscription_id,p_event_id,4.99,coalesce(p_paid_at,now()))
 on conflict(provider_event_id) do nothing returning id into v_id;
 if v_id is null then return jsonb_build_object('ok',true,'duplicate',true); end if;
 update public.pleziah_chat_subscriptions set status='active',current_period_start=coalesce(p_paid_at,now()),current_period_end=coalesce(p_period_end,current_period_end),updated_at=now()
 where id=s.id;
 insert into public.pleziah_chat_wallets(user_id,chat_credits,currency_code)
 values(s.user_id,100,'USD')
 on conflict(user_id) do update set chat_credits=100,updated_at=now();
 return jsonb_build_object('ok',true,'user_id',s.user_id,'credits_added',100);
end; $$;
revoke all on function public.pleziah_activate_chat_subscription(text,text,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.pleziah_activate_chat_subscription(text,text,timestamptz,timestamptz) to service_role;

create or replace function public.pleziah_update_chat_subscription_status(p_subscription_id text,p_status text,p_period_end timestamptz default null)
returns void language plpgsql security definer set search_path=public as $$
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 if p_status not in('active','past_due','cancelled','expired') then raise exception 'Invalid status'; end if;
 update public.pleziah_chat_subscriptions set status=p_status,current_period_end=coalesce(p_period_end,current_period_end),updated_at=now()
 where provider_subscription_id=p_subscription_id;
end; $$;
revoke all on function public.pleziah_update_chat_subscription_status(text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.pleziah_update_chat_subscription_status(text,text,timestamptz) to service_role;

alter table public.pleziah_withdrawal_requests
 add column if not exists fast_withdrawal boolean not null default false;
-- New requests enforce the USD 200 minimum and PayPal-only method in the RPC. Existing historical requests remain unchanged.

drop function if exists public.pleziah_request_withdrawal(numeric,text,text,char);
create or replace function public.pleziah_request_withdrawal(
 p_amount_usd numeric,p_payout_method text,p_payout_destination text,p_country_code char(2) default 'ZZ',p_fast boolean default false
) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_available numeric(14,2);v_id uuid;v_today date;v_schedule date;v_fee numeric(14,2);v_net numeric(14,2);v_count integer:=0;r record;v_needed integer;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if p_amount_usd is null or p_amount_usd<200 or round(p_amount_usd*4)<>p_amount_usd*4 then raise exception 'Minimum withdrawal is $200 and amounts must be in $0.25 increments'; end if;
 if p_payout_method<>'PayPal' or length(trim(coalesce(p_payout_destination,'')))<4 or length(trim(p_payout_destination))>180 or trim(p_payout_destination)!~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}
 select coalesce(sum(amount_usd),0) into v_available from public.pleziah_reward_ledger where user_id=auth.uid() and status='available';
 if v_available<p_amount_usd then raise exception 'Insufficient verified available rewards'; end if;
 v_today:=(now() at time zone 'Africa/Nairobi')::date;
 if p_fast then v_schedule:=v_today;
 elsif extract(day from v_today)<=1 then v_schedule:=date_trunc('month',v_today)::date;
 elsif extract(day from v_today)<=15 then v_schedule:=date_trunc('month',v_today)::date+14;
 else v_schedule:=(date_trunc('month',v_today)+interval '1 month')::date;
 end if;
 v_fee:=case when p_fast then 20 else 0 end;v_net:=p_amount_usd-v_fee;v_needed:=round(p_amount_usd/0.25)::integer;
 insert into public.pleziah_withdrawal_requests(user_id,gross_amount_usd,platform_fee_usd,net_amount_usd,platform_fee_rate,payout_method,payout_destination,country_code,scheduled_for,fast_withdrawal)
 values(auth.uid(),p_amount_usd,v_fee,v_net,0,'PayPal',trim(p_payout_destination),coalesce(p_country_code,'ZZ'),v_schedule,p_fast) returning id into v_id;
 for r in select id from public.pleziah_reward_ledger where user_id=auth.uid() and status='available' order by created_at,id for update skip locked
 loop exit when v_count>=v_needed;update public.pleziah_reward_ledger set status='reserved' where id=r.id;v_count:=v_count+1;end loop;
 if v_count<>v_needed then raise exception 'Could not reserve the full withdrawal amount';end if;
 update public.pleziah_chat_wallets set rewards_available_usd=rewards_available_usd-p_amount_usd,rewards_reserved_usd=rewards_reserved_usd+p_amount_usd,updated_at=now() where user_id=auth.uid();
 return jsonb_build_object('ok',true,'request_id',v_id,'scheduled_for',v_schedule,'gross_usd',p_amount_usd,'platform_fee_usd',v_fee,'net_usd',v_net,'fast_withdrawal',p_fast,'status','scheduled');
end; $$;
revoke all on function public.pleziah_request_withdrawal(numeric,text,text,char,boolean) from public,anon;
grant execute on function public.pleziah_request_withdrawal(numeric,text,text,char,boolean) to authenticated;
comment on table public.pleziah_withdrawal_requests is 'PayPal-only withdrawals. Minimum USD 200. Standard payout batches run on the 1st and 15th at no Pleziah fee; fast withdrawal requests carry a flat USD 20 priority fee and are queued for manual processing.';
 then raise exception 'Enter a valid PayPal email address'; end if;
 select coalesce(sum(amount_usd),0) into v_available from public.pleziah_reward_ledger where user_id=auth.uid() and status='available';
 if v_available<p_amount_usd then raise exception 'Insufficient verified available rewards'; end if;
 v_today:=(now() at time zone 'Africa/Nairobi')::date;
 if p_fast then v_schedule:=v_today;
 elsif extract(day from v_today)<=1 then v_schedule:=date_trunc('month',v_today)::date;
 elsif extract(day from v_today)<=15 then v_schedule:=date_trunc('month',v_today)::date+14;
 else v_schedule:=(date_trunc('month',v_today)+interval '1 month')::date;
 end if;
 v_fee:=case when p_fast then 20 else 0 end;v_net:=p_amount_usd-v_fee;v_needed:=round(p_amount_usd/0.25)::integer;
 insert into public.pleziah_withdrawal_requests(user_id,gross_amount_usd,platform_fee_usd,net_amount_usd,payout_method,payout_destination,country_code,scheduled_for,fast_withdrawal)
 values(auth.uid(),p_amount_usd,v_fee,0,'PayPal',trim(p_payout_destination),coalesce(p_country_code,'ZZ'),v_schedule,p_fast) returning id into v_id;
 for r in select id from public.pleziah_reward_ledger where user_id=auth.uid() and status='available' order by created_at,id for update skip locked
 loop exit when v_count>=v_needed;update public.pleziah_reward_ledger set status='reserved' where id=r.id;v_count:=v_count+1;end loop;
 if v_count<>v_needed then raise exception 'Could not reserve the full withdrawal amount';end if;
 update public.pleziah_chat_wallets set rewards_available_usd=rewards_available_usd-p_amount_usd,rewards_reserved_usd=rewards_reserved_usd+p_amount_usd,updated_at=now() where user_id=auth.uid();
 return jsonb_build_object('ok',true,'request_id',v_id,'scheduled_for',v_schedule,'gross_usd',p_amount_usd,'platform_fee_usd',v_fee,'net_usd',v_net,'fast_withdrawal',p_fast,'status','scheduled');
end; $$;
revoke all on function public.pleziah_request_withdrawal(numeric,text,text,char,boolean) from public,anon;
grant execute on function public.pleziah_request_withdrawal(numeric,text,text,char,boolean) to authenticated;
comment on table public.pleziah_withdrawal_requests is 'PayPal-only withdrawals. Minimum USD 200. Standard payout batches run on the 1st and 15th at no Pleziah fee; fast withdrawal requests carry a flat USD 20 priority fee and are queued for manual processing.';
