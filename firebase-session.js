import { setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';

export const firebaseConfig = {
    apiKey: "AIzaSyALsNxhMyC-GSQULpcj3CpwbDr81alvC0M",
    authDomain: "clubdelanfitrion-8a6f1.firebaseapp.com",
    projectId: "clubdelanfitrion-8a6f1",
    storageBucket: "clubdelanfitrion-8a6f1.firebasestorage.app",
    messagingSenderId: "187086724994",
    appId: "1:187086724994:web:59e14efb3c355bd794b99b",
    measurementId: "G-2DN0H1022S"
  };

export async function initSession(auth) {
  await setPersistence(auth, browserLocalPersistence);
  await auth.authStateReady();
}

export function hasVerifiedSession(token) {
  return token.signInProvider === 'google.com' || token.claims.cda_email_otp === true;
}

export function accessURL(mode = 'login', origin) {
  const params = new URLSearchParams();
  if (mode !== 'welcome') params.set('modo', mode);
  if (origin === 'club' || origin === 'catalogo') params.set('origen', origin);
  return 'acceso.html' + (params.size ? '?' + params : '');
}
