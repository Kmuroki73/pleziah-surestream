-- Public aggregate reply counts for model cards, without exposing private conversations.
alter table public.pleziah_ai_models add column if not exists reply_count bigint not null default 0 check(reply_count>=0);
update public.pleziah_ai_models m set reply_count=(select count(*) from public.pleziah_ai_conversations c join public.pleziah_ai_messages msg on msg.conversation_id=c.id where c.model_id=m.id and msg.role='assistant');
create or replace function public.pleziah_count_model_reply()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.role='assistant' then
  update public.pleziah_ai_models m set reply_count=m.reply_count+1
  where m.id=(select c.model_id from public.pleziah_ai_conversations c where c.id=new.conversation_id);
 end if;
 return new;
end; $$;
drop trigger if exists pleziah_count_model_reply_trigger on public.pleziah_ai_messages;
create trigger pleziah_count_model_reply_trigger after insert on public.pleziah_ai_messages for each row execute function public.pleziah_count_model_reply();
grant select(id,display_name,age,age_verified,is_online,reply_count) on public.pleziah_ai_models to anon,authenticated;
