/* Fotos incorporadas desde Firestore. Se conserva el nodo original y sus eventos. */
(() => {
 const sizes=new Map();
 const key=url=>url.split('/upload/').pop().replace(/^[a-z]_[^/]+\//,'');
 window.registrarFotos=item=>{
   if(Array.isArray(item.imagenes))item.imagenes.forEach((url,i)=>{
     const dim=item.dimensiones?.[i];
     if(typeof url==='string'&&Number.isInteger(dim?.width)&&Number.isInteger(dim?.height)&&dim.width>0&&dim.height>0)sizes.set(key(url),dim);
   });
   return item;
 };
 const locales = {'4dbknkLZ':['interior',1280,720],'FRyg3XB3':['atencion',678,452],'JnSVDJSL':['picada',640,800]};
 function preparar(img) {
   if (img.closest('picture:not([data-foto])') || img.matches('[data-site-logo],[id*="logo"],.club-brand')) return;
   const anterior = img.closest('picture[data-foto]');
   const src = img.getAttribute('src');
   if (anterior && anterior.dataset.foto===src) return;
   if (anterior) anterior.replaceWith(img);
   if (!src) return;
   if(!img.hasAttribute('width')) img.width=96;
   if(!img.hasAttribute('height')) img.height=96;
   img.decoding='async';
   if (!img.loading) img.loading='lazy';
   const local = locales[src.split('/')[3]];
   const cloud = /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/(?:[a-z]_[^/]+\/)?(v\d+\/[^?#,\s]+)$/i.exec(src);
   if (!local && !cloud) return;
   const dim=sizes.get(key(src));
   const [name,w,h]=local||['',dim?.width||2400,dim?.height||0];
   const widths=[...new Set([480,1280,2400].map(a=>Math.min(a,w)))];
   const url=(x,ext)=>local ? '/'+name+'-'+x+'.'+ext :
     src.split('/upload/')[0]+'/upload/c_limit,w_'+x+',q_auto,f_'+ext+'/'+cloud[1];
   const box=document.createElement('picture');
   box.style.display='contents';
   box.dataset.foto=url(w,'jpg');
   for(const fmt of ['avif','jpg']){
     const source=document.createElement('source');
     source.type=fmt==='jpg'?'image/jpeg':'image/avif';
     source.sizes=img.closest('#gallery-grid,#pp-main,.lightbox')?'100vw':'(min-width:1024px) 30vw, (min-width:640px) 50vw, 100vw';
     source.srcset=widths.map(x=>url(x,fmt)+' '+x+'w').join(', ');
     box.append(source);
   }
   if(h){img.width=w;img.height=h;img.dataset.exactSize="true"}
   img.replaceWith(box);
   img.src=box.dataset.foto;
   box.append(img);
 }
 document.addEventListener('load',e=>{
   const i=e.target;
   if(i instanceof HTMLImageElement && i.naturalWidth && !i.closest('picture:not([data-foto])') && !i.matches('[id*="logo"],[data-site-logo],.club-brand')){
     if (i.dataset.exactSize) return;
     if (!i.closest('picture[data-foto]') && i.id!=='lightbox-img') return;
     i.width=i.naturalWidth;i.height=i.naturalHeight;
   }
 },true);
 function scan(el){
   if(el instanceof HTMLImageElement) preparar(el);
   else el.querySelectorAll?.('img').forEach(preparar);
 }
 scan(document);
 new MutationObserver(entries=>{
   for(const e of entries){
     if(e.type==='attributes') preparar(e.target);
     else e.addedNodes.forEach(scan);
   }
 }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});
})();
