// A single light sweep when a card enters the viewport.
const selector='.ab-value,.ab-news__thumb,.poll-banner,.place-photo,.award-poster,.sc-message,.sc-story-art';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const seen=new WeakSet();

if('IntersectionObserver' in window&&!reduced.matches){
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting)continue;
      observer.unobserve(target);
      if(reduced.matches)continue;
      const layer=document.createElement('span');
      layer.className='card-entry-light';
      layer.setAttribute('aria-hidden','true');
      const sweep=document.createElement('span');
      layer.append(sweep);
      target.append(layer);
      const animation=sweep.animate(
        [{transform:'translateX(-180%) rotate(-16deg)',opacity:0},
         {opacity:.42,offset:.35},
         {transform:'translateX(230%) rotate(-16deg)',opacity:0}],
        {duration:850,delay:160,easing:'cubic-bezier(.25,.65,.3,1)'}
      );
      animation.finished.then(()=>layer.remove(),()=>layer.remove());
    }
  },{threshold:.18});
  function register(root){
    const cards=[];
    if(root.nodeType!==1&&root!==document)return;
    if(root.matches?.(selector))cards.push(root);
    cards.push(...root.querySelectorAll(selector));
    for(const card of cards){
      if(seen.has(card))continue;
      seen.add(card);
      card.classList.add('card-light-host');
      observer.observe(card);
    }
  }
  register(document);
  new MutationObserver(records=>{
    for(const record of records)for(const node of record.addedNodes)register(node);
  }).observe(document.body,{childList:true,subtree:true});
}
