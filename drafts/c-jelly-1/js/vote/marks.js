// 투표 화면 공용 표식 — 그림은 vote.html의 #vote-marks 스프라이트 한 곳, 여기서는 꺼내 쓰기만 한다.

const SVG = 'http://www.w3.org/2000/svg';

export function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

/** 스프라이트 아이콘(장식). 뜻은 옆의 글자나 sr-only가 전한다 */
export function mark(name, cls = '') {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', ('vote-mark vote-mark--' + name + ' ' + cls).trim());
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', '#vm-' + name);
  svg.append(use);
  return svg;
}

export const statusLabel = poll => poll.status === 'open' ? '진행 중' : '종료';

/** 남은 기간 표기: 진행 중이면 D-n / 오늘 마감, 종료면 '종료'. 남은 시간이 아니라 한국 날짜 차이로 센다(카드 뱃지·상세 공용) */
const koreaDay = time => Math.floor((+new Date(time) + 9 * 3600000) / 86400000);
export function dday(poll) {
  if (poll.status !== 'open') return '종료';
  const left = koreaDay(poll.end) - koreaDay(Date.now());
  return left <= 0 ? '오늘 마감' : 'D-' + left;
}

/** 상태 표시: 진행 = 시계, 종료 = 체크. text가 있으면 아이콘 옆에 보인다(팝업의 D-n) */
export function stateMark(poll, text) {
  const el = node('span', 'poll-state' + (text ? ' poll-state--text' : ''));
  el.dataset.status = poll.status;
  el.append(mark(poll.status === 'open' ? 'clock' : 'check'));
  const label = statusLabel(poll);
  if (text !== label) el.append(node('span', 'sr-only', label + ' '));
  if (text) el.append(node('span', null, text));
  return el;
}

/** 앱 목록의 원형 진행 링. ratio = 1위 득표수 대비(0~1) */
export function ring(face, ratio) {
  const box = node('span', 'vote-ring');
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const circle = value => {
    const c = document.createElementNS(SVG, 'circle');
    for (const [k, v] of Object.entries({ cx: 50, cy: 50, r: 46, pathLength: 100, ...value })) c.setAttribute(k, v);
    return c;
  };
  svg.append(circle({ class: 'vote-ring__track' }));
  if (ratio > 0) svg.append(circle({ class: 'vote-ring__fill', 'stroke-dasharray': `${Math.max(1, ratio * 100)} 100` }));
  box.append(svg, face);
  return box;
}
