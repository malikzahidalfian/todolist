// Firebase Auth (Google Sign-In + ALLOWED_EMAILS), Cloud Firestore & localForage Fallback
// Arsitektur Cloud-First + Local Fallback (persis seperti BizManager)
(function (root) {
  const PENDING_SYNC_KEY = 'todolist_pending_sync_keys';

  function createCloudSync() {
    const fbCfg = root.TodoFirebaseConfig || {};
    const firebaseConfig = fbCfg.FIREBASE_CONFIG || null;
    const allowedEmails = Array.isArray(fbCfg.ALLOWED_EMAILS)
      ? fbCfg.ALLOWED_EMAILS.map((e) => String(e).trim().toLowerCase())
      : [];

    let fbApp = null;
    let auth = null;
    let db = null;
    let localStore = null;
    let currentUser = null;
    let isOnline = false;
    let lastError = null;
    let authChangeListeners = [];
    let statusCallback = () => {};
    let snapshotUnsubscribe = null;
    let remoteChangeHandler = null;

    // Setup localForage (IndexedDB: ToDoListDB) untuk fallback lokal yang aman & kapasitas besar
    if (root.localforage && typeof root.localforage.createInstance === 'function') {
      try {
        localStore = root.localforage.createInstance({
          name: 'ToDoListDB',
          storeName: 'app_data'
        });
      } catch (_) {}
    }

    function ensureFirebase() {
      if (fbApp && auth && db) return true;
      if (!root.firebase || !firebaseConfig) return false;
      try {
        fbApp = root.firebase.apps && root.firebase.apps.length > 0
          ? root.firebase.app()
          : root.firebase.initializeApp(firebaseConfig);
        auth = root.firebase.auth();
        db = root.firebase.firestore();
        if (typeof db.enablePersistence === 'function') {
          db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
        }
        return true;
      } catch (e) {
        lastError = e.message || String(e);
        console.warn('Firebase init error:', e);
        return false;
      }
    }

    function isEmailAllowed(email) {
      if (!allowedEmails.length) return true;
      if (!email) return false;
      return allowedEmails.includes(String(email).trim().toLowerCase());
    }

    function getPendingKeys() {
      try {
        const raw = localStorage.getItem(PENDING_SYNC_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (_) {
        return [];
      }
    }

    function markPendingKey(key) {
      try {
        const list = new Set(getPendingKeys());
        list.add(key);
        localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify([...list]));
      } catch (_) {}
    }

    function clearPendingKey(key) {
      try {
        const list = getPendingKeys().filter((k) => k !== key);
        localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(list));
      } catch (_) {}
    }

    function setStatus(status, text) {
      statusCallback(status, text);
    }

    async function readLocalFallback(key) {
      if (localStore) {
        try {
          const val = await localStore.getItem(key);
          if (val !== null && val !== undefined) return val;
        } catch (_) {}
      }
      return null;
    }

    async function writeLocalFallback(key, data) {
      if (localStore) {
        try {
          await localStore.setItem(key, data);
        } catch (_) {}
      }
    }

    function attachRealtimeSnapshot() {
      if (snapshotUnsubscribe) {
        try { snapshotUnsubscribe(); } catch (_) {}
        snapshotUnsubscribe = null;
      }
      if (!db || !currentUser || !remoteChangeHandler) return;
      try {
        snapshotUnsubscribe = db
          .collection('users')
          .doc(currentUser.uid)
          .collection('data')
          .onSnapshot(
            (snapshot) => {
              isOnline = true;
              lastError = null;
              setStatus('connected', '☁️ Live Sync');
              snapshot.docChanges().forEach((change) => {
                if (change.type === 'added' || change.type === 'modified') {
                  if (change.doc.metadata && change.doc.metadata.hasPendingWrites) return;
                  const payload = change.doc.data();
                  if (payload && payload.data !== undefined) {
                    writeLocalFallback(change.doc.id, payload.data);
                    remoteChangeHandler(change.doc.id, payload.data);
                  }
                }
              });
            },
            (err) => {
              lastError = err && err.message ? err.message : String(err);
              console.warn('Firestore snapshot error:', lastError);
            }
          );
      } catch (e) {
        lastError = e.message || String(e);
      }
    }

    function toSessionObject(user) {
      if (!user) return null;
      return {
        user: {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || ''
        }
      };
    }

    async function initAuth() {
      if (!ensureFirebase()) {
        setStatus('offline', '☁️ Mode Lokal');
        return null;
      }

      // Tangani hasil redirect Google Sign-In (jika mobile memakai redirect)
      try {
        await auth.getRedirectResult();
      } catch (e) {
        lastError = e.message || String(e);
      }

      return new Promise((resolve) => {
        let resolved = false;
        auth.onAuthStateChanged(async (user) => {
          if (user && !isEmailAllowed(user.email)) {
            lastError = `Email ${user.email} tidak terdaftar di ALLOWED_EMAILS.`;
            await auth.signOut();
            currentUser = null;
            isOnline = false;
            setStatus('auth_required', '🔒 Email Tidak Diizinkan');
          } else {
            currentUser = user || null;
            if (currentUser) {
              isOnline = true;
              lastError = null;
              setStatus('connected', '☁️ Live Sync');
              attachRealtimeSnapshot();
            } else {
              isOnline = false;
              if (snapshotUnsubscribe) {
                try { snapshotUnsubscribe(); } catch (_) {}
                snapshotUnsubscribe = null;
              }
              setStatus('auth_required', '🔒 Login Google');
            }
          }

          const sessionObj = toSessionObject(currentUser);
          if (!resolved) {
            resolved = true;
            resolve(sessionObj);
          }

          authChangeListeners.forEach((fn) => {
            try { fn(sessionObj); } catch (_) {}
          });
        });
      });
    }

    async function signInWithGoogle() {
      if (!ensureFirebase()) {
        return { error: { message: 'Firebase belum termuat. Periksa koneksi internet Anda.' } };
      }
      try {
        lastError = null;
        const provider = new root.firebase.auth.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const result = await auth.signInWithPopup(provider);
        const user = result && result.user ? result.user : null;
        if (user && !isEmailAllowed(user.email)) {
          await auth.signOut();
          const msg = `Email ${user.email} tidak diizinkan mengakses aplikasi ini.`;
          lastError = msg;
          return { error: { message: msg } };
        }
        currentUser = user;
        return { data: { session: toSessionObject(user) }, error: null };
      } catch (e) {
        // Jika popup diblokir di browser HP, otomatis fallback ke signInWithRedirect
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
          try {
            const provider = new root.firebase.auth.GoogleAuthProvider();
            provider.setCustomParameters({ prompt: 'select_account' });
            await auth.signInWithRedirect(provider);
            return { data: null, error: null };
          } catch (redirErr) {
            lastError = redirErr.message || String(redirErr);
            return { error: { message: lastError } };
          }
        }
        lastError = e && e.message ? e.message : String(e);
        return { error: { message: lastError } };
      }
    }

    async function signOut() {
      if (snapshotUnsubscribe) {
        try { snapshotUnsubscribe(); } catch (_) {}
        snapshotUnsubscribe = null;
      }
      if (auth) {
        await auth.signOut();
      }
      currentUser = null;
      isOnline = false;
      setStatus('auth_required', '🔒 Login Google');
    }

    function onAuthChange(fn) {
      authChangeListeners.push(fn);
    }

    async function fetchKey(key) {
      if (ensureFirebase() && currentUser) {
        try {
          const snap = await db
            .collection('users')
            .doc(currentUser.uid)
            .collection('data')
            .doc(key)
            .get();

          isOnline = true;
          lastError = null;
          setStatus('connected', '☁️ Live Sync');

          if (snap.exists) {
            const payload = snap.data();
            if (payload && payload.data !== undefined) {
              await writeLocalFallback(key, payload.data);
              return payload.data;
            }
          }
        } catch (e) {
          lastError = e && e.message ? e.message : String(e);
          console.warn('Firestore fetch failed for', key, lastError);
        }
      }

      // Fallback ke localForage (IndexedDB)
      return await readLocalFallback(key);
    }

    async function saveKey(key, data) {
      // Selalu simpan ke localForage dulu agar data lokal tidak pernah hilang
      await writeLocalFallback(key, data);

      if (!ensureFirebase() || !currentUser) {
        markPendingKey(key);
        setStatus('auth_required', '🔒 Login Google');
        return false;
      }

      try {
        setStatus('syncing', '☁️ Menyimpan...');
        await db
          .collection('users')
          .doc(currentUser.uid)
          .collection('data')
          .doc(key)
          .set({
            data,
            updatedAt: Date.now()
          }, { merge: true });

        isOnline = true;
        lastError = null;
        clearPendingKey(key);
        setStatus('connected', '☁️ Tersimpan');
        setTimeout(() => {
          if (isOnline && currentUser) {
            setStatus('connected', '☁️ Live Sync');
          }
        }, 1000);
        return true;
      } catch (e) {
        lastError = e && e.message ? e.message : String(e);
        console.warn('Firestore save failed for', key, lastError);
        markPendingKey(key);
        setStatus('offline', '☁️ Mode Lokal');
        return false;
      }
    }

    function subscribeRealtime(onRemoteChange) {
      remoteChangeHandler = onRemoteChange;
      attachRealtimeSnapshot();
    }

    return {
      setStatusHandler: (fn) => { statusCallback = fn; },
      initAuth,
      signIn: async () => ({ error: { message: 'Gunakan tombol Masuk dengan Google.' } }),
      signInWithGoogle,
      signOut,
      onAuthChange,
      getSession: () => toSessionObject(currentUser),
      isOnline: () => isOnline && !!currentUser,
      getLastError: () => lastError,
      getPendingKeys,
      clearPendingKey,
      fetchKey,
      saveKey,
      subscribeRealtime
    };
  }

  root.TodoCloudSync = { createCloudSync };
})(typeof globalThis !== 'undefined' ? globalThis : this);
