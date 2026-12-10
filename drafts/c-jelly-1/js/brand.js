// 시안 C — 브랜드 그라데이션 단일 출처(리본·젤리 U가 같은 값을 쓴다)
// 색: --b1~b4 CSS 변수가 우선, 없으면 아래 폴백. 정지점: 리본 기준 — 단계 y 앵커(VOTE ~.2 · CHECK ~.42 · YOUR PICK ~.72)에 색 전환이 걸리게.
// 값을 바꾸면 리본(SVG stop)·젤리 U(셰이더 상수)가 함께 바뀐다. intro.js·CSS(style.css --b*)의 색은 별도라 같이 맞출 것.
export const BRAND_COLORS = Object.freeze(['#FF9B63', '#FF6F8E', '#E96AB4', '#B99BF2']);
export const BRAND_STOPS = Object.freeze([0, 0.28, 0.60, 1]);

// SVG stop-color용: CSS 변수 + 폴백 (i = 0..3)
export const brandVar = (i) => `var(--b${i + 1}, ${BRAND_COLORS[i]})`;

// 계산된 --b1~b4(#rrggbb)를 읽는다. 형식이 맞지 않으면 폴백 색
export function readBrandColors(el = document.documentElement) {
  const cs = getComputedStyle(el);
  return BRAND_COLORS.map((fb, i) => {
    const hex = (cs.getPropertyValue(`--b${i + 1}`) || '').trim();
    return /^#[0-9a-f]{6}$/i.test(hex) ? hex : fb;
  });
}
