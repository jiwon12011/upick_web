import { mountHero, glassTilt } from './hero.js';
import { getMonthlyResults, getGrandPick, getPolls, getPoll, isDemo, POLL_WINDOW_DAYS, APP_VOTE_URL } from './data.js';
import { node, mark, stateMark, dday } from './marks.js';
import { setupDetailV2, closeAnimated, relayOpen } from './detail-v2.js';
// 꾸밈 모듈(등장·목록 전환·Grand Pick 연출)은 각각 import(): 하나를 못 받아도(네트워크·404) 목록·결과는 그대로 그린다
const optional = (path) => import(path).catch(() => ({}));
const [
  { mountGrandPick },
  { revealCards = () => {} },   // 섹션 머리(투표 목록)·카드 등장 공용(M4)
  { swapList = (box, key, render) => { const after = render(); if (typeof after === 'function') after(); } },   // 상태 필터·부문 탭의 목록 교체 전환(portfolio와 공용). 없으면 바로 교체
] = await Promise.all(['./grand-pick.js', '../reveal.js', '../list-swap.js'].map(optional));

// 상세 = v2(js/vote/detail-v2.js)
let pollOrder = [];   // 지금 목록에 보이는 순서(상세의 이전·다음용)
let listReady;        // 목록 로드 완료 신호(딥링크로 바로 열 때 순서를 기다림)

const $ = selector => document.querySelector(selector);
const number = new Intl.NumberFormat('ko-KR');
const day = new Intl.DateTimeFormat('ko-KR', {
  timeZone:'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit'
});
const date = value => {
  const parts = Object.fromEntries(day.formatToParts(new Date(value)).map(part => [part.type,part.value]));
  return `${parts.year}.${parts.month}.${parts.day}`;
};
const period = poll => date(poll.start) + ' – ' + date(poll.end);
/** 갱신 안내 한 형식: "YYYY.MM.DD 기준". 값이 없으면 빈 글자 */
const asOf = value => value ? date(value) + ' 기준' : '';
const appNote = (isDemo ? '시안용 예시 데이터 · ' : '') + '실제 투표는 유픽 앱에서 진행됩니다.';
const motion = matchMedia('(prefers-reduced-motion: reduce)');

// Render plain color blocks until the service provides media URLs.
// 배너(poll-banner)는 img를 처음부터 DOM에 넣는다 — 그래야 loading=lazy가 동작(분리된 img는 즉시 받음).
// img는 CSS에서 상자를 꽉 채우는 absolute라 로드 전에는 아래 라벨·색이 보이고, 로드되면 라벨을 지운다.
// lazy: 목록 3번째 카드부터(첫 화면 1~2장은 eager). width/height = 배너 원본 비율(1235×751) 예약.
function media(cls, url, color, label, opts = {}) {
  const box = node('span',cls);
  box.style.setProperty(cls==='place-photo' ? '--tint' : 'background-color',color || '#e7dff6');
  if (label) box.append(node('span','vote-art-label',label));
  if (url && cls==='poll-banner') {
    const image = node('img');
    image.alt = '';
    image.width = 900; image.height = 547;
    image.loading = opts.lazy ? 'lazy' : 'eager';
    image.decoding = 'async';
    image.onload = () => box.querySelector('.vote-art-label')?.remove();
    image.onerror = () => image.remove();
    image.src = url;
    box.prepend(image);
  } else if (url) {
    const image = node('img');
    image.alt = '';
    image.onload = () => { box.querySelector(".vote-art-label")?.remove(); box.prepend(image); };
    image.src = url;
  }
  return box;
}

function retry(target, action) {
  const button = node('button','vote-retry','다시 시도');
  button.onclick = action;
  target.replaceChildren(node('p',null,'정보를 불러오지 못했습니다.'),button);
}

// 부문 탭(ARIA tabs, 자동 활성화). ←/→·Home/End로 이동. 부문이 2개 미만이면 만들지 않는다.
function categoryTabs(categories, onChange) {
  const bar = $('#result-tabs');
  const panel = $('#podium');
  if (categories.length < 2) { bar.hidden = true; return; }
  const tabs = categories.map(({id,name}, i) => {
    const tab = node('button',null,name);
    tab.type = 'button';
    tab.id = 'result-tab-'+i;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls','podium');
    tab.onclick = () => { select(i); onChange(id); };
    return tab;
  });
  function select(i) {
    tabs.forEach((tab,n) => { tab.setAttribute('aria-selected',String(n===i)); tab.tabIndex = n===i ? 0 : -1; });
    panel.setAttribute('aria-labelledby',tabs[i].id);
  }
  bar.onkeydown = event => {
    const now = tabs.indexOf(document.activeElement);
    const to = {ArrowLeft:now-1,ArrowRight:now+1,Home:0,End:tabs.length-1}[event.key];
    if (now < 0 || to == null) return;
    event.preventDefault();
    const tab = tabs[(to+tabs.length)%tabs.length];
    tab.focus();
    tab.click();
  };
  panel.setAttribute('role','tabpanel');
  bar.replaceChildren(...tabs);
  bar.hidden = false;
  select(0);
  fitTabs(bar);
}

