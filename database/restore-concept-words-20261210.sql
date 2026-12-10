-- Optional additive sync for restored textbook concept terms (no learner state changes).
update public.curriculum_words
 set quality_status = 'approved',
     review_flags = array_remove(coalesce(review_flags, '{}'), 'context_only_expression'),
     review_reason = '2026-12-10 초4~초6 및 중등 기초 교과 핵심 개념어 복원',
     reviewed_at = now(),
     updated_at = now()
 where word in ('높임 표현', '글의 짜임', '관용 표현', '시간적 배경', '공간적 배경', '내적 갈등', '외적 갈등', '공동체 의식', '공정 거래', '합리적 소비', '권력 분립', '대의 민주주의', '표현의 자유', '견제와 균형', '감각 기관', '혈액 순환', '화석 연료', '기체의 압력', '화학 반응', '독립 변인');
