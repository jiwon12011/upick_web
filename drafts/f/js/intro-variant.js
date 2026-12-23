// 인트로 변형 진입점: ?intro=city|push(huyml) → index.html head가 html[data-intro]를 붙이고
// 인라인 모듈(이 파일 + 장면 정적 import → start(kind, mod))을 넣는다. 파싱이 느리면 파싱 중에 바로 시작한다.
// main.js도 무거운 마운트 전에 같은 URL을 import해 start(kind)를 기다린다(최대 400ms, 같은 인스턴스라 한 번만 시작)
// → 이후 mountIntroVariant({jelly})가 젤리 U를 붙이고 done을 받는다.
// 기본(sky안) 경로는 이 파일을 받지 않는다(요청 +0).
//
// ===== 장면 모듈 계약 (js/intro-city.js · js/intro-push.js, motion-engineer 소유) =====
//   export function run(shell) { ... return cleanup? }   // 필수. mount 때 한 번 호출. 동기적으로 장면 DOM을 만들고 연출을 예약한다
//   export const PACE = 1;       // 선택. 전역 배율(장면 초 × PACE = 실제 초). 개발용 ?intropace= 로 덮어쓸 수 있다
//   export const DURATION = 4.4; // 선택. 장면 길이(장면 초). cap = max(5.0, DURATION × PACE + 0.6)s
//
//   shell(js/intro-shell.js):
//     root        장면 무대 div.c-intro__v.c-intro__v--<kind>[data-intro-v] (오버레이 안, absolute inset 0, overflow hidden). 여기에 그린다
//     overlay     .c-intro(fixed, z 60, 첫 컷 색 배경). 패널 들어올리기·와이프 같은 "전체 걷기"는 이걸 움직인다
//     kind        'city' | 'push'
//     mobile      max-width 767px 여부(mount 시점)
//     PACE, dpr   배율 / 캔버스 DPR 상한(데스크톱 2, 모바일 1.5)
//     now()       장면 시계(초, PACE 나눈 값). ?introt=N이면 N에 고정(localhost 전용, 프레임 검수)
//     at(t, fn)   장면 t초 첫 프레임에 fn(t) 한 번
//     onFrame(fn) 매 프레임 fn(t). 반환 = 해제 함수. rAF는 셸의 하나뿐(장면은 rAF를 따로 돌리지 않는다)
//     animate(el, keyframes, { at, dur, easing, ... })  WAAPI를 장면 시계에 묶는다(at·dur = 장면 초, 기본 fill 'both').
//                 탭 숨김 일시정지·?introt 고정·end 때 cancel을 셸이 처리한다 → 장면은 el.animate를 직접 쓰지 말 것
//     handoff(t)  장면 t초에 히어로 핸드오프: 오버레이 아래에서 3D 젤리 U 등장(0.8s 스프링, 홈 자리)과 제목·오브·내비·스토어 등장을 시작한다.
//                 패널이 걷히기 시작하기 ~0.3~0.4s 전에 부른다(걷힐 때 U가 이미 렌더·등장 중). 안 부르면 end()가 걷는 순간 대신 부른다
//     handoff(t, { uAt, poseAt(now, J), uDur })  (선택) 3D U 등장만 장면 uAt초로 미루고 장면 포즈로 — 2D→3D 이어지는 교체용. heroU() = jelly.intro(home·metrics) 또는 null
//     end()       정상 종료(마지막 연출이 끝난 프레임에 at(DURATION, shell.end)로 부른다). 오버레이를 지우고 히어로로 넘긴다
//     signal      AbortSignal: 장면이 붙인 리스너는 { signal: shell.signal }로 → end 때 자동 해제
//     ended       종료 여부
//   - 끝값: end()는 shell.animate 전부를 cancel하고 오버레이를 통째로 지운다. 히어로·젤리 U·html 클래스는 셸이 원상 복구 → 장면은 오버레이 밖 DOM을 건드리지 않는다
//   - 스킵·cap·reduced-motion·탭 숨김·입력 차단은 셸 몫. 장면이 신경 쓸 것은 연출뿐
//   - 첫 컷 색은 css/intro.css(:where, 특이도 0)가 JS 전에 칠한다. css/intro-<kind>.css에서 같은 대상을 다시 정의하면 그쪽이 이긴다
//   - 선택자 주의: html에 data-intro 속성이 붙으므로 오버레이를 '[data-intro]'로 찾지 말 것('.c-intro' 또는 shell.overlay)
import { createShell } from './intro-shell.js';

