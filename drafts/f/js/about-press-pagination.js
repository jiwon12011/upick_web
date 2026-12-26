const list=document.querySelector('.ab-press__list');
const nav=document.querySelector('#about-press-pagination');
if(list&&nav){
  const rows=[...list.children];
  const pageSize=3;
  const pageCount=Math.ceil(rows.length/pageSize);
  let current=1;
  // QA6 P2-5: replaceChildren가 누른 버튼까지 새로 만들어 포커스가 body로 빠졌다 → 다시 그린 뒤 같은 자리(aria-label)로, 그 버튼이 꺼졌으면 현재 쪽 번호로
  function render(focusLabel){
    rows.forEach((row,index)=>{row.hidden=Math.floor(index/pageSize)+1!==current});
    const keyboard=nav.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');   // 마우스로 눌렀으면 옮긴 포커스에 링을 띄우지 않는다
    nav.replaceChildren();
    nav.hidden=pageCount<2;
    const button=(label,aria,action,disabled=false)=>{
      const el=document.createElement('button');
      el.type='button';el.textContent=label;el.setAttribute('aria-label',aria);el.disabled=disabled;el.onclick=action;return el;
    };
    nav.append(button('‹','이전 페이지',()=>{current--;render('이전 페이지')},current===1));
    for(let page=1;page<=pageCount;page++){
      const item=button(String(page),page+'페이지',()=>{current=page;render(page+'페이지')});
      if(page===current)item.setAttribute('aria-current','page');
      nav.append(item);
    }
    nav.append(button('›','다음 페이지',()=>{current++;render('다음 페이지')},current===pageCount));
    if(focusLabel){
      const same=nav.querySelector(`button[aria-label="${focusLabel}"]:not(:disabled)`);
      (same||nav.querySelector('[aria-current="page"]'))?.focus({preventScroll:true,focusVisible:keyboard});
    }
  }
  nav.classList.add('is-ready');
  render();
}
