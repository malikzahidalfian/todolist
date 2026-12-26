// Konfigurasi Firebase untuk To Do List (Project: to-do-list-d5c3f)
(function (root) {
  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyD9bbUWQD5i08nXDT2BXlEPYM28Rg3Nghc',
    authDomain: 'to-do-list-d5c3f.firebaseapp.com',
    projectId: 'to-do-list-d5c3f',
    storageBucket: 'to-do-list-d5c3f.firebasestorage.app',
    messagingSenderId: '109078647705',
    appId: '1:109078647705:web:5ad32ba9e171e74bf23908',
    measurementId: 'G-BPHYDJPN7T'
  };

  // Daftar email Google yang diizinkan mengakses Cloud Firestore
  const ALLOWED_EMAILS = [
    'malikzahidalfian@gmail.com',
    'rickotokped@gmail.com'
  ];

  root.TodoFirebaseConfig = {
    FIREBASE_CONFIG,
    ALLOWED_EMAILS
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
