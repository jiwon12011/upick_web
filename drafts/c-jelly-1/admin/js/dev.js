// 개발팀 전달 화면 + openapi.json. 모두 schema.js에서 만든다(손으로 고치는 표 없음).
import { RESOURCES, SETTINGS, TEXT_PAGES, settingFields, textItems } from './schema.js';
import { live } from './store.js';
import { h, download, toast } from './ui.js';

const TYPE = { text: '문자열', textarea: '문자열', url: '주소', date: '날짜 YYYY-MM-DD', month: '연월 YYYY-MM', number: '정수', bool: '참/거짓', select: '문자열(목록)', image: '이미지 주소', youtube: '유튜브 ID', focus: '문자열', list: '배열' };
const API = [
  ['GET', '/api/content', '공개', '사이트가 읽는 게시본 전체. { awards, ads, …, settings, texts }'],
  ['GET', '/api/content/{name}', '공개', '묶음 하나의 게시본'],
  ['GET', '/api/admin/drafts', '관리자', '고치는 중인 묶음만. { awards: { version: 3, value: [...] } }, 없으면 {}'],
  ['PUT', '/api/admin/drafts/{name}', '관리자', '묶음 전체를 임시 저장하고 새 version을 돌려줌. 받은 version을 If-Match로 보내고, 그 사이 남이 고쳤으면 409'],
  ['DELETE', '/api/admin/drafts/{name}', '관리자', '임시 저장을 버리고 게시본으로 되돌림'],
  ['POST', '/api/admin/media', '관리자', '이미지 올리기(multipart, 칸 이름 file). { url } 을 돌려줌'],
  ['GET', '/api/admin/youtube/uploads', '관리자', '유픽 채널에 올린 공개 영상 [{ id, title }] 최신순. YouTube Data API v3 playlistItems, 키는 서버에 보관'],
  ['POST', '/api/admin/publish', '관리자', '임시 저장을 게시본으로 한 번에 바꾸고 기록을 남김'],
  ['GET', '/api/admin/history', '관리자', '게시 기록(누가, 언제, 무엇을)'],
  ['POST', '/api/admin/history/{id}/restore', '관리자', '그때 내용을 임시 저장으로 되살림'],
];
const NAMES = [...Object.keys(RESOURCES), 'settings', 'texts'];
const RULES = [
  ['저장 구조', '묶음(name)마다 초안과 게시본, 버전만 있으면 돼요. 표 하나(name, draft JSON, published JSON, version, updated_by, updated_at)와 게시 기록 표 하나로 시작할 수 있어요.'],
  ['광고 영상 자동 갱신', '새 영상을 고르고 제목을 나누는 규칙은 js/ads-sync.js에 있어요. 서버에서 하루 한 번 같은 규칙으로 돌리면 버튼을 누르지 않아도 새 광고가 임시 저장에 쌓여요.'],
  ['로그인', '관리자 화면과 /api/admin 전체를 로그인 뒤에 둬요. 화면에는 로그인 기능이 들어 있지 않으니 사내 계정 연동 등 편한 방식으로 정해 주세요.'],
  ['서버 검사', '필수값, 주소(https만), 길이를 서버에서도 다시 확인해요. 글은 HTML이 아니라 일반 글자로 다루고, 줄바꿈은 \\n 이에요.'],
  ['이미지', '화면이 webp로 줄여서 보내요. 서버는 종류와 크기를 다시 확인하고, 로고 SVG는 스크립트를 제거해 주세요.'],
  ['순서', `배열 순서가 곧 화면 순서예요(${Object.values(RESOURCES).filter((r) => r.sort === 'manual').map((r) => r.label).join(', ')}). 나머지는 날짜나 개수로 화면이 정렬해요.`],
  ['투표 데이터', '월별 픽 결과와 투표 목록은 관리자에서 다루지 않아요. 앱 서버 값을 읽는 규격은 js/vote/README.md에 있어요. 그랜드픽 뱃지도 앱 서버에서 받을 수 있으면 관리자 메뉴에서 빼면 돼요.'],
  ['글 번역', '지금은 한국어만 있어요. 영어를 붙일 때는 texts 값을 { ko, en } 으로 넓히는 것을 권해요.'],
];
const flat = (fields, pre = '') => fields.flatMap((f) => [{ ...f, path: pre + f.key }, ...(f.fields ? flat(f.fields, `${pre}${f.key}[].`) : [])]);
const table = (head, rows) => h('div', { class: 'scroll', tabindex: 0 }, h('table', {}, h('thead', {}, h('tr', {}, ...head.map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((c) => h('td', {}, c)))))));
const code = (t) => h('code', {}, t);
const fieldRows = (fields) => flat(fields).map((f) => [code(f.path), TYPE[f.type], f.required ? '필수' : '', [f.label, f.auto && '자동', f.api, f.options && f.options.join(', ')].filter(Boolean).join(' · ')]);
const sample = (v) => { const c = structuredClone(v); for (const k in c) if (Array.isArray(c[k])) c[k] = c[k].slice(0, 1); return h('pre', { tabindex: 0 }, JSON.stringify(c, null, 2)); };
const fold = (title, sub, ...kids) => h('details', { class: 'fold' }, h('summary', {}, h('b', {}, title), h('small', {}, sub)), ...kids);

