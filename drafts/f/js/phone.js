// 폰 — CSS 3D 적층. JS는 슬래브 주입 + 자세 변수 제어만 한다.
// JS가 없으면 슬래브가 없어 앞판만 있는 2.5D 폰으로 보인다(폴백).

import { dev } from './dev.js';

// 슬래브 수는 phone.css의 --slab-count(데스크톱 12 / 모바일 6)와 맞춘다. 총깊이는 --depth
const SLABS = 12;
const MOBILE_SLABS = 6; // 모바일은 6장만 만든다(숨김이 아니라 3D 레이어 수 자체를 줄임)
const mobileQuery = matchMedia('(max-width: 767px)');

// 디버그(로컬 전용, js/dev.js): ?pose=wide → 회전을 크게(±24°) 줘서 두께감 비교
const WIDE = dev.get('pose') === 'wide';

// 브레이크포인트를 넘으면 다시 부른다 → 기존 슬래브를 지우고 해당 장수만큼 새로 주입
function addSlabs(phone) {
  phone.querySelectorAll(':scope > .phone__slab').forEach((s) => s.remove());
  const count = mobileQuery.matches ? MOBILE_SLABS : SLABS;
  const frag = document.createDocumentFragment();
  for (let i = 1; i <= count; i++) {
    const s = document.createElement('span');
    s.className = 'phone__slab';
    s.style.setProperty('--i', i);
    s.setAttribute('aria-hidden', 'true');
    frag.append(s);
  }
  phone.prepend(frag);
  phone.classList.add('is-3d');
}

// 화면에서 멀어진 3D 폰(슬래브 12장 = 3D 레이어 다수)은 visibility:hidden으로 합성 대상에서 뺀다.
// 모든 폰([data-phone]·[data-phone-deco])이 IO 하나를 공유한다.
// rootMargin 100% = 위아래 한 화면 여유 → 들어오기 전에 미리 보이므로 깜빡임 없음. will-change는 쓰지 않는다.
// 미리 칠하기: 3D 폰(원근 레이어)은 크롬이 화면 밖 타일을 미리 래스터하지 않아, 화면에 들어오는 첫 프레임에 50~67ms 히치가 났다
// (투표 폰은 원판 끝 와이프 한가운데서 들어온다). → 컬링이 풀리는 순간(화면 한 장 앞) .phone-wrap을 불투명도 0.001로
// 화면 안에 3프레임 옮겨 타일을 미리 만들고 되돌린다. 눈에 안 보이고, 상자(.c-phone) 위치·IO 관찰 대상은 그대로다.
// 래스터 비용은 없어지지 않고 '컬링 해제 시점'으로 옮겨질 뿐이라, 진입이 와이프와 겹치는 폰만 [data-prewarm]으로 켠다
// (투표 폰: 해제 = 원판 핀 중간. 1위 폰은 진입이 와이프 뒤라 켜면 오히려 히치를 와이프 끝으로 끌어온다 — 측정 확인).
const raf = (fn) => requestAnimationFrame(fn);
function prewarm(box, rect) {
  const wrap = box.querySelector('.phone-wrap');
  if (!wrap || wrap.style.translate) return;
  const dy = (innerHeight - rect.height) / 2 - rect.top;
  Object.assign(wrap.style, { translate: `0 ${Math.round(dy)}px`, opacity: '0.001', pointerEvents: 'none' });
  raf(() => raf(() => raf(() => { wrap.style.translate = wrap.style.opacity = wrap.style.pointerEvents = ''; })));
}
let cullObserver = null;
function cullOffscreen(target) {
  if (!('IntersectionObserver' in window)) return;
  cullObserver ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      const r = e.boundingClientRect;
      if (e.isIntersecting && e.target.hasAttribute('data-prewarm') && e.target.classList.contains('is-culled') && (r.top > innerHeight || r.bottom < 0)) prewarm(e.target, r);
      e.target.style.visibility = e.isIntersecting ? '' : 'hidden';
      e.target.classList.toggle('is-culled', !e.isIntersecting);   // 화면 속 무한 애니메이션(ps-orbit) 정지용(phone-screen.css)
    }
  }, { rootMargin: '100% 0px' });
  cullObserver.observe(target);
}