const SCENES = {
  earth: () => import('./intro-earth.js'),   // 기본 인트로(지구U 영상). 기존 sky안 = ?intro=sky(js/intro.js, 이 파일을 안 거친다)
  gif: () => import("./intro-gif.js"),
  flight: () => import("./intro-flight.js"),
  city: () => import('./intro-city.js'),
  push: () => import('./intro-push.js'),
};
const IMPORT_WAIT = 2500;   // 장면 모듈 대기 상한(ms). 넘기면 폴백(오버레이 색 1s → 종료)

// 장면 모듈을 못 받았을 때: 첫 컷 색(오버레이 배경)을 1s 보여 주고 걷는다
const fallbackScene = {
  DURATION: 1,
  run(shell) {
    shell.handoff(0.6);
    shell.animate(shell.overlay, [{ opacity: 1 }, { opacity: 0 }], { at: 0.85, dur: 0.15, easing: 'ease-out' });
    shell.at(1, shell.end);
  },
};

const html = document.documentElement;

// 오버레이와 장면이 읽는 페이지 심볼(#lg-u: 히어로 로고 defs)까지 파싱될 때까지(모듈이 파싱보다 빨리 돌 수 있다)
function parsed() {
  if (document.getElementById('lg-u') || document.readyState !== 'loading') return Promise.resolve();
  return new Promise((res) => {
    const done = () => { mo.disconnect(); res(); };
    const mo = new MutationObserver(() => { if (document.getElementById('lg-u')) done(); });
    mo.observe(html, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', done, { once: true });
  });
}

async function boot(kind, mod) {
  // 장면 import를 파싱 대기와 동시에 건다: #lg-u가 파싱되는 순간(MutationObserver 마이크로태스크) 바로 run → main.js 평가 태스크보다 먼저 시작
  const load = mod ? () => Promise.resolve(mod) : SCENES[kind];
  const timer = new Promise((_, reject) => setTimeout(() => reject(new Error(`scene import timeout ${IMPORT_WAIT}ms`)), IMPORT_WAIT));
  const scenePromise = Promise.race([load ? load() : Promise.reject(new Error(`unknown intro kind: ${kind}`)), timer]);
  scenePromise.catch(() => {});   // 파싱 대기 중 거부돼도 unhandled 경고 없이(아래에서 처리)
  performance.mark('intro:v-eval');
  await parsed();
  performance.mark('intro:v-parsed');
  const made = createShell({ kind });
  if (!made) return null;
  const scene = await scenePromise
    .then((mod) => {
      if (typeof mod?.run !== 'function') throw new Error(`intro-${kind}.js has no run(shell)`);
      return mod;
    })
    .catch((err) => {
      console.info(`[intro] ${kind} scene unavailable → fallback`, err?.message);
      return fallbackScene;
    });
  performance.mark('intro:v-scene');
  made.shell.start(scene);
  return made;
}

let booting = null;
// head가 넣은 인라인 모듈이 장면을 정적 import해 넘긴다(동적 import 대기 없음). main.js가 먼저 오면 동적 import로 시작
export const start = (kind, mod) => (booting ||= boot(kind, mod));

// main.js: 젤리 U를 붙이고 { active, done }. done = 인트로 끝(upick:intro-end와 같은 태스크) → mountMotion
export function mountIntroVariant({ jelly, kind } = {}) {
  const active = html.classList.contains('intro-on');
  const done = start(kind).then((made) => {
    if (!made) { jelly?.intro?.end(); return; }
    made.attach(jelly);
    return made.done;
  });
  return { active, done };
}