const request = () => `[요청] UPICK 웹사이트 관리자 백엔드

화면은 만들어져 있고, 내용을 저장하고 게시하는 서버가 필요합니다.
관리자 화면: ${location.origin + location.pathname}
명세 화면: ${location.origin + location.pathname}#/dev

필요한 것
1. API ${API.length}개 (명세 화면의 표, openapi.json)
2. 관리자 로그인
3. 이미지 저장소
4. 유튜브 채널의 새 광고 영상 자동으로 가져오기 (YouTube Data API v3 키)
5. 초기 데이터 넣기 (content.json, 지금 사이트에 있는 내용)

연결 방법
- 관리자: admin/js/api.js 의 함수 4개를 서버 호출로 바꾸고, "사이트에 반영" 버튼을 POST /api/admin/publish 에 연결
- 사이트: 데이터 파일(js/showcase/*.js, js/vote/data.js)과 HTML 글을 GET /api/content 값으로 바꾸기. 글마다 들어갈 자리는 admin/js/schema.js 의 TEXT_PAGES 에 있음

확인 부탁드리는 것
- 그랜드픽 뱃지 개수를 앱 서버에서 받아올 수 있는지
- "앱에서 투표하기" 버튼이 열 앱 주소`;

export function openapi() {
  const prop = (f) => ({ text: { type: 'string' }, textarea: { type: 'string' }, url: { type: 'string', format: 'uri' }, date: { type: 'string', format: 'date' }, month: { type: 'string', pattern: '^\\d{4}-\\d{2}$' }, number: { type: 'integer', minimum: f.min ?? 0 }, bool: { type: 'boolean' }, select: { type: 'string', enum: f.options }, image: { type: 'string' }, youtube: { type: 'string', pattern: '^[\\w-]{11}$' }, focus: { type: 'string' }, list: f.fields && { type: 'array', items: obj(f.fields) } }[f.type]);
  const obj = (fields, id) => { const req = [...new Set([...(id ? ['id'] : []), ...fields.filter((f) => f.required).map((f) => f.key)])]; return { type: 'object', ...(req.length ? { required: req } : {}), properties: { ...(id ? { id: { type: 'string' } } : {}), ...Object.fromEntries(fields.map((f) => [f.key, { ...prop(f), description: [f.label, f.api].filter(Boolean).join(' · ') }])) } }; };
  const schemas = Object.fromEntries(Object.entries(RESOURCES).map(([k, r]) => [k, { type: 'array', description: `${r.label} (${r.where})`, items: obj(r.fields, true) }]));
  schemas.settings = obj(settingFields()); schemas.texts = { type: 'object', description: '글 이름 → 글', additionalProperties: { type: 'string' } };
  schemas.content = { type: 'object', properties: Object.fromEntries(NAMES.map((n) => [n, { $ref: `#/components/schemas/${n}` }])) };
  const json = (schema) => ({ 'application/json': { schema } }), any = { oneOf: NAMES.map((n) => ({ $ref: `#/components/schemas/${n}` })) }, content = { $ref: '#/components/schemas/content' };
  const body = { 'GET /api/content': content, 'GET /api/content/{name}': any, 'GET /api/admin/drafts': { type: 'object', properties: Object.fromEntries(NAMES.map((n) => [n, { type: 'object', required: ['version', 'value'], properties: { version: { type: 'integer' }, value: { $ref: `#/components/schemas/${n}` } } }])) }, 'PUT /api/admin/drafts/{name}': { type: 'object', required: ['version'], properties: { version: { type: 'integer' } } }, 'POST /api/admin/media': { type: 'object', required: ['url'], properties: { url: { type: 'string' } } }, 'GET /api/admin/youtube/uploads': { type: 'array', items: { type: 'object', required: ['id', 'title'], properties: { id: { type: 'string' }, title: { type: 'string' } } } }, 'GET /api/admin/history': { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, by: { type: 'string' }, at: { type: 'string', format: 'date-time' }, names: { type: 'array', items: { type: 'string', enum: NAMES } } } } } };
  const paths = {};
  for (const [m, p, who, d] of API) {
    const params = [...p.matchAll(/\{(\w+)\}/g)].map(([, n]) => ({ name: n, in: 'path', required: true, schema: n === 'name' ? { type: 'string', enum: NAMES } : { type: 'string' } }));
    if (m === 'PUT') params.push({ name: 'If-Match', in: 'header', schema: { type: 'string' }, description: '마지막으로 받은 버전' });
    const out = body[`${m} ${p}`];
    (paths[p] ??= {})[m.toLowerCase()] = { summary: d, ...(params.length ? { parameters: params } : {}), ...(who === '관리자' ? { security: [{ session: [] }] } : {}),
      ...(m === 'PUT' ? { requestBody: { required: true, content: json(any) } } : p.endsWith('media') ? { requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } } } } } : {}),
      responses: { 200: { description: '성공', ...(out ? { content: json(out) } : {}) }, ...(who === '관리자' ? { 401: { description: '로그인이 필요함' } } : {}), ...(m === 'PUT' ? { 409: { description: '그 사이 다른 사람이 고침' }, 422: { description: '값이 올바르지 않음' } } : {}) } };
  }
  return { openapi: '3.0.3', info: { title: 'UPICK 관리자 API', version: '1.0.0' }, paths, components: { securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'session' } }, schemas } };
}

