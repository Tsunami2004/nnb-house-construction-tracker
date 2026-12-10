// ============================================================
//  NNB House – Cross-Device Cloud Sync Engine (Supabase Realtime)
//  Keeps Laptop, Android, iPhone, and any browser synced in real time
// ============================================================

(function (global) {
  const QUEUE_KEY = 'civil_sync_queue_v1';
  const CONFIG_OVERRIDE_KEY = 'civil_supabase_config_v1';
  const SYNCED_FLAG_KEY = 'civil_cloud_synced_v1';
  const LAST_SYNC_KEY = 'civil_last_sync_v1';

  const state = {
    client: null,
    channel: null,
    config: { url: '', anonKey: '', projectKey: 'nnb-house', source: 'none' },
    status: 'local', // 'local' | 'connecting' | 'synced' | 'syncing' | 'offline' | 'error'
    errorMsg: '',
    lastSync: localStorage.getItem(LAST_SYNC_KEY) || '',
    syncing: false,
    pollTimer: null,
    initialized: false,
    listeners: []
  };

  function getQueue() {
    try {
      const raw = localStorage.getItem(QUEUE_KEY);
      if (raw) {
        const q = JSON.parse(raw);
        return {
          upserts: q.upserts || {},
          deletes: Array.isArray(q.deletes) ? q.deletes : [],
          settingsDirty: !!q.settingsDirty
        };
      }
    } catch (_) {}
    return { upserts: {}, deletes: [], settingsDirty: false };
  }

  function saveQueue(q) {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  }

  function pendingCount() {
    const q = getQueue();
    return Object.keys(q.upserts).length + q.deletes.length + (q.settingsDirty ? 1 : 0);
  }

  function setStatus(status, errorMsg) {
    state.status = status;
    state.errorMsg = errorMsg || '';
    notify();
  }

  function notify(dataChanged) {
    state.listeners.forEach(fn => {
      try {
        fn({
          status: state.status,
          errorMsg: state.errorMsg,
          lastSync: state.lastSync,
          pending: pendingCount(),
          config: state.config,
          dataChanged: !!dataChanged
        });
      } catch (e) {
        console.error('[CloudSync] listener error:', e);
      }
    });
  }

  function onUpdate(fn) {
    if (typeof fn === 'function') state.listeners.push(fn);
  }

  function toPgEntry(e, projectKey) {
    const paid = e.paidPrice !== undefined ? Number(e.paidPrice) : Number(e.totalPrice || 0);
    const actual = e.actualPrice !== undefined ? Number(e.actualPrice) : Number(e.totalPrice || paid);
    const qty = Number(e.quantity || 0);
    const rate = Number(e.rate || 0);
    const labour = Number(e.labourCharge || 0);
    const matPrice = e.materialPrice !== undefined ? Number(e.materialPrice) : qty * rate;
    return {
      id: Number(e.id),
      project_key: projectKey,
      date: String(e.date || ''),
      category: String(e.category || 'Other'),
      material: String(e.material || ''),
      vendor: String(e.vendor || ''),
      quantity: qty,
      unit: String(e.unit || 'nos'),
      rate: rate,
      labour_charge: labour,
      material_price: matPrice,
      actual_price: actual,
      paid_price: paid,
      total_price: paid,
      floor: String(e.floor || 'Foundation'),
      notes: String(e.notes || ''),
      updated_at: new Date().toISOString()
    };
  }

  function fromPgEntry(row) {
    const paid = Number(row.paid_price ?? row.total_price ?? 0);
    const actual = Number(row.actual_price ?? row.total_price ?? paid);
    return {
      id: Number(row.id),
      date: row.date || '',
      category: row.category || 'Other',
      material: row.material || '',
      vendor: row.vendor || '',
      quantity: Number(row.quantity || 0),
      unit: row.unit || 'nos',
      rate: Number(row.rate || 0),
      labourCharge: Number(row.labour_charge || 0),
      materialPrice: Number(row.material_price ?? (Number(row.quantity || 0) * Number(row.rate || 0))),
      actualPrice: actual,
      paidPrice: paid,
      totalPrice: paid,
      floor: row.floor || 'Foundation',
      notes: row.notes || ''
    };
  }

  function normalizeSupabaseUrl(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    try {
      return new URL(s).origin;
    } catch (_) {
      return s.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
    }
  }

  async function resolveConfig() {
    // 1. User-saved config in localStorage (allows instant setup without editing files)
    try {
      const saved = JSON.parse(localStorage.getItem(CONFIG_OVERRIDE_KEY) || 'null');
      if (saved && saved.url && saved.anonKey) {
        return {
          url: normalizeSupabaseUrl(saved.url),
          anonKey: saved.anonKey.trim(),
          projectKey: (saved.projectKey || 'nnb-house').trim(),
          source: 'browser'
        };
      }
    } catch (_) {}

    // 2. Static config file (data/supabase-config.js)
    if (global.SUPABASE_CONFIG && global.SUPABASE_CONFIG.url && global.SUPABASE_CONFIG.anonKey) {
      return {
        url: normalizeSupabaseUrl(global.SUPABASE_CONFIG.url),
        anonKey: global.SUPABASE_CONFIG.anonKey.trim(),
        projectKey: (global.SUPABASE_CONFIG.projectKey || 'nnb-house').trim(),
        source: 'file'
      };
    }

    // 3. Vercel Serverless Env Vars (/api/config)
    try {
      const res = await fetch('/api/config', { cache: 'no-store' });
      if (res.ok) {
        const cfg = await res.json();
        if (cfg && cfg.url && cfg.anonKey) {
          return {
            url: normalizeSupabaseUrl(cfg.url),
            anonKey: cfg.anonKey.trim(),
            projectKey: (cfg.projectKey || 'nnb-house').trim(),
            source: 'vercel-env'
          };
        }
      }
    } catch (_) {
      // Running locally without serverless API — ignore cleanly
    }

    return { url: '', anonKey: '', projectKey: 'nnb-house', source: 'none' };
  }

  function saveManualConfig(url, anonKey, projectKey) {
    const clean = {
      url: normalizeSupabaseUrl(url),
      anonKey: String(anonKey || '').trim(),
      projectKey: String(projectKey || 'nnb-house').trim() || 'nnb-house'
    };
    if (!clean.url || !clean.anonKey) {
      localStorage.removeItem(CONFIG_OVERRIDE_KEY);
    } else {
      localStorage.setItem(CONFIG_OVERRIDE_KEY, JSON.stringify(clean));
    }
    localStorage.removeItem(SYNCED_FLAG_KEY);
    return reconnect();
  }

  function clearManualConfig() {
    localStorage.removeItem(CONFIG_OVERRIDE_KEY);
    localStorage.removeItem(SYNCED_FLAG_KEY);
    return reconnect();
  }

  function entryFingerprint(e) {
    const paid = e.paidPrice !== undefined ? Number(e.paidPrice) : Number(e.totalPrice || 0);
    return [e.date, e.category, (e.material || '').trim().toLowerCase(), paid, Number(e.quantity || 0)].join('|');
  }

  async function flushQueue() {
    if (!state.client) return false;
    if (!navigator.onLine) {
      setStatus('offline');
      return false;
    }

    const q = getQueue();
    const projectKey = state.config.projectKey;
    const upsertEntries = Object.values(q.upserts);
    const deleteIds = [...q.deletes];

    if (upsertEntries.length > 0) {
      const rows = upsertEntries.map(e => toPgEntry(e, projectKey));
      const { error } = await state.client.from('entries').upsert(rows, { onConflict: 'id' });
      if (error) throw error;
      q.upserts = {};
      saveQueue(q);
    }

    if (deleteIds.length > 0) {
      const { error } = await state.client
        .from('entries')
        .delete()
        .eq('project_key', projectKey)
        .in('id', deleteIds);
      if (error) throw error;
      q.deletes = [];
      saveQueue(q);
    }

    if (q.settingsDirty && typeof global.loadDB === 'function') {
      const db = global.loadDB();
      const { error } = await state.client.from('project_settings').upsert({
        project_key: projectKey,
        project_name: db.projectName || 'NNB House',
        project_info: db.projectInfo || {},
        floor_plans: db.floorPlans || (typeof global.FLOOR_PLANS !== 'undefined' ? global.FLOOR_PLANS : []),
        updated_at: new Date().toISOString()
      }, { onConflict: 'project_key' });
      if (error) throw error;
      q.settingsDirty = false;
      saveQueue(q);
    }

    return true;
  }

  async function syncNow(silent) {
    if (!state.client || state.syncing) return;
    if (!navigator.onLine) {
      setStatus('offline');
      return;
    }
    state.syncing = true;
    if (!silent) setStatus('syncing');

    try {
      await flushQueue();

      const projectKey = state.config.projectKey;
      const [entriesRes, settingsRes] = await Promise.all([
        state.client.from('entries').select('*').eq('project_key', projectKey).order('id', { ascending: true }),
        state.client.from('project_settings').select('*').eq('project_key', projectKey).maybeSingle()
      ]);

      if (entriesRes.error) throw entriesRes.error;
      if (settingsRes.error) throw settingsRes.error;

      const cloudEntries = (entriesRes.data || []).map(fromPgEntry);
      const cloudSettings = settingsRes.data;
      const localDB = global.loadDB();
      const syncedOnce = localStorage.getItem(SYNCED_FLAG_KEY) === '1';

      let finalEntries = cloudEntries;

      if (cloudEntries.length === 0 && localDB.entries.length > 0 && !syncedOnce) {
        // First device ever connecting to fresh Supabase DB: upload all local entries (e.g. laptop's 19 entries)
        const rows = localDB.entries.map(e => toPgEntry(e, projectKey));
        const { error: seedErr } = await state.client.from('entries').upsert(rows, { onConflict: 'id' });
        if (seedErr) throw seedErr;
        finalEntries = localDB.entries;
      } else if (!syncedOnce && localDB.entries.length > 0) {
        // Another browser connects for the first time (e.g. laptop with 3 extra entries after phone connected first)
        const cloudIds = new Set(cloudEntries.map(e => Number(e.id)));
        const cloudFingerprints = new Set(cloudEntries.map(entryFingerprint));
        const extrasToUpload = localDB.entries.filter(e =>
          !cloudIds.has(Number(e.id)) && !cloudFingerprints.has(entryFingerprint(e))
        );
        if (extrasToUpload.length > 0) {
          // Ensure IDs don't collide if another device also used sequential IDs
          const maxCloudId = cloudEntries.reduce((m, e) => Math.max(m, Number(e.id) || 0), 0);
          let nextSeq = maxCloudId + 1;
          const prepared = extrasToUpload.map(e => {
            const copy = { ...e };
            if (cloudIds.has(Number(copy.id))) copy.id = nextSeq++;
            return copy;
          });
          const { error: mergeErr } = await state.client
            .from('entries')
            .upsert(prepared.map(e => toPgEntry(e, projectKey)), { onConflict: 'id' });
          if (mergeErr) throw mergeErr;
          finalEntries = [...cloudEntries, ...prepared];
        }
      }

      // Apply any still-pending local edits on top (safety against race)
      const q = getQueue();
      const pendingDeleteSet = new Set(q.deletes.map(Number));
      const mergedMap = new Map();
      finalEntries.forEach(e => {
        if (!pendingDeleteSet.has(Number(e.id))) mergedMap.set(Number(e.id), e);
      });
      Object.values(q.upserts).forEach(e => {
        mergedMap.set(Number(e.id), e);
      });

      localDB.entries = [...mergedMap.values()].sort((a, b) => Number(a.id) - Number(b.id));
      localDB.nextId = localDB.entries.reduce((m, e) => Math.max(m, Number(e.id) + 1), localDB.nextId || 17);

      if (cloudSettings) {
        if (cloudSettings.project_name) localDB.projectName = cloudSettings.project_name;
        if (cloudSettings.project_info && Object.keys(cloudSettings.project_info).length) {
          localDB.projectInfo = { ...localDB.projectInfo, ...cloudSettings.project_info };
        }
        if (Array.isArray(cloudSettings.floor_plans) && cloudSettings.floor_plans.length) {
          localDB.floorPlans = cloudSettings.floor_plans;
        }
      } else {
        // Seed cloud project_settings from local
        await state.client.from('project_settings').upsert({
          project_key: projectKey,
          project_name: localDB.projectName || 'NNB House',
          project_info: localDB.projectInfo || {},
          floor_plans: localDB.floorPlans || (typeof global.FLOOR_PLANS !== 'undefined' ? global.FLOOR_PLANS : []),
          updated_at: new Date().toISOString()
        }, { onConflict: 'project_key' });
      }

      if (typeof global.saveLocalOnlyDB === 'function') {
        global.saveLocalOnlyDB(localDB);
      }
      localStorage.setItem(SYNCED_FLAG_KEY, '1');
      state.lastSync = new Date().toISOString();
      localStorage.setItem(LAST_SYNC_KEY, state.lastSync);

      setStatus('synced');
      notify(true);
    } catch (err) {
      console.error('[CloudSync] syncNow error:', err);
      const msg = err?.message || String(err);
      setStatus(navigator.onLine ? 'error' : 'offline', msg);
    } finally {
      state.syncing = false;
    }
  }

  function applyRealtimeEntryChange(payload) {
    const db = global.loadDB();
    let changed = false;

    if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
      const incoming = fromPgEntry(payload.new);
      const idx = db.entries.findIndex(e => Number(e.id) === Number(incoming.id));
      if (idx !== -1) {
        db.entries[idx] = incoming;
      } else {
        db.entries.push(incoming);
      }
      db.nextId = Math.max(db.nextId || 17, Number(incoming.id) + 1);
      changed = true;
    } else if (payload.eventType === 'DELETE' && payload.old) {
      const oldId = Number(payload.old.id);
      const before = db.entries.length;
      db.entries = db.entries.filter(e => Number(e.id) !== oldId);
      changed = db.entries.length !== before;
    }

    if (changed && typeof global.saveLocalOnlyDB === 'function') {
      global.saveLocalOnlyDB(db);
      state.lastSync = new Date().toISOString();
      localStorage.setItem(LAST_SYNC_KEY, state.lastSync);
      notify(true);
    }
  }

  function applyRealtimeSettingsChange(payload) {
    if (!payload.new) return;
    const db = global.loadDB();
    const row = payload.new;
    if (row.project_name) db.projectName = row.project_name;
    if (row.project_info && Object.keys(row.project_info).length) {
      db.projectInfo = { ...db.projectInfo, ...row.project_info };
    }
    if (Array.isArray(row.floor_plans)) {
      db.floorPlans = row.floor_plans;
    }
    if (typeof global.saveLocalOnlyDB === 'function') {
      global.saveLocalOnlyDB(db);
      state.lastSync = new Date().toISOString();
      localStorage.setItem(LAST_SYNC_KEY, state.lastSync);
      notify(true);
    }
  }

  function subscribeRealtime() {
    if (!state.client) return;
    if (state.channel) {
      try { state.client.removeChannel(state.channel); } catch (_) {}
      state.channel = null;
    }

    const projectKey = state.config.projectKey;
    state.channel = state.client
      .channel('nnb-sync-' + projectKey)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'entries', filter: 'project_key=eq.' + projectKey },
        applyRealtimeEntryChange
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'project_settings', filter: 'project_key=eq.' + projectKey },
        applyRealtimeSettingsChange
      )
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          setStatus(navigator.onLine ? 'synced' : 'offline');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (state.status === 'synced') setStatus('error', 'Realtime channel disconnected (polling active)');
        }
      });
  }

  async function queueUpsertEntry(entry) {
    const q = getQueue();
    q.upserts[String(entry.id)] = entry;
    q.deletes = q.deletes.filter(id => Number(id) !== Number(entry.id));
    saveQueue(q);
    notify(false);
    if (state.client) {
      try {
        await flushQueue();
        state.lastSync = new Date().toISOString();
        localStorage.setItem(LAST_SYNC_KEY, state.lastSync);
        setStatus('synced');
      } catch (err) {
        console.error('[CloudSync] queueUpsertEntry failed:', err);
        setStatus(navigator.onLine ? 'error' : 'offline', err?.message || String(err));
      }
    }
  }

  async function queueDeleteEntry(id) {
    const q = getQueue();
    delete q.upserts[String(id)];
    if (!q.deletes.includes(Number(id))) q.deletes.push(Number(id));
    saveQueue(q);
    notify(false);
    if (state.client) {
      try {
        await flushQueue();
        state.lastSync = new Date().toISOString();
        localStorage.setItem(LAST_SYNC_KEY, state.lastSync);
        setStatus('synced');
      } catch (err) {
        console.error('[CloudSync] queueDeleteEntry failed:', err);
        setStatus(navigator.onLine ? 'error' : 'offline', err?.message || String(err));
      }
    }
  }

  async function queueSettingsSync() {
    const q = getQueue();
    q.settingsDirty = true;
    saveQueue(q);
    notify(false);
    if (state.client) {
      try {
        await flushQueue();
        state.lastSync = new Date().toISOString();
        localStorage.setItem(LAST_SYNC_KEY, state.lastSync);
        setStatus('synced');
      } catch (err) {
        console.error('[CloudSync] queueSettingsSync failed:', err);
        setStatus(navigator.onLine ? 'error' : 'offline', err?.message || String(err));
      }
    }
  }

  async function pushFullSnapshot(db) {
    if (!state.client) return;
    setStatus('syncing');
    try {
      const projectKey = state.config.projectKey;
      // Clear any queued deletes and replace cloud entries with snapshot
      saveQueue({ upserts: {}, deletes: [], settingsDirty: false });
      const { error: delErr } = await state.client.from('entries').delete().eq('project_key', projectKey);
      if (delErr) throw delErr;
      if (db.entries.length > 0) {
        const { error: insErr } = await state.client
          .from('entries')
          .upsert(db.entries.map(e => toPgEntry(e, projectKey)), { onConflict: 'id' });
        if (insErr) throw insErr;
      }
      const { error: setErr } = await state.client.from('project_settings').upsert({
        project_key: projectKey,
        project_name: db.projectName || 'NNB House',
        project_info: db.projectInfo || {},
        floor_plans: db.floorPlans || [],
        updated_at: new Date().toISOString()
      }, { onConflict: 'project_key' });
      if (setErr) throw setErr;
      localStorage.setItem(SYNCED_FLAG_KEY, '1');
      state.lastSync = new Date().toISOString();
      localStorage.setItem(LAST_SYNC_KEY, state.lastSync);
      setStatus('synced');
      notify(true);
    } catch (err) {
      console.error('[CloudSync] pushFullSnapshot failed:', err);
      setStatus('error', err?.message || String(err));
      throw err;
    }
  }

  async function reconnect() {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
    if (state.channel && state.client) {
      try { state.client.removeChannel(state.channel); } catch (_) {}
      state.channel = null;
    }
    state.client = null;

    state.config = await resolveConfig();
    if (!state.config.url || !state.config.anonKey || !global.supabase?.createClient) {
      setStatus('local');
      return false;
    }

    setStatus('connecting');
    try {
      state.client = global.supabase.createClient(state.config.url, state.config.anonKey, {
        realtime: { params: { eventsPerSecond: 10 } }
      });
      await syncNow(false);
      subscribeRealtime();
      // Gentle 15s fallback sync while tab is visible (handles iOS/Android background WS pause)
      state.pollTimer = setInterval(() => {
        if (document.visibilityState === 'visible') syncNow(true);
      }, 15000);
      return true;
    } catch (err) {
      console.error('[CloudSync] reconnect error:', err);
      setStatus('error', err?.message || String(err));
      return false;
    }
  }

  async function init() {
    if (state.initialized) return;
    state.initialized = true;

    window.addEventListener('online', () => {
      if (state.client) {
        syncNow(false);
        subscribeRealtime();
      } else {
        notify(false);
      }
    });
    window.addEventListener('offline', () => {
      if (state.client) setStatus('offline');
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.client) {
        syncNow(true);
      }
    });

    await reconnect();
  }

  global.CloudSync = {
    init,
    reconnect,
    syncNow,
    onUpdate,
    saveManualConfig,
    clearManualConfig,
    queueUpsertEntry,
    queueDeleteEntry,
    queueSettingsSync,
    pushFullSnapshot,
    getState: () => ({
      status: state.status,
      errorMsg: state.errorMsg,
      lastSync: state.lastSync,
      pending: pendingCount(),
      config: state.config
    })
  };
})(window);
