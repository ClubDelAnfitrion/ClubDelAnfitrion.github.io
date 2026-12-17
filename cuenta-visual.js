(() => {
 const $=id=>document.getElementById(id), shell=$('shell'),code=$('code'),boxes=[...document.querySelectorAll('.cda-boxes b')];
 const draw=()=>boxes.forEach((b,i)=>{b.textContent=code.value[i]||'';b.classList.toggle('cda-cursor',i===Math.min(code.value.length,5))});
 function icon(ok){
   return '<svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><circle cx="24" cy="24" r="20"/><path pathLength="1" d="'+(ok?'m13 24 7 7 15-16':'m16 16 16 16m0-16L16 32')+'"/></svg>';
 }
 window.cdaOtp=state=>{
   const form=$('code-form');form.dataset.feedback=state;
   $('check').textContent=state==='busy'?'Verificando…':state==='ok'?'Verificado':'Verificar código';
   $('cda-code-mark').innerHTML=state==='busy'?'':icon(state==='ok');
   draw();
   if(state==='error')requestAnimationFrame(()=>{if(!form.hidden)code.focus()});
 };
 code.addEventListener('input',()=>{delete $('code-form').dataset.feedback;$('cda-code-mark').replaceChildren();queueMicrotask(draw)});
 new MutationObserver(records=>{if(!$('code-form').hidden && records.some(r=>r.oldValue!==null)){draw();if(!code.disabled)code.focus()}}).observe($('code-form'),{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
 const rules=['Al menos 8 caracteres','Una mayúscula','Un número','Un símbolo','Las contraseñas coinciden'];
 function setup(input,repeat,container,button,enabled){
   const rows=rules.map(label=>{const li=document.createElement('li');li.dataset.label=label;return li});
   const list=document.createElement('ul'),meter=document.createElement('div'),label=document.createElement('small');
   meter.className='cda-meter';for(let i=0;i<4;i++)meter.append(document.createElement('i'));
   list.append(...rows);container.setAttribute('aria-live','polite');container.append(list,meter,label);
   function update(){
     const active=enabled(),v=input.value;
     const states=[v.length>=8,/\p{Lu}/u.test(v),/\d/.test(v),/[^\p{L}\p{N}\s]/u.test(v),!!v&&v===repeat.value];
     const wasDisabled=button.disabled;
     rows.forEach((row,i)=>{const txt=(states[i]?'✓ ':'○ ')+row.dataset.label;if(row.textContent!==txt)row.textContent=txt;row.classList.toggle('cda-pass',states[i])});
     const score=states.slice(0,4).filter(Boolean).length, strength=score===4?'Fuerte':score>1?'Media':'Débil';
     meter.dataset.level=strength;[...meter.children].forEach((x,i)=>x.classList.toggle('on',i<score));
     if(label.textContent!==strength)label.textContent=strength;
     repeat.required=active;input.setCustomValidity(active&&!states.slice(0,4).every(Boolean)?'Cumplí las cuatro reglas de contraseña.':'');
     repeat.setCustomValidity(active&&!states[4]?'Las contraseñas deben coincidir.':'');
     if(active)button.disabled=!states.every(Boolean)||$('account-form').getAttribute('aria-busy')==='true';
     if(wasDisabled && !button.disabled && !matchMedia('(prefers-reduced-motion: reduce)').matches)button.animate([{transform:'scale(.98)'},{transform:'scale(1.02)'},{transform:'scale(1)'}],{duration:280});
   }
   input.addEventListener('input',update);repeat.addEventListener('input',update);return update;
 }
 const reg=()=>shell.dataset.view==='registro'&&!$('password-field').hidden;
 const updateRegister=setup($('password'),$('cda-repeat'),$('cda-register-rules'),$('submit'),reg);
 const updateReset=setup($('new-password'),$('new-password-confirm'),$('cda-reset-rules'),$('recovery-confirm').querySelector('[type=submit]'),()=>!$('recovery-confirm').hidden);
 function sync(){
   const register=reg(), profile=shell.dataset.view==='completar';
   $('cda-register-extra').hidden=!register;$('cda-account-terms').hidden=!(register||profile);$('cda-cuenta').required=register||profile;
   $('password').minLength=register?8:6;
   if(!register && !$('account-form').hasAttribute('aria-busy'))$('submit').disabled=false;
   updateRegister();updateReset();
 }
 new MutationObserver(sync).observe(shell,{attributes:true,attributeFilter:['data-view']});
 new MutationObserver(sync).observe($('account-form'),{attributes:true,attributeFilter:['aria-busy']});sync();
 $('cda-show-reset').onclick=e=>{const show=$('new-password').type==='password';for(const id of ['new-password','new-password-confirm'])$(id).type=show?'text':'password';e.target.textContent=show?'Ocultar contraseñas':'Ver contraseñas'};
})();
