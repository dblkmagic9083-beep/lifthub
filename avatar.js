// Code-drawn hero avatar: SVG port of Android HeroScreen.kt (HeroAvatar). Lit from the upper left.
// Each body part grows with its own level; gear changes at every stage (Recruit -> Mythic). The shirt is your class color.
(function (root) {
  'use strict';
  var CLASS_COLOR = { Juggernaut: '#F87171', Ranger: '#34D399', Operator: '#60A5FA', Titan: '#FF6B1A' };
  var Skin = '#C9C2B6', Ocp = '#7D7458', Coyote = '#8A7650', Olive = '#4B5320', PtGray = '#6B6B6E',
    BootBrown = '#6E5B3E', Dark = '#151517', Gold = '#FFD54F', Good = '#34D399', Steel = '#9A9AA3';
  // Fantasy outfit set (rank names = Fantasy)
  var Linen = '#B8A98A', Leather = '#7A5230', LeatherDark = '#4E3420', Breeches = '#5A4632', Mail = '#8C9099', Brass = '#C9A44C';
  /** What each stage adds to the drawing (same text as CharacterEngine.STAGE_GEAR). */
  var STAGE_GEAR = ['PT shirt and shorts', 'Uniform, boots, hand wraps', 'Plate carrier, patrol cap',
    'Helmet with NODs, aura', 'Cape and radio', 'Gold-trimmed gear, NODs down and glowing'];
  var STAGE_GEAR_FANTASY = ['Linen tunic and sandals', 'Tunic, leather boots, hand wraps', 'Leather armor and coif',
    'Chainmail, steel helm, aura', 'Cape and sword', 'Gold-trimmed armor, glowing visor'];
  function stageGear(fantasy) { return fantasy ? STAGE_GEAR_FANTASY : STAGE_GEAR; }

  function mix(hex, to, f) {
    var a = parseInt(hex.slice(1), 16), r = a >> 16, g = (a >> 8) & 255, b = a & 255;
    function m(c) { return Math.round(c + (to - c) * f); }
    return '#' + ((1 << 24) + (m(r) << 16) + (m(g) << 8) + m(b)).toString(16).slice(1);
  }
  function lit(c, f) { return mix(c, 255, f); }
  function shade(c, f) { return mix(c, 0, f); }
  function n(v) { return (Math.round(v * 10000) / 10000).toString(); }

  /** hero: LH.hero(...) result (needs stage, heroClass, parts). Returns an SVG string. */
  function svg(hero, opts) {
    opts = opts || {};
    var uid = 'av' + Math.random().toString(36).slice(2, 8), gid = 0;
    var defs = [], out = [];
    var accent = CLASS_COLOR[hero.heroClass] || '#FF6B1A', st = hero.stage || 0, f = !!hero.fantasy;
    function lv(name) { var p = (hero.parts || []).filter(function (x) { return x.name === name; })[0]; return p ? p.level : 1; }
    function grow(level) { return (Math.min(level, 25) - 1) / 24; }
    var sides = [-1, 1];
    var upper = grow(Math.floor((lv('Shoulders') + lv('Chest') + lv('Back')) / 3));
    var S = 0.100 + 0.050 * upper, Wt = 0.074 - 0.006 * grow(lv('Core')), neck = 0.020 + 0.012 * upper;
    var Tu = 0.034 + 0.028 * grow(lv('Arms')), Tf = 0.029 + 0.019 * grow(lv('Arms')), legG = grow(lv('Legs'));
    /** Horizontal light-to-shade gradient (Compose Brush.horizontalGradient). */
    function L(c, l, r) {
      if (l == null) l = -S - 0.03; if (r == null) r = S + 0.03;
      var id = uid + 'g' + (gid++);
      defs.push('<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + n(l) + '" y1="0" x2="' + n(r) + '" y2="0">' +
        '<stop offset="0" stop-color="' + lit(c, 0.16) + '"/><stop offset="0.5" stop-color="' + c + '"/><stop offset="1" stop-color="' + shade(c, 0.38) + '"/></linearGradient>');
      return 'url(#' + id + ')';
    }
    function path(d, fill, extra) { out.push('<path d="' + d + '" fill="' + fill + '"' + (extra || '') + '/>'); }
    function rect(x, y, w, h, fill, rx, extra) { out.push('<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '"' + (rx ? ' rx="' + n(rx) + '"' : '') + ' fill="' + fill + '"' + (extra || '') + '/>'); }
    function circle(cx, cy, r, fill, extra) { out.push('<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + n(r) + '" fill="' + fill + '"' + (extra || '') + '/>'); }
    function line(x1, y1, x2, y2, stroke, w, cap) { out.push('<line x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '" stroke="' + stroke + '" stroke-width="' + n(w) + '" stroke-linecap="' + (cap || 'round') + '"/>'); }
    function P() { return Array.prototype.map.call(arguments, function (v) { return typeof v === 'number' ? n(v) : v; }).join(' '); }
    var stroke = function (c, w) { return ' stroke="' + c + '" stroke-width="' + n(w) + '"'; };

    var shirt = st >= 1 ? accent : (f ? Linen : PtGray), pants = f ? Breeches : (st >= 1 ? Ocp : Dark);
    var gearTrim = st >= 5 ? Gold : shade(Coyote, 0.35), hands = st >= 1 ? '#E8E2D6' : Skin;

    // Aura: class color at Champion+, gold at Mythic
    if (st >= 3) {
      var aid = uid + 'aura', col = st >= 5 ? Gold : accent;
      defs.push('<radialGradient id="' + aid + '" gradientUnits="userSpaceOnUse" cx="0" cy="0.45" r="0.48"><stop offset="0" stop-color="' + col + '" stop-opacity="0.38"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></radialGradient>');
      circle(0, 0.45, 0.48, 'url(#' + aid + ')');
    }
    // Cape (Legend+) and radio whip
    if (st >= 4) {
      var cape = P('M', -S + 0.01, 0.235, 'L', S - 0.01, 0.235, 'L', S + 0.05, 0.86, 'Q', 0, 0.9, -S - 0.05, 0.86, 'Z');
      path(cape, L(shade(accent, 0.35), -S - 0.05, S + 0.05));
      if (st >= 5) path(cape, 'none', stroke(Gold, 0.006));
      if (f) {
        // Sword carried on the back: hilt over the left shoulder
        line(-S + 0.03, 0.235, -S - 0.005, 0.13, LeatherDark, 0.012);
        line(-S + 0.005, 0.215, -S + 0.045, 0.200, st >= 5 ? Gold : Brass, 0.009);
        circle(-S - 0.008, 0.122, 0.009, st >= 5 ? Gold : Brass);
      } else {
        line(-S + 0.03, 0.21, -S - 0.02, 0.04, Steel, 0.006);
        circle(-S - 0.02, 0.04, 0.007, Steel);
      }
    }
    // Legs (skin first, so PT shorts stop at the knee)
    sides.forEach(function (s) {
      var hipOut = Wt + 0.006 + 0.012 * legG, kneeOut = 0.064 + 0.016 * legG;
      var leg = P('M', s * -0.003, 0.52, 'L', s * hipOut, 0.52,
        'C', s * (hipOut + 0.012), 0.60, s * (kneeOut + 0.004), 0.67, s * kneeOut, 0.73,
        'L', s * 0.060, 0.885, 'L', s * 0.018, 0.885, 'L', s * 0.012, 0.73,
        'C', s * 0.008, 0.66, s * 0.004, 0.60, s * -0.003, 0.575, 'Z');
      if (st >= 1 && f) {
        path(leg, L(pants));
      } else if (st >= 1) {
        path(leg, L(pants));
        rect(s * (kneeOut - 0.006) - (s < 0 ? 0 : 0.026), 0.61, 0.032, 0.07, shade(pants, 0.22), 0.006);
      } else {
        path(leg, L(Skin));
        var cid = uid + 'c' + (gid++);
        defs.push('<clipPath id="' + cid + '"><rect x="-1" y="-1" width="2" height="1.665"/></clipPath>');
        path(leg, L(f ? Breeches : Dark), ' clip-path="url(#' + cid + ')"');
        if (!f) rect(s * 0.039 - 0.022, 0.85, 0.044, 0.035, '#CFC9C0');
      }
      var boot = f ? (st >= 1 ? LeatherDark : '#8B6B4A') : (st >= 1 ? BootBrown : '#2A2A2E');
      rect(s < 0 ? -0.082 : 0.012, 0.878, 0.07, 0.058, L(boot), 0.014);
      rect(s < 0 ? -0.084 : 0.010, 0.928, 0.074, 0.012, shade(boot, 0.5));
    });
    // Neck under the torso
    rect(-neck, 0.185, 2 * neck, 0.05, L(Skin));
    // Torso: two overlapping halves: traps, delts, lats, waist
    sides.forEach(function (s) {
      path(P('M', -s * 0.003, 0.214, 'L', s * neck, 0.214,
        'Q', s * (neck + 0.03 + 0.01 * upper), 0.222, s * (S - 0.012), 0.243,
        'Q', s * (S + 0.006), 0.255, s * (S - 0.004), 0.30,
        'C', s * (S - 0.006), 0.36, s * (Wt + 0.004), 0.42, s * Wt, 0.49,
        'L', s * (Wt + 0.004), 0.525, 'L', -s * 0.003, 0.525, 'Z'), L(shirt));
    });
    // Muscle lines through the shirt (pecs from chest level, center line from core level)
    if (st < 2) {
      var a = 0.08 + 0.25 * grow(lv('Chest'));
      sides.forEach(function (s) {
        path(P('M', s * 0.004, 0.318, 'Q', s * (S * 0.55), 0.335, s * (S - 0.03), 0.295), 'none',
          stroke('#000', 0.004) + ' stroke-opacity="' + n(a) + '" stroke-linecap="round"');
      });
      if (lv('Core') >= 4) out.push('<line x1="0" y1="0.34" x2="0" y2="0.48" stroke="#000" stroke-opacity="0.2" stroke-width="0.003"/>');
    }
    // Arms: skin, short sleeve, deltoid cap, hands (wrapped from Fighter)
    sides.forEach(function (s) {
      var sh = [s * (S - 0.018), 0.262], el = [s * (S + 0.006 + 0.008 * upper), 0.392], wr = [s * (S + 0.012), 0.51];
      line(sh[0], sh[1], el[0], el[1], L(Skin), Tu);
      line(el[0], el[1], wr[0], wr[1], L(Skin), Tf);
      line(sh[0], sh[1], (sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2, L(shirt), Tu + 0.008, 'butt');
      circle(sh[0], sh[1], Tu / 2 + 0.006, L(shirt));
      circle(s * (S + 0.014), 0.535, 0.021, L(hands));
    });
    // Belt from Fighter
    if (st >= 1) {
      rect(-Wt - 0.006, 0.503, 2 * Wt + 0.012, 0.024, L(lit(Dark, 0.12)));
      rect(-0.012, 0.506, 0.024, 0.018, st >= 5 ? Gold : f ? Brass : '#B5B0A8');
    }
    // Fantasy armor from Warrior: leather cuirass, chainmail from Champion, gold trim at Mythic
    if (f && st >= 2) {
      var body = st >= 3 ? Mail : Leather, trim = st >= 5 ? Gold : st >= 3 ? shade(Mail, 0.35) : LeatherDark;
      var cuirass = P('M', -S + 0.012, 0.24, 'L', S - 0.012, 0.24, 'C', S - 0.01, 0.33, Wt + 0.012, 0.42, Wt + 0.01, 0.50,
        'L', -Wt - 0.01, 0.50, 'C', -Wt - 0.012, 0.42, -S + 0.01, 0.33, -S + 0.012, 0.24, 'Z');
      path(cuirass, L(body));
      if (st >= 3) {
        for (var yy = 0.26, row = 0; yy < 0.49; yy += 0.014, row++)
          for (var xx = -S + 0.03 + (row % 2) * 0.008; xx < S - 0.03; xx += 0.016) circle(xx, yy, 0.0028, 'none', stroke(shade(Mail, 0.3), 0.0012));
      } else {
        line(0, 0.25, 0, 0.49, LeatherDark, 0.003, 'butt');
        [0.32, 0.40].forEach(function (y) { line(-S + 0.03, y, S - 0.03, y, LeatherDark, 0.0025, 'butt'); });
      }
      path(cuirass, 'none', stroke(trim, 0.005));
      sides.forEach(function (s) {
        out.push('<ellipse cx="' + n(s * (S - 0.012)) + '" cy="0.257" rx="0.034" ry="0.025" fill="' + L(st >= 5 ? Gold : st >= 3 ? lit(Mail, 0.1) : LeatherDark) + '"/>');
      });
      circle(0, 0.30, 0.02, st >= 5 ? Gold : accent);
    }
    // Plate carrier from Warrior
    if (!f && st >= 2) {
      var pc = L(Coyote);
      rect(-Wt - 0.016, 0.385, 2 * Wt + 0.032, 0.07, L(shade(Coyote, 0.2)));
      sides.forEach(function (s) { path(P('M', s * 0.040, 0.265, 'L', s * 0.034, 0.222, 'L', s * 0.072, 0.230, 'L', s * 0.068, 0.265, 'Z'), pc); });
      rect(-0.068, 0.262, 0.136, 0.196, pc, 0.016);
      for (var row = 0; row < 3; row++) for (var c = 0; c < 5; c++) rect(-0.058 + c * 0.024, 0.355 + row * 0.012, 0.016, 0.0045, shade(Coyote, 0.35));
      for (var i = 0; i < 3; i++) {
        var x = -0.064 + i * 0.044;
        rect(x, 0.392, 0.04, 0.064, L(shade(Coyote, 0.08)), 0.006);
        rect(x, 0.392, 0.04, 0.014, gearTrim);
      }
      rect(-0.03, 0.274, 0.06, 0.068, shade(Coyote, 0.45), 0.005);
      rect(-0.02, 0.286, 0.04, 0.044, st >= 5 ? Gold : accent, 0.004);
      if (st >= 5) rect(-0.068, 0.262, 0.136, 0.196, 'none', 0.016, stroke(Gold, 0.005));
    }
    // Head: ears, face, eyes, brows, mouth
    sides.forEach(function (s) { out.push('<ellipse cx="' + n(s * 0.044) + '" cy="0.15" rx="0.008" ry="0.015" fill="' + L(shade(Skin, 0.08)) + '"/>'); });
    out.push('<ellipse cx="0" cy="0.148" rx="0.043" ry="0.056" fill="' + L(Skin, -0.05, 0.05) + '"/>');
    rect(-0.043, 0.196, 0.086, 0.004, shade(Skin, 0.12));
    sides.forEach(function (s) {
      rect(s * 0.017 - 0.008, 0.146, 0.016, 0.0065, st >= 5 ? Good : Dark, 0.003);
      line(s * 0.008, 0.138, s * 0.028, 0.136, shade(Skin, 0.35), 0.004, 'butt');
    });
    line(-0.01, 0.178, 0.01, 0.178, shade(Skin, 0.3), 0.003, 'butt');
    // Headgear: patrol cap at Warrior, helmet with NODs from Champion (fantasy: leather coif, then steel helm)
    if (f && st >= 3) {
      var fhelm = P('M', -0.052, 0.205, 'L', -0.052, 0.135, 'A', 0.052, 0.057, 0, 0, 1, 0.052, 0.135, 'L', 0.052, 0.205, 'Z');
      path(fhelm, L(Mail, -0.06, 0.06));
      line(0, 0.085, 0, 0.13, shade(Mail, 0.3), 0.004, 'butt');
      if (st >= 5) rect(-0.04, 0.134, 0.08, 0.024, Gold, 0.008, ' fill-opacity="0.3"');
      rect(-0.034, 0.140, 0.068, 0.012, st >= 5 ? Gold : Dark, 0.004);
      if (st >= 5) path(fhelm, 'none', stroke(Gold, 0.004));
      sides.forEach(function (s) { circle(s * 0.02, 0.175, 0.0025, shade(Mail, 0.3)); });
    } else if (f && st >= 2) {
      path(P('M', -0.05, 0.19, 'L', -0.05, 0.135, 'A', 0.05, 0.055, 0, 0, 1, 0.05, 0.135, 'L', 0.05, 0.19, 'L', 0.04, 0.19, 'L', 0.04, 0.13,
        'L', -0.04, 0.13, 'L', -0.04, 0.19, 'Z'), L(Leather, -0.05, 0.05));
    } else if (st >= 3) {
      var helm = P('M', -0.056, 0.165, 'L', -0.056, 0.135, 'A', 0.056, 0.063, 0, 0, 1, 0.056, 0.135,
        'L', 0.056, 0.165, 'L', 0.044, 0.165, 'L', 0.044, 0.132, 'L', -0.044, 0.132, 'L', -0.044, 0.165, 'Z');
      path(helm, L(Olive, -0.06, 0.06));
      if (st >= 5) path(helm, 'none', stroke(Gold, 0.004));
      sides.forEach(function (s) { rect(s * 0.05 - 0.004, 0.118, 0.008, 0.03, shade(Olive, 0.4)); });
      rect(-0.012, 0.104, 0.024, 0.022, lit(Dark, 0.1));
      sides.forEach(function (s) {
        if (st >= 5) {
          rect(s * 0.017 - 0.011, 0.124, 0.022, 0.04, lit(Dark, 0.15), 0.006);
          out.push('<circle cx="' + n(s * 0.017) + '" cy="0.162" r="0.02" fill="' + Good + '" fill-opacity="0.35"/>');
          circle(s * 0.017, 0.162, 0.009, Good);
        } else {
          rect(s * 0.013 - 0.009, 0.074, 0.018, 0.034, lit(Dark, 0.15), 0.005);
          circle(s * 0.013, 0.078, 0.006, Steel);
        }
      });
    } else if (st >= 2) {
      rect(-0.046, 0.086, 0.092, 0.044, L(Ocp, -0.05, 0.05), 0.008);
      rect(-0.046, 0.112, 0.092, 0.004, shade(Ocp, 0.25));
      rect(-0.05, 0.127, 0.1, 0.012, L(shade(Ocp, 0.3), -0.05, 0.05), 0.006);
    }
    var w = opts.width || 130, h = opts.height || 190, vw = w / h;
    return '<svg class="avatar" xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="' + n(-vw / 2) + ' 0 ' + n(vw) + ' 1" role="img" aria-label="' +
      (hero.stageName || '') + ' ' + (hero.heroClass || '') + ' hero"><defs>' + defs.join('') + '</defs>' + out.join('') + '</svg>';
  }
  var api = { svg: svg, STAGE_GEAR: STAGE_GEAR, STAGE_GEAR_FANTASY: STAGE_GEAR_FANTASY, stageGear: stageGear, CLASS_COLOR: CLASS_COLOR };
  if (typeof module !== 'undefined') module.exports = api; else root.LH_AVATAR = api;
})(this);
