// 나라 목록은 집행 데이터에서 파생한다. 클릭은 지도 회전만 요청하고 영상을 열지 않는다.
const COMPACT_QUERY = '(max-width: 1279px)';

export function buildCountryTargets({ origin, sites, cities }) {
  const targets = new Map([[origin.country, {
    code: origin.country, name: origin.countryName, city: origin.city,
    lat: origin.lat, lng: origin.lng, cityIdx: -1,
  }]]);
  for (const site of sites) {
    if (targets.has(site.country)) continue;
    // 같은 나라에 여러 도시가 있으면 첫 집행 도시. 태국의 대표점은 방콕으로 고정한다.
    const representative = site.country === 'TH'
      ? cities.find((city) => city.country === 'TH' && city.code === 'BKK')
      : cities.find((city) => city.country === site.country && city.code === site.code);
    const city = representative || site;
    targets.set(site.country, {
      code: site.country, name: site.countryName, city: city.city,
      lat: city.lat, lng: city.lng, cityIdx: cities.indexOf(representative),
    });
  }
  const domestic = targets.get(origin.country);
  const overseas = [...targets.values()].filter((country) => country.code !== origin.country);
  overseas.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return [domestic, ...overseas];
}

export function initCountryNav({ root, origin, sites, cities, onSelect }) {
  if (!root) return { setSelected() {}, clearSelection() {}, announce() {} };
  const toggle = root.querySelector('[data-country-toggle]');
  const body = root.querySelector('.country-nav__body');
  const list = root.querySelector('[data-country-list]');
  const current = root.querySelector('[data-country-current]');
  const status = root.querySelector('[data-country-status]');
  const compact = matchMedia(COMPACT_QUERY);
  const targets = buildCountryTargets({ origin, sites, cities });
  const buttons = new Map();
  let selected = origin.country;

  function setExpanded(open, restoreFocus = false) {
    open = !compact.matches || open;
    root.toggleAttribute('data-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
    if (!open && restoreFocus) toggle.focus({ preventScroll: true });
  }
  function setSelected(code) {
    selected = code;
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === code));
    const target = targets.find((country) => country.code === code);
    current.textContent = target ? target.name : 'Countries';
    status.textContent = target ? `${target.name} selected.` : '';
    if (target) root.dataset.country = target.code;
    else delete root.dataset.country;
  }
  const announce = (message) => { status.textContent = message; };

  list.replaceChildren();
  for (const country of targets) {
    const item = document.createElement('li'); item.className = 'country-nav__item';
    const button = document.createElement('button'); button.type = 'button'; button.className = 'country-nav__button';
    button.dataset.country = country.code;
    button.setAttribute('aria-pressed', String(country.code === selected));
    const name = document.createElement('span'); name.className = 'country-nav__name'; name.textContent = country.name;
    const city = document.createElement('span'); city.className = 'country-nav__city'; city.textContent = country.city;
    button.append(name, city); item.append(button); list.append(item); buttons.set(country.code, button);
    button.addEventListener('click', () => {
      if (root.inert) return;
      setSelected(country.code);
      announce(`${country.name} selected. Moving to ${country.city}.`);
      onSelect(country);
      if (compact.matches) setExpanded(false, root.contains(document.activeElement));
    });
  }
  toggle.addEventListener('click', () => setExpanded(!root.hasAttribute('data-open')));
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && compact.matches && root.hasAttribute('data-open')) {
      event.preventDefault(); event.stopPropagation(); setExpanded(false, true); return;
    }
    const button = event.target.closest('.country-nav__button');
    if (!button) return;
    const all = [...buttons.values()], index = all.indexOf(button);
    let next;
    if (event.key === 'ArrowDown') next = (index + 1) % all.length;
    else if (event.key === 'ArrowUp') next = (index - 1 + all.length) % all.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = all.length - 1;
    else return;
    event.preventDefault(); event.stopPropagation(); all[next].focus();
  });
  document.addEventListener('pointerdown', (event) => {
    if (compact.matches && root.hasAttribute('data-open') && !root.contains(event.target)) {
      setExpanded(false, body.contains(document.activeElement));
    }
  });
  compact.addEventListener('change', () => setExpanded(!compact.matches, compact.matches && body.contains(document.activeElement)));
  setSelected(selected);
  setExpanded(!compact.matches);
  return { setSelected, clearSelection: () => setSelected(''), announce };
}
