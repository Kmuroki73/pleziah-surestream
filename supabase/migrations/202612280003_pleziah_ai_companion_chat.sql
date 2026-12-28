begin;

create table if not exists public.pleziah_ai_companion_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  companion_id text not null check (companion_id in ('ari','zuri','kai','leo')),
  request_id uuid not null,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) between 1 and 4000),
  provider text,
  created_at timestamptz not null default now(),
  unique (user_id, companion_id, request_id, role)
);

create index if not exists pleziah_ai_companion_history_idx
  on public.pleziah_ai_companion_messages(user_id, companion_id, created_at desc);

alter table public.pleziah_ai_companion_messages enable row level security;

drop policy if exists "Members read their own AI companion history" on public.pleziah_ai_companion_messages;
create policy "Members read their own AI companion history"
  on public.pleziah_ai_companion_messages
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.pleziah_ai_companion_messages from anon, authenticated;
grant select on table public.pleziah_ai_companion_messages to authenticated;
grant all on table public.pleziah_ai_companion_messages to service_role;

create or replace function public.pleziah_record_ai_companion_exchange(
  p_user_id uuid,
  p_companion_id text,
  p_request_id uuid,
  p_user_message text,
  p_assistant_message text,
  p_provider text
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  inserted_count integer;
  existing_reply text;
begin
  if p_user_id is null or p_request_id is null then
    raise exception 'A user and request ID are required.';
  end if;
  if p_companion_id not in ('ari','zuri','kai','leo') then
    raise exception 'Unknown AI companion.';
  end if;
  if char_length(trim(coalesce(p_user_message,''))) not between 1 and 2000
     or char_length(trim(coalesce(p_assistant_message,''))) not between 1 and 4000 then
    raise exception 'Message length is invalid.';
  end if;

  insert into public.pleziah_ai_companion_messages
    (user_id, companion_id, request_id, role, content, provider)
  values
    (p_user_id, p_companion_id, p_request_id, 'user', trim(p_user_message), p_provider)
  on conflict (user_id, companion_id, request_id, role) do nothing;

  get diagnostics inserted_count = row_count;
  if inserted_count = 0 then
    select content into existing_reply
      from public.pleziah_ai_companion_messages
      where user_id = p_user_id
        and companion_id = p_companion_id
        and request_id = p_request_id
        and role = 'assistant';
    if existing_reply is not null then
      return jsonb_build_object('ok', true, 'duplicate', true, 'reply', existing_reply);
    end if;
    raise exception 'This chat request is already being processed.';
  end if;

  insert into public.pleziah_ai_companion_messages
    (user_id, companion_id, request_id, role, content, provider)
  values
    (p_user_id, p_companion_id, p_request_id, 'assistant', trim(p_assistant_message), p_provider);

  return jsonb_build_object('ok', true, 'duplicate', false, 'reply', trim(p_assistant_message));
end;
$$;

revoke all on function public.pleziah_record_ai_companion_exchange(uuid,text,uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.pleziah_record_ai_companion_exchange(uuid,text,uuid,text,text,text) to service_role;

commit;
