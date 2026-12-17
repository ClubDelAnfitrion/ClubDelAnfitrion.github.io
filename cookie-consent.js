(() => {
 const CDA_GA_ID="TODO_G-XXXXXXXXXX", CDA_META_PIXEL_ID="TODO_PIXEL_ID";
 const key='cda-consent', version='2026-12';
 const defaults={analytics:false,marketing:false,media:false};
 let choice=null;
 try{
   const stored=JSON.parse(localStorage.getItem(key)), issued=Date.parse(stored?.date);
   const expiry=new Date(issued);expiry.setFullYear(expiry.getFullYear()+1);
   if(stored?.version===version && issued<=Date.now() && Date.now()<expiry && Object.keys(defaults).every(k=>typeof stored[k]==='boolean')) choice=stored;
 }catch{}
 window.cdaMediaConsent=()=>choice?.media?'allow':'essential';
 window.dataLayer ||= [];
 function gtag(){window.dataLayer.push(arguments)}
 const denied={analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
 gtag('consent','default',denied);
 function inject(id,src){if(document.getElementById(id))return;const script=document.createElement('script');script.id=id;script.async=true;script.src=src;document.head.append(script)}
 function apply(){
   const analytics=choice?.analytics===true,marketing=choice?.marketing===true;
   window['ga-disable-'+CDA_GA_ID]=!analytics;
   gtag('consent','update',{...denied,analytics_storage:analytics?'granted':'denied'});
   if(analytics && /^G-[A-Z0-9]+$/.test(CDA_GA_ID) && !document.getElementById('cda-ga')){
     gtag('js',new Date());gtag('config',CDA_GA_ID);inject('cda-ga','https://www.googletagmanager.com/gtag/js?id='+CDA_GA_ID);
   }
   if(marketing && /^\d+$/.test(CDA_META_PIXEL_ID)){
     if(!window.fbq){
       const fbq=function(){if(fbq.callMethod)fbq.callMethod.apply(fbq,arguments);else fbq.queue.push(arguments)};
       window.fbq=window._fbq=fbq;fbq.queue=[];fbq.loaded=true;fbq.version='2.0';
       fbq('consent','grant');fbq('init',CDA_META_PIXEL_ID);inject('cda-meta','https://connect.facebook.net/en_US/fbevents.js');
     }else window.fbq('consent','grant');
     window.fbq('track','PageView');
   }else window.fbq?.('consent','revoke');
   document.dispatchEvent(new Event('cda:media-consent'));
 }
 apply();
 const dialog=document.createElement('dialog');
 dialog.id='cookie-preferences';dialog.setAttribute('aria-labelledby','cda-cookie-title');
 dialog.innerHTML='<h2 id="cda-cookie-title">Preferencias de cookies</h2><p>Recordamos tu sesión, el carrito y la verificación de edad. Elegí si también querés permitir estadísticas, publicidad o videos de YouTube.</p><div id="cda-options" hidden><p>✓ Necesarias · siempre activas</p><label><input type="checkbox" name="analytics"> Analíticas · Google Analytics</label><label><input type="checkbox" name="marketing"> Marketing · Meta Pixel</label><label><input type="checkbox" name="media"> Multimedia · YouTube</label></div><div class="cda-choices"><button data-action="all">Aceptar todas</button><button data-action="none">Rechazar no esenciales</button><button data-action="configure">Configurar</button></div><a href="privacidad.html#cookies">Consultar la política de cookies</a>';
 const css=document.createElement('style');css.textContent='#cookie-preferences{box-sizing:border-box;margin:auto;width:min(32rem,calc(100vw - 2rem));max-height:85dvh;overflow:auto;border:1px solid #c9a24b;border-radius:1rem;padding:1.5rem;background:#26161a;color:#efe6d8;font:1rem/1.5 Inter,system-ui,sans-serif}#cookie-preferences::backdrop{background:#140b0cbc}#cookie-preferences h2{font:1.7rem Fraunces,Georgia,serif;margin:0 0 .7rem}#cookie-preferences label{display:block;margin:.55rem 0}#cookie-preferences input{width:1rem;height:1rem;display:inline}#cookie-preferences a{text-decoration:underline;font-size:.85rem}.cda-choices{display:flex;flex-wrap:wrap;gap:.5rem;margin:1rem 0}.cda-choices button{flex:1 1 7rem;padding:.65rem;border:1px solid #c9a24b;border-radius:1.3rem;background:transparent;color:#efe6d8;font:inherit;cursor:pointer}';
 document.head.append(css);document.body.append(dialog);
 const options=dialog.querySelector('#cda-options'),config=dialog.querySelector('[data-action=configure]');
 function open(){
   if(dialog.open || document.querySelector('#cda-loader') || document.documentElement.classList.contains('age-locked'))return;
   options.hidden=true;config.textContent='Configurar';
   for(const k of Object.keys(defaults))options.querySelector('[name='+k+']').checked=choice?.[k]===true;
   dialog.showModal();
 }
 function save(action){
   choice={version,date:new Date().toISOString()};
   for(const k of Object.keys(defaults))choice[k]=action==='all'||(action==='configure'&&options.querySelector('[name='+k+']').checked);
   try{localStorage.setItem(key,JSON.stringify(choice))}catch{}
   dialog.close();apply();
 }
 dialog.addEventListener('click',event=>{const action=event.target.closest('[data-action]')?.dataset.action;if(!action)return;
   if(action==='configure'&&options.hidden){options.hidden=false;config.textContent='Guardar preferencias';options.querySelector('input').focus()}else save(action);
 });
 dialog.addEventListener('cancel',event=>{event.preventDefault();save('none')});
 document.querySelector('#cookie-settings')?.addEventListener('click',open);
 const offer=()=>{if(!choice)open()};document.addEventListener('cda:ready',offer);
 new MutationObserver(offer).observe(document.documentElement,{attributes:true,attributeFilter:['class']});offer();
 const validate=box=>{
   if(!box||box.checked)return true;
   box.setAttribute('aria-invalid','true');box.closest('.cda-consent').querySelector('small').textContent='Para continuar, aceptá la política y los términos.';box.focus();return false;
 };
 document.addEventListener('change',e=>{if(e.target.matches('.cda-consent input')){e.target.removeAttribute('aria-invalid');e.target.closest('.cda-consent').querySelector('small').textContent=''}});
 document.addEventListener('invalid',e=>{if(e.target.matches('.cda-consent input'))validate(e.target)},true);
 document.addEventListener('submit',e=>{if(e.target.id==='reservation-form'&&!validate(document.querySelector('#cda-reserva'))){e.preventDefault();e.stopImmediatePropagation()}},true);
 document.addEventListener('click',e=>{if(e.target.closest('#co-confirm')&&!validate(document.querySelector('#cda-pedido'))){e.preventDefault();e.stopImmediatePropagation()}},true);
})();