export function devView() {
  const copy = async () => { try { await navigator.clipboard.writeText(request()); toast('요청 글을 복사했어요. 메신저에 붙여넣어 주세요'); } catch { toast('복사하지 못했어요. 아래 글을 직접 선택해 주세요'); } };
  return h('div', { class: 'dev' },
    h('section', { class: 'card' }, h('h2', {}, '개발팀에 보낼 것'), h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn primary', onclick: copy }, '요청 글 복사'), h('button', { type: 'button', class: 'btn', onclick: () => download('openapi.json', openapi()) }, 'API 명세 받기 (openapi.json)'), h('button', { type: 'button', class: 'btn', onclick: () => download('content.json', live) }, '초기 데이터 받기 (content.json)')), h('pre', { tabindex: 0, class: 'letter' }, request())),
    h('section', { class: 'card' }, h('h2', {}, 'API'), table(['방식', '주소', '권한', '하는 일'], API.map(([m, p, w, d]) => [code(m), code(p), w, d])), h('p', { class: 'hint' }, 'name: ', NAMES.join(', '))),
    h('section', { class: 'card' }, h('h2', {}, '데이터'), ...Object.entries(RESOURCES).map(([k, r]) => fold(`${r.label}`, `${k} · ${r.where}`, table(['이름', '형식', '필수', '설명'], [[code('id'), '문자열', '필수', '바뀌지 않는 값'], ...fieldRows(r.fields.filter((f) => f.key !== 'id'))]), live[k][0] && sample(live[k][live[k].length > 1 && k === 'awards' ? 1 : 0]))),
      fold(SETTINGS.label, `settings · ${SETTINGS.where}`, table(['이름', '형식', '필수', '설명'], fieldRows(settingFields()))),
      fold('페이지 글', 'texts · 글 이름과 글을 짝지은 값', table(['이름', '페이지', '자리', '지금 글'], TEXT_PAGES.flatMap((p) => textItems(p).map((t) => [code(t.key), p.label, code(t.sel), live.texts[t.key] ?? '']))))),
    h('section', { class: 'card' }, h('h2', {}, '정해 둔 규칙'), h('dl', {}, ...RULES.flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]))));
}
