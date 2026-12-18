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
     if(!motion.matches && summary.animate)summary.animate([{opacity:.45},{opacity:1}],{duration:240});
   }
   grid.classList.add('cda-enhanced');select(cards[0]);
   observer=new IntersectionObserver(entries=>{const best=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];if(best)select(best.target)},{threshold:.55});
   cards.forEach(card=>observer.observe(card));
 }
 if (!grid || !summary || !window.IntersectionObserver) return;
 watch();document.addEventListener('cda:gallery',watch);
})();
