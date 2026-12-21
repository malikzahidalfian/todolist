// Supabase Cloud Database, Authentication, Realtime & Offline Queue Module
(function (root) {
  const PENDING_SYNC_KEY = 'todolist_pending_sync_keys';

  function createCloudSync(config) {
    let supabaseClient = null;
    let isOnline = false;
    let currentSession = null;
    let lastError = null;
    let authChangeListeners = [];
    let statusCallback = () => {};

    function getClient() {
      if (!supabaseClient && root.supabase && typeof root.supabase.createClient === 'function') {
        supabaseClient = root.supabase.createClient(config.url, config.key);
      }
      return supabaseClient;
    }

    function getAuthToken() {
      return (currentSession && currentSession.access_token) ? currentSession.access_token : config.key;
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

    async function initAuth() {
      const client = getClient();
      if (!client || !client.auth) return null;
      try {
        const { data } = await client.auth.getSession();
        currentSession = data ? data.session : null;
        client.auth.onAuthStateChange((_event, session) => {
          currentSession = session || null;
          authChangeListeners.forEach((fn) => {
            try { fn(currentSession); } catch (_) {}
          });
        });
      } catch (e) {
        console.warn('Supabase auth init error:', e.message);
      }
      return currentSession;
    }

    async function signIn(email, password) {
      const client = getClient();
      if (!client || !client.auth) {
        return { error: { message: 'Library Supabase belum termuat (cek koneksi internet).' } };
      }
      const res = await client.auth.signInWithPassword({ email, password });
      if (!res.error && res.data && res.data.session) {
        currentSession = res.data.session;
      }
      return res;
    }

    async function signInWithGoogle() {
      const client = getClient();
      if (!client || !client.auth) {
        return { error: { message: 'Library Supabase belum termuat (cek koneksi internet).' } };
      }
      const redirectTo = root.location && root.location.protocol && root.location.protocol.startsWith('http')
        ? `${root.location.origin}${root.location.pathname}`
        : undefined;
      return await client.auth.signInWithOAuth({
        provider: 'google',
        options: redirectTo ? { redirectTo } : {}
      });
    }

    async function signOut() {
      const client = getClient();
      if (!client || !client.auth) return;
      await client.auth.signOut();
      currentSession = null;
    }

    function onAuthChange(fn) {
      authChangeListeners.push(fn);
    }

    async function fetchKey(key) {
      const client = getClient();
      if (client) {
        try {
          const { data: rows, error } = await client
            .from('app_state')
            .select('data')
            .eq('key', key);

          if (error) {
            const msg = error.message || JSON.stringify(error);
            lastError = `${error.code || 'ERR'}: ${msg}`;
            if (error.code === '42501' || /permission|jwt|auth/i.test(msg)) {
              isOnline = false;
              setStatus('auth_required', '🔒 Perlu Login Cloud');
            }
            console.warn('Supabase select error for', key, lastError);
            return null;
          }

          isOnline = true;
          lastError = null;
          setStatus('connected', currentSession ? '☁️ Cloud Aman' : '☁️ Cloud Online');
          if (Array.isArray(rows) && rows.length > 0 && rows[0].data !== undefined) {
            return rows[0].data;
          }
          return null;
        } catch (e) {
          lastError = e.message;
          console.warn('Supabase fetch failed for', key, e.message);
          return null;
        }
      }

      try {
        const token = getAuthToken();
        const res = await fetch(`${config.url}/rest/v1/app_state?key=eq.${encodeURIComponent(key)}&select=data`, {
          headers: {
            'apikey': config.key,
            'Authorization': `Bearer ${token}`
          },
          cache: 'no-store'
        });
        if (res.status === 401 || res.status === 403) {
          isOnline = false;
          const errText = await res.text().catch(() => '');
          lastError = `HTTP ${res.status}: ${errText || 'Akses ditolak (cek login / RLS)'}`;
          setStatus('auth_required', '🔒 Perlu Login Cloud');
          return null;
        }
        if (res.ok) {
          const rows = await res.json();
          isOnline = true;
          lastError = null;
          setStatus('connected', currentSession ? '☁️ Cloud Aman' : '☁️ Cloud Online');
          if (Array.isArray(rows) && rows.length > 0 && rows[0].data !== undefined) {
            return rows[0].data;
          }
        } else {
          const errText = await res.text().catch(() => '');
          lastError = `HTTP ${res.status}: ${errText}`;
        }
      } catch (e) {
        lastError = e.message;
        console.warn('Supabase fetch failed for', key, e.message);
      }
      return null;
    }

    async function saveKey(key, data) {
      setStatus('syncing', '☁️ Menyimpan...');
      const client = getClient();
      if (client) {
        try {
          const { error } = await client
            .from('app_state')
            .upsert(
              { key, data, updated_at: new Date().toISOString() },
              { onConflict: 'key' }
            );

          if (error) {
            const msg = error.message || JSON.stringify(error);
            lastError = `${error.code || 'ERR'}: ${msg}`;
            markPendingKey(key);
            if (error.code === '42501' || /permission|jwt|auth/i.test(msg)) {
              isOnline = false;
              setStatus('auth_required', '🔒 Perlu Login Cloud');
            } else {
              setStatus('offline', '☁️ Gagal Simpan');
            }
            console.warn('Supabase upsert error for', key, lastError);
            return false;
          }

          isOnline = true;
          lastError = null;
          clearPendingKey(key);
          setStatus('connected', '☁️ Tersimpan');
          setTimeout(() => {
            if (isOnline) {
              setStatus('connected', currentSession ? '☁️ Cloud Aman' : '☁️ Cloud Online');
            }
          }, 1200);
          return true;
        } catch (e) {
          lastError = e.message;
          console.warn('Supabase save failed for', key, e.message);
          markPendingKey(key);
          setStatus('offline', '☁️ Mode Lokal');
          return false;
        }
      }

      try {
        const token = getAuthToken();
        const res = await fetch(`${config.url}/rest/v1/app_state?on_conflict=key`, {
          method: 'POST',
          headers: {
            'apikey': config.key,
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates,return=minimal'
          },
          body: JSON.stringify({
            key,
            data,
            updated_at: new Date().toISOString()
          })
        });
        if (res.status === 401 || res.status === 403) {
          isOnline = false;
          const errText = await res.text().catch(() => '');
          lastError = `HTTP ${res.status}: ${errText || 'Akses ditolak (cek login / RLS)'}`;
          markPendingKey(key);
          setStatus('auth_required', '🔒 Perlu Login Cloud');
          return false;
        }
        if (res.ok) {
          isOnline = true;
          lastError = null;
          clearPendingKey(key);
          setStatus('connected', '☁️ Tersimpan');
          setTimeout(() => {
            if (isOnline) {
              setStatus('connected', currentSession ? '☁️ Cloud Aman' : '☁️ Cloud Online');
            }
          }, 1200);
          return true;
        } else {
          const errText = await res.text().catch(() => '');
          lastError = `HTTP ${res.status}: ${errText}`;
          console.warn('Supabase save HTTP error for', key, lastError);
        }
      } catch (e) {
        lastError = e.message;
        console.warn('Supabase save failed for', key, e.message);
      }
      markPendingKey(key);
      setStatus('offline', '☁️ Mode Lokal');
      return false;
    }

    function subscribeRealtime(onRemoteChange) {
      const client = getClient();
      if (!client) return;
      try {
        client
          .channel('app_state_realtime')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'app_state' },
            (payload) => {
              const row = payload.new;
              if (!row || !row.key || row.data === undefined) return;
              onRemoteChange(row.key, row.data);
            }
          )
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') {
              isOnline = true;
              setStatus('connected', currentSession ? '☁️ Live Sync Aman' : '☁️ Live Sync');
            }
          });
      } catch (e) {
        console.warn('Supabase realtime init error:', e);
      }
    }

    return {
      setStatusHandler: (fn) => { statusCallback = fn; },
      initAuth,
      signIn,
      signInWithGoogle,
      signOut,
      onAuthChange,
      getSession: () => currentSession,
      isOnline: () => isOnline,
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
