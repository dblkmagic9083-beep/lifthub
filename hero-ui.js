// Read-only Hero screen. The logger owns lifthub.v1; this module never writes it.
(function () {
  'use strict';
  var H = window.LHHero, root = document.getElementById('hero-view');
  var view = document.getElementById('view'), tab = document.getElementById('hero-tab');
  if (!H || !root || !view || !tab || !window.LH_SEED) return;
  var active = false, preview = null, previous = null, lastRaw, finishUntil = 0, noticeTimer = null;
  var title = document.title;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  }); }
  function read() {
    try {
      var raw = localStorage.getItem('lifthub.v1'), state = raw ? JSON.parse(raw) : {};
      if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error('Invalid saved data');
      return { raw: raw, hero: H.compute(state, LH_SEED.exercises, Date.now(), H.rankStyle()) };
    } catch (e) { return { error: true }; }
  }
  function bar(value, max, label) {
    var n = Math.max(0, Math.min(max, value));
    return '<div class="hero-meter" role="progressbar" aria-label="' + esc(label) + '" aria-valuemin="0" aria-valuemax="' + max + '" aria-valuenow="' + n + '"><span style="width:' + (100 * n / Math.max(1, max)).toFixed(2) + '%"></span></div>';
  }
  // Original vector character; the six gear tiers follow the Android HeroAvatar.
  function avatar(stage, label) {
    var cloth = stage === 0 ? '#353d45' : '#52634a', edge = stage === 5 ? '#eac36c' : '#8f9d8b';
    return '<svg class="hero-avatar" viewBox="0 0 220 300" role="img" aria-label="' + esc(label) + '">' +
      '<defs><radialGradient id="hero-halo"><stop stop-color="#ff7d2a" stop-opacity=".35"/><stop offset="1" stop-color="#ff7d2a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="hero-metal" x2="0" y2="1"><stop stop-color="' + edge + '"/><stop offset="1" stop-color="#28342e"/></linearGradient></defs>' +
      '<ellipse cx="110" cy="150" rx="108" ry="140" fill="url(#hero-halo)"/><ellipse cx="110" cy="285" rx="67" ry="9" fill="#090b0d"/>' +
      (stage >= 3 ? '<path d="M42 246 Q-5 150 55 62 M178 246 Q225 150 165 62" fill="none" stroke="#f9ac51" stroke-width="2" opacity=".5"/>' : '') +
      (stage >= 4 ? '<path d="M69 96 L35 266 Q73 245 110 275 Q155 245 189 266 L153 96Z" fill="#6e352e" stroke="' + edge + '" stroke-width="2"/>' : '') +
      '<g stroke="#131b19" stroke-width="3" stroke-linejoin="round">' +
      '<path d="M80 178 L105 179 L103 260 L75 260 L72 227Z M115 179 L141 178 L149 227 L145 260 L116 260Z" fill="' + cloth + '"/>' +
      (stage === 0 ? '<path d="M77 214 L104 215 L103 262 L77 262Z M116 215 L145 214 L143 262 L117 262Z" fill="#ae7f61"/>' : '<path d="M75 223 L101 226 M120 226 L147 223" fill="none" stroke="#74816d"/>') +
      '<path d="M75 251 L104 251 L104 280 L64 280 Q62 266 75 263Z M116 251 L145 251 L145 263 Q160 266 158 280 L116 280Z" fill="#262b28"/>' +
      '<path d="M69 100 Q48 102 46 123 L39 172 L51 207 L66 200 L57 168 L70 139Z M151 100 Q172 102 174 123 L181 172 L169 207 L154 200 L163 168 L150 139Z" fill="#ae7f61"/>' +
      '<path d="M67 94 L88 85 L132 85 L155 95 L167 120 L149 133 L142 181 Q109 197 77 181 L71 133 L53 120Z" fill="' + cloth + '"/>' +
      '<path d="M94 73 L126 73 L128 94 Q109 107 92 94Z" fill="#986e54"/>' +
      '<path d="M84 42 Q110 23 136 42 L134 72 L123 88 L97 88 L86 72Z" fill="#bc8b6b"/>' +
      '<path d="M84 51 L84 40 Q108 18 136 40 L136 53 L126 41 L93 41Z" fill="#282724"/>' +
      '<path d="M94 57 L102 57 M118 57 L126 57 M102 75 L118 75" fill="none" stroke="#40342c" stroke-width="2"/>' +
      (stage >= 1 ? '<path d="M42 181 L59 177 L65 198 L50 205Z M161 177 L178 181 L170 205 L155 198Z" fill="#414b40"/>' : '') +
      (stage >= 2 ? '<path d="M81 98 L95 98 L96 114 L124 114 L125 98 L139 98 L145 174 L76 174Z" fill="#2c3a32" stroke="' + edge + '"/>' +
        '<path d="M87 125 L106 125 L106 158 L86 158Z M114 125 L133 125 L134 158 L114 158Z" fill="#55634f"/>' :
        '<path d="M96 119 L110 111 L124 119 L121 137 L110 145 L99 137Z" fill="#f39340" stroke="none"/>') +
      (stage === 2 ? '<path d="M82 44 Q84 23 110 26 Q135 25 138 44 L146 51 L82 51Z" fill="#495843" stroke="' + edge + '"/>' : '') +
      (stage >= 3 ? '<path d="M80 49 Q77 19 110 19 Q143 19 140 49 L130 52 L128 40 L92 40 L90 52Z" fill="url(#hero-metal)" stroke="' + edge + '"/>' +
        '<rect x="100" y="17" width="20" height="15" rx="3" fill="#202d27"/>' +
        '<rect x="90" y="' + (stage === 5 ? 47 : 12) + '" width="18" height="17" rx="4" fill="#263b30"/>' +
        '<rect x="112" y="' + (stage === 5 ? 47 : 12) + '" width="18" height="17" rx="4" fill="#263b30"/>' +
        '<path d="M94 ' + (stage === 5 ? 55 : 20) + ' H104 M116 ' + (stage === 5 ? 55 : 20) + ' H126" stroke="#91f6b9" stroke-width="4"/>' : '') +
      (stage >= 4 ? '<rect x="128" y="99" width="15" height="27" rx="3" fill="#202d27"/><path d="M137 99 L138 75" stroke="' + edge + '"/>' : '') +
      (stage === 5 ? '<path d="M79 176 L142 176 M75 253 L103 253 M117 253 L145 253 M85 111 L87 166 M135 111 L134 166" stroke="#f4cb69" stroke-width="4"/>' : '') +
      '</g></svg>';
  }
  function render(h) {
    var stage = preview == null ? h.stage : preview, isPreview = stage !== h.stage;
    var unlocked = h.achievements.filter(function (a) { return a.unlocked; }).length;
    var style = H.rankStyle(), available = h.achievements.filter(function (a) { return a.available; }).length;
    root.innerHTML = '<div class="hero-heading"><div><div class="hero-eyebrow">LIFT HUB / CHARACTER</div><h2 id="hero-title" tabindex="-1">Your work. Your hero.</h2></div><span class="hero-pill">' + esc(h.heroClass) + '</span></div>' +
      '<section class="hero-card hero-main" aria-labelledby="hero-name"><div class="hero-portrait">' + avatar(stage, H.STAGES[stage] + ': ' + H.STAGE_GEAR[stage]) +
      '<span class="hero-stage-label">' + (isPreview ? 'PREVIEW / ' : '') + esc(H.STAGES[stage]) + '</span></div>' +
      '<div class="hero-identity"><span class="hero-eyebrow">' + esc(h.rank) + '</span><h3 id="hero-name">' + esc(h.name) + '</h3>' +
      '<div class="hero-level"><span>LEVEL</span><strong>' + h.level + '</strong></div><p>' + esc(h.gear) + '</p>' +
      '<span class="hero-next">' + (h.nextStageLevel ? 'Next evolution: level ' + h.nextStageLevel : 'Mythic gear unlocked') + '</span></div>' +
      '<div class="hero-xp"><div class="hero-between"><b>Experience</b><span>' + h.xpIntoLevel.toLocaleString() + ' / ' + h.xpForNext.toLocaleString() + ' XP</span></div>' +
      bar(h.xpIntoLevel, h.xpForNext, 'Progress to level ' + (h.level + 1)) + '<div class="hero-between hero-muted"><span>' + h.xp.toLocaleString() + ' total XP</span><span>' + (h.xpForNext - h.xpIntoLevel).toLocaleString() + ' to next level</span></div></div></section>' +
      '<div class="hero-stats">' + h.attributes.map(function (a) {
        return '<div title="' + esc(a.hint) + '"><span>' + a.key + '</span><strong>' + a.value + '</strong><small>' + esc(a.name) + '</small></div>';
      }).join('') + '</div>' +
      '<div class="hero-duo"><section class="hero-card"><span class="hero-eyebrow">RECOVERY ESTIMATE</span><div class="hero-number">' + h.hp + '<small>/100</small></div>' + bar(h.hp, 100, 'Game recovery estimate') +
      '<p class="hero-muted">From logged work, not a health measurement.</p></section><section class="hero-card"><span class="hero-eyebrow">WEEKLY STREAK</span><div class="hero-number">' + h.weeklyStreak + '<small> weeks</small></div><p class="hero-muted">2+ finished workouts per week. This week has time to build.</p></section></div>' +
      '<section class="hero-card"><div class="hero-between"><h3>Weekly missions</h3><span class="hero-muted">Resets Monday</span></div><p class="hero-muted">Optional. Follow your plan; do not add sets or chase a PR for points.</p>' +
      h.quests.map(function (q) { return '<div class="hero-quest' + (q.done ? ' is-done' : '') + '"><div class="hero-between"><b>' + esc(q.title) + '</b><span>' + (q.done ? 'COMPLETE' : Math.min(q.progress, q.target) + ' / ' + q.target) + '</span></div>' + bar(q.progress, q.target, q.title) + '</div>'; }).join('') + '</section>' +
      '<section class="hero-card"><div class="hero-between"><h3>Evolution path</h3><span class="hero-muted">Preview gear</span></div><div class="hero-evolution">' + H.STAGES.map(function (s, i) {
        return '<button type="button" data-hero="preview" data-stage="' + i + '" aria-pressed="' + (stage === i) + '" class="' + (h.stage >= i ? 'earned' : 'locked') + '"><span>' + String(i + 1).padStart(2, '0') + '</span><b>' + s + '</b><small>Lv ' + H.STAGE_LEVELS[i] + (h.stage >= i ? ' / earned' : ' / locked') + '</small></button>';
      }).join('') + '</div><p class="hero-muted">' + (isPreview ? 'Preview only. ' + H.STAGES[stage] + ' requires level ' + H.STAGE_LEVELS[stage] + '. Your earned level has not changed.' : esc(h.gear)) + '</p></section>' +
      '<section class="hero-card"><h3>Body-part levels</h3><p class="hero-muted">Lifetime completed working sets, not a muscle-size measurement.</p><div class="hero-parts">' + h.parts.map(function (p) {
        return '<div><span>' + p.name + '</span><b>Lv ' + p.level + '</b><small>' + p.sets + ' sets</small></div>';
      }).join('') + '</div></section>' +
      '<section class="hero-card"><div class="hero-between"><h3>Achievements</h3><span class="hero-muted">' + unlocked + ' / ' + available + ' available</span></div><div class="hero-achievements">' + h.achievements.map(function (a) {
        return '<article class="hero-badge' + (a.unlocked ? ' earned' : '') + '"><span class="hero-badge-icon" aria-hidden="true">' + (a.unlocked ? '&#10003;' : '&#9671;') + '</span><div><b>' + esc(a.title) + '</b><p>' + esc(a.detail) + '</p><small>' + (a.unlocked ? 'UNLOCKED' : a.available ? 'LOCKED' : 'NOT AVAILABLE ON WEB YET') + '</small></div></article>';
      }).join('') + '</div></section>' +
      '<section class="hero-card"><h3>Rank style</h3><div class="hero-ranks">' + ['military', 'fantasy'].map(function (s) {
        return '<button type="button" data-hero="rank" data-style="' + s + '" aria-pressed="' + (style === s) + '">' + (s === 'military' ? 'Military' : 'Fantasy') + '</button>';
      }).join('') + '</div><p class="hero-muted">Cosmetic only. Saved in this browser, separately from workout backups.</p></section>' +
      '<details class="hero-card"><summary>How your Hero is calculated</summary><p>Matches the phone\'s game rules: working sets earn 10 XP plus up to 40 volume XP, capped at 600 set XP per primary muscle per Monday-based week. Finished workouts add 50 XP; new best weights after the first recorded weight add 100 XP.</p>' +
      '<p>Current weekly streak adds 150 XP per week in that streak. Like the phone, this bonus can decrease when a streak ends. PR and session bonuses are separate from the set-XP cap. Quests do not add extra XP.</p>' +
      '<p>Existing history is recalculated with the phone\'s rules, so your old web level or rank may change. Deleting or restoring history also recalculates your Hero. Streak and strength achievements describe current qualifying history, not permanent awards.</p>' +
      '<p>Warm-ups, unchecked sets, unfinished workouts, and future-dated sessions do not count. Web has no dated weigh-in log: it does not fabricate weigh-in quests, rewards, or vitality bonuses from a profile weight.</p>' +
      '<p>Attributes and recovery are game estimates, not medical measurements or instructions to train.</p>' + h.attributes.map(function (a) { return '<p><b>' + a.key + ':</b> ' + esc(a.hint) + '</p>'; }).join('') + '</details>' +
      '<button type="button" class="hero-train" data-hero="train">Back to training</button>';
  }
  function paint() {
    var s = read();
    if (s.error) root.innerHTML = '<section class="hero-card"><h2 id="hero-title" tabindex="-1">Hero unavailable</h2><p>Could not read your saved workouts. Existing data has not been changed.</p><button type="button" data-hero="train">Back to training</button></section>';
    else render(s.hero);
  }
  function select(on) {
    active = on; root.hidden = !on; view.hidden = on;
    tab.classList.toggle('on', on);
    if (on) {
      document.querySelectorAll('#tabs [data-tab]').forEach(function (b) { b.classList.remove('on'); b.removeAttribute('aria-current'); });
      tab.setAttribute('aria-current', 'page');
      document.title = 'Hero | Lift Hub'; paint();
    } else { tab.removeAttribute('aria-current'); document.title = title; }
  }
  function announce(text) {
    var el = document.getElementById('hero-reward');
    el.textContent = text; el.hidden = false; clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { el.hidden = true; }, 7000);
  }
  function refreshHeader(h) {
    var sub = document.querySelector('#top .sub'), meter = document.querySelector('#top .bar i');
    if (sub) sub.textContent = h.name + ' / Lv ' + h.level + ' ' + h.rank + ' / ' + h.xpIntoLevel + '/' + h.xpForNext + ' XP';
    if (meter) meter.style.width = (100 * h.xpIntoLevel / h.xpForNext) + '%';
  }
  function sync() {
    var s = read(); if (s.error) { if (active) paint(); return; }
    if (s.raw !== lastRaw) {
      if (previous && Date.now() <= finishUntil && s.hero.savedWorkoutIds.some(function (id) { return previous.savedWorkoutIds.indexOf(id) < 0; })) {
        var gain = Math.max(0, s.hero.xp - previous.xp), msg = 'Workout saved. +' + gain + ' XP.';
        if (s.hero.level > previous.level) msg += ' Level ' + s.hero.level + ' reached!';
        if (s.hero.stage > previous.stage) msg += ' ' + s.hero.stageName + ' gear unlocked.';
        var earned = s.hero.achievements.filter(function (a) { return a.unlocked && !previous.achievements.some(function (p) { return p.id === a.id && p.unlocked; }); });
        if (earned.length) msg += ' Achievement: ' + earned[0].title + '.';
        announce(msg); finishUntil = 0;
      }
      previous = s.hero; lastRaw = s.raw; if (active) paint();
    }
    if (active) {
      tab.classList.add('on');
      document.querySelectorAll('#tabs [data-tab]').forEach(function (b) { b.classList.remove('on'); });
    }
  }
  // Observe the logger's existing render boundary; never replace its state or save function.
  new MutationObserver(sync).observe(view, { childList: true });
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-a]');
    if (b && (b.dataset.a === 'finish' || b.dataset.a === 'tSave')) finishUntil = Infinity;
  }, true);
  document.addEventListener('click', function (ev) {
    var action = ev.target.closest('[data-a]');
    if (action && (action.dataset.a === 'finish' || action.dataset.a === 'tSave')) { sync(); finishUntil = 0; }
    var regular = ev.target.closest('#tabs [data-tab]');
    if (regular) { select(false); return; }
    var b = ev.target.closest('[data-hero]'); if (!b) return;
    if (b.dataset.hero === 'open') {
      preview = null; select(true); window.scrollTo(0, 0);
      var heading = document.getElementById('hero-title'); if (heading) heading.focus({ preventScroll: true });
    } else if (b.dataset.hero === 'train') {
      select(false); document.querySelector('#tabs [data-tab="today"]').click();
    } else if (b.dataset.hero === 'preview') {
      var n = Number(b.dataset.stage);
      if (Number.isInteger(n) && n >= 0 && n < H.STAGES.length) {
        preview = n; paint(); var p = root.querySelector('[data-stage="' + n + '"]'); if (p) p.focus({ preventScroll: true });
      }
    } else if (b.dataset.hero === 'rank') {
      try { localStorage.setItem(H.PREF_KEY, b.dataset.style === 'fantasy' ? 'fantasy' : 'military'); }
      catch (e) { announce('Could not save the rank theme. Your workouts have not been changed.'); return; }
      paint(); var s = read(); if (!s.error) refreshHeader(s.hero);
      var r = root.querySelector('[data-style="' + H.rankStyle() + '"]'); if (r) r.focus({ preventScroll: true });
    } else if (b.dataset.hero === 'dismiss') { b.hidden = true; clearTimeout(noticeTimer); }
  });
  window.addEventListener('storage', function (ev) { if (ev.key === 'lifthub.v1' || ev.key === H.PREF_KEY) { sync(); if (active) paint(); } });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { sync(); if (active) paint(); } });
  // Recompute calendar-based quests after the tab crosses a week boundary while left open.
  setInterval(function () { if (active && !document.hidden) paint(); }, 60000);
  sync();
})();