// 한 줄 세그먼트가 폭에 안 들어가면 먼저 압축(data-tight: 13px·좌우 여백 축소)해 한 줄을 지키고, 그래도 넘칠 때만 2열(data-wrap)로 접는다.
// 기준 = 실제 부문 이름이 그려진 폭(고정 브레이크포인트 아님). 측정은 한 줄 상태로 되돌린 뒤 같은 프레임 안에서 → 깜빡임 없음.
function fitTabs(bar) {
  const over = () => bar.scrollWidth > bar.clientWidth + 1;
  const fit = () => {
    delete bar.dataset.wrap;
    delete bar.dataset.tight;
    if (!over()) return;
    bar.dataset.tight = '';
    if (!over()) return;
    delete bar.dataset.tight;
    bar.dataset.wrap = '';
  };
  let frame = 0;
  addEventListener('resize', () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); });
  document.fonts?.ready.then(fit);
  fit();
}

// "2026.12.01" → 같은 해면 "12.01"만(연도는 앞의 "YYYY년 M월 결과"에 이미 있음)
const shortDate = (value, year) => { const text = date(value); return text.startsWith(year+'.') ? text.slice(5) : text; };

// 히어로는 가장 최신 달 결과 하나만(월 선택 없음). 부문 탭으로만 바뀐다.
async function monthly() {
  const podium = $('#podium');
  try {
    const results = await getMonthlyResults();
    if (!results.length) {
      podium.textContent = '아직 확정된 결과가 없습니다.';
      return;
    }
    const month = results.map(row => row.month).sort().at(-1);
    const [year,mon] = month.split('-');
    const categories = [...new Map(results.filter(row => row.category).map(row => [row.category.id,row.category])).values()];
    let category = categories[0]?.id;
    function render() {
      const result = results.find(row => row.month===month && row.category?.id===category);
      $('.vote-refresh').classList.add('is-ready');   // 예시 표기(vote-demo) 결정 뒤에 보여서 글자가 옆으로 밀리지 않게(CLS 0)
      $('#result-asof').textContent = `${year}년 ${Number(mon)}월 결과` + (result?.updatedAt ? ' · ' + shortDate(result.updatedAt, year) + ' 기준' : '');
      const key = `${category}|${result?.updatedAt ?? ''}`;
      if (!result?.ranking.length) {
        swapList(podium, key, () => podium.replaceChildren(node('p','podium-empty',result ? '결과 집계 중입니다.' : '이번 달에는 해당 부문의 결과가 없습니다.')));
        return;
      }
      const { ranking } = result;
      const list = node('ol','podium-list');
      list.setAttribute('aria-label',`${year}년 ${Number(mon)}월 이달의 픽`);
      for (const {rank,artist,votes} of ranking.slice(0,3)) {
        const item = node('li','place place-'+rank);
        const photo = media('place-photo',artist.image,artist.color);
        glassTilt(photo);
        photo.append(node('span','glass-sweep'),node('span','place-rank',rank+'위'));
        item.append(photo,node('strong',null,artist.name),node('span','place-group',artist.group),node('span','place-total',number.format(votes)+'표'));
        list.append(item);
      }
      swapList(podium, key, () => {
        if (podium.querySelector('.podium-list:not(.is-skeleton), .podium-empty')) list.classList.add('is-swap');   // 첫 진입이 아니라 탭 교체
        podium.replaceChildren(list);
      });
    }
    categoryTabs(categories, id => { category = id; render(); });
    render();
  } catch { retry(podium,monthly); }
}

// 그랜드픽: 데이터·빈 상태·재시도만 여기서. 그리기·등장 모션은 ./grand-pick.js
async function grandPick() {
  const box = $('#grand-list');
  try {
    const { year, updatedAt, artists } = await getGrandPick();
    if (year) $('#grand-year').textContent = year;
    $('#grand-asof').textContent = asOf(updatedAt);
    if (!artists.length) {
      box.replaceChildren(node('p','vote-empty','아직 표시할 뱃지 현황이 없습니다.'));
      return;
    }
    mountGrandPick?.(box, artists);
  } catch { retry(box,grandPick); }
}

