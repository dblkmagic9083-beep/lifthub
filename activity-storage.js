/* Explicit, non-destructive activity schema migration and backup codec. UI integration follows separately. */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./activities.js') : root.LH_ACTIVITIES);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LH_ACTIVITY_STORAGE = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (A) {
  'use strict';
  if (!A) throw new Error('Load activities.js before activity-storage.js');
  function decode(log) {
    if (log == null) return { version: A.FORMAT_VERSION, sessions: [] };
    if (log.version !== A.FORMAT_VERSION || !Array.isArray(log.sessions) || log.sessions.length > 100000)
      throw new Error('Unsupported or invalid activity backup');
    const sessions = log.sessions.map(A.validateResult);
    if (new Set(sessions.map(r => r.id)).size !== sessions.length) throw new Error('Duplicate activity IDs');
    return { version: A.FORMAT_VERSION, sessions };
  }
  // Does not modify the caller, stored lifting data, old unit names, or routine targets.
  function migrateState(state) {
    if (!state || typeof state !== 'object' || Array.isArray(state) || !Array.isArray(state.workouts) || !state.settings)
      throw new Error('Invalid Lift Hub state');
    return Object.assign({}, state, { activityLog: decode(state.activityLog) });
  }
  function append(state, draft) {
    const next = migrateState(state), result = A.finish(draft);
    A.validateResult(result);
    if (next.activityLog.sessions.some(r => r.id === result.id)) throw new Error('Activity already saved');
    return Object.assign({}, next, { activityLog: { version: A.FORMAT_VERSION, sessions: next.activityLog.sessions.concat([result]) } });
  }
  function exportBackup(state) {
    return JSON.stringify({ app: 'lifthub-web', version: 1, data: migrateState(state) });
  }
  function importBackup(text) {
    const backup = JSON.parse(text);
    if (!backup || backup.app !== 'lifthub-web' || backup.version !== 1) throw new Error('Unsupported Lift Hub backup');
    return migrateState(backup.data);
  }
  // No default key: callers must explicitly select the existing app storage key.
  function save(storage, key, state) {
    if (typeof key !== 'string' || !key) throw new Error('Storage key is required');
    const serialized = JSON.stringify(migrateState(state));
    storage.setItem(key, serialized); // Errors propagate; never claim success after a quota/permission failure.
  }
  return Object.freeze({ decode, migrateState, append, exportBackup, importBackup, save });
});
