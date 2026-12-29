// 관리자 설계도 — 이 파일 하나가 ① 입력 화면 ② 필수값 검사 ③ 백엔드 명세(개발팀 전달 화면·openapi.json)를 모두 만든다.
// 항목을 추가하려면 fields에 한 줄만 더하면 세 곳에 같이 반영된다.
//
// 필드 type: text | textarea | url | date | month | number | bool | select | image | youtube | focus | list
//   required 필수 · hint 입력칸 아래 설명 · api 개발팀용 설명 · auto 서버/화면이 채우는 값(입력칸 없음)

const ymd = (s) => s && s.split('-').map(Number);
/** '2026-05-06' + '2026-07-06' → '5월 6일 ~ 7월 6일' */
export function periodText(from, to) {
  const f = (s) => { const [, m, d] = ymd(s); return `${m}월 ${d}일`; };
  return [from && f(from), to && f(to)].filter(Boolean).join(' ~ ');
}
/** '2026-10-23' + '2026-11-20' → '2026.10.23 ~ 11.20'(해가 바뀌면 연도까지) */
export function periodDots(from, to) {
  if (!from) return '';
  const a = from.replaceAll('-', '.');
  if (!to) return a;
  return `${a} ~ ${from.slice(0, 4) === to.slice(0, 4) ? to.slice(5).replace('-', '.') : to.replaceAll('-', '.')}`;
}
export const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);   // 한국 날짜
const dots = (s) => (s || '').replaceAll('-', '.');
const COUNTRIES = ['한국', '미국', '일본', '중국', '태국', '필리핀', '싱가포르', '인도네시아', '프랑스'];

