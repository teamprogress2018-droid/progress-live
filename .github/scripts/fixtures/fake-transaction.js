'use strict';
/** Wierna atrapa `runTransaction` Firestore do testów ekranu klienta: opiera się na `_getDoc` i `persistById` danego testu,
 *  sprawdza wersję odczytu przed zapisem i ponawia callback. Bez niej test na GitHubie trafia w prawdziwe SDK
 *  (service worker omija page.route), a u nas — w ogóle nie sprawdza transakcyjnego zapisu treningu (W03).
 *  Użycie: await page.addInitScript(fakeTransaction) PRZED page.goto; atrapa wygrywa z SDK, bo jest nieusuwalna. */
module.exports = function fakeTransaction() {
  const run = async (_db, fn) => {
    const key = (r) => r.col + '/' + r.id;
    for (let attempt = 0; attempt < 5; attempt++) {
      const reads = new Map(); const writes = [];
      const tx = {
        get: async (ref) => { const s = await window._getDoc(ref); reads.set(key(ref), { ref, v: JSON.stringify(s.exists() ? s.data() : null) }); return s; },
        set: (ref, obj, opts) => { writes.push({ ref, obj: JSON.parse(JSON.stringify(obj)), merge: !!(opts && opts.merge) }); return tx; },
      };
      const result = await fn(tx);
      if (!writes.length) return result;
      let changed = false;
      for (const { ref, v } of reads.values()) { const s = await window._getDoc(ref); if (JSON.stringify(s.exists() ? s.data() : null) !== v) changed = true; }
      if (changed) continue;
      for (const w of writes) {
        const s = w.merge ? await window._getDoc(w.ref) : null;
        const saved = await window.persistById(w.ref.col, { ...(s && s.exists() ? s.data() : {}), ...w.obj, id: w.ref.id });
        if (!saved) { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; }
      }
      return result;
    }
    throw new Error('transaction-retry-limit');
  };
  Object.defineProperty(window, '_runTransaction', { configurable: true, get: () => run, set: () => {} });
};
