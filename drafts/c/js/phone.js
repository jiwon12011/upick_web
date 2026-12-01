// 폰 — CSS 3D 적층. JS는 슬래브 주입 + 자세 변수 제어만 한다.
// JS가 없으면 슬래브가 없어 앞판만 있는 2.5D 폰으로 보인다(폴백).

const SLABS = 8;        // 총깊이·간격은 phone.css의 --depth / --slab-count로 제어
const MOBILE_SLABS = 6; // 7·8번은 .phone__slab--deep 으로 모바일 CSS가 숨긴다

// 디버그: ?pose=wide → 회전을 크게(±24°) 줘서 두께감 비교
const WIDE = new URLSearchParams(location.search).get('pose') === 'wide';

function addSlabs(phone) {
  const frag = document.createDocumentFragment();
  for (let i = 1; i <= SLABS; i++) {
    const s = document.createElement('span');
    s.className = i > MOBILE_SLABS ? 'phone__slab phone__slab--deep' : 'phone__slab';
    s.style.setProperty('--i', i);
    s.setAttribute('aria-hidden', 'true');
    frag.append(s);
  }
  phone.prepend(frag);
  phone.classList.add('is-3d');
}

export function mountPhones(nodes) {
  return Array.from(nodes || [], (phone) => {
    addSlabs(phone);

    // M3에서 회전이 시작될 때 디코드 지연으로 끊기지 않게 미리 디코드 (lazy면 로드 후 resolve)
    const img = phone.querySelector('.phone__screen img');
    img?.decode?.().catch(() => {});

    // 자세 변수는 배치 상자에 둔다 → 폰 회전과 접지 그림자가 같은 값을 읽는다
    const box = phone.closest('.c-phone');
    if (WIDE && box) box.style.setProperty('--ry', box.classList.contains('c-phone--win') ? '24deg' : '-24deg');

    return {
      phone,
      box,
      /** @param {{rx?:number, ry?:number, rz?:number, gx?:number}} pose 각도(deg)·글레어 위치(%) */
      setPose({ rx, ry, rz, gx } = {}) {
        if (!box) return;
        if (rx != null) box.style.setProperty('--rx', `${rx}deg`);
        if (ry != null) box.style.setProperty('--ry', `${ry}deg`);
        if (rz != null) box.style.setProperty('--rz', `${rz}deg`);
        if (gx != null) box.style.setProperty('--gx', `${gx}%`);
      },
    };
  });
}
