begin;
select plan(14);

select ok(not has_table_privilege('anon','public.pleziah_chat_wallets','select'), 'anon cannot read wallets');
select ok(not has_table_privilege('anon','public.pleziah_chat_wallets','insert,update,delete,truncate'), 'anon cannot mutate wallets');
select ok(has_table_privilege('authenticated','public.pleziah_chat_wallets','select'), 'authenticated can read own wallet through RLS');
select ok(not has_table_privilege('authenticated','public.pleziah_chat_wallets','insert,update,delete,truncate'), 'authenticated cannot mutate wallet balances');

select ok(not has_table_privilege('anon','public.pleziah_reward_ledger','select'), 'anon cannot read rewards');
select ok(not has_table_privilege('authenticated','public.pleziah_reward_ledger','insert,update,delete,truncate'), 'authenticated cannot write reward ledger');
select ok(not has_table_privilege('authenticated','public.pleziah_reward_funds','insert,update,delete,truncate'), 'authenticated cannot write reward funding');
select ok(not has_table_privilege('authenticated','public.pleziah_withdrawal_requests','insert,update,delete,truncate'), 'authenticated cannot write withdrawal records');

select ok(has_table_privilege('anon','public.pleziah_ai_models','select'), 'public can read published model catalogue');
select ok(has_table_privilege('anon','public.pleziah_chat_packages','select'), 'public can read active package catalogue');
select ok(has_table_privilege('anon','public.pleziah_country_settings','select'), 'public can read enabled country settings');

select ok((select relrowsecurity from pg_class where oid='public.pleziah_chat_wallets'::regclass), 'wallet RLS enabled');
select ok((select relrowsecurity from pg_class where oid='public.pleziah_reward_ledger'::regclass), 'reward RLS enabled');
select ok((select relrowsecurity from pg_class where oid='public.pleziah_withdrawal_requests'::regclass), 'withdrawal RLS enabled');

select * from finish();
rollback;
