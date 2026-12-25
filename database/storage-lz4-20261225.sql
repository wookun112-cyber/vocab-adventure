-- 2026-12-25 (applied by hand in Supabase SQL editor; record only)
-- The 7 MB learning document was recompressed with pglz on every save (~1.5 s).
-- lz4 writes the same document in ~0.03 s and is slightly smaller (2.23 MB -> 2.01 MB).
alter table public.app_state alter column state set compression lz4;
alter table vocab_private.app_state_history alter column state set compression lz4;
alter table vocab_private.paused_lessons alter column payload set compression lz4;
-- Rewrite the live document once so the new compression applies (content unchanged, md5 verified).
update public.app_state set state=state||'{}'::jsonb;
-- app_state_history had grown to 592 MB (44 live rows, the rest dead TOAST space);
-- the project was over the 500 MB free limit. VACUUM FULL returned it to 72 MB (DB 718 -> 199 MB).
-- vacuum full vocab_private.app_state_history;
-- Keep space reusable from now on:
select cron.schedule('vocab-history-vacuum','17 19 * * *','vacuum (analyze) vocab_private.app_state_history');
