// 히어로 제목 모바일 등장 색: 글자마다 "젤리 U와 같은 브랜드 그라데이션 위의 자기 자리 색"으로 들어와 잉크로 부드럽게 식는다.
// 제목 전체를 한 장의 대각 그라데이션(U와 같은 방향: 왼쪽 위 주황 → 오른쪽 아래 라벤더)으로 보고 글자 중심 위치에서 색을 읽는다
// → 줄·단어가 달라도 이음매 없이 한 흐름. 색 보간은 JS에서 끝낸 rgb 문자열(키프레임은 단색 → 잉크, 합성 비용은 제목 글자 페인트뿐).
// 쓰는 곳: js/intro-shell.js heroEnter(인트로 뒤, 모바일) · js/hero-title-reveal.js(인트로 없는 로드, 모바일)
import { BRAND_STOPS, readBrandColors } from './brand.js';

export const INK = '#1B1030';
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const clamp = (v) => Math.min(1, Math.max(0, v));

function at(cols, p) {
  let i = 0;
  while (i < BRAND_STOPS.length - 2 && p > BRAND_STOPS[i + 1]) i++;
  const t = clamp((p - BRAND_STOPS[i]) / (BRAND_STOPS[i + 1] - BRAND_STOPS[i]));
  const a = cols[i], b = cols[i + 1];
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * t)).join(' ')})`;
}

// chars: .c-hero__ch 목록, box: 제목 요소. 반환: [{ el, color, p(0..1 읽는 순서 위치) }]
export function titleTint(chars, box) {
  const cols = readBrandColors().map(rgb);
  const T = box.getBoundingClientRect();
  const W = T.width || 1, H = T.height || 1;
  return chars.map((el, i) => {
    const r = el.getBoundingClientRect();
    const u = clamp((r.left + r.width / 2 - T.left) / W), v = clamp((r.top + r.height / 2 - T.top) / H);
    return { el, color: at(cols, clamp(u * 0.82 + v * 0.18)), p: chars.length > 1 ? i / (chars.length - 1) : 0 };
  });
}
