-- Keep original bank rows and past answers available for recovery.
-- Apply after 12.16.68 has been deployed so older exact-count checks are replaced.
alter table public.textbook_bank_20261125
  add column if not exists retired_at timestamptz;

do $migration$
declare
  regular_words constant text[] := array[
    '가루', '가역성', '각운', '걱정하다', '공리주의', '공시성', '관습법', '관할권',
    '그림', '기계', '기공', '기저율', '꼬리', '날짜', '내려가다', '넓다',
    '논제화', '다문화주의', '다성성', '대유법', '동치', '두운', '땀', '말하다',
    '문법성', '문장론', '문체론', '물건값', '물기', '물방울', '미리', '반론권',
    '방백', '법인세', '보통', '복호화', '볼록성', '불가역성', '불변량', '불연속',
    '비선형', '비장미', '뿌리골무', '사회계약론', '상호텍스트성', '새끼', '생물량', '선거구제',
    '선형성', '세탁기', '소개하다', '수고', '순자산', '암호화', '양태', '어휘망',
    '어휘화', '언어관', '역선택', '역진세', '열량', '열량계', '열평형', '옛날',
    '올라가다', '외부성', '외연', '위법성', '음성학', '음운론', '응결점', '응고점',
    '의무론', '의미론', '의미장', '자기력선', '자음군', '자의성', '잔돈', '잔차',
    '적응도', '전선면', '정규화', '정량화', '정량화하다', '정보량', '정보재', '제유',
    '주민세', '지시성', '참값', '채우다', '천이', '첫째', '체관', '초점화',
    '최적화', '택배', '통사론', '통시성', '통화량', '풍유법', '한계생산', '항소',
    '형태론', '화소', '화용론', '환유'
  ];
  textbook_words constant text[] := array[
    '가르치다', '가자미눈', '각운', '경수필', '곡학아세', '골계', '교월', '구밀복검',
    '귀촉도', '규방', '기껍다', '까치밥', '꾸미다', '날개', '눈부처', '닮다',
    '당숙', '닿다', '대등적', '도끼눈', '둘러보다', '말다', '맹랑', '명량',
    '묵객', '미장센', '방백', '백송골', '백월', '복합양식성', '붙이다', '비슷하다',
    '사고무친', '사랑옵다', '삭정이', '삯', '산천초목', '삼경', '삼십육계', '삼촌',
    '샛별눈', '서슬', '서슬이 퍼렇다', '소개하다', '소월', '수어지교', '수정반', '순망치한',
    '슬하', '시비지심', '식자우환', '애달프다', '야광명월', '어울리다', '여삼추', '온기',
    '용호상박', '운김', '웅숭깊다', '은자', '의관', '입김', '자규', '잔월',
    '전유', '제청하다', '종두득두', '중수필', '천신만고', '초대하다', '측은지심', '판판하다',
    '한참', '해사하다', '햇비', '형설지공', '혼백', '활유'
  ];
begin
  if (select count(*) from public.curriculum_words where word=any(regular_words)
      and (quality_status='reviewed' or 'retired_20261128'=any(review_flags))) <> 108
     or (select count(*) from public.textbook_bank_20261125 where word=any(textbook_words)) <> 78 then
    raise exception 'Vocabulary retirement target counts have changed';
  end if;

  update public.curriculum_words
  set quality_status='rejected',
      review_flags=array_append(coalesce(review_flags,'{}'::text[]),'retired_20261128'),
      updated_at=now()
  where word=any(regular_words) and quality_status='reviewed';

  update public.textbook_bank_20261125
  set retired_at=now()
  where word=any(textbook_words) and retired_at is null;
end
$migration$;

alter policy textbook_family_read on public.textbook_bank_20261125
  using ((select auth.uid()) = '06c78577-b96e-4919-b979-58683ff5946e'::uuid and retired_at is null);