// 썸네일 왼쪽 위 상태 뱃지: "진행 중 · D-n" / "종료"(모바일 작은 썸네일은 진행 중의 "D-n"만 — css).
// 배너 형제라 포스터 릴레이 스냅숏에 끼지 않는다
// 화면 읽기는 기간 줄의 sr-only 한 번만(폭과 상관없이 같게) → 뱃지는 장식으로 숨긴다
function badge(poll) {
  const el = node('span','poll-badge');
  el.setAttribute('aria-hidden','true');
  el.dataset.status = poll.status;
  el.append(mark(poll.status==='open' ? 'clock' : 'check'));
  if (poll.status==='open') el.append(node('span','poll-badge__state','진행 중 · '));
  el.append(node('span',null,dday(poll)));
  return el;
}

function card(poll, i = 0) {
  const link = node('a','poll-card');
  link.href = '#vote/'+encodeURIComponent(poll.id);
  link.dataset.status = poll.status;
  const banner = media('poll-banner',poll.banner,poll.color,poll.bannerText,{lazy:i>=2});
  const face = media('poll-avatar',poll.leader?.image,poll.leader?.color,poll.leader?.name?.slice(-1));
  face.querySelector('.vote-art-label')?.setAttribute('aria-hidden','true');
  const top = node('span','poll-art');
  top.append(banner,badge(poll),face);
  const info = node('span','poll-info');
  const summary = node('span','poll-summary');
  // 기간 줄 맨 앞 상태 아이콘 = 모바일 목록용. ≥768은 썸네일 뱃지가 대신하고 숨긴다
  const meta = node('span','poll-meta');
  // 상태는 sr-only 한 줄로만 읽는다("진행 중 D-2," / "종료,"). 아이콘(stateMark)은 보이는 표시만
  const state = stateMark(poll);
  state.setAttribute('aria-hidden','true');
  const left = dday(poll);
  meta.append(state,node('span','sr-only',(poll.status==='open' ? '진행 중 '+left : left)+', '),node('span',null,'투표기간 '+period(poll)));
  summary.append(node('strong',null,poll.title),meta);
  info.append(summary);
  if (poll.leader) {
    const lead = node('span','poll-lead');
    lead.append(node('span',null,poll.status==='open'?'현재 1위':'최종 1위'),node('b',null,poll.leader.name));
    if (poll.leader.group) lead.append(node('span','vote-group',poll.leader.group));
    info.append(lead);
  }
  link.append(top,info);
  return link;
}

// 카드 등장 = 공용(js/reveal.js · css/reveal.css): 화면 아래 15% 선, 16px .6s --ease-out, 같은 순간 들어온 카드끼리 60ms 간격

async function catalogue() {
  const list = $('#poll-list');
  const buttons = document.querySelectorAll('.vote-filter button');
  try {
    // 최근 한 달(오늘 포함 POLL_WINDOW_DAYS일) 안에 열려 있던 투표 전체. 시작 전(upcoming)은 제외.
    // 순서: 진행 중 먼저(마감 임박 순) → 종료(최근 시작 순). '전체'의 첫 카드가 지금 참여할 수 있는 투표가 되게
    const to = new Date();
    const from = new Date(+to - POLL_WINDOW_DAYS*86400000);
    const time = value => new Date(value).getTime();
    const polls = (await getPolls({from,to}))
      .filter(poll => poll.status!=='upcoming')
      .sort((a,b) => (b.status==='open') - (a.status==='open')
        || (a.status==='open' ? time(a.end)-time(b.end) : 0)
        || time(b.start)-time(a.start));
    // 지금 필터를 주소(?status)에 남긴다 → 새로고침·공유해도 같은 목록. 홈의 vote.html?status=open#polls와 같은 형식
    function remember(key) {
      const url = new URL(location.href);
      if (key==='all') url.searchParams.delete('status'); else url.searchParams.set('status',key);
      history.replaceState(history.state,'',url);
    }
    function filter(key) {
      buttons.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.status===key)));
      const visible = polls.filter(poll => key==='all'||poll.status===key);
      pollOrder = (visible.length ? visible : polls).map(poll => poll.id);
      swapList(list, visible.map(poll => poll.id).join(), () => {
        list.replaceChildren(...visible.map(card));
        if (!visible.length) list.append(node('p','vote-empty','해당하는 투표가 없습니다.'));   // 빈 상태 한 벌(css/grand-pick.css .vote-empty)
        revealCards(list.querySelectorAll(':scope > a'));
      });
    }
    buttons.forEach(b => { b.onclick=()=>{ filter(b.dataset.status); remember(b.dataset.status); }; });
    const initialStatus = new URLSearchParams(location.search).get('status');
    filter(['all', 'open', 'closed'].includes(initialStatus) ? initialStatus : 'all');
    // 히어로 칩: href(?status=open#polls)는 JS 전·실패용. 여기선 다시 불러오지 않고 필터만 바꿔 목록으로 내려간다(스크롤 방식은 CSS scroll-behavior)
    document.querySelector('.vote-jump').onclick = event => {
      if (event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
      event.preventDefault();
      filter('open');
      remember('open');
      history.replaceState(history.state,'',location.pathname+location.search+'#polls');
      $('#polls').scrollIntoView({block:'start'});
    };
  } catch { retry(list,catalogue); }
}

