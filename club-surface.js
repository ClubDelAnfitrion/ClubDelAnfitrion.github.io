import {getApp,initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {getAuth,onIdTokenChanged} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';
import {firebaseConfig,hasVerifiedSession} from './firebase-session.js';
let app;
try{app=getApp()}catch{app=initializeApp(firebaseConfig)}
const auth=getAuth(app);
const club=!!document.querySelector('#clubcito-mount[data-section="club"]');
const consent=document.getElementById('club-emails'), status=document.getElementById('club-email-status');
async function activity(user){
 if(consent){consent.disabled=true;consent.checked=false}
 if(!user||!hasVerifiedSession(await user.getIdTokenResult()))return;
 const ref=doc(getFirestore(app),'actividad_club',user.uid);
 const key='clubVisit:'+user.uid;
 let last=0;
 try{last=Number(localStorage.getItem(key))||0}catch{}
 if(Date.now()-last>3600000){
  await setDoc(ref,{ultimaVisita:serverTimestamp()},{merge:true});
  try{localStorage.setItem(key,Date.now())}catch{}
 }
 if(consent){
  const data=await getDoc(ref);
  if(auth.currentUser?.uid!==user.uid)return;
  consent.checked=data.data()?.correos===true;
  consent.disabled=false;
  consent.onchange=async()=>{
   consent.disabled=true;
   try{await setDoc(ref,{correos:consent.checked,consentimientoEn:serverTimestamp()},{merge:true});status.textContent='Preferencia guardada.'}
   catch{consent.checked=!consent.checked;status.textContent='No pudimos guardar tu preferencia.'}
   finally{consent.disabled=false}
  };
 }
}
onIdTokenChanged(auth,u=>activity(u).catch(()=>{if(status)status.textContent='Preferencia no disponible.'}));
window.addEventListener('pageshow',e=>{if(e.persisted)activity(auth.currentUser).catch(()=>{})});
async function mount(){
 const flags=(await getDoc(doc(getFirestore(app),'settings','clubcito'))).data();
 if(!flags?.[club?'club':'catalogo'])return;
 const script=document.createElement('script');
 script.src='./clubcito.js?v=4';
 document.body.append(script);
}
window.addEventListener('load',()=>mount().catch(()=>{}),{once:true});
