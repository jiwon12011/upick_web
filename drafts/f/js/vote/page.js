import { EASE } from '../ease.js';   // 등장 이징 공용(EASE.out = CSS --ease-out)
import { mountHero, monthPicker, glassTilt } from './hero.js';
import { getMonthlyResults, getGrandPick, getPolls, getPoll, isDemo, POLL_WINDOW_DAYS, APP_VOTE_URL } from './data.js';
import { node, mark, stateMark, statusLabel } from './marks.js';
import { setupDetailV2, closeAnimated } from './detail-v2.js';

// 상세는 v2가 기본. ?detail=v1 이면 이전 팝업.
const detailV2 = new URLSearchParams(location.search).get('detail')!=='v1'; // 기본 = 새 상세(v2). 이전 팝업 비교: ?detail=v1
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
}

async function monthly() {
  const podium = $('#podium');
  const select = $('#months');
  try {
    const results = await getMonthlyResults();
    if (!results.length) {
      podium.textContent = '아직 확정된 결과가 없습니다.';
      return;
    }
    // 월 목록은 모든 부문의 합집합 → 부문을 바꿔도 보던 달이 유지된다. 없는 조합은 빈 상태로.
    const months = [...new Set(results.map(row => row.month))].sort().reverse();
    const categories = [...new Map(results.filter(row => row.category).map(row => [row.category.id,row.category])).values()];
    let month = months[0];
    let category = categories[0]?.id;
    function render() {
      const result = results.find(row => row.month===month && row.category?.id===category);
      $('#result-asof').textContent = asOf(result?.updatedAt);
      if (!result?.ranking.length) {
        podium.replaceChildren(node('p','podium-empty',result ? '결과 집계 중입니다.' : '이 달에는 해당 부문의 결과가 없습니다.'));
        return;
      }
      const { ranking } = result;
      const list = node('ol','podium-list');
      list.setAttribute('aria-label',month+' 이달의 픽');
      for (const {rank,artist,votes} of ranking.slice(0,3)) {
        const item = node('li','place place-'+rank);
        const photo = media('place-photo',artist.image,artist.color);
        glassTilt(photo);
        photo.append(node('span','glass-sweep'),node('span','place-rank',rank+'위'));
        item.append(photo,node('strong',null,artist.name),node('span','place-group',artist.group),node('span','place-total',number.format(votes)+'표'));
        list.append(item);
      }
      podium.replaceChildren(list);
    }
    categoryTabs(categories, id => { category = id; render(); });
    monthPicker(months, index => { month = months[index]; render(); });
  } catch { retry(podium,monthly); }
}

// 그랜드픽: 아티스트 한 명 = 카드 한 장. 목표(goal)가 뱃지 칸 수 — 칸은 선으로 이어진 트랙(켜진 칸까지 금색 선).
// 다 모은 카드는 CSS(data-state=done)가 금테로 구분하고, 화면 칩 대신 낭독 문장에만 '목표 달성'을 덧붙인다.
async function grandPick() {
  const box = $('#grand-list');
  try {
    const { goal, updatedAt, artists } = await getGrandPick();
    $('#grand-asof').textContent = asOf(updatedAt);
    if (!artists.length) {
      box.replaceChildren(node('p','vote-empty','아직 표시할 달성 현황이 없습니다.'));
      return;
    }
    const list = node('ul','grand-list');
    for (const {artist,badges} of artists) {
      const row = node('li','grand-row');
      const done = badges >= goal;
      row.dataset.state = done ? 'done' : badges > 0 ? 'going' : 'none';
      const name = node('span','grand-name');
      name.append(node('strong',null,artist.name));
      if (artist.group) name.append(node('span','vote-group',artist.group));
      const count = node('span','grand-count');
      count.append(node('span','sr-only',`뱃지 ${goal}개 중 ${badges}개${done ? ', 목표 달성' : ''}`));
      const figure = node('span','grand-figure');
      figure.setAttribute('aria-hidden','true');
      figure.append(node('b',null,badges),'/'+goal);
      count.append(figure);
      const cells = node('span','grand-badges');
      cells.setAttribute('aria-hidden','true');
      if (goal > 6) cells.dataset.many = '';   // 칸이 많으면 선 없이 줄바꿈(CSS)
      for (let i=0; i<goal; i++) {
        const slot = node('span', i<badges ? 'grand-slot is-on' : 'grand-slot');
        slot.style.setProperty('--i',i);      // 선 채우기 지연(CSS grand-line)
        slot.append(mark(i<badges ? 'badge' : 'badge-off'));
        cells.append(slot);
      }
      row.append(media('vote-face',artist.image,artist.color,artist.name.slice(-1)),name,count,cells);
      list.append(row);
    }
    box.replaceChildren(list);
    if (!motion.matches) grandReveal.observe(list);
  } catch { retry(box,grandPick); }
}

// 그랜드픽 등장(처음 보일 때 1회): 카드 올라오기 → 켜진 뱃지 차례로 채우기 + 앞 선 긋기(CSS).
// from만 지정 + backwards — 애니메이션이 안 돌면 처음부터 끝 상태(기본 상태)가 그대로 보인다.
const grandReveal = new IntersectionObserver(entries => {
  for (const {target,isIntersecting} of entries) {
    if (!isIntersecting) continue;
    grandReveal.unobserve(target);
    if (motion.matches) continue;
    [...target.children].forEach((row,i) => {
      const delay = i*60;
      row.animate([{opacity:0,translate:'0 16px'},{opacity:1,translate:'0 0'}],
        {duration:420,delay,easing:EASE.out,fill:'backwards'});
      row.style.setProperty('--d',delay+'ms');
      row.classList.add('is-filling');
      const on = row.querySelectorAll('.grand-slot.is-on .vote-mark');
      on.forEach((badge,k) => badge.animate([{opacity:0,scale:.6},{opacity:1,scale:1}],
        {duration:260,delay:delay+200+k*70,easing:EASE.out,fill:'backwards'}));
      // 선 애니메이션이 끝나면 표식 정리(다시 그려지지 않게)
      setTimeout(() => row.classList.remove('is-filling'), delay+200+on.length*70+300);
    });
  }
},{threshold:.2});