// 베젤 림 반사광(css/phone.css .phone__rim): 앞판 바깥 테두리에만 얹는 밝은 띠. 화면(.phone__screen) 위는 지나지 않는다.
// 띠 위치는 글레어와 같은 --pgx(setPose)를 따라 스크롤 자세와 함께 좌우로 흐른다. JS가 없으면 림도 없다(정적 폴백 = 기존 하이라이트)
function addRim(phone) {
  const front = phone.querySelector(':scope > .phone__front');
  if (!front || front.querySelector(':scope > .phone__rim')) return;
  const rim = document.createElement('i');
  rim.className = 'phone__rim';
  rim.setAttribute('aria-hidden', 'true');
  front.append(rim);
}

// 폰 하나 준비(중복 호출 안전): 슬래브 주입 · 브레이크포인트 재주입 · 화면 밖 숨김
const prepared = new WeakSet();
function prepare(phone) {
  if (prepared.has(phone)) return;
  prepared.add(phone);
  addSlabs(phone);
  addRim(phone);
  mobileQuery.addEventListener('change', () => addSlabs(phone));
  cullOffscreen(phone.closest('.c-phone') || phone);
}

// 장식 폰([data-phone-deco], 예: 리워드): 준비만 하고 반환 목록에는 넣지 않는다
// → scroll.js의 자세 제어·ribbon.js의 [data-phone] 앵커(투표→1위 2개 가정)에 끼어들지 않는다
function mountDecoPhones() {
  document.querySelectorAll('[data-phone-deco]').forEach(prepare);
}

export function mountPhones(nodes) {
  mountDecoPhones();
  return Array.from(nodes || [], (phone) => {
    prepare(phone);

    // M3에서 회전이 시작될 때 디코드 지연으로 끊기지 않게 미리 디코드 (lazy면 로드 후 resolve)
    const img = phone.querySelector('.phone__screen img');
    img?.decode?.().catch(() => {});

    // 자세 변수는 배치 상자에 둔다 → 폰 회전과 접지 그림자가 같은 값을 읽는다
    const box = phone.closest('.c-phone');
    if (WIDE && box) box.style.setProperty('--ry', box.matches('.c-phone--win, .c-phone--vote') ? '24deg' : '-24deg');   // 12-23: 투표폰도 1위 폰처럼 오른쪽을 본다

    // 자세는 소비하는 잎 요소에만 비상속 변수로 쓴다(phone.css @property --prx…): 서브트리 재계산 방지
    const shadow = box?.querySelector('.phone__shadow');
    const glare = phone.querySelector('.phone__glare');
    const rim = phone.querySelector('.phone__rim');
    return {
      phone,
      box,
      /** @param {{rx?:number, ry?:number, rz?:number, gx?:number}} pose 각도(deg)·글레어 위치(%) */
      setPose({ rx, ry, rz, gx } = {}) {
        if (!box) return;
        if (rx != null) phone.style.setProperty('--prx', `${rx}deg`);
        if (ry != null) { phone.style.setProperty('--pry', `${ry}deg`); shadow?.style.setProperty('--pry', `${ry}deg`); }
        if (rz != null) phone.style.setProperty('--prz', `${rz}deg`);
        if (gx != null) { glare?.style.setProperty('--pgx', `${gx}%`); rim?.style.setProperty('--pgx', `${gx}%`); }
      },
      /** 스크롤 자세 해제 → 상자(.c-phone)의 정지 자세로 돌아간다 */
      clearPose() {
        ['--prx', '--pry', '--prz'].forEach((n) => phone.style.removeProperty(n));
        shadow?.style.removeProperty('--pry');
        glare?.style.removeProperty('--pgx');
        rim?.style.removeProperty('--pgx');
      },
    };
  });
}
