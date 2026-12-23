// GSAP 공용 로더 — main.js와 같은 URL(gsap@3.12.7 ESM)이라 브라우저 모듈 캐시에서 같은 인스턴스를 받는다(중복 다운로드 없음).
// 단독 모듈(winner-burst·get-motion 등)이 main.js의 지연 로드 순서와 상관없이 GSAP을 쓰게 한다. 실패하면 null → 호출부는 모션 없이 최종 상태.
// GSAP 버전·URL의 단일 출처 — main.js·about-motion.js도 여기서 가져간다(버전이 갈라져 두 벌 받는 일 방지).
export const GSAP_VER = '3.12.7';
export const GSAP_URL = `https://cdn.jsdelivr.net/npm/gsap@${GSAP_VER}/+esm`;
export const ST_URL = `https://cdn.jsdelivr.net/npm/gsap@${GSAP_VER}/ScrollTrigger/+esm`;
let p = null;
export function loadGsap() {
  p ??= import(GSAP_URL).then((m) => m.gsap || m.default).catch(() => null);
  return p;
}