function card(poll, i = 0) {
  const link = node('a','poll-card');
  link.href = '#vote/'+encodeURIComponent(poll.id);
  const banner = media('poll-banner',poll.banner,poll.color,poll.bannerText,{lazy:i>=2});
  const face = media('poll-avatar',poll.leader?.image,poll.leader?.color,poll.leader?.name?.slice(-1));
  face.querySelector('.vote-art-label')?.setAttribute('aria-hidden','true');
  const top = node('span','poll-art');
  top.append(banner,face);
  const info = node('span','poll-info');
  const summary = node('span','poll-summary');
  // 상태칩은 배너 밖 — 기간 줄 맨 앞(상세 팝업 .vd2-meta와 같은 방식). 배너 속 글자를 가리던 문제(F-SUB-R1-QA #8)
  const meta = node('span','poll-meta');
  meta.append(stateMark(poll),node('span',null,'투표기간 '+period(poll)));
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

const reveal = new IntersectionObserver(entries => {
  for (const {target,isIntersecting} of entries) {
    if (!isIntersecting) continue;
    reveal.unobserve(target);
    if (!motion.matches) target.animate([{opacity:0,translate:'0 24px'},{opacity:1,translate:'0 0'}],
      {duration:540,easing:EASE.out});
  }
});

async function catalogue() {
  const list = $('#poll-list');
  const buttons = document.querySelectorAll('.vote-filter button');
  try {
    // 최근 한 달(오늘 포함 POLL_WINDOW_DAYS일) 안에 열려 있던 투표 전체. 시작 전(upcoming)은 제외.
    const to = new Date();
    const from = new Date(+to - POLL_WINDOW_DAYS*86400000);
    const polls = (await getPolls({from,to}))
      .filter(poll => poll.status!=='upcoming')
      .sort((a,b)=>new Date(b.start)-new Date(a.start));
    function filter(key) {
      buttons.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.status===key)));
      const visible = polls.filter(poll => key==='all'||poll.status===key);
      pollOrder = (visible.length ? visible : polls).map(poll => poll.id);
      reveal.disconnect();
      list.replaceChildren(...visible.map(card));
      if (!visible.length) list.append(node('p',null,'해당하는 투표가 없습니다.'));
      for (const link of list.children) reveal.observe(link);
    }
    buttons.forEach(b => { b.onclick=()=>filter(b.dataset.status); });
    const initialStatus = new URLSearchParams(location.search).get('status');
    filter(['all', 'open', 'closed'].includes(initialStatus) ? initialStatus : 'all');
    document.querySelector('.vote-jump').onclick=()=>filter('open');
  } catch { retry(list,catalogue); }
}

const dialog = $('#poll-detail');
const body = $('#detail-body');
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

function rankingList(ranking) {
  const list = node('ol','vote-standings');
  const total = ranking.reduce((sum,row)=>sum+row.votes,0);
  for (const {rank,artist,votes} of ranking) {
    const row = node('li');
    const share = total ? votes/total*100 : 0;
    const line = node('div','vote-bar');
    line.style.setProperty('--share',share+'%');
    row.append(node('strong',null,rank+'위'),node('b',null,artist.name),
      node('span',null,number.format(votes)+'표'),line);
    list.append(row);
  }
  return list;
}

// 상세 팝업 → 앱 투표 화면 바로가기. 주소는 data.js의 APP_VOTE_URL 한 곳에서 관리.
function appLink(poll) {
  const link = node('a','vote-app-link','앱에서 투표하기');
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
    if (dialog.open) detailV2 ? closeAnimated(dialog) : dialog.close();
    return;
  }
  if (detailV2) return routeV2(token);
  const title = node('h2',null,'투표 정보');
  title.id = 'detail-title';
  body.replaceChildren(title,node('p',null,'불러오는 중…'));
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  try {
    const poll = await getPoll(decodeURIComponent(location.hash.slice(6)));
    if (request!==token) return;
    title.textContent=poll.title;
    const heading = poll.status==='open'?'투표 현황':'최종 결과';
    body.replaceChildren(node('small',null,statusLabel(poll)+' · '+period(poll)),title,
      ...(poll.description ? [node('p',null,poll.description)] : []),appLink(poll),node('h3',null,heading),
      poll.ranking.length ? rankingList(poll.ranking) : node('p',null,'아직 투표 결과가 없습니다.'),
      node('small',null,[asOf(poll.updatedAt),appNote].filter(Boolean).join(' · ')));
  } catch {
    if (request===token) { retry(body,route); body.prepend(title); }
  }
}

// v2: 껍데기·이전/다음·끌어내려 닫기는 detail-v2.js, 데이터와 주소는 여기서.
let v2, v2dir = null;
if (detailV2) v2 = setupDetailV2(dialog, {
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
  route();
});
window.addEventListener('hashchange',route);
document.querySelectorAll('.vote-demo').forEach(el => { el.hidden=!isDemo; });
mountHero();
monthly();
grandPick();
listReady = catalogue();
route();
