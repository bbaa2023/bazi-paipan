/* ===== P14 五行个数比例条 · 只读视图 =====
   本脚本不再从表单重算命盘，而是读取 window.BaziApp.getState() 中的同一张命盘。
   这样表单改动但尚未重新排盘时，五行条不会与上方柱盘、岁运细盘出现两套结果。
   仍只做展示层增强：五行个数条 + 帮扶 / 克泄耗个数。 */
(function () {
  'use strict';
  var results = document.getElementById('results');
  if (!results) return;

  var KEYS = ['木', '火', '土', '金', '水'];
  var SHENG = ['木', '火', '土', '金', '水'];
  var KE = ['木', '土', '水', '火', '金'];
  var lastChart = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // 由日主五行推十神角色：印（生我）/ 比劫（同我）/ 食伤（我生）/ 财（我克）/ 官杀（克我）
  function rolesOf(dayElement) {
    var si = SHENG.indexOf(dayElement), ki = KE.indexOf(dayElement);
    if (si < 0 || ki < 0) return null;
    return {
      '印': SHENG[(si + 4) % 5],
      '比劫': dayElement,
      '食伤': SHENG[(si + 1) % 5],
      '财': KE[(ki + 1) % 5],
      '官杀': KE[(ki + 4) % 5]
    };
  }
  function godOf(roles, el) {
    for (var g in roles) if (roles[g] === el) return g;
    return '—';
  }

  function patch(state) {
    if (!state || !state.ready || !state.chart) return;
    // 同一张命盘只需改写一次；旧的 MutationObserver 会因自身写入而反复触发。
    if (state.chart === lastChart) return;
    var overview = document.getElementById('overview-panel');
    if (!overview) return;
    var chart = state.chart;
    if (!chart.fiveElements) return;
    lastChart = chart;

    // 主气天干地支个数（整数，对应问真「五行个数」口径）
    var fe = chart.fiveElements;
    var selected = fe.stemsBranchesOnly || fe.withHiddenHalfWeight || fe.withHiddenStems || {};
    var values = {};
    KEYS.forEach(function (k) { values[k] = Math.max(0, Number(selected[k]) || 0); });

    var dayElement = (chart.meta && chart.meta.dayElement) || '—';
    var roles = rolesOf(dayElement);

    // 1) 五行 → 个数 → 十神 比例条
    var cause = overview.querySelector('.fy-final-cause');
    if (cause) {
      var max = KEYS.reduce(function (m, k) { return Math.max(m, values[k]); }, 0);
      // 与上方标题「按五行点数由高到低」保持一致；同点数的按木火土金水顺序稳定排列。
      var ordered = KEYS.slice().sort(function (a, b) { return values[b] - values[a]; });
      var rows = ordered.map(function (el) {
        var n = values[el];
        var width = n > 0 ? Math.max(max > 0 ? Math.round(n / max * 100) : 0, 6) : 0;
        var god = roles ? godOf(roles, el) : '—';
        return '<div class="p14-row">' +
          '<span class="p14-el el-' + el + '">' + esc(el) + '</span>' +
          '<span class="p14-track"><i class="p14-fill el-' + el + '" style="width:' + width + '%"></i></span>' +
          '<span class="p14-count">' + n + '个 <b>' + esc(god) + '</b></span>' +
          '</div>';
      }).join('');
      cause.innerHTML = rows;
    }

    // 2) 阵营力量对比：与上方主气个数口径一致，标签同时给出个数与占比。
    var helpElements = roles ? [roles['印'], roles['比劫']] : [];
    var drainElements = roles ? [roles['食伤'], roles['财'], roles['官杀']] : [];
    var helpScore = helpElements.reduce(function (s, e) { return s + (values[e] || 0); }, 0);
    var drainScore = drainElements.reduce(function (s, e) { return s + (values[e] || 0); }, 0);
    var total = helpScore + drainScore;
    var helpPct = total > 0 ? (helpScore / total * 100) : 0;
    var drainPct = total > 0 ? (drainScore / total * 100) : 0;

    var labels = overview.querySelector('.fy-final-balance-labels');
    if (labels) {
      var h = labels.querySelector('.help'), d = labels.querySelector('.drain');
      if (h) h.textContent = '帮扶 ' + helpScore + ' 个（' + helpPct.toFixed(1) + '%）';
      if (d) d.textContent = '克泄耗 ' + drainScore + ' 个（' + drainPct.toFixed(1) + '%）';
    }
    var bar = overview.querySelector('.fy-final-bar');
    if (bar) {
      var hi = bar.querySelector('.help'), di = bar.querySelector('.drain');
      if (hi) hi.style.width = helpPct.toFixed(2) + '%';
      if (di) di.style.width = drainPct.toFixed(2) + '%';
    }
  }

  if (window.BaziApp && typeof window.BaziApp.subscribe === 'function') {
    window.BaziApp.subscribe(patch);
  } else {
    // 兼容脚本顺序异常：延迟一帧再尝试一次，不做表单重算。
    setTimeout(function () {
      if (window.BaziApp && typeof window.BaziApp.subscribe === 'function') window.BaziApp.subscribe(patch);
    }, 0);
  }
})();
