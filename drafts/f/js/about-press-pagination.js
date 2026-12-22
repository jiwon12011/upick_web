const list=document.querySelector('.ab-press__list');
const nav=document.querySelector('#about-press-pagination');
if(list&&nav){
  const rows=[...list.children];
  const pageSize=3;
  const pageCount=Math.ceil(rows.length/pageSize);
  let current=1;
  function render(){
    rows.forEach((row,index)=>{row.hidden=Math.floor(index/pageSize)+1!==current});
    nav.replaceChildren();
    nav.hidden=pageCount<2;
    const button=(label,aria,action,disabled=false)=>{
      const el=document.createElement('button');
      el.type='button';el.textContent=label;el.setAttribute('aria-label',aria);el.disabled=disabled;el.onclick=action;return el;
    };
    nav.append(button('‹','이전 페이지',()=>{current--;render()},current===1));
    for(let page=1;page<=pageCount;page++){
      const item=button(String(page),page+'페이지',()=>{current=page;render()});
      if(page===current)item.setAttribute('aria-current','page');
      nav.append(item);
    }
    nav.append(button('›','다음 페이지',()=>{current++;render()},current===pageCount));
  }
  nav.classList.add('is-ready');
  render();
}