export const RESOURCES = {
  awards: {
    label: '시상식', one: '시상식', group: '콘텐츠', sort: 'auto', grid: 'poster',   // grid: 사진으로 보기의 사진 비율(wide 16:9 · poster 3:4 · logo). 없으면 목록만
    where: '프로젝트 페이지 Awards · 시상식 상세',
    help: '시상식 날짜가 최근인 순서로 자동 정렬돼요. 수상자를 넣으면 상세 페이지에 바로 나와요.',
    title: (r) => r.name, sub: (r) => [r.year, r.period && `투표 ${r.period}`].filter(Boolean).join(' · '), thumb: (r) => r.poster,
    order: (a, b) => (b.sortDate || '').localeCompare(a.sortDate || ''),
    previews: (r) => [
      { label: '상세 페이지', page: 'award-detail.html', query: `?id=${encodeURIComponent(r.id)}` },
      { label: '목록', page: 'projects.html', anchor: '#awards' },
    ],
    copy: (r) => ({ ...r, name: `${r.name} (복사)`, winners: [], news: [], posterAlt: '' }),
    derive(r) {   // 사람이 두 번 입력하지 않게: 표기용 값은 날짜에서 만든다
      if (r.voteStart !== undefined || r.voteEnd !== undefined) r.period = periodText(r.voteStart, r.voteEnd);
      if (r.sortDate && !r.year) r.year = r.sortDate.slice(0, 4);
      if (!r.posterAlt && r.name) r.posterAlt = `${r.name} 포스터`;
    },
    changed(r, key) {
      if (key === 'poster') { delete r.posterLarge; delete r.posterMid; }   // 포스터를 바꾸면 옛 큰본·중간본(poster-srcset.js)을 버린다
      if (key === 'name' || key === 'poster') r.posterAlt = r.name ? `${r.name} 포스터` : '';
    },
    checks: (r) => [
      !r.poster && '포스터가 없어요',
      r.sortDate && r.sortDate < today() && !r.winners?.length && '끝난 시상식인데 수상자가 비어 있어요',
      r.winners?.some((w) => !w.photo) && `사진 없는 수상자 ${r.winners.filter((w) => !w.photo).length}명`,
    ],
    fields: [
      { key: 'name', label: '시상식 이름', type: 'text', required: true, placeholder: '예) 2027 KM CHART AWARDS' },
      { key: 'nameKo', label: '한글 이름', type: 'text', half: true, placeholder: '예) KM차트 어워즈' },
      { key: 'edition', label: '회차', type: 'text', half: true, placeholder: '예) 제2회' },
      { key: 'year', label: '연도', type: 'text', required: true, half: true, placeholder: '2027', pattern: '^\\d{4}$', patternHint: '연도를 네 자리 숫자로 적어 주세요', api: 'YYYY 문자열' },
      { key: 'sortDate', label: '시상식 날짜', type: 'date', required: true, half: true, api: '정렬 기준(최신순)' },
      { key: 'voteStart', label: '투표 시작일', type: 'date', half: true },
      { key: 'voteEnd', label: '투표 종료일', type: 'date', half: true, notBefore: 'voteStart' },
      { key: 'poster', label: '포스터', type: 'image', required: true, max: [1132, 1600], ratio: 'poster', hint: '세로 포스터. 가로 700px 이상이면 선명해요.' },
      { key: 'source', label: '참고 링크', type: 'url', hint: '날짜와 수상 결과를 확인한 곳. 사이트에는 나오지 않아요.' },
      { key: 'period', type: 'text', auto: true, api: '표기용 기간. voteStart·voteEnd로 만든다' },
      { key: 'posterAlt', type: 'text', auto: true, api: '포스터 대체 텍스트' },
      { key: 'winners', label: '수상자', type: 'list', one: '수상자', paste: ['category', 'name', 'group'], reuse: true, title: (w) => [w.group, w.name].filter(Boolean).join(' ') || '새 수상자', sub: (w) => w.category, thumb: (w) => w.photo,
        fields: [
          { key: 'category', label: '부문', type: 'text', required: true, placeholder: '예) 베스트 솔로 인기상(남)' },
          { key: 'name', label: '수상자 이름', type: 'text', required: true, half: true, placeholder: '예) 연준' },
          { key: 'group', label: '소속 그룹', type: 'text', half: true, hint: '개인 수상일 때만', placeholder: '예) 투모로우바이투게더' },
          { key: 'photo', label: '사진', type: 'image', max: [1200, 1200], hint: '개인은 600×600, 단체는 978×600 이상. 사용 허락을 받은 사진만 올려 주세요.' },
          { key: 'wide', label: '단체 사진이에요', type: 'bool', hint: '켜면 가로로 넓게, 개인 수상자 뒤에 모여서 보여요', api: 'true면 두 칸 폭으로 표시' },
          { key: 'pos', label: '얼굴 위치', type: 'focus', hint: '얼굴이 잘리면 좌우로 움직여 맞춰 주세요', api: 'CSS object-position. 예) "60% 50%"' },
        ] },
      { key: 'news', label: '관련 소식', type: 'list', one: '소식', title: (n) => n.title || '새 소식', sub: (n) => [n.source, dots(n.date)].filter(Boolean).join(' · '), thumb: (n) => n.thumb,
        fields: [
          { key: 'title', label: '기사 제목', type: 'text', required: true, hint: '기사 원문 그대로 적어 주세요' },
          { key: 'source', label: '언론사', type: 'text', required: true, half: true },
          { key: 'date', label: '날짜', type: 'date', required: true, half: true },
          { key: 'url', label: '기사 주소', type: 'url', required: true },
          { key: 'thumb', label: '썸네일', type: 'image', max: [960, 960] },
        ] },
    ],
  },

  ads: {
    label: '광고 영상', one: '광고 영상', group: '콘텐츠', sort: 'manual', addTop: true, grid: 'wide',
    where: '포트폴리오 광고 사례 · 메인 누적 광고 수',
    help: '"새 영상 가져오기"를 누르면 유픽 유튜브 채널에서 아직 없는 광고만 넣어요. 개수는 메인의 "누적 광고 수"에 자동으로 반영돼요.',
    title: (r) => r.artist, sub: (r) => [r.country, r.location].filter(Boolean).join(' · '), thumb: (r) => r.id && `https://i.ytimg.com/vi/${r.id}/mqdefault.jpg`,
    search: (r) => `${r.artist} ${r.location} ${r.title}`, filter: { key: 'country', label: '나라' },
    previews: () => [{ label: '광고 사례', page: 'portfolio.html', anchor: '#archive' }],
    idFrom: 'youtube',
    checks: () => [],
    fields: [
      { key: 'id', label: '유튜브 주소', type: 'youtube', required: true, unique: true, api: '유튜브 영상 ID(11자). 이 값이 항목의 id다. 썸네일·재생 주소는 화면이 만든다' },
      { key: 'title', label: '영상 제목', type: 'text', required: true, hint: '"제목 │ 아티스트 │ 장소" 형식이면 아래 칸이 자동으로 채워져요' },
      { key: 'artist', label: '아티스트', type: 'text', required: true, half: true },
      { key: 'country', label: '나라', type: 'select', options: COUNTRIES, required: true, half: true, api: '포트폴리오 필터 기준' },
      { key: 'location', label: '광고 장소', type: 'text', required: true, placeholder: '예) 뉴욕 타임스퀘어' },
    ],
  },

  thanks: {
    label: '감사 인사 영상', one: '감사 인사', group: '콘텐츠', sort: 'manual', grid: 'wide',
    where: '프로젝트 페이지 Thanks to',
    help: '위에 있는 영상부터 나와요.',
    title: (r) => r.artist, sub: (r) => r.title !== r.artist ? r.title : '', thumb: (r) => r.id && `https://i.ytimg.com/vi/${r.id}/mqdefault.jpg`,
    previews: () => [{ label: 'Thanks to', page: 'projects.html', anchor: '#thanks' }],
    idFrom: 'youtube',
    checks: () => [],
    fields: [
      { key: 'id', label: '유튜브 주소', type: 'youtube', required: true, unique: true, api: '유튜브 영상 ID(11자). 이 값이 항목의 id다' },
      { key: 'artist', label: '아티스트', type: 'text', required: true },
      { key: 'title', label: '제목', type: 'text', required: true },
    ],
  },

  collabs: {
    label: '콜라보', one: '콜라보', group: '콘텐츠', sort: 'manual', grid: 'wide',
    where: '프로젝트 페이지 Collaboration',
    help: '위에 있는 콜라보부터 나와요.',
    title: (r) => r.title, sub: (r) => [r.album, r.period].filter(Boolean).join(' · '), thumb: (r) => r.poster,
    previews: () => [{ label: 'Collaboration', page: 'projects.html', anchor: '#collab' }],
    copy: (r) => ({ ...r, title: `${r.title} (복사)` }),
    derive(r) { if (r.start !== undefined) r.period = periodDots(r.start, r.end); },
    checks: (r) => [!r.poster && '대표 이미지가 없어요'],
    fields: [
      { key: 'title', label: '프로젝트 이름', type: 'text', required: true, placeholder: '예) Heart of Woman' },
      { key: 'album', label: '앨범 · 부제', type: 'text' },
      { key: 'start', label: '시작일', type: 'date', required: true, half: true },
      { key: 'end', label: '종료일', type: 'date', half: true, notBefore: 'start' },
      { key: 'poster', label: '대표 이미지', type: 'image', max: [1600, 1600], hint: '가로 16:9. 1600×900을 권장해요.' },
      { key: 'text', label: '설명', type: 'textarea' },
      { key: 'period', type: 'text', auto: true, api: '표기용 기간. start·end로 만든다' },
    ],
  },

  grandPick: {
    label: '그랜드픽 뱃지', one: '아티스트', group: '콘텐츠', sort: 'auto',
    where: '투표 페이지 그랜드픽',
    help: '뱃지가 많은 순서로 자동 정렬돼요. 제목의 연도는 "기본 정보"에서 바꿔요.',
    note: '월별 픽 결과와 투표 목록은 앱 서버 값을 그대로 보여주는 자리라 여기서 고치지 않아요.',
    title: (r) => r.name, sub: (r) => r.group || '', thumb: (r) => r.image, color: (r) => r.color, badge: (r) => `뱃지 ${r.badges || 0}개`,
    order: (a, b) => (b.badges || 0) - (a.badges || 0),
    previews: () => [{ label: '그랜드픽', page: 'vote.html', anchor: '#grand-pick' }],
    checks: (r) => [/^아티스트 [A-Z]$/.test(r.name || '') && '예시 아티스트예요'],
    fields: [
      { key: 'name', label: '아티스트', type: 'text', required: true, half: true },
      { key: 'group', label: '소속 그룹', type: 'text', half: true },
      { key: 'badges', label: '뱃지 개수', type: 'number', required: true, min: 0 },
      { key: 'image', label: '사진', type: 'image', max: [600, 600], hint: '정사각 사진. 없으면 색 동그라미와 이름 첫 글자로 보여요.' },
      { key: 'color', type: 'text', auto: true, api: '사진이 없을 때 배경색(HEX)' },
    ],
  },

  history: {
    label: '회사 연혁', one: '연혁', paste: ['date', 'text'], example: (r) => /\(예시\)/.test(r.text || ''), group: '회사 소개', sort: 'auto',
    where: '소개 페이지 회사연혁',
    help: '연도와 월에 맞춰 자동으로 자리를 잡아요. 가장 최근 해에 NOW 표시가 붙어요.',
    title: (r) => r.text, sub: (r) => dots(r.date),
    order: (a, b) => (b.date || '').localeCompare(a.date || ''),
    previews: (r) => [{ label: '회사연혁', page: 'about.html', anchor: r.date ? `#ab-y${r.date.slice(0, 4)}` : '#ab-history', gap: 160 }],
    checks: (r) => [/\(예시\)/.test(r.text || '') && '예시 문구예요'],
    fields: [
      { key: 'date', label: '연월', type: 'month', required: true, api: 'YYYY-MM' },
      { key: 'text', label: '내용', type: 'text', required: true, placeholder: '예) 유픽 앱 출시' },
    ],
  },

  press: {
    label: '언론보도', one: '기사', paste: ['date', 'outlet', 'title', 'url'], example: (r) => r.outlet === '매체명' || /들어갑니다/.test(r.title || ''), group: '회사 소개', sort: 'auto',
    where: '소개 페이지 언론보도',
    help: '"대표 기사"는 위쪽 큰 카드로, 나머지는 아래 목록으로 최신순으로 나와요.',
    title: (r) => r.title, sub: (r) => [r.outlet, dots(r.date)].filter(Boolean).join(' · '), thumb: (r) => r.thumb, badge: (r) => r.featured && '대표 기사',
    order: (a, b) => (b.date || '').localeCompare(a.date || ''),
    previews: () => [{ label: '언론보도', page: 'about.html', anchor: '#ab-press' }],
    checks: (r) => [(r.outlet === '매체명' || /들어갑니다/.test(r.title || '')) && '예시 기사예요'],
    fields: [
      { key: 'title', label: '기사 제목', type: 'text', required: true, hint: '기사 원문 그대로 적어 주세요' },
      { key: 'outlet', label: '언론사', type: 'text', required: true, half: true },
      { key: 'date', label: '날짜', type: 'date', required: true, half: true },
      { key: 'url', label: '기사 주소', type: 'url', required: true },
      { key: 'featured', label: '대표 기사로 올리기', type: 'bool', hint: '큰 카드는 3장이 가장 보기 좋아요' },
      { key: 'thumb', label: '썸네일', type: 'image', max: [1280, 1280], when: (r) => r.featured, hint: '가로 16:10 사진' },
    ],
  },

  partners: {
    label: '파트너사', one: '파트너', group: '회사 소개', sort: 'manual', grid: 'logo',
    where: '소개 페이지 파트너십',
    help: '로고 크기는 비율에 맞춰 자동으로 맞춰져요.',
    title: (r) => r.name, sub: () => '', thumb: (r) => r.logo, contain: true,
    previews: () => [{ label: '파트너십', page: 'about.html', anchor: '#ab-partners' }],
    checks: () => [],
    fields: [
      { key: 'name', label: '회사 이름', type: 'text', required: true },
      { key: 'logo', label: '로고', type: 'image', required: true, max: [640, 320], svg: true, size: true, contain: true, hint: '배경이 투명한 SVG나 PNG가 가장 깨끗해요' },
      { key: 'boxed', label: '검은 배경 로고예요', type: 'bool' },
      { key: 'width', type: 'number', auto: true, api: '로고 원본 가로(px). 업로드 때 잰다' },
      { key: 'height', type: 'number', auto: true, api: '로고 원본 세로(px)' },
    ],
  },
};

