-- 2026-12-15 Phase 1: synchronize 20 concept rows and domain tags without touching learner state.
do $guard$
declare before_users text;after_users text;
begin
 select md5((state->'users')::text) into before_users from public.app_state where user_id='06c78577-b96e-4919-b979-58683ff5946e' for share;
 with sync(word,definition,band,domain) as (values
  ('높임 표현','말하는 사람이 듣는 사람이나 문장 속 인물을 높여 대우하기 위해 쓰는 말투나 문법 방식.',3,'국어'),
  ('글의 짜임','글을 이루는 문단과 내용이 목적에 맞게 배열되고 연결된 전체 구조.',3,'국어'),
  ('관용 표현','둘 이상의 낱말이 합쳐져 원래의 글자 뜻과는 다른 새로운 뜻으로 굳어져 쓰이는 표현.',4,'국어'),
  ('시간적 배경','이야기나 사건이 일어나는 시대, 계절, 하루 중의 때 등을 나타내는 배경.',4,'국어'),
  ('공간적 배경','이야기 속 사건이 벌어지고 인물들이 활동하는 구체적인 장소나 환경.',4,'국어'),
  ('내적 갈등','한 인물의 마음속에서 서로 다른 생각이나 감정, 욕구가 부딪쳐 고민하는 상태.',5,'국어'),
  ('외적 갈등','이야기 속 인물이 다른 인물이나 사회, 자연환경 등 바깥의 대상과 부딪쳐 겪는 대립.',5,'국어'),
  ('공동체 의식','함께 살아가는 구성원으로서 서로를 배려하고 공동의 문제를 함께 해결하려는 마음가짐.',3,'사회'),
  ('공정 거래','시장에서 기업이나 개인이 속임수나 부당한 압력 없이 정당한 규칙에 따라 사고파는 일.',4,'사회'),
  ('합리적 소비','자신의 소득과 필요를 따져 가격·품질·만족도를 비교한 뒤 현명하게 선택해 소비하는 일.',4,'사회'),
  ('권력 분립','국가의 권력이 한 기관에 집중되지 않도록 입법·행정·사법 등으로 나누어 맡기는 원칙.',5,'사회'),
  ('대의 민주주의','국민이 선거로 대표자를 뽑아 그 대표자들이 국민을 대신해 정책을 결정하는 정치 방식.',5,'사회'),
  ('표현의 자유','개인이 자신의 생각과 의견을 말·글·예술 등으로 자유롭게 드러낼 수 있는 기본 권리.',5,'사회'),
  ('견제와 균형','여러 국가 기관이 서로의 권한 남용을 감시하고 막아 힘이 한쪽으로 치우치지 않게 하는 원리.',6,'사회'),
  ('감각 기관','눈·귀·코·혀·피부처럼 바깥의 빛·소리·냄새·맛·촉감 같은 자극을 받아들이는 몸의 기관.',4,'과학'),
  ('혈액 순환','심장의 박동으로 피가 혈관을 따라 온몸과 폐를 끊임없이 돌아다니는 현상.',4,'과학'),
  ('화석 연료','오랜 지질 시대 동안 땅속에 묻힌 생물의 유해가 열과 압력을 받아 만들어진 석탄·석유·천연가스 등의 연료.',4,'과학'),
  ('기체의 압력','기체 입자들이 끊임없이 움직이며 용기 벽이나 물체의 표면에 부딪쳐 단위 면적당 작용하는 힘.',5,'과학'),
  ('화학 반응','물질을 이루는 원자의 배열이 바뀌어 처음과는 성질이 전혀 다른 새로운 물질이 생기는 변화.',5,'과학'),
  ('독립 변인','과학 실험에서 결과에 영향을 줄 수 있는 조건 가운데 실험자가 의도적으로 다르게 하거나 일정하게 유지하는 변인.',6,'과학')
 )
 update public.curriculum_words c set definition=s.definition,band=s.band,domain=s.domain,quality_status='reviewed',
  review_flags=array['supplement_20261215'],
  review_reason='2026-12-15 DB·정적 개념은행 상태 및 난이도 동기화',
  reviewed_at=now(),updated_at=now()
 from sync s where c.word=s.word;
 update public.curriculum_words set domain='과학',updated_at=now() where word='임계점' and quality_status='reviewed';
 update public.curriculum_words set domain='수학·논리',updated_at=now() where word='편차' and quality_status='reviewed';
 insert into public.curriculum_words(word,definition,band,domain,example,confusion,contrast,source,quality_status,review_flags,review_reason,reviewed_at,updated_at)
 values
  ('예측','근거나 정보를 바탕으로 앞으로를 미리 판단함',3,'수학·논리','기상 자료를 분석하면 다음 주의 강수량을 예측할 수 있다.','추측','','offline_bank_20261215','reviewed',array['supplement_20261215'],'2026-12-15 오프라인 보완 어휘 정합성 동기화',now()),
  ('증여','살아 있는 사람이 재산을 대가 없이 주는 것',4,'사회','할머니는 자신이 가진 땅의 일부를 손녀에게 대가 없이 증여했다.','상속','증여는 살아 있는 사람이 재산을 대가 없이 주는 일이고, 상속은 사람이 죽은 뒤 재산이 이어지는 일이다.','offline_bank_20261215','reviewed',array['supplement_20261215'],'2026-12-15 오프라인 보완 어휘 정합성 동기화',now())
 on conflict(word) do update set definition=excluded.definition,band=excluded.band,domain=excluded.domain,example=excluded.example,
  confusion=excluded.confusion,contrast=excluded.contrast,quality_status=excluded.quality_status,review_flags=excluded.review_flags,
  review_reason=excluded.review_reason,reviewed_at=now(),updated_at=now();
 update vocab_private.bank_authoring_items
 set word_snapshot=jsonb_set(word_snapshot,'{domain}','"수학·논리"')
 where batch_key='vocab-bank-offline-20261014-v1' and word='예측';
 select md5((state->'users')::text) into after_users from public.app_state where user_id='06c78577-b96e-4919-b979-58683ff5946e';
 if before_users is distinct from after_users then raise exception 'Learner records changed';end if;
end $guard$;

