create table public.textbook_bank_20261125 (
  id text primary key check (id ~ '^(SSAC-[1-6]-[0-9]{3}|EBS-MID-EXPL-(ADD-)?[0-9]{4})$'),
  word text not null unique check (length(word) between 1 and 80),
  definition text not null check (length(definition) between 1 and 1500),
  level smallint not null check (level between 2 and 9),
  source_set text not null check (source_set in ('SSAC','EBS-middle-answer-key','EBS-middle-answer-key-supplement')),
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) = 6),
  source_sha256 text not null check (source_sha256 = '24fe667b20a1ef1b370a7743e4c96385f2bb8d9fa95e9bb74c368143b8dc1bf9')
);
alter table public.textbook_bank_20261125 enable row level security;
revoke all on table public.textbook_bank_20261125 from public, anon, authenticated;
grant select on table public.textbook_bank_20261125 to authenticated;
create policy textbook_family_read on public.textbook_bank_20261125
for select to authenticated
using ((select auth.uid()) = '06c78577-b96e-4919-b979-58683ff5946e'::uuid);
