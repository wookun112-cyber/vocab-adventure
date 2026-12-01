// Offline, editor-reviewed short cross-curricular reading prompts.
// These are reading exposures, NEVER independent recall or mastery receipts.
// Each task has exactly one question; the answers are meaning-focused, not trivia.
export const READING_EXPOSURE_POLICY='automatic-reading-breadth-20261019';
export const READING_PASSAGES=Object.freeze([
 {id:'volcano',topic:'과학 · 화산',words:['관찰','자료','분석','변화','근거','예측','영향','전달'],
  passage:'과학자들은 화산 주변 땅의 움직임을 계속 관찰했습니다. 여러 날 모은 자료를 분석하자 땅의 높이에 작은 변화가 나타났습니다. 과학자들은 이 자료를 근거로 화산이 활동할 가능성을 예측했습니다. 그리고 주민에게 미칠 영향을 살피고 안전 수칙을 전달했습니다.',
  tasks:[
   {word:'분석',prompt:'자료를 분석했다는 말은 어떤 행동에 가장 가까울까요?',options:['자료를 읽지 않고 버리는 것','자료를 나누어 살펴 특징과 관계를 알아보는 것','자료를 남몰래 보관하는 것','자료를 다른 곳으로 옮기는 것','자료가 없어도 짐작하는 것'],correct:1,explanation:'분석은 자료를 자세히 나누어 살펴 특징과 관계를 찾아내는 일이에요.'},
   {word:'예측',prompt:'과학자들이 화산 활동을 예측할 수 있었던 이유는 무엇일까요?',options:['근거 없이 소문을 믿었기 때문에','주민의 말을 모두 무시했기 때문에','기록과 관찰 자료를 근거로 판단했기 때문에','과거 사건을 그대로 외웠기 때문에','미래의 일을 실제로 보고 왔기 때문에'],correct:2,explanation:'예측은 관찰이나 자료 같은 근거를 이용해 앞으로의 일을 판단하는 거예요.'}
  ]},
 {id:'annals',topic:'역사 · 조선 시대 기록',words:['기록','사실','관점','비교','대조','증거','해석','판단'],
  passage:'조선 시대에 일어난 사건은 여러 기록에 남았습니다. 연구자는 기록을 읽고 확인할 수 있는 사실과 작성자의 관점을 구별합니다. 서로 다른 기록을 비교하고 대조하면 같은 사건도 다르게 설명됐다는 점을 알 수 있습니다. 연구자는 증거를 살핀 뒤 그 뜻을 해석하고 신중하게 판단합니다.',
  tasks:[
   {word:'관점',prompt:'같은 사건을 기록한 사람들의 관점이 다르다는 뜻은 무엇일까요?',options:['사건이 실제로 두 번 일어났다','사람들이 바라보고 생각하는 입장이 달랐다','기록을 모두 없애야 한다','사건의 날짜가 항상 바뀐다','어느 기록이나 반드시 거짓이다'],correct:1,explanation:'관점은 어떤 대상이나 사건을 바라보는 입장이에요.'},
   {word:'대조',prompt:'서로 다른 기록을 대조하는 까닭으로 가장 적절한 것은?',options:['모든 기록을 하나로 지우려고','글씨를 더 크게 쓰려고','기록을 외우기만 하려고','차이가 나는 부분을 뚜렷하게 살피려고','기록을 읽지 않으려고'],correct:3,explanation:'대조는 둘 이상을 맞대어 차이점을 분명히 살피는 활동이에요.'}
  ]},
 {id:'water',topic:'과학 · 물의 순환',words:['순환','증발','응결','온도','변화','원인','관찰','결과'],
  passage:'바다의 물은 태양열을 받아 증발하고 공기 중으로 올라갑니다. 수증기가 차가워지면 작은 물방울로 응결해 구름이 만들어집니다. 구름에서 내린 비가 다시 강과 바다로 모이는 과정을 물의 순환이라고 합니다. 과학자는 온도 변화를 관찰해 이런 현상의 원인과 결과를 설명합니다.',
  tasks:[
   {word:'순환',prompt:'이 글에서 물이 순환한다는 것은 어떤 뜻일까요?',options:['한곳에 영원히 멈춰 있는 것','정해진 과정을 거쳐 다시 이어지는 것','비가 한 번만 내리는 것','강이 바다보다 항상 뜨거운 것','물이 없어지는 것'],correct:1,explanation:'순환은 일정한 과정이 되풀이되어 이어지는 것이에요.'},
   {word:'원인',prompt:'수증기가 식으면 물방울로 변하는 현상에서 원인에 해당하는 것은?',options:['물방울이 만들어진 사실','하늘에 구름이 있는 위치','수증기가 차가워졌다는 조건','비를 맞은 사람의 반응','강물이 모이는 장소'],correct:2,explanation:'원인은 어떤 결과가 일어나게 만든 까닭이에요.'}
  ]},
 {id:'hangul',topic:'역사 · 훈민정음',words:['문자','표현','소통','기록','의미','백성','확산','영향'],
  passage:'조선의 세종은 많은 백성이 자신의 말을 글로 쉽게 표현하기 어렵다는 문제를 살폈습니다. 훈민정음이라는 문자가 만들어지면서 사람들은 생각과 의미를 글로 기록하고 소통할 새로운 길을 얻었습니다. 새로운 글자의 사용은 시간이 흐르며 확산했고 사람들의 삶에도 영향을 주었습니다.',
  tasks:[
   {word:'소통',prompt:'이 글에서 문자로 소통한다는 뜻에 가장 가까운 것은?',options:['상대의 생각을 무조건 막는 것','서로 생각과 뜻을 주고받는 것','글을 남기지 않고 숨기는 것','사람들을 멀리 떨어뜨리는 것','옛 기록을 모두 없애는 것'],correct:1,explanation:'소통은 생각이나 뜻을 주고받는 것이에요.'},
   {word:'확산',prompt:'글자 사용이 확산했다는 말의 뜻은?',options:['글자 하나가 사라졌다','글자의 모양이 모두 같아졌다','더 많은 곳과 사람에게 퍼졌다','기록이 한곳에만 남았다','글자가 쓰이지 않게 됐다'],correct:2,explanation:'확산은 어떤 현상이나 내용이 널리 퍼지는 것이에요.'}
  ]},
 {id:'elections',topic:'사회 · 의견을 모으는 과정',words:['시민','권리','공정','대표','주장','근거','결정','책임'],
  passage:'마을에서 새로운 공원을 만들 장소를 결정하려고 시민들이 모였습니다. 누구나 의견을 말할 권리가 있지만 다른 사람의 의견도 공정하게 들어야 합니다. 한 사람은 주장을 뒷받침하는 근거를 제시했습니다. 주민을 대표하는 사람들은 다양한 생각을 듣고 결과에 책임을 지기로 했습니다.',
  tasks:[
   {word:'근거',prompt:'주장을 뒷받침하는 근거로 알맞은 것은?',options:['막연히 좋을 것 같다는 느낌','상대방의 의견을 무시하는 말','주장과 관련된 조사 결과나 확인 가능한 사실','목소리를 크게 높이는 행동','내용과 상관없는 농담'],correct:2,explanation:'근거는 생각이나 주장을 뒷받침하는 까닭이나 자료예요.'},
   {word:'공정',prompt:'사람들의 의견을 공정하게 듣는 태도로 적절한 것은?',options:['친한 사람의 말만 듣기','서로 다른 사람의 의견도 같은 기준으로 살피기','큰소리만 내는 사람의 말 따르기','나와 다른 의견은 기록하지 않기','결과를 미리 정한 뒤 듣는 척하기'],correct:1,explanation:'공정은 한쪽에 치우치지 않고 같은 기준을 적용하는 것이에요.'}
  ]},
 {id:'forest',topic:'과학 · 숲의 생태계',words:['생물','환경','관찰','관계','변화','생존','영향','원인'],
  passage:'숲에는 서로 다른 생물이 함께 살아갑니다. 식물은 햇빛과 물이 필요하고, 곤충과 새는 먹이를 얻으며 복잡한 관계를 맺습니다. 과학자들은 숲의 환경을 관찰합니다. 나무의 수가 줄어드는 변화가 나타나면 생물의 생존에 어떤 영향을 주었는지, 그 원인은 무엇인지 살펴봅니다.',
  tasks:[
   {word:'관계',prompt:'이 글에서 생물들이 관계를 맺는다는 설명으로 적절한 것은?',options:['서로 아무 영향도 주지 않는다','한 생물이 모든 생물을 만든다','서로 연결되어 영향을 주고받는다','모든 생물이 똑같이 행동한다','숲 밖에서는 생물이 없다'],correct:2,explanation:'관계는 둘 이상의 대상이 서로 관련을 맺는 것이에요.'},
   {word:'영향',prompt:'나무가 줄어들어 새의 먹이가 부족해졌다면 어떤 설명이 맞을까요?',options:['나무의 변화가 새에게 영향을 주었다','새의 먹이는 항상 똑같다','나무와 새는 전혀 관련이 없다','새가 줄어들면 숲의 시간도 멈춘다','원인은 살펴볼 필요가 없다'],correct:0,explanation:'영향은 어떤 일이 다른 대상이나 상태에 변화를 일으키는 것이에요.'}
  ]},
 {id:'independence',topic:'역사 · 독립운동',words:['독립','권리','저항','협력','책임','기록','의미','공동'],
  passage:'일제강점기에는 나라의 독립을 바라는 사람들이 여러 곳에서 활동했습니다. 사람들은 자유와 권리를 지키기 위해 부당한 지배에 저항했고, 뜻을 같이하는 사람들과 협력했습니다. 각자의 행동에는 위험과 책임이 따랐습니다. 당시의 기록은 여러 사람이 공동의 목표를 향해 노력한 의미를 전합니다.',
  tasks:[
   {word:'협력',prompt:'사람들이 협력했다는 표현의 뜻으로 알맞은 것은?',options:['서로 힘을 합쳐 목표를 향해 일했다','혼자서 다른 사람을 모두 피했다','상대방에게 모든 책임을 떠넘겼다','정보를 일부러 숨기기만 했다','서로의 의견을 전혀 듣지 않았다'],correct:0,explanation:'협력은 서로 힘을 합하여 일을 해 나가는 것이에요.'},
   {word:'저항',prompt:'부당한 지배에 저항했다는 것은 무슨 뜻일까요?',options:['아무 문제 없이 받아들였다','나쁜 상황을 더 넓혔다','부당한 일에 맞서 거부하거나 행동했다','상황을 기록하지 않았다','책임이 없다고만 말했다'],correct:2,explanation:'저항은 부당하거나 원치 않는 것에 맞서 버티거나 행동하는 것이에요.'}
  ]},
 {id:'weather',topic:'과학 · 날씨를 예측하는 일',words:['기온','관찰','자료','분석','증가','변화','예측','판단'],
  passage:'기상 연구자들은 여러 지역의 기온과 바람을 관찰해 자료를 모읍니다. 기온이 오르는 지역과 내려가는 지역을 나누어 분석하면 날씨의 변화를 이해할 수 있습니다. 구름이 늘어나는 현상처럼 변화가 증가하는 모습을 살피고, 모은 정보를 바탕으로 내일의 날씨를 예측해 판단합니다.',
  tasks:[
   {word:'증가',prompt:'구름의 양이 증가했다는 말은?',options:['구름의 양이 줄었다','구름의 양이 더 많아졌다','구름이 움직이지 않는다','구름을 관찰하지 않았다','기온을 알 수 없게 됐다'],correct:1,explanation:'증가는 수나 양이 이전보다 늘어나는 것이에요.'},
   {word:'분석',prompt:'연구자들이 자료를 분석하는 목적과 가장 가까운 것은?',options:['근거를 살피지 않기 위해','관찰한 지역을 숨기기 위해','자료를 나누어 규칙이나 특징을 찾기 위해','기온을 마음대로 바꾸기 위해','비가 내리는 것을 막기 위해'],correct:2,explanation:'분석은 자료의 특징과 관계를 자세히 살펴 알아보는 활동이에요.'}
  ]},
 {id:'trade',topic:'사회 · 물건의 가격',words:['생산','공급','수요','소비','가격','변화','분석','결과'],
  passage:'과수원에서 사과를 생산한 사람은 시장에 사과를 공급합니다. 사과를 사서 소비하려는 사람이 많아지면 수요가 늘어납니다. 공급되는 사과의 양과 사람들의 수요에 따라 가격은 달라질 수 있습니다. 상인들은 판매 자료를 분석하여 가격 변화의 원인과 결과를 살펴봅니다.',
  tasks:[
   {word:'수요',prompt:'사과를 사고 싶어 하는 사람이 많아졌을 때 증가한 것은?',options:['공급된 사과의 무게만','사과를 사려는 수요','사과의 생산 날짜','과수원의 크기만','사과가 사라지는 속도'],correct:1,explanation:'수요는 어떤 물건이나 서비스를 필요로 하여 사거나 이용하려는 정도예요.'},
   {word:'공급',prompt:'과수원에서 수확한 사과를 시장에 공급한다는 뜻은?',options:['사과를 모두 숨겨 두는 것','사과를 한 번도 기르지 않는 것','필요로 하는 곳에 사과를 내어 주는 것','사과의 맛을 모른다고 하는 것','사과를 먹어 없애는 것'],correct:2,explanation:'공급은 필요한 재화나 물건을 내어 주는 것이에요.'}
  ]}
]);
const GUIDED_PASSAGES=[
 {id:'guided-solution',topic:'과학 · 용액을 만드는 방법',words:['용매','용질','용액','용해','농도','혼합물'],
  passage:'과학 시간에 같은 양의 물을 두 컵에 담았다. 첫 컵에는 설탕 한 숟가락을, 둘째 컵에는 두 숟가락을 넣었다. 설탕을 녹이는 물은 용매이고, 물에 녹는 설탕은 용질이다. 학생들은 두 컵에 만들어진 용액의 농도를 비교했다.',
  tasks:[
   {word:'용매',prompt:'이 실험에서 용매인 것은 무엇인가요?',options:['물','설탕','설탕물','컵'],correct:0,explanation:'설탕을 녹이는 물이 용매예요.'},
   {word:'농도',prompt:'둘째 컵이 더 진하다고 판단할 근거는 무엇인가요?',options:['컵이 두 개였다.','같은 양의 물에 둘째 컵에 설탕을 더 넣었다.','첫 컵에도 설탕이 들어갔다.','과학 시간에 실험했다.'],correct:1,explanation:'용매 양이 같을 때 더 많은 설탕이 녹으면 용액이 더 진해져요.'}
  ]},
 {id:'guided-refraction',topic:'과학 · 물에 넣은 빨대',words:['굴절','반사','광원','투명','관찰','비교'],
  passage:'지우는 투명한 컵에 빨대를 비스듬히 넣었다. 물을 넣기 전에는 빨대가 곧게 보였는데, 물을 넣고 옆에서 보니 물과 공기의 경계에서 휘어 보였다. 빨대를 꺼내 관찰하니 빨대는 곧았다. 지우는 빛이 물과 공기의 경계를 지날 때 굴절했다고 설명했다.',
  tasks:[
   {word:'굴절',prompt:'이 글에서 빛이 굴절했다는 말의 뜻은 무엇인가요?',options:['빛이 없어졌다.','빛이 경계를 지나 방향이 바뀌었다.','빛이 컵 속에 갇혔다.','빨대가 실제로 구부러졌다.'],correct:1,explanation:'빛이 서로 다른 물질의 경계를 지날 때 방향이 달라지는 현상을 말해요.'},
   {word:'관찰',prompt:'빨대 자체는 구부러지지 않았다는 판단을 뒷받침하는 관찰은?',options:['컵이 투명했다.','빨대를 비스듬히 넣었다.','꺼낸 빨대가 곧았다.','물과 공기의 경계가 보였다.'],correct:2,explanation:'꺼낸 빨대의 실제 모양으로 눈에 보인 모습과 물체 자체의 모양을 비교할 수 있어요.'}
  ]},
 {id:'guided-magnet',topic:'과학 · 전선 옆 나침반',words:['자기장','자기력','전류','회로도','전자석','전압'],
  passage:'모둠은 건전지와 스위치를 연결한 전선 아래에 나침반을 놓았다. 스위치를 닫아 전류가 흐를 때만 나침반 바늘이 방향을 바꾸었다. 모둠은 전류가 흐르는 전선 주변에 자기장이 생겼다고 설명했다.',
  tasks:[
   {word:'자기장',prompt:'모둠이 자기장이 생겼다고 한 곳은 어디인가요?',options:['스위치 안쪽에만 있는 곳','전류가 흐르는 전선 주변','나침반의 북쪽 표시에만 있는 곳','건전지 밖 모든 공간'],correct:1,explanation:'본문은 전류가 흐르는 전선 주변에서 자기에 의한 영향을 설명해요.'},
   {word:'전류',prompt:'전류와 바늘 움직임의 관계를 판단할 근거는?',options:['건전지와 스위치를 샀다.','나침반을 전선 위로 멀리 옮겼다.','전류가 흐를 때만 바늘의 방향이 달라졌다.','실험 후 모둠의 발표 차례가 되었다.'],correct:2,explanation:'전류가 흐를 때와 아닐 때를 비교한 결과가 직접적인 근거예요.'}
  ]},
 {id:'guided-counterexample',topic:'수학 · 주장과 반례',words:['반례','가설','추론','검증','증명','일반화','근거'],
  passage:'하늘은 “모든 네모는 네 변의 길이가 같아”라고 말했다. 친구는 가로 6센티미터, 세로 3센티미터인 직사각형을 그렸다. 그것도 네모지만 네 변의 길이가 모두 같지는 않다. 친구는 하늘의 말이 틀렸다는 근거로 이 반례를 제시했다.',
  tasks:[
   {word:'반례',prompt:'이 글에서 반례로 제시된 것은 무엇인가요?',options:['네모라는 이름','서로 길이가 다른 변을 가진 직사각형','네 변이 같은 정사각형','가로와 세로의 합'],correct:1,explanation:'주장이 모든 네모에 해당한다는 말을 거짓으로 만드는 네모예요.'},
   {word:'근거',prompt:'이 사례 하나로 하늘의 주장을 검토할 수 있는 이유는?',options:['직사각형은 네모가 아니기 때문이다.','그림을 먼저 그렸기 때문이다.','하늘의 말이 모든 네모에 해당한다고 했기 때문이다.','네모의 넓이를 재지 않았기 때문이다.'],correct:2,explanation:'모든 경우에 참이라는 주장은 조건을 만족하지 않는 사례 하나로 반박할 수 있어요.'}
  ]},
 {id:'guided-election',topic:'사회 · 학생 회의의 결정',words:['투표','대표','다수결','소수','의견','권리','공익','합의','절차'],
  passage:'학생 회의는 운동장 사용 시간을 정했다. 각 반 대표가 말한 의견을 비교한 뒤 투표했다. 과반수가 이른 오후를 골라 다수결로 시간을 정했다. 이때 참여하기 어려운 학생의 이용 권리도 고려해, 다른 시간에 일부 공간을 열기로 했다.',
  tasks:[
   {word:'다수결',prompt:'회의가 처음 사용 시간을 정한 방식은 무엇인가요?',options:['대표 한 명의 뜻을 따랐다.','과반수가 고른 안을 선택했다.','찬반을 묻지 않고 제비를 뽑았다.','모든 사람의 동의를 기다렸다.'],correct:1,explanation:'투표에서 더 많은 학생이 선택한 쪽을 채택했어요.'},
   {word:'권리',prompt:'참여하기 힘든 학생의 사정을 고려했다는 근거는?',options:['대표가 먼저 말했다.','운동장이 있었다.','다른 시간에도 일부 공간을 열기로 했다.','투표용지를 걷었다.'],correct:2,explanation:'처음 정한 시간에 참여하지 못하는 학생에게도 이용 기회를 마련했어요.'}
  ]},
 {id:'guided-trade-history',topic:'역사 · 장터와 물자 교류',words:['교류','교역','교환','물자','물류','교통수단','무역','기록','유물'],
  passage:'지역 장터에는 산촌에서 가져온 약초와 바닷가에서 가져온 소금이 함께 놓였다. 산촌 사람은 약초를 내주고 소금을 받는 방식으로 물건을 교환했다. 장터 사람들은 물건뿐 아니라 길의 상태와 날씨 소식도 주고받았다. 장터는 지역 간 교류가 이루어지는 곳이었다.',
  tasks:[
   {word:'교류',prompt:'장터에서 이루어진 교류를 잘 설명한 것은?',options:['물건과 소식을 서로 주고받았다.','같은 지역의 물건만 갖다 놓았다.','기록을 남기지 않았다.','산촌과 바닷가가 한 마을이 되었다.'],correct:0,explanation:'서로 물건과 정보가 오가는 모습을 교류라고 설명했어요.'},
   {word:'교환',prompt:'물건의 교환에 직접 해당하는 단서는 무엇인가요?',options:['장터가 여러 곳에 있었다.','약초를 내주고 소금을 받았다.','길의 상태를 전했다.','산촌에서 날씨를 걱정했다.'],correct:1,explanation:'서로 물건을 내주고 다른 물건을 받는 행동이 교환이에요.'}
  ]},
 {id:'guided-historical-source',topic:'역사 · 기록으로 마을 살피기',words:['사료','문헌','연표','증거','자료','해석','기록','관점','유적'],
  passage:'두 지역의 기록에는 같은 장마가 다르게 남았다. 한 기록은 논에 물이 찬 날을 적었고, 다른 기록은 다리가 끊겨 장이 서지 못했다고 써 두었다. 연구자는 두 기록을 사료로 삼아 장마가 농사와 사람들의 왕래에 모두 영향을 주었다고 해석했다.',
  tasks:[
   {word:'사료',prompt:'연구자가 과거를 알아보는 사료로 이용한 것은?',options:['오늘의 일기 예보','두 지역에 남은 기록','연구자의 짐작만','논의 면적을 나타내는 오늘의 지도'],correct:1,explanation:'당시에 남은 기록을 읽어 과거의 일을 살폈어요.'},
   {word:'해석',prompt:'장마가 사람들의 왕래에 영향을 주었다는 해석의 근거는?',options:['논에 물이 찼다.','다리가 끊겨 장이 서지 못했다.','두 기록을 함께 읽었다.','지역이 둘이었다.'],correct:1,explanation:'다리가 끊기고 장이 열리지 못한 것은 사람들이 오가고 만나기 어려웠다는 단서예요.'}
  ]},
 {id:'guided-biology',topic:'과학 · 식물 세포 관찰',words:['세포벽','엽록체','세포','핵','광합성','현미경','관찰','구조'],
  passage:'학생들은 현미경으로 잎의 얇은 부분을 보았다. 각 세포의 바깥에는 경계를 이루는 단단한 부분이 보였고, 안에는 작고 초록색인 부분이 있었다. 교사는 세포벽이 모양을 유지하는 데 도움을 주고, 초록색 엽록체에서는 광합성이 일어난다고 설명했다.',
  tasks:[
   {word:'세포벽',prompt:'글에서 세포벽으로 설명한 것은 무엇인가요?',options:['세포마다 바깥의 경계를 이루는 부분','세포 안에서 보인 초록색 부분','현미경의 렌즈','잎의 겉면에 떨어진 물'],correct:0,explanation:'세포벽은 바깥쪽에 있으면서 세포의 모양을 지탱해요.'},
   {word:'엽록체',prompt:'관찰한 초록색 부분이 어떤 일을 하는지 알려 주는 단서는?',options:['잎을 얇게 떼었다.','현미경을 사용했다.','엽록체에서 광합성이 일어난다고 교사가 설명했다.','세포가 여러 개였다.'],correct:2,explanation:'엽록체를 광합성과 연결하는 실제 문장을 골라야 해요.'}
  ]},
 {id:'guided-workshop',topic:'기술 · 물건이 만들어지는 차례',words:['공정','가공','생산','원료','조립','검사','품질'],
  passage:'연필을 만드는 작업장은 나무를 자른 뒤 홈을 파고, 그 홈에 연필심을 넣는다. 이어 나무 조각을 붙이고 모양을 다듬는다. 작업자는 마지막 검사에서 심이 부러지지 않았는지 확인한다. 이렇게 연필 하나를 만드는 여러 공정이 차례로 이어진다.',
  tasks:[
   {word:'공정',prompt:'여기에서 공정은 무엇을 뜻하나요?',options:['사람들을 동등하게 대하는 태도','물건을 만드는 작업 단계','작업장의 위치','연필을 사용하는 규칙'],correct:1,explanation:'이 글에서 공정은 제품을 만들 때 거치는 작업의 단계예요.'},
   {word:'검사',prompt:'마지막 공정이 품질 확인이라는 단서는?',options:['나무를 자른다.','홈에 심을 넣는다.','나무 조각을 붙인다.','심이 부러지지 않았는지 확인한다.'],correct:3,explanation:'제품에 이상이 있는지 살피는 일이 품질 확인에 해당해요.'}
  ]},
 {id:'guided-grammar',topic:'국어 · 문장에서 행동을 받는 대상',words:['피동문','피동','주어','서술어','능동','사동문','표현'],
  passage:'한 학생이 “바람이 창문을 닫았다”라고 썼다. 다른 학생은 같은 일을 “창문이 바람에 닫혔다”라고 표현했다. 첫 문장은 행동을 일으킨 바람을 앞세운다. 둘째 문장은 피동문으로, 행동의 영향을 받은 창문을 주어로 삼는다.',
  tasks:[
   {word:'피동문',prompt:'두 문장 중 행동의 영향을 받은 대상이 주어로 나온 것은?',options:['바람이 창문을 닫았다.','창문이 바람에 닫혔다.','두 문장 모두 그렇다.','두 문장 모두 주어가 없다.'],correct:1,explanation:'닫힌 대상인 창문이 주어로 나왔어요.'},
   {word:'주어',prompt:'둘째 문장의 초점이 창문에 있다는 근거는?',options:['‘창문이’가 주어이고 창문이 닫혔다고 했다.','바람이라는 말이 들어 있다.','문장을 한 학생이 소리 내어 읽었다.','첫 문장도 창문을 언급했다.'],correct:0,explanation:'‘창문이’라는 주어와 ‘닫혔다’는 서술이 함께 단서가 돼요.'}
  ]}
];
function hash(str){let n=2166136261;for(const ch of String(str||''))n=Math.imul(n^ch.charCodeAt(0),16777619);return n>>>0}

