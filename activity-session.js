/* App integration: one versioned snapshot contains lifting, activity results and the raw draft. */
(function (root, factory) {
  const common = typeof module === 'object' && module.exports;
  const api = factory(common ? require('./activity-storage.js') : root.LH_ACTIVITY_STORAGE,
    common ? require('./activity-editor.js') : root.LH_ACTIVITY_EDITOR,
    common ? require('./hybrid.js') : root.LH_HYBRID,
    common ? require('./safety.js') : root.LH_SAFETY);
  if (common) module.exports = api; else root.LH_ACTIVITY_SESSION = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Store, Editor, Hybrid, Safety) {
  'use strict';
  function normalize(state) {
    Safety.validate(state);
    const next = Store.migrateState(state);
    if (!next.settings || typeof next.settings !== 'object' || Array.isArray(next.settings)) throw new Error('Invalid settings');
    if (next.settings.hybridProfile != null) Hybrid.validate(next.settings.hybridProfile);
    const draft = next.activityDraft == null ? null : Editor.validate(next.activityDraft);
    if (draft && next.activityLog.sessions.some(r => r.id === draft.id)) throw new Error('Draft ID duplicates a saved activity');
    return Object.assign({}, next, { activityDraft: draft });
  }
  function finish(state, form) {
    const next = normalize(state);
    if (next.activityDraft && next.activityDraft.id !== form.id) throw new Error('The saved draft changed. Reload before saving.');
    return Object.assign({}, Store.append(next, Editor.toDraft(form)), { activityDraft: null });
  }
  function backup(state) { return JSON.stringify({ app: 'lifthub-web', version: 4, exported: new Date().toISOString(), data: normalize(state) }, null, 1); }
  function restore(text) {
    const o = JSON.parse(text);
    if (!o || o.app !== 'lifthub-web' || ![1, 2, 3, 4].includes(o.version)) throw new Error('Unsupported Lift Hub backup version');
    return normalize(o.data);
  }
  // Called only by the exclusive writer; also detects writes from an older app tab.
  function persist(storage, key, expectedRaw, state) {
    const serialized = JSON.stringify(normalize(state));
    if (storage.getItem(key) !== expectedRaw) throw new Error('Data changed in another tab. Close other tabs and reload; do not overwrite it.');
    storage.setItem(key, serialized); return serialized;
  }
  // Hold a Web Lock for the page lifetime; localStorage does not offer atomic compare-and-swap.
  function acquireWriter(nav, host) {
    if (!nav.locks || typeof nav.locks.request !== 'function') return Promise.resolve(false);
    return new Promise((resolve, reject) => {
      nav.locks.request('lifthub.v1.writer', { ifAvailable: true }, lock => {
        if (!lock) { resolve(false); return; }
        resolve(true); return new Promise(release => host.addEventListener('pagehide', release, { once: true }));
      }).catch(reject);
    });
  }
  return Object.freeze({ normalize, finish, backup, restore, persist, acquireWriter });
});
