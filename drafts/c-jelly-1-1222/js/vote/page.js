import { mountHero, monthPicker, glassTilt } from './hero.js';
import { getMonthlyResults, getPolls, getPoll, isDemo } from './data.js';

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
const statusLabel = poll => poll.status === 'open' ? '진행 중' : '종료';
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

// Render plain color blocks until the service provides media URLs.
function media(cls, url, color, label) {
  const box = node('span',cls);
  box.style.setProperty(cls==='place-photo' ? '--tint' : 'background-color',color || '#e7dff6');
  if (label) box.append(node('span','vote-art-label',label));
  if (url) {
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

async function monthly() {
  const podium = $('#podium');
  const select = $('#months');
  try {
    const results = await getMonthlyResults();
    if (!results.length) {
      podium.textContent = '아직 확정된 결과가 없습니다.';
      return;
    }
    function render(index) {
      const { month, ranking } = results[index];
      const list = node('ol','podium-list');
      list.setAttribute('aria-label',month+' 이달의 픽');
      for (const {rank,artist,votes} of ranking.slice(0,3)) {
        const item = node('li','place place-'+rank);
        const photo = media('place-photo',artist.image,artist.color);
        glassTilt(photo);
        photo.append(node('span','glass-sweep'),node('span','place-rank',rank+'위'));
        item.append(photo,node('strong',null,artist.name),node('span','place-total',number.format(votes)+'표'));
        list.append(item);
      }
      podium.replaceChildren(ranking.length ? list : node('p',null,'결과 집계 중입니다.'));
    }
    monthPicker(results.map(result=>result.month),render);
  } catch { retry(podium,monthly); }
}

function card(poll) {
  const link = node('a','poll-card');
  link.href = '#vote/'+encodeURIComponent(poll.id);
  const banner = media('poll-banner',poll.banner,poll.color,poll.bannerText);
  const badge = node('span','poll-state',statusLabel(poll));
  badge.dataset.status = poll.status;
  const face = media('poll-avatar',poll.leader?.image,poll.leader?.color);
  const top = node('span','poll-art');
  top.append(banner,badge,face);
  const info = node('span','poll-info');
  const summary = node('span','poll-summary');
  summary.append(node('strong',null,poll.title),node('span',null,'투표기간 '+period(poll)));
  info.append(summary);
  if (poll.leader) {
    const lead = node('span','poll-lead');
    lead.append(node('span',null,poll.status==='open'?'현재 1위':'최종 1위'),node('b',null,poll.leader.name));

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
      {duration:540,easing:'cubic-bezier(.16,1,.3,1)'});
  }
});

async function catalogue() {
  const list = $('#poll-list');
  const buttons = document.querySelectorAll('.vote-filter button');
  try {
    const polls = (await getPolls()).sort((a,b)=>new Date(b.start)-new Date(a.start));
    function filter(key) {
      buttons.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.status===key)));
      const visible = polls.filter(poll => key==='all'||poll.status===key);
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

async function route() {
  const token = ++request;
  if (!location.hash.startsWith('#vote/')) {
    if (dialog.open) dialog.close();
    return;
  }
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
      node('p',null,poll.description),node('h3',null,heading),
      poll.ranking.length ? rankingList(poll.ranking) : node('p',null,'아직 투표 결과가 없습니다.'),
      node('small',null,isDemo?'시안용 예시 데이터 · 실제 투표는 유픽 앱에서 진행됩니다.':poll.updatedAt?'최근 갱신 '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(poll.updatedAt)) : ''));
  } catch {
    if (request===token) { retry(body,route); body.prepend(title); }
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
$('.vote-demo').hidden=!isDemo;
mountHero();
monthly();
catalogue();
route();