/** 한 벌만 있는 값(지표·링크·회사 정보) */
export const SETTINGS = {
  label: '기본 정보', where: '메인 지표 · 다운로드 · 모든 페이지 푸터',
  sections: [
    { title: '메인 지표', anchor: { page: 'index.html', anchor: '.c-breath', offset: .8 }, note: '누적 광고 수는 광고 영상 개수로 자동 계산돼요.', fields: [
      { key: 'members', label: '누적 가입자', type: 'number', required: true, min: 0, half: true, hint: '큰 숫자(12M+)는 자동으로 계산돼요' },
      { key: 'countries', label: '유저 국가 수', type: 'number', required: true, min: 0, half: true },
    ] },
    { title: '투표', anchor: { page: 'vote.html', anchor: '#grand-pick' }, fields: [
      { key: 'grandPickYear', label: '그랜드픽 연도', type: 'number', required: true, min: 2022, half: true, hint: '매년 이 숫자만 바꾸면 돼요' },
      { key: 'appVoteUrl', label: '"앱에서 투표하기" 주소', type: 'text', placeholder: '예) https://link.upick.app/vote/{id}', pattern: '^(https://|upick://|#$)', patternHint: 'https:// 또는 upick:// 로 시작해야 해요', hint: '{id} 자리에 투표 번호가 들어가요. 정해지지 않았으면 #' },
    ] },
    { title: '앱 다운로드', anchor: { page: 'index.html', anchor: '#download' }, fields: [
      { key: 'playUrl', label: 'Google Play', type: 'url', required: true },
      { key: 'appStoreUrl', label: 'App Store', type: 'url', required: true },
    ] },
    { title: '공식 채널', anchor: { page: 'about.html', anchor: '.upf2' }, note: '비워 두면 푸터에서 그 아이콘이 사라져요.', fields: [
      { key: 'x', label: 'X', type: 'url' }, { key: 'instagram', label: 'Instagram', type: 'url' }, { key: 'youtube', label: 'YouTube', type: 'url' }, { key: 'tiktok', label: 'TikTok', type: 'url' },
      { key: 'naverBlog', label: '네이버 블로그', type: 'url' }, { key: 'weibo', label: 'Weibo', type: 'url' }, { key: 'xiaohongshu', label: '샤오홍슈', type: 'url' },
    ] },
    { title: '회사 정보', anchor: { page: 'about.html', anchor: '.upf2' }, fields: [
      { key: 'address', label: '주소', type: 'text', required: true },
      { key: 'bizNo', label: '사업자등록번호', type: 'text', required: true, half: true },
      { key: 'mailOrderNo', label: '통신판매업신고', type: 'text', required: true, half: true },
      { key: 'email', label: '문의 메일', type: 'text', required: true, pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$', patternHint: '메일 주소 형식을 확인해 주세요' },
    ] },
  ],
};
export const settingFields = () => SETTINGS.sections.flatMap((s) => s.fields);

/** 페이지 글: key = 저장 이름(바꾸지 않는다), sel = 그 글이 있는 자리. [key, 라벨, sel] */
export const TEXT_PAGES = [
  { id: 'main', label: '메인', page: 'index.html', locked: '첫 화면 큰 제목과 원판 문구는 글자마다 움직임이 걸려 있어 개발팀에 요청해 주세요.', sections: [
    { title: '이용 방법', anchor: '.c-flow', items: [
      ['main.step1.title', '01 제목', '#vote'], ['main.step1.desc', '01 설명', '#vote + .c-step__desc'], ['main.step1.link', '01 버튼', '#vote ~ .c-step__link'],
      ['main.step2.title', '02 제목', '#check'], ['main.step2.desc', '02 설명', '#check + .c-step__desc'],
      ['main.step3.title', '03 제목', '#win'], ['main.step3.desc', '03 설명', '#win + .c-step__desc'], ['main.reward.chip', '전광판 장소', '.c-reward__chip'] ] },
    { title: '팬 광고', anchor: '#fans', items: [
      ['main.fans.eyebrow', '작은 제목', '#fans .c-sec__eyebrow'], ['main.fans.title', '제목', '#reel-title'], ['main.fans.lead', '설명', '#fans .c-sec__lead'], ['main.fans.link', '버튼', '.c-reel__more > span'] ] },
    { title: '앱 다운로드', anchor: '#download', items: [
      ['main.get.label', '작은 제목', '#download .get-label'], ['main.get.title1', '제목 첫 줄', '#get-title .c-get__rise'], ['main.get.title2', '제목 둘째 줄', '#get-title b'], ['main.get.lead', '설명', '#download .get-copy > p'] ] } ] },
  { id: 'sns', label: '메인 · SNS', page: 'assets/bento-reference.html', sections: [
    { title: 'SNS 소개', anchor: '.sec-head', items: [
      ['sns.eyebrow', '작은 제목', '.sec-head__eyebrow'], ['sns.title', '제목', '.sec-head__title'], ['sns.lead', '설명', '.sec-head__lead'] ] } ] },
  { id: 'vote', label: '투표', page: 'vote.html', sections: [
    { title: '이달의 픽', anchor: '#monthly', items: [
      ['vote.hero.eyebrow', '작은 제목', '#monthly .ab-hero__eyebrow'], ['vote.hero.title1', '큰 제목 첫 줄', '#monthly-title > span:nth-child(1) b'], ['vote.hero.title2', '큰 제목 둘째 줄', '#monthly-title > span:nth-child(2) b'],
      ['vote.hero.lead', '설명', '.vote-intro > p'], ['vote.hero.leadStrong', '설명 강조', '.vote-intro > p strong'], ['vote.hero.link', '버튼', '.vote-jump'], ['vote.hero.refresh', '갱신 안내', '.vote-refresh > span:first-child'] ] },
    { title: '그랜드픽', anchor: '#grand-pick', items: [
      ['vote.grand.eyebrow', '작은 제목', '#grand-pick .ab-eyebrow'], ['vote.grand.title', '제목', '#grand-title'], ['vote.grand.lead', '설명', '#grand-pick .ab-lead'] ] },
    { title: '투표 목록', anchor: '#polls', items: [ ['vote.polls.eyebrow', '작은 제목', '#polls .ab-eyebrow'], ['vote.polls.title', '제목', '#poll-title'] ] } ] },
  { id: 'portfolio', label: '포트폴리오', page: 'portfolio.html', sections: [
    { title: '첫 화면', anchor: '#show-top', items: [
      ['portfolio.hero.eyebrow', '작은 제목', '#sc-title'], ['portfolio.hero.title1', '큰 제목 첫 줄', '.sc-mark > span:nth-child(1) b'], ['portfolio.hero.title2', '큰 제목 둘째 줄', '.sc-mark > span:nth-child(2) b'],
      ['portfolio.hero.copyStrong', '설명 강조', '.sc-copy b'], ['portfolio.hero.copy', '설명 이어지는 글', '.sc-copy'], ['portfolio.hero.link', '버튼', '#show-top .sc-links a'] ] },
    { title: '유픽 전광판', anchor: '#portfolio-feature', items: [
      ['portfolio.feature.title', '제목', '#feature-title > span'], ['portfolio.feature.body', '본문', '.feature-caption > p:nth-of-type(1)'], ['portfolio.feature.strong', '마무리 글', '.feature-caption > p:nth-of-type(2)'] ] },
    { title: '광고 사례', anchor: '#archive', items: [ ['portfolio.archive.eyebrow', '작은 제목', '#archive .ab-eyebrow'], ['portfolio.archive.title', '제목', '#archive-heading'] ] } ] },
  { id: 'projects', label: '프로젝트', page: 'projects.html', sections: [
    { title: '첫 화면', anchor: '#show-top', items: [
      ['projects.hero.eyebrow', '작은 제목', '#sc-title'], ['projects.hero.title1', '큰 제목 첫 줄', '.sc-mark > span:nth-child(1) b'], ['projects.hero.title2', '큰 제목 둘째 줄', '.sc-mark > span:nth-child(2) b'],
      ['projects.hero.copyStrong', '설명 강조', '.sc-copy b'], ['projects.hero.copy', '설명 이어지는 글', '.sc-copy'] ] },
    { title: '시상식', anchor: '#awards', items: [ ['projects.awards.eyebrow', '작은 제목', '#awards .ab-eyebrow'], ['projects.awards.title', '제목', '#award-heading'], ['projects.awards.lead', '설명', '#awards .ab-lead'] ] },
    { title: '감사 인사', anchor: '#thanks', items: [ ['projects.thanks.eyebrow', '작은 제목', '#thanks .ab-eyebrow'], ['projects.thanks.title', '제목', '#thanks-heading'] ] },
    { title: '콜라보', anchor: '#collab', items: [ ['projects.collab.eyebrow', '작은 제목', '#collab .ab-eyebrow'], ['projects.collab.title', '제목', '#collab-heading'] ] } ] },
  { id: 'about', label: '소개', page: 'about.html', locked: '첫 화면의 AHEAD KOREA 글자는 움직임이 걸려 있어 개발팀에 요청해 주세요.', sections: [
    { title: '핵심가치', anchor: '#ab-values', items: [
      ['about.values.eyebrow', '작은 제목', '#ab-values .ab-eyebrow'], ['about.values.title', '제목', '#ab-values-title'],
      ...[1, 2, 3, 4].flatMap((n) => [[`about.values.${n}.title`, `0${n} 이름`, `.ab-value:nth-child(${n}) .ab-value__title`], [`about.values.${n}.desc`, `0${n} 설명`, `.ab-value:nth-child(${n}) .ab-value__desc`]]) ] },
    ...[['history', '회사연혁'], ['press', '언론보도'], ['partners', '파트너십']].map(([id, title]) => ({ title, anchor: `#ab-${id}`, items: [
      [`about.${id}.eyebrow`, '작은 제목', `#ab-${id} .ab-eyebrow`], [`about.${id}.title`, '제목', `#ab-${id}-title`], [`about.${id}.lead`, '설명', `#ab-${id} .ab-lead`] ] })) ] },
];
export const textItems = (p) => p.sections.flatMap((s) => s.items.map(([key, label, sel]) => ({ key, label, sel, section: s })));

/** 항목 하나 검사 → { 필드key(또는 'winners.0.name'): 메시지 } */
export function validate(fields, row, siblings = [], prefix = '') {
  const out = {};
  for (const f of fields) {
    if (f.auto || (f.when && !f.when(row))) continue;
    const v = row[f.key], empty = v === undefined || v === null || v === '';
    const put = (m) => { out[prefix + f.key] = m; };
    if (f.type === 'list') { (v || []).forEach((r, i) => Object.assign(out, validate(f.fields, r, [], `${prefix}${f.key}.${i}.`))); continue; }
    if (empty) { if (f.required) put('꼭 채워야 하는 칸이에요'); continue; }
    if (f.type === 'url' && !/^https?:\/\/[^\s]+\.[^\s]+/.test(v)) put('https:// 로 시작하는 주소를 넣어 주세요');
    if (f.type === 'youtube' && !/^[\w-]{11}$/.test(v)) put('유튜브 영상 주소가 아니에요');
    if (f.type === 'number' && !(Number.isInteger(v) && v >= (f.min ?? -Infinity))) put(`${f.min ?? 0} 이상의 숫자로 적어 주세요`);
    if (f.pattern && !new RegExp(f.pattern).test(v)) put(f.patternHint);
    if (f.notBefore && row[f.notBefore] && v < row[f.notBefore]) put('시작일보다 빨라요');
    if (f.unique && siblings.some((s) => s !== row && s[f.key] === v)) put('이미 등록된 영상이에요');
  }
  return out;
}
