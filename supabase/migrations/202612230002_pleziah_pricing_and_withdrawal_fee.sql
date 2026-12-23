-- Fixed product pricing requested for Pleziah: $0.25 per reply, $1.50 per media pack,
-- and a flat $5 withdrawal service fee. PayPal approval still gates checkout.
update public.pleziah_chat_packages set price_usd=message_credits*0.25 where billing_type='one_time';
update public.pleziah_chat_packages set price_usd=message_credits*0.25 where billing_type='monthly';
alter table public.pleziah_creators alter column media_pack_price set default 1.50;
update public.pleziah_creators set media_pack_price=1.50 where media_pack_enabled=true;
update public.pleziah_media set price=1.50,updated_at=now() where media_type='media_pack';
alter table public.pleziah_media drop constraint if exists pleziah_media_pack_fixed_price;
alter table public.pleziah_media add constraint pleziah_media_pack_fixed_price check(media_type<>'media_pack' or price=1.50);
alter table public.pleziah_creators drop constraint if exists pleziah_creator_pack_fixed_price;
alter table public.pleziah_creators add constraint pleziah_creator_pack_fixed_price check(not media_pack_enabled or media_pack_price=1.50);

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
 v_fee:=5.00; v_net:=p_amount_usd-v_fee; v_needed:=round(p_amount_usd/0.25)::integer;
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
comment on table public.pleziah_withdrawal_requests is 'Payouts scheduled for the 1st and 15th. Flat $5 service fee; withdrawals require $100 verified available rewards. Statutory tax is separate.';
