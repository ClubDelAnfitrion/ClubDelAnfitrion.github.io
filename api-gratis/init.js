const { cert, getApps, initializeApp } = require('firebase-admin/app');
module.exports = function init() {
  if (getApps().length) return;
  const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '{}');
  if (account.project_id !== 'clubdelanfitrion-8a6f1') throw Error('invalid-project-credentials');
  initializeApp({ projectId: account.project_id, credential: cert(account) });
};