const dialog = $('#poll-detail');
let request = 0;
function closeDetail() {
  if (history.state?.voteOverlay) history.back();
  else {
    history.replaceState(null,'',location.pathname+location.search+'#polls');
    route();
  }
}
$('.vote-close').onclick = closeDetail;
dialog.oncancel = event => { event.preventDefault(); closeDetail(); };
dialog.onclick = event => {
  if (event.target!==dialog) return;
  const b = dialog.getBoundingClientRect();
  if (event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom) closeDetail();
};

// 상세 팝업 → 앱 투표 화면 바로가기. 주소는 data.js의 APP_VOTE_URL 한 곳에서 관리.
function appLink(poll) {
  const link = node('a','vote-app-link', poll.status==='open' ? '앱에서 투표하기' : '앱에서 보기');
  link.append(node('span',null,'↗'));
  link.lastChild.setAttribute('aria-hidden','true');
  const url = APP_VOTE_URL.replace('{id}',encodeURIComponent(poll.id));
  link.href = url;
  if (url==='#') {
    // 아직 URL 없음: 해시가 바뀌면 상세가 닫히므로 이동을 막는다.
    link.title = '앱 연결 주소 준비 중';
    link.onclick = event => event.preventDefault();
  } else {
    link.target = '_blank';
    link.rel = 'noopener';
  }
  return link;
}

async function route() {
  const token = ++request;
  if (!location.hash.startsWith('#vote/')) {
    if (dialog.open) closeAnimated(dialog);
    return;
  }
  return routeV2(token);
}

// 껍데기·이전/다음·끌어내려 닫기는 detail-v2.js, 데이터와 주소는 여기서.
let v2dir = null;
const v2 = setupDetailV2(dialog, {
  close: closeDetail,
  // 이전·다음은 기록을 쌓지 않는다 → 브라우저 '뒤로'는 언제나 '닫기'
  go(id, dir) {
    v2dir = dir;
    history.replaceState(history.state,'',location.pathname+location.search+'#vote/'+encodeURIComponent(id));
    route();
  }
});
async function routeV2(token) {
  const first = !dialog.open || dialog.classList.contains('is-closing');
  dialog.classList.remove('is-closing');
  dialog.style.translate = '';
  v2.loading(first);
  if (!dialog.open) dialog.showModal();
  const dir = v2dir; v2dir = null;
  try {
    const [poll] = await Promise.all([getPoll(decodeURIComponent(location.hash.slice(6))), listReady?.catch(()=>{})]);
    if (request!==token) return;
    v2.render(poll,{ order:pollOrder, dir, first, media, appLink, period, number, asOf:asOf(poll.updatedAt), note:appNote });
  } catch {
    if (request===token) { const box=dialog.querySelector('.vd2-board'); retry(box,route); }
  }
}

$('#poll-list').addEventListener('click',event=>{
  const link=event.target.closest('a');
  if (!link||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
  event.preventDefault();
  history.pushState({voteOverlay:true},'',link.href);
  // Poster Relay: 누른 카드의 배너가 상세 배너로 커지며 열린다(./detail-v2.js)
  relayOpen(dialog,link,route);
});
window.addEventListener('hashchange',route);
document.querySelectorAll('.vote-demo').forEach(el => { el.hidden=!isDemo; });
mountHero();
monthly();
// 단상 반짝임(podium-shine·crown, 2회)은 화면 밖에서 대기한다 — CSS .vote-stage.is-offscreen
{
  const stage = $('.vote-stage');
  if (stage) new IntersectionObserver(([entry]) => stage.classList.toggle('is-offscreen', !entry.isIntersecting)).observe(stage);
}
grandPick();
listReady = catalogue();
route();
