// Conflict-Safe Multi-Device Sync Merge Utilities
// Digunakan oleh browser (window.TodoSyncMerge) dan Node test runner (module.exports)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TodoSyncMerge = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 hari

  function getTimestamp(item) {
    if (!item || typeof item !== 'object') return 0;
    return Number(item.updatedAt || item.resetAt || item.createdAt || 0);
  }

  function pruneDeletedMap(deletedMap, now = Date.now()) {
    const clean = {};
    if (!deletedMap || typeof deletedMap !== 'object') return clean;
    for (const [id, ts] of Object.entries(deletedMap)) {
      const numTs = Number(ts) || 0;
      if (numTs > 0 && now - numTs <= TOMBSTONE_TTL_MS) {
        clean[id] = numTs;
      }
    }
    return clean;
  }

  /**
   * Menggabungkan dua array item berdasarkan `id` dan `updatedAt`.
   * Item yang berbeda di kedua perangkat dipertahankan; jika ID sama,
   * versi dengan `updatedAt` lebih baru yang menang.
   * `deletedMap` (tombstone) mencegah item yang baru dihapus muncul kembali.
   */
  function mergeCollectionById(localItems, remoteItems, deletedMap = {}) {
    const localArr = Array.isArray(localItems) ? localItems : [];
    const remoteArr = Array.isArray(remoteItems) ? remoteItems : [];
    const tombstones = pruneDeletedMap(deletedMap);

    const mergedMap = new Map();
    const order = [];

    function consider(item, source) {
      if (!item || typeof item !== 'object' || !item.id) return;
      const itemTs = getTimestamp(item);
      const deletedTs = tombstones[item.id] || 0;
      if (deletedTs > 0 && deletedTs >= itemTs) {
        return; // Item sudah dihapus lebih baru dari versi ini
      }

      if (!mergedMap.has(item.id)) {
        mergedMap.set(item.id, { item, ts: itemTs, source });
        order.push(item.id);
        return;
      }

      const existing = mergedMap.get(item.id);
      // Jika timestamp lebih baru (atau sama tapi dari remote agar konvergen)
      if (itemTs > existing.ts || (itemTs === existing.ts && source === 'remote')) {
        mergedMap.set(item.id, { item, ts: itemTs, source });
      }
    }

    // Proses local dulu agar urutan item lokal tetap stabil, lalu remote
    for (const item of localArr) consider(item, 'local');
    for (const item of remoteArr) consider(item, 'remote');

    return order
      .filter((id) => mergedMap.has(id))
      .map((id) => mergedMap.get(id).item);
  }

  /**
   * Menggabungkan history harian (key: YYYY-MM-DD).
   */
  function mergeHistoryData(localHistory, remoteHistory) {
    const localObj = localHistory && typeof localHistory === 'object' ? localHistory : {};
    const remoteObj = remoteHistory && typeof remoteHistory === 'object' ? remoteHistory : {};
    const allDates = new Set([...Object.keys(localObj), ...Object.keys(remoteObj)]);
    const merged = {};

    for (const dateKey of allDates) {
      const loc = localObj[dateKey];
      const rem = remoteObj[dateKey];
      if (loc && !rem) {
        merged[dateKey] = loc;
      } else if (!loc && rem) {
        merged[dateKey] = rem;
      } else {
        const locTs = Number(loc.updatedAt || 0);
        const remTs = Number(rem.updatedAt || 0);
        if (locTs !== remTs) {
          merged[dateKey] = remTs > locTs ? rem : loc;
        } else {
          // Fallback: pilih yang jumlah tugas selesainya lebih banyak atau lebih lengkap
          const locDone = Array.isArray(loc.tasks) ? loc.tasks.filter((t) => t.completed).length : 0;
          const remDone = Array.isArray(rem.tasks) ? rem.tasks.filter((t) => t.completed).length : 0;
          merged[dateKey] = remDone >= locDone ? rem : loc;
        }
      }
    }

    return merged;
  }

  return {
    getTimestamp,
    pruneDeletedMap,
    mergeCollectionById,
    mergeHistoryData
  };
});
