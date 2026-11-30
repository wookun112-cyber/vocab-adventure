-- JSON null and an omitted authored marker both identify an unauthored recall task.
-- Preserve the saved prompt, bank validation, account scope, and existing answers.
do $migration$
declare
 definition text := pg_get_functiondef('vocab_private.get_vocab_grade_assignment(jsonb)'::regprocedure);
begin
 if position($old$not(q?'authored')$old$ in definition)=0 and position($old$not(q ? 'authored')$old$ in definition)=0
  and position('q->>''authored'' is null' in definition)>0 then return;end if;
 if position($old$not(q?'authored')$old$ in definition)=0 or position($old$not(q ? 'authored')$old$ in definition)=0 then
  raise exception 'Grade assignment classifier anchors missing';
 end if;
 definition:=replace(definition,$old$not(q?'authored')$old$,'q->>''authored'' is null');
 definition:=replace(definition,$old$not(q ? 'authored')$old$,'q->>''authored'' is null');
 execute definition;
end $migration$;
