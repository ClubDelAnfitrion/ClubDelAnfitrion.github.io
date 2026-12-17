(() => {
 const grid=document.querySelector('#gallery-grid'), summary=document.querySelector('.cda-active');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let observer;
 function watch(){
   observer?.disconnect();
   const cards=[...grid.children];
   if(!cards.length)return;
   function select(card){
     cards.forEach(other=>other.classList.toggle('cda-muted',other!==card));
     const n=cards.indexOf(card)+1;
     summary.querySelector('span').textContent=String(n).padStart(2,'0')+' / '+String(cards.length).padStart(2,'0');
     const progress=summary.querySelector('progress');progress.max=cards.length;progress.value=n;
     const labels=card.lastElementChild.querySelectorAll('p');
     summary.querySelector('h3').textContent=labels[0]?.textContent||'';
     summary.querySelector('p').textContent=labels[1]?.textContent||'';
     if(!motion.matches)summary.animate([{opacity:.45},{opacity:1}],{duration:240});
   }
   grid.classList.add('cda-enhanced');select(cards[0]);
   observer=new IntersectionObserver(entries=>{const best=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];if(best)select(best.target)},{threshold:.55});
   cards.forEach(card=>observer.observe(card));
 }
 watch();document.addEventListener('cda:gallery',watch);
 const hero=document.querySelector('#inicio'), video=document.querySelector('#hero-video'),copy=hero.children[1],story=document.querySelector('#quienes-somos');
 const paragraphs=[...story.querySelectorAll('div.space-y-6 p')], active=new Set();
 let frame=0;
 function paint(){
   frame=0;
   if(motion.matches)return;
   if(active.has(hero)){
     const y=Math.max(0,-hero.getBoundingClientRect().top);
     video.style.transform='translateY('+Math.min(y*(innerWidth<768?.2:.35),hero.offsetHeight*.3)+'px) scale(1.12)';
     copy.style.transform='translateY('+(-y*.15)+'px)';copy.style.opacity=Math.max(0,1-y/hero.offsetHeight);
   }
   if(active.has(story))for(const p of paragraphs){
     const rect=p.getBoundingClientRect(), words=p.children;
     const lit=Math.ceil((innerHeight*.9-rect.top)/(innerHeight*.42+rect.height)*words.length);
     for(let k=0;k<words.length;k++)words[k].style.opacity=k<lit?'1':'.18';
   }
 }
 const schedule=()=>{if(active.size&&!frame)frame=requestAnimationFrame(paint)};
 function prepare(){
   for(const p of paragraphs){
     const original=p.getAttribute('aria-label')||p.textContent;
     p.textContent=original;p.removeAttribute('aria-label');
     if(motion.matches)continue;
     p.setAttribute('aria-label',original);p.replaceChildren();
     for(const word of original.match(/\S+\s*/g)||[]){const span=document.createElement('span');span.setAttribute('aria-hidden','true');span.textContent=word;p.append(span)}
   }
   if(motion.matches){video.style.transform='';copy.style.transform='';copy.style.opacity=''}schedule();
 }
 prepare();motion.addEventListener('change',prepare);
 const visible=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting)active.add(entry.target);else active.delete(entry.target)}schedule()});
 visible.observe(hero);visible.observe(story);addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);
})();
