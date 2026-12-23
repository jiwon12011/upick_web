// 언어 선택 드롭다운(메뉴 버튼 + role="menu"/menuitemradio). 번역은 아직 없다 — 선택 결과만 알린다.
//   선택 시: localStorage 저장 · <html lang> 갱신 · 버튼 표시 갱신 · document에 'upick:langchange'(detail: { lang }) 발송
//   나중에 번역을 붙일 때: 시작 시 document.documentElement.lang(로드 때 복원됨)을 읽고, 이후는 이 이벤트를 듣는다.
// 언어 추가 = 아래 LANGS에 { code, label } 한 줄. code = BCP 47(html lang 값), label = 그 언어로 쓴 이름, short = 버튼 표시(생략 시 code 대문자).
// 마크업: [data-lang] 안에 button[data-lang-btn] + ul[data-lang-menu](항목은 여기서 채운다). 정적 마크업은 hidden → JS가 켤 때만 보인다(JS 꺼짐에서 죽은 버튼 없음).
// [data-lang]이 여러 개여도(예: 바 + 시트) 같은 상태로 동기화된다.
export const LANGS = [
  { code: 'ko', label: '한국어' },
  { code: 'en', label: 'English' },
];

const KEY = 'upick:lang';
const root = document.documentElement;
const find = (code) => LANGS.find((l) => l.code === code);
const short = (l) => l.short ?? l.code.toUpperCase();

function readStored() {
  try { return localStorage.getItem(KEY); } catch { return null; }   // 사파리 사생활 모드 등 저장소 차단
}

let current = find(readStored())?.code ?? find(root.lang)?.code ?? LANGS[0].code;
const widgets = [];

export const getLang = () => current;

export function setLang(code) {
  if (!find(code) || code === current) return;
  current = code;
  try { localStorage.setItem(KEY, code); } catch {}
  apply();
  document.dispatchEvent(new CustomEvent('upick:langchange', { detail: { lang: code } }));
}

function apply() {
  root.lang = current;
  widgets.forEach((w) => w.render());
}

function mount(el) {
  const btn = el.querySelector('[data-lang-btn]');
  const menu = el.querySelector('[data-lang-menu]');
  const codeEl = el.querySelector('[data-lang-code]');
  if (!btn || !menu) return;

  // 항목: <li role="none"><button role="menuitemradio">. 각 이름은 그 언어로 읽히게 lang을 단다
  menu.replaceChildren(...LANGS.map((l) => {
    const li = document.createElement('li');
    li.setAttribute('role', 'none');
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'c-lang__item';
    item.setAttribute('role', 'menuitemradio');
    item.tabIndex = -1;
    item.lang = l.code;
    item.dataset.code = l.code;
    item.innerHTML = '<span></span><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    item.firstChild.textContent = l.label;
    li.append(item);
    return li;
  }));
  const items = [...menu.querySelectorAll('[role="menuitemradio"]')];

  let open = false, openY = 0;

  function render() {
    const l = find(current);
    if (codeEl) codeEl.textContent = short(l);
    btn.title = l.label;
    items.forEach((it) => it.setAttribute('aria-checked', String(it.dataset.code === current)));
  }

  function setOpen(next, { focus = null } = {}) {
    if (next !== open) {
      open = next;
      menu.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      el.classList.toggle('is-open', open);
      if (open) {
        openY = window.scrollY;
        document.addEventListener('pointerdown', onOutside, true);
        window.addEventListener('scroll', onScroll, { passive: true });
        // 모바일 시트 등 다른 팝업에 알림(js/nav.js가 듣고 시트를 닫는다 → 두 드롭다운이 겹치지 않게)
        document.dispatchEvent(new CustomEvent('upick:popover-open', { detail: { source: 'lang' } }));
      } else {
        document.removeEventListener('pointerdown', onOutside, true);
        window.removeEventListener('scroll', onScroll);
      }
    }
    if (focus === 'btn') btn.focus({ preventScroll: true });
    else if (typeof focus === 'number') items[(focus + items.length) % items.length]?.focus({ preventScroll: true });
  }

  const checkedIndex = () => Math.max(0, items.findIndex((it) => it.dataset.code === current));
  const onOutside = (e) => { if (!el.contains(e.target)) setOpen(false); };
  // 바가 스크롤로 빠지거나 내용이 지나가면 떠 있는 목록만 남지 않게 닫는다
  const onScroll = () => { if (Math.abs(window.scrollY - openY) > 48) setOpen(false); };

  btn.addEventListener('click', () => setOpen(!open, { focus: open ? null : checkedIndex() }));
  btn.addEventListener('keydown', (e) => {
    // Enter/Space는 click으로 처리된다. 화살표: ↓ = 선택된 항목, ↑ = 마지막 항목
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true, { focus: checkedIndex() }); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true, { focus: items.length - 1 }); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
  });

  menu.addEventListener('click', (e) => {
    const item = e.target instanceof Element ? e.target.closest('[role="menuitemradio"]') : null;
    if (!item) return;
    setLang(item.dataset.code);
    setOpen(false, { focus: 'btn' });
  });
  menu.addEventListener('keydown', (e) => {
    const i = items.indexOf(document.activeElement);
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); setOpen(true, { focus: i + 1 }); break;
      case 'ArrowUp': e.preventDefault(); setOpen(true, { focus: i - 1 }); break;
      case 'Home': e.preventDefault(); setOpen(true, { focus: 0 }); break;
      case 'End': e.preventDefault(); setOpen(true, { focus: items.length - 1 }); break;
      case 'Escape': e.preventDefault(); e.stopPropagation(); setOpen(false, { focus: 'btn' }); break;
      case 'Tab': setOpen(false); break;   // 포커스는 자연스럽게 다음으로
      default: return;   // Enter/Space = 버튼 기본 click → 위 click 처리
    }
  });
  // 다른 요소로 포커스가 나가면(Shift+Tab, 시트 열림 등) 닫는다. relatedTarget 없음(사파리는 버튼 클릭에 포커스를 안 줌)은
  // 무시 — 바깥 클릭은 pointerdown이 맡는다. 여기서 닫으면 사파리에서 항목 click 전에 목록이 사라진다
  el.addEventListener('focusout', (e) => { if (open && e.relatedTarget && !el.contains(e.relatedTarget)) setOpen(false); });

  widgets.push({ render });
  render();
  el.hidden = false;
}

document.querySelectorAll('[data-lang]').forEach(mount);
apply();
