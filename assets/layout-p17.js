/* ===== P17 出生时间滚轮选择器 · 独立脚本 =====
   不改 app.js：保留隐藏的原生 birthdate / hour / minute 控件作为排盘数据载体，
   表单上合并为一个“出生时间”入口，点击弹出年/月/日/时/分五列上下滚轮。
   顶部仅 公历 / 农历 两个入口；农历经 lunar 库转成公历后写回原生控件。 */
(function () {
  'use strict';
  var form = document.getElementById('birth-form');
  if (!form) return;

  var Solar = window.Solar, Lunar = window.Lunar, LunarYear = window.LunarYear;
  var ITEM_H = 36, VISIBLE = 5;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // ---- 原生控件读取 / 写回（排盘、P13、P14 仍从 FormData 读这些 name） ----
  function ctrl(name) { return form.querySelector('[name="' + name + '"]'); }
  function readControls() {
    var bd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ctrl('birthdate').value || ''));
    var hRaw = ctrl('hour').value;
    var h = (hRaw === '' || hRaw == null) ? null : Number(hRaw);
    var miRaw = ctrl('minute').value;
    var mi = (miRaw === '' || miRaw == null) ? null : Number(miRaw);
    return {
      y: bd ? +bd[1] : 1990, m: bd ? +bd[2] : 1, d: bd ? +bd[3] : 15,
      h: h, mi: Number.isFinite(mi) ? mi : null
    };
  }
  function writeControls(sy, sm, sd, h, mi) {
    var bd = ctrl('birthdate');
    if (bd) bd.value = sy + '-' + pad2(sm) + '-' + pad2(sd);
    var hr = ctrl('hour'); if (hr) hr.value = (h == null ? '' : String(h));
    var mr = ctrl('minute'); if (mr) mr.value = (mi == null ? '' : String(mi));
  }

  // ---- 公历 / 农历互转（容错，失败返回 null） ----
  function solarToLunar(y, m, d) {
    if (!Solar || !Lunar) return null;
    try {
      var l = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar();
      return { y: l.getYear(), m: l.getMonth(), d: l.getDay() };
    } catch (e) { return null; }
  }
  function lunarToSolar(ly, lm, ld) {
    if (!Lunar) return null;
    try {
      var s = Lunar.fromYmd(ly, lm, ld).getSolar();
      var back = s.getLunar();
      if (back.getYear() !== ly || back.getMonth() !== lm || back.getDay() !== ld) return null;
      return { y: s.getYear(), m: s.getMonth(), d: s.getDay() };
    } catch (e) { return null; }
  }
  function daysInSolar(y, m) { return new Date(y, m, 0).getDate(); }
  // 农历某月天数：29 或 30，用回读校验探测，避免小月出现 30 日。
  var lunarDayCache = {};
  function daysInLunar(y, m) {
    var key = y + '-' + m;
    if (lunarDayCache[key]) return lunarDayCache[key];
    var n = 29;
    if (Lunar) {
      for (var d = 30; d >= 29; d--) {
        try {
          var s = Lunar.fromYmd(y, m, d);
          if (s && s.getDay() === d) { n = d; break; }
        } catch (e) { /* 该日不存在 */ }
      }
    }
    lunarDayCache[key] = n;
    return n;
  }
  // ---- 农历月 / 日名称 ----
  var LUNAR_MONTH_NAMES = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  var LUNAR_DAY_DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  function lunarMonthName(m) {
    var leap = m < 0, abs = Math.abs(m);
    var base = LUNAR_MONTH_NAMES[abs - 1] || String(abs);
    return (leap ? '闰' : '') + base + '月';
  }
  function lunarDayName(d) {
    if (d === 10) return '初十';
    if (d === 20) return '二十';
    if (d === 30) return '三十';
    if (d < 10) return '初' + LUNAR_DAY_DIGITS[d];
    if (d < 20) return '十' + LUNAR_DAY_DIGITS[d - 10];
    return '廿' + LUNAR_DAY_DIGITS[d - 20];
  }
  function leapMonthOf(y) {
    if (!LunarYear) return 0;
    try { return LunarYear.fromYear(y).getLeapMonth() || 0; } catch (e) { return 0; }
  }

  // ---- 状态 ----
  var init = readControls();
  var state = {
    cal: 'solar',
    y: init.y, m: init.m, d: init.d, h: init.h, mi: init.mi,
    ly: init.y, lm: init.m, ld: init.d
  };
  var ln = solarToLunar(init.y, init.m, init.d);
  if (ln) { state.ly = ln.y; state.lm = ln.m; state.ld = ln.d; }

  var COLS = [
    { key: 'y', label: '年' },
    { key: 'm', label: '月' },
    { key: 'd', label: '日', dyn: true },
    { key: 'h', label: '时' },
    { key: 'mi', label: '分' }
  ];

  // ---- 构建 DOM ----
  var birthLabel = ctrl('birthdate').closest('label');
  var hourLabel = ctrl('hour').closest('label');
  var minuteLabel = ctrl('minute').closest('label');
  [birthLabel, hourLabel, minuteLabel].forEach(function (lb) { if (lb) lb.classList.add('p17-hidden'); });
  // 时辰未知时分钟随之为空；时辰已知时分钟必须为 0–59（避免“12:未知”被当成 12:00）。
  var minuteCtrl = ctrl('minute');
  if (minuteCtrl) minuteCtrl.removeAttribute('required');

  var field = el('div', 'p17-field');
  var fieldTitle = el('span', 'p17-field-title', '出生时间');
  var timeBtn = el('button', 'p17-time-btn');
  timeBtn.type = 'button';
  var timeText = el('span', 'p17-time-text');
  var timeArrow = el('span', 'p17-time-arrow', '▾');
  timeBtn.appendChild(timeText); timeBtn.appendChild(timeArrow);
  field.appendChild(fieldTitle); field.appendChild(timeBtn);
  if (birthLabel && birthLabel.parentNode) birthLabel.parentNode.insertBefore(field, birthLabel);

  var modal = el('div', 'p17-modal'); modal.id = 'p17-modal'; modal.hidden = true;
  var mask = el('div', 'p17-mask'); mask.setAttribute('data-close', '1');
  var sheet = el('div', 'p17-sheet');

  var tabs = el('div', 'p17-tabs');
  var tabSolar = el('button', 'p17-tab active', '公历'); tabSolar.type = 'button'; tabSolar.setAttribute('data-cal', 'solar');
  var tabLunar = el('button', 'p17-tab', '农历'); tabLunar.type = 'button'; tabLunar.setAttribute('data-cal', 'lunar');
  var closeBtn = el('button', 'p17-close', '×'); closeBtn.type = 'button'; closeBtn.setAttribute('data-close', '1');
  tabs.appendChild(tabSolar); tabs.appendChild(tabLunar); tabs.appendChild(closeBtn);

  var colsBox = el('div', 'p17-cols');
  var colLists = {};
  COLS.forEach(function (c) {
    var col = el('div', 'p17-col');
    col.appendChild(el('div', 'p17-col-label', c.label));
    var wheel = el('div', 'p17-wheel');
    var list = el('div', 'p17-col-list');
    var band = el('div', 'p17-band');
    wheel.appendChild(list);
    wheel.appendChild(band);
    col.appendChild(wheel);
    colsBox.appendChild(col);
    colLists[c.key] = list;
  });

  var actions = el('div', 'p17-actions');
  var cancelBtn = el('button', 'p17-btn p17-cancel', '取消'); cancelBtn.type = 'button'; cancelBtn.setAttribute('data-close', '1');
  var okBtn = el('button', 'p17-btn p17-ok', '确定'); okBtn.type = 'button'; okBtn.id = 'p17-ok';
  actions.appendChild(cancelBtn); actions.appendChild(okBtn);

  sheet.appendChild(tabs); sheet.appendChild(colsBox); sheet.appendChild(actions);
  modal.appendChild(mask); modal.appendChild(sheet);
  document.body.appendChild(modal);

  // ---- 列数据 ----
  function colValues(key) {
    if (key === 'y') {
      var arr = []; for (var y = 1900; y <= 2100; y++) arr.push(y); return arr;
    }
    if (key === 'm') {
      var a = [];
      var leap = (state.cal === 'lunar') ? leapMonthOf(state.ly) : 0;
      for (var m = 1; m <= 12; m++) { a.push(m); if (leap === m) a.push(-m); }
      return a;
    }
    if (key === 'h') {
      var b = ['unknown']; for (var h = 0; h <= 23; h++) b.push(h);
      return b;
    }
    if (key === 'mi') {
      // 分钟列：仅当时辰为“未知”时保留「未知」；时辰已知时只提供 0–59。
      if (state.h == null) return ['unknown'];
      var c = []; for (var x = 0; x <= 59; x++) c.push(x); return c;
    }
    // 日：按当前年/月给天数
    if (state.cal === 'lunar') {
      var ld = []; var lmax = daysInLunar(state.ly, state.lm);
      for (var i = 1; i <= lmax; i++) ld.push(i); return ld;
    }
    var n = daysInSolar(state.y, state.m);
    var dd = []; for (var j = 1; j <= n; j++) dd.push(j); return dd;
  }
  function currentVal(key) {
    if (key === 'h') return state.h == null ? 'unknown' : state.h;
    if (key === 'mi') return state.h == null ? 'unknown' : (state.mi == null ? 0 : state.mi);
    if (state.cal === 'lunar') {
      if (key === 'y') return state.ly;
      if (key === 'm') return state.lm;
      if (key === 'd') return state.ld;
    }
    return state[key];
  }
  function setVal(key, v) {
    if (key === 'h') {
      state.h = (v === 'unknown' ? null : v);
      if (state.h == null) state.mi = null; // 时辰未知时，分也按未知处理
      else if (state.mi == null) state.mi = 0; // 时辰已知时，分钟默认 00
      return;
    }
    if (key === 'mi') {
      if (state.h == null) { state.mi = null; return; }
      state.mi = (v === 'unknown' ? 0 : v);
      return;
    }
    if (state.cal === 'lunar') {
      if (key === 'y') state.ly = v;
      else if (key === 'm') state.lm = v;
      else if (key === 'd') state.ld = v;
    } else {
      state[key] = v;
    }
  }
  function displayVal(key, v) {
    if ((key === 'h' || key === 'mi') && v === 'unknown') return '未知';
    if (state.cal === 'lunar') {
      if (key === 'm') return lunarMonthName(v);
      if (key === 'd') return lunarDayName(v);
    }
    return String(v);
  }

  // ---- 渲染单列 ----
  var silent = false;
  var targets = {};      // 每列当前目标下标（滚轮累积用）
  var rafId = {};
  var animTimer = {};
  var animToken = {};
  var animating = {};    // 程序驱动的滚动进行中，暂停 scroll 回写
  var scrollTimer = {};

  // 自己驱动短程滚动动画：比原生 smooth 更可控，且不会因连续滚轮事件叠加滞后。
  function animateTo(key, idx) {
    var list = colLists[key];
    if (!list) return;
    targets[key] = idx;
    var top = idx * ITEM_H;
    var token = (animToken[key] || 0) + 1;
    animToken[key] = token;
    if (rafId[key]) cancelAnimationFrame(rafId[key]);
    clearTimeout(animTimer[key]);
    clearTimeout(scrollTimer[key]);

    var start = list.scrollTop;
    var delta = top - start;
    if (Math.abs(delta) < 1) { list.scrollTop = top; animating[key] = false; return; }

    animating[key] = true;
    var duration = Math.min(240, 120 + Math.abs(delta) * 0.25);
    var t0 = performance.now();
    var done = false;
    function finish() {
      if (done || animToken[key] !== token) return;
      done = true;
      list.scrollTop = top;
      animating[key] = false;
      rafId[key] = 0;
    }
    function tick(now) {
      if (done || animToken[key] !== token) return;
      var p = Math.max(0, Math.min(1, (now - t0) / duration));
      var eased = 1 - Math.pow(1 - p, 3);
      list.scrollTop = start + delta * eased;
      if (p < 1) rafId[key] = requestAnimationFrame(tick);
      else finish();
    }
    rafId[key] = requestAnimationFrame(tick);
    // 帧调度异常或页面节流时，兜底落到目标项。
    animTimer[key] = setTimeout(finish, duration + 80);
  }
  function stopAnimation(key) {
    animToken[key] = (animToken[key] || 0) + 1;
    animating[key] = false;
    if (rafId[key]) { cancelAnimationFrame(rafId[key]); rafId[key] = 0; }
    clearTimeout(animTimer[key]);
  }

  function renderCol(key) {
    var list = colLists[key];
    if (key === 'mi') {
      if (state.h == null) state.mi = null;
      else if (state.mi == null) state.mi = 0;
    }
    var values = colValues(key);
    var cur = currentVal(key);
    // 年月切换后日期越界：收敛到该月最后一天，而不是跳回 1 日。
    if (values.indexOf(cur) < 0) {
      cur = (key === 'd') ? values[values.length - 1] : values[0];
      setVal(key, cur);
    }
    list.innerHTML = '';
    values.forEach(function (v) {
      var opt = el('div', 'p17-opt' + (v === cur ? ' active' : ''), displayVal(key, v));
      opt.setAttribute('data-v', v);
      list.appendChild(opt);
    });
    var idx = values.indexOf(cur);
    targets[key] = idx;
    stopAnimation(key);
    silent = true;
    list.scrollTop = idx * ITEM_H;
    silent = false;
  }
  function renderAll() { COLS.forEach(function (c) { renderCol(c.key); }); }

  function syncFromScroll(key, list) {
    var values = colValues(key);
    var idx = Math.max(0, Math.min(values.length - 1, Math.round(list.scrollTop / ITEM_H)));
    targets[key] = idx;
    var v = values[idx];
    if (v === currentVal(key)) return;
    setVal(key, v);
    markActive(key);
    syncDependents(key);
  }

  // 年 / 月变化后重算日列；农历年变化还要重算月列（闰月随年份变化）；时选“未知”后分列同步为未知。
  function syncDependents(key) {
    if (key === 'y' && state.cal === 'lunar') renderCol('m');
    if (key === 'y' || key === 'm') renderCol('d');
    if (key === 'h') renderCol('mi');
  }

  function bindCol(key, list) {
    var wheelAcc = 0;

    function step(dir) {
      var values = colValues(key);
      var base = typeof targets[key] === 'number' ? targets[key] : values.indexOf(currentVal(key));
      if (base < 0 || base > values.length - 1) base = 0;
      var n = Math.max(0, Math.min(values.length - 1, base + dir));
      if (n === base) return;
      setVal(key, values[n]);
      markActive(key);
      syncDependents(key);
      animateTo(key, n);
    }

    // 滚轮：按累计滚动量走格，鼠标一格一项，触控板小步累积，避免一次跳多项。
    list.addEventListener('wheel', function (ev) {
      if (ev.ctrlKey) return;
      ev.preventDefault();
      wheelAcc += ev.deltaY;
      var TH = 40;
      if (Math.abs(wheelAcc) < TH) return;
      var dir = wheelAcc > 0 ? 1 : -1;
      wheelAcc = 0;
      step(dir);
    }, { passive: false });

    // 点击选项：选中并滚动到中间高亮带。
    list.addEventListener('click', function (ev) {
      var opt = ev.target.closest('.p17-opt'); if (!opt) return;
      var raw = opt.getAttribute('data-v');
      var v = raw === 'unknown' ? 'unknown' : Number(raw);
      var values = colValues(key);
      var idx = values.indexOf(v);
      if (idx < 0) return;
      setVal(key, v);
      markActive(key);
      syncDependents(key);
      animateTo(key, idx);
    });

    // 用户拖动时立即接管，停止后按最终位置回写选中态。
    list.addEventListener('pointerdown', function () { stopAnimation(key); });
    list.addEventListener('touchstart', function () { stopAnimation(key); }, { passive: true });
    list.addEventListener('scroll', function () {
      if (silent || animating[key]) return;
      clearTimeout(scrollTimer[key]);
      scrollTimer[key] = setTimeout(function () {
        if (animating[key] || silent) return;
        syncFromScroll(key, list);
      }, 90);
    });
  }
  function markActive(key) {
    var list = colLists[key], cur = currentVal(key);
    [...list.children].forEach(function (o) {
      var raw = o.getAttribute('data-v');
      var v = raw === 'unknown' ? 'unknown' : Number(raw);
      o.classList.toggle('active', v === cur);
    });
  }
  COLS.forEach(function (c) { bindCol(c.key, colLists[c.key]); });

  // ---- 公历 / 农历切换 ----
  function switchCal(cal) {
    if (state.cal === cal) return;
    if (cal === 'lunar') {
      var ln2 = solarToLunar(state.y, state.m, state.d);
      if (ln2) { state.ly = ln2.y; state.lm = ln2.m; state.ld = ln2.d; }
    } else {
      var sol = lunarToSolar(state.ly, state.lm, state.ld);
      if (sol) { state.y = sol.y; state.m = sol.m; state.d = sol.d; }
    }
    state.cal = cal;
    tabSolar.classList.toggle('active', cal === 'solar');
    tabLunar.classList.toggle('active', cal === 'lunar');
    renderAll();
  }
  tabs.addEventListener('click', function (ev) {
    var t = ev.target.closest('.p17-tab'); if (!t) return;
    switchCal(t.getAttribute('data-cal'));
  });

  // ---- 打开 / 关闭 ----
  var labelCal = 'solar';
  function timeLabel(y, m, d, h, mi) {
    var timeText = (h == null) ? '时辰未知' : (pad2(h) + ':' + (mi == null ? '未知' : pad2(mi)));
    if (labelCal === 'lunar') {
      var l = solarToLunar(y, m, d);
      if (l) return '农历 ' + l.y + '年' + lunarMonthName(l.m) + lunarDayName(l.d) + ' ' + timeText;
    }
    return y + '年' + pad2(m) + '月' + pad2(d) + '日 ' + timeText;
  }
  function refreshLabel() {
    var c = readControls();
    timeText.textContent = timeLabel(c.y, c.m, c.d, c.h, c.mi);
  }
  function openModal() {
    var c = readControls();
    state.y = c.y; state.m = c.m; state.d = c.d; state.h = c.h; state.mi = c.mi;
    var ln3 = solarToLunar(c.y, c.m, c.d);
    if (ln3) { state.ly = ln3.y; state.lm = ln3.m; state.ld = ln3.d; }
    state.cal = 'solar';
    tabSolar.classList.add('active'); tabLunar.classList.remove('active');
    // 先显示弹窗再渲染，确保列表已有布局高度，scrollTop 才能正确定位。
    modal.hidden = false;
    document.body.classList.add('p17-locked');
    renderAll();
  }
  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove('p17-locked');
  }
  timeBtn.addEventListener('click', openModal);
  modal.addEventListener('click', function (ev) { if (ev.target.getAttribute('data-close')) closeModal(); });

  okBtn.addEventListener('click', function () {
    var sy, sm, sd;
    if (state.cal === 'lunar') {
      var sol = lunarToSolar(state.ly, state.lm, state.ld);
      if (!sol) { closeModal(); return; }
      sy = sol.y; sm = sol.m; sd = sol.d;
    } else {
      sy = state.y; sm = state.m; sd = state.d;
    }
    labelCal = state.cal;
    writeControls(sy, sm, sd, state.h, state.mi);
    refreshLabel();
    closeModal();
  });

  refreshLabel();
})();