export function chooseGuidedReading(words,seen={},seed=''){
 const names=new Set(words.map(w=>w.w));
 return [...GUIDED_PASSAGES,...READING_PASSAGES].map(p=>{
  const matches=p.words.filter(word=>names.has(word)&&p.passage.includes(word)).length;
  const assessed=p.tasks.filter(q=>names.has(q.word)&&p.passage.includes(q.word)&&!(q.word==='공정'&&p.id==='elections')).length;
  return {p,matches,assessed,tie:hash(seed+'|'+p.id)};
 }).filter(x=>x.assessed&&!seen[x.p.id])
  .sort((a,b)=>b.assessed-a.assessed||b.matches-a.matches||a.tie-b.tie)[0]?.p||null;
}

export function chooseSupplementalReading(words,seen={},seed=''){
 return chooseGuidedReading(words,seen,seed)||READING_PASSAGES.filter(p=>!seen[p.id])
  .sort((a,b)=>hash(seed+'|'+a.id)-hash(seed+'|'+b.id))[0]||null;
}

export function prepareGuidedReading(passage){
 if(!passage)return null;
 const words=passage.words.filter(word=>passage.passage.includes(word));
 return {policy:READING_EXPOSURE_POLICY,id:passage.id,passage:{...passage,words},step:0,answers:[],completed:false,exposureRecorded:false,firstExposure:true};
}
export function chooseReadingPassage(newWords=[],reviewWords=[],seed=''){
 const fresh=new Set(newWords.map(w=>typeof w==='string'?w:w?.w||w?.word));
 const review=new Set(reviewWords.map(w=>typeof w==='string'?w:w?.w||w?.word));
 const offset=hash(seed)%READING_PASSAGES.length;
 const ranked=READING_PASSAGES.map((item,i)=>{
  const novel=item.words.filter(w=>fresh.has(w)).length;
  const known=item.words.filter(w=>review.has(w)).length;
  return {item,score:novel*4+known*2,offset:(i-offset+READING_PASSAGES.length)%READING_PASSAGES.length};
 }).sort((a,b)=>b.score-a.score||a.offset-b.offset);
 return ranked[0].item;
}
export function readingPassageById(id){return READING_PASSAGES.find(item=>item.id===id)||null}
export function prepareReadingExposure(newWords=[],reviewWords=[],seed=''){
 const passage=chooseReadingPassage(newWords,reviewWords,seed);
 return {policy:READING_EXPOSURE_POLICY,id:passage.id,step:0,answers:[],completed:false,exposureRecorded:false};
}
export function recordedExposure(learner,word,day){
 const prev=learner.readingExposure||{},old=prev[word]||{};
 learner.readingExposure={...prev,[word]:{firstDay:old.firstDay||day,lastDay:day,count:Math.min(10000,(old.count||0)+1)}};
}
