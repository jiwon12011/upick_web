// 페이지 전환 비교안 「Title Relay」(?pt=title) — page-transition.js가 title 모드일 때만 이 모듈을 주입한다(기본 모드 비용 0).
//   나가기: 지금 페이지 h1 글자가 위로 굴러 나가고 목적지 제목이 굴러 들어온다(.32s) → 본문 페이드(.15s) → 이동. 합 ≈ .47s
//   들어오기: 같은 자리의 h1이 빈 칸에서 굴러 들어온다(≈.3s, 본문 페이드 .25s와 동시).
//   롤링은 micro.js rollText 재사용. 릴레이를 못 하는 경우(h1이 화면 밖·index·award-detail 등)는 0을 돌려줘 기존 페이드로.
import { rollText, microOn } from './micro.js';

const d = document.documentElement;
const H1 = 'h1.ab-hero__eyebrow, h1.lg-title';
// 목적지 제목 고정 매핑(마크업 무수정). [한글, 영문 span] — 영문이 없으면 한 줄 제목(약관류)
const TITLES = {
  'vote.html': ['투표', 'Vote'],
  'portfolio.html': ['포트폴리오', 'Portfolio'],
  'projects.html': ['프로젝트', 'Projects'],
  'about.html': ['회사 소개', 'About Us'],
  'privacy.html': ['개인정보처리방침'],
  'terms.html': ['서비스 이용약관'],
};
const fileOf = (u) => new URL(u, location.href).pathname.split('/').pop() || 'index.html';

// h1을 [한글 칸, 영문 span]으로 나눈다(1회). 원문은 h1 aria-label로 보존 → 굴러가는 글자는 낭독 대상 아님
const cache = new WeakMap();
function parts(h1) {
  if (cache.has(h1)) return cache.get(h1);
  h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
  const node = [...h1.childNodes].find((n) => n.nodeType === 3 && n.data.trim());
  let ko = null;
  if (node) {
    const text = node.data.trim();
    const lead = node.data.slice(0, node.data.indexOf(text));
    const tail = node.data.slice(lead.length + text.length);   // "투표 " 의 뒤 공백은 칸 밖에 둔다(영문 span과의 간격 유지)
    ko = document.createElement('m-r');
    ko.textContent = text;
    node.replaceWith(lead, ko, tail);
  }
  const en = h1.querySelector(':scope > span[lang="en"]');
  const p = { ko, en, koText: ko?.textContent ?? '', enText: en?.textContent ?? '' };
  cache.set(h1, p);
  return p;
}

const OUT = { duration: 240, stagger: 20, maxTotal: 320 };
const IN = { duration: 220, stagger: 18, maxTotal: 300, from: '' };

// page-transition.js가 클릭 때 호출: 릴레이에 쓸 시간(ms)을 돌려준다. 0 = 릴레이 안 함(기존 페이드)
window.upickPtRelay = (href) => {
  if (!microOn()) return 0;
  const dest = fileOf(href), to = TITLES[dest];
  const h1 = document.querySelector(H1);
  if (!to || !h1 || dest === fileOf(location.href)) return 0;
  const r = h1.getBoundingClientRect();
  if (!r.height || r.top < 0 || r.bottom > innerHeight) return 0;   // 제목이 화면에 다 안 보이면 굴려도 안 보인다 → 기존 페이드(대기 시간 0)
  const p = parts(h1);
  if (!p.ko) return 0;
  rollText(p.ko, to[0], OUT);
  if (p.en) rollText(p.en, to[1] ?? '', OUT);
  return OUT.maxTotal;
};

// 도착: page-transition이 html.pt-title-enter로 h1을 잠깐 숨겨 둔다(visibility — 레이아웃 유지). 빈 칸에서 굴러 들어오며 드러낸다
// (head에서 주입된 모듈이라 파싱 전에 실행될 수 있다 → DOM 준비 뒤)
function enter() {
  if (!d.classList.contains('pt-title-enter')) return;
  const h1 = document.querySelector(H1);
  if (h1 && microOn()) {
    const p = parts(h1);
    if (p.ko) rollText(p.ko, p.koText, IN);
    if (p.en) rollText(p.en, p.enText, IN);
  }
  d.classList.remove('pt-title-enter');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enter, { once: true });
else enter();

// bfcache 복귀: 나가며 목적지 제목으로 바뀐 h1을 원래 제목으로(애니메이션 없이 — 같은 글자 → 즉시 교체)
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  const h1 = document.querySelector(H1), p = h1 && cache.get(h1);
  if (!p) return;
  if (p.ko) rollText(p.ko, p.koText, { from: p.koText });
  if (p.en) rollText(p.en, p.enText, { from: p.enText });
});
