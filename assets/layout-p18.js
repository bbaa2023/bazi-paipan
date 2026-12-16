/* ===== P18 出生地址单一入口 · 滚轮选择 =====
   省份与地市合并为一个“出生地”按钮，点击后弹出两列滚轮（省份 / 地市），
   交互与出生时间选择器一致：滚轮、点击、拖动均可用。
   隐藏的原生 city 控件继续承接旧排盘逻辑，兼容经度与时区写回。 */
(function () {
  'use strict';
  var form = document.getElementById('birth-form');
  if (!form) return;
  var citySelect = form.querySelector('[name="city"]');
  if (!citySelect) return;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function cityName(c) { return typeof c === 'string' ? c : c.name; }

  // 数据源优先使用独立城市表；回退时逐组读取原生下拉，不能误用上一组的经度。
  function buildFromData() {
    var d = window.CITY_DATA;
    if (!d || !Array.isArray(d.domestic) || !Array.isArray(d.overseas)) return null;
    var groups = d.domestic.filter(function (g) {
      return g && typeof g.p === 'string' && Array.isArray(g.c) && g.c.length;
    }).map(function (g) {
      return {
        type: 'dom',
        name: g.p,
        lng: Number(g.lng),
        tz: 8,
        cities: g.c.filter(function (c) { return typeof c === 'string' && c.trim(); })
      };
    }).filter(function (g) {
      return Number.isFinite(g.lng) && g.cities.length;
    });
    var overseas = d.overseas.filter(function (c) {
      return Array.isArray(c) && c.length >= 3 && typeof c[0] === 'string' &&
        Number.isFinite(Number(c[1])) && Number.isFinite(Number(c[2]));
    }).map(function (c) {
      return { name: c[0], lng: Number(c[1]), tz: Number(c[2]) };
    });
    if (overseas.length) groups.push({ type: 'ovr', name: '海外', lng: null, tz: null, cities: overseas });
    return groups.length ? groups : null;
  }
  function buildFromSelect() {
    var groups = [];
    Array.prototype.forEach.call(citySelect.querySelectorAll('optgroup'), function (optgroup) {
      var cities = [], lng = null, tz = 8;
      Array.prototype.forEach.call(optgroup.querySelectorAll('option'), function (option) {
        if (!option.value) return;
        var parts = option.value.split('|');
        if (parts.length < 3) return;
        var cityLng = Number(parts[1]), cityTz = Number(parts[2]);
        if (!Number.isFinite(cityLng) || !Number.isFinite(cityTz)) return;
        cities.push({ name: option.textContent.trim(), lng: cityLng, tz: cityTz });
        if (lng === null) { lng = cityLng; tz = cityTz; }
      });
      if (!cities.length) return;
      groups.push({
        type: optgroup.label === '海外' ? 'ovr' : 'dom',
        name: optgroup.label,
        lng: lng,
        tz: tz,
        cities: cities
      });
    });
    return groups;
  }

  var groups = buildFromData() || buildFromSelect();
  if (!groups || !groups.length) return;

  var cityLabel = citySelect.closest('label');
  if (cityLabel) cityLabel.classList.add('p18-hidden');

  // ---- 单入口按钮 ----
  var field = el('div', 'p18-field');
  field.appendChild(el('span', 'p18-field-title', '出生地（选填）'));
  var placeBtn = el('button', 'p18-place-btn');
  placeBtn.type = 'button';
  var placeText = el('span', 'p18-place-text');
  var placeArrow = el('span', 'p18-place-arrow', '▾');
  placeBtn.appendChild(placeText); placeBtn.appendChild(placeArrow);
  field.appendChild(placeBtn);
  if (cityLabel && cityLabel.parentNode) cityLabel.parentNode.insertBefore(field, cityLabel);

  // ---- 弹层 ----
  var modal = el('div', 'p18-modal'); modal.id = 'p18-modal'; modal.hidden = true;
  var mask = el('div', 'p18-mask'); mask.setAttribute('data-close', '1');
  var sheet = el('div', 'p18-sheet');

  var head = el('div', 'p18-sheet-head');
  head.appendChild(el('span', 'p18-sheet-title', '选择出生地'));
  var closeBtn = el('button', 'p18-close', '×'); closeBtn.type = 'button'; closeBtn.setAttribute('data-close', '1');
  head.appendChild(closeBtn);

  var cols = el('div', 'p18-cols');
  function buildCol(label) {
    var col = el('div', 'p18-col');
    col.appendChild(el('div', 'p18-col-label', label));
    var wheel = el('div', 'p18-wheel');
    var list = el('div', 'p18-col-list');
    var band = el('div', 'p18-band');
    wheel.appendChild(list); wheel.appendChild(band);
    col.appendChild(wheel);
    cols.appendChild(col);
    return list;
  }
  var provList = buildCol('省份 / 地区');
  var cityList = buildCol('地市 / 城市');

  var actions = el('div', 'p18-actions');
  var cancelBtn = el('button', 'p18-btn p18-cancel', '取消'); cancelBtn.type = 'button'; cancelBtn.setAttribute('data-close', '1');
  var okBtn = el('button', 'p18-btn p18-ok', '确定'); okBtn.type = 'button'; okBtn.id = 'p18-ok';
  actions.appendChild(cancelBtn); actions.appendChild(okBtn);

  sheet.appendChild(head); sheet.appendChild(cols); sheet.appendChild(actions);
  modal.appendChild(mask); modal.appendChild(sheet);
  document.body.appendChild(modal);

  // ---- 选择状态 ----
  var ITEM_H = 36;
  var NONE = '未选择';
  var provValues = [NONE].concat(groups.map(function (g) { return g.name; }));
  var provinceIndex = 0;              // 0 = 未选择，1..n 对应 groups
  var cityValues = ['请先选择省份'];
  var cityIndex = 0;

  function groupAt() { return provinceIndex > 0 ? groups[provinceIndex - 1] : null; }

  function rebuildCities(preferName) {
    var g = groupAt();
    if (!g) {
      cityValues = ['请先选择省份'];
      cityIndex = 0;
    } else {
      cityValues = g.cities.map(cityName);
      var found = preferName ? cityValues.indexOf(preferName) : 0;
      cityIndex = found >= 0 ? found : 0;
    }
    renderCol('c');
  }

  // ---- 滚轮渲染与动画（与出生时间选择器同一套手感） ----
  var silent = false;
  var targets = {};
  var rafId = {};
  var animTimer = {};
  var animToken = {};
  var animating = {};
  var scrollTimer = {};

  function listFor(key) { return key === 'p' ? provList : cityList; }
  function valuesFor(key) { return key === 'p' ? provValues : cityValues; }
  function indexFor(key) { return key === 'p' ? provinceIndex : cityIndex; }

  function animateTo(key, idx) {
    var list = listFor(key);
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
    animTimer[key] = setTimeout(finish, duration + 80);
  }
  function stopAnimation(key) {
    animToken[key] = (animToken[key] || 0) + 1;
    animating[key] = false;
    if (rafId[key]) { cancelAnimationFrame(rafId[key]); rafId[key] = 0; }
    clearTimeout(animTimer[key]);
  }

  function markActive(key) {
    var list = listFor(key), idx = indexFor(key);
    Array.prototype.forEach.call(list.children, function (o, i) {
      o.classList.toggle('active', i === idx);
    });
  }

  function renderCol(key) {
    var list = listFor(key);
    var values = valuesFor(key);
    var idx = Math.max(0, Math.min(values.length - 1, indexFor(key)));
    targets[key] = idx;
    list.innerHTML = '';
    values.forEach(function (v, i) {
      var opt = el('div', 'p18-opt' + (i === idx ? ' active' : ''), v);
      opt.setAttribute('data-i', String(i));
      list.appendChild(opt);
    });
    stopAnimation(key);
    silent = true;
    list.scrollTop = idx * ITEM_H;
    silent = false;
  }

  function setIndex(key, idx) {
    if (key === 'p') {
      if (idx === provinceIndex) return;
      provinceIndex = idx;
      rebuildCities('');
    } else {
      if (idx !== cityIndex) cityIndex = idx;
    }
  }

  function syncFromScroll(key, list) {
    var values = valuesFor(key);
    var idx = Math.max(0, Math.min(values.length - 1, Math.round(list.scrollTop / ITEM_H)));
    targets[key] = idx;
    if (idx === indexFor(key)) return;
    setIndex(key, idx);
    markActive(key);
  }

  function wheelIndex(key) {
    var list = listFor(key);
    var values = valuesFor(key);
    return Math.max(0, Math.min(values.length - 1, Math.round(list.scrollTop / ITEM_H)));
  }

  function bindWheel(key, list) {
    var wheelAcc = 0;

    function step(dir) {
      var values = valuesFor(key);
      var base = typeof targets[key] === 'number' ? targets[key] : indexFor(key);
      if (base < 0 || base > values.length - 1) base = 0;
      var n = Math.max(0, Math.min(values.length - 1, base + dir));
      if (n === base) return;
      setIndex(key, n);
      markActive(key);
      animateTo(key, n);
    }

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

    list.addEventListener('click', function (ev) {
      var opt = ev.target.closest('.p18-opt'); if (!opt) return;
      var idx = Number(opt.getAttribute('data-i'));
      if (!Number.isInteger(idx) || idx < 0) return;
      setIndex(key, idx);
      markActive(key);
      animateTo(key, idx);
    });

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
  bindWheel('p', provList);
  bindWheel('c', cityList);

  // ---- 写回原生 city 控件（app.js 据此填经度与时区） ----
  function ensureNativeOption(value, name) {
    var found = Array.prototype.find.call(citySelect.options, function (option) {
      return option.value === value;
    });
    if (!found) {
      var option = el('option');
      option.value = value;
      option.textContent = name;
      citySelect.appendChild(option);
    }
  }
  function clearNativeCity() {
    citySelect.value = '';
    var longitude = form.querySelector('[name="longitude"]');
    if (longitude) longitude.value = '';
    var tz = form.querySelector('[name="tzOffsetHours"]');
    if (tz) tz.value = '8';
    citySelect.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function commit() {
    var g = groupAt();
    var city = g ? g.cities[cityIndex] : null;
    var longitude = g ? (g.type === 'ovr' ? city && city.lng : g.lng) : null;
    var timezone = g ? (g.type === 'ovr' ? city && city.tz : g.tz) : null;
    if (!g || !city || !Number.isFinite(Number(longitude)) || !Number.isFinite(Number(timezone))) {
      if (String(citySelect.value || '') !== '') clearNativeCity();
      return;
    }
    var name = cityName(city);
    var value = name + '|' + Number(longitude) + '|' + Number(timezone);
    ensureNativeOption(value, name);
    citySelect.value = value;
    citySelect.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function refreshLabel() {
    var g = groupAt();
    if (!g) {
      placeBtn.classList.add('is-empty');
      placeText.textContent = '请选择省份 / 地市';
      return;
    }
    placeBtn.classList.remove('is-empty');
    var city = cityName(g.cities[cityIndex] || '');
    placeText.textContent = g.name + ' · ' + city;
  }

  // ---- 打开 / 关闭 ----
  function openModal() {
    var value = String(citySelect.value || '');
    var name = value ? value.split('|')[0] : '';
    provinceIndex = 0; cityIndex = 0;
    if (name) {
      var gi = groups.findIndex(function (g) {
        return g.cities.some(function (c) { return cityName(c) === name; });
      });
      if (gi < 0) {
        // 兼容“北京”这类省级旧值，直接定位到该组。
        gi = groups.findIndex(function (g) { return g.name === name; });
      }
      if (gi >= 0) {
        provinceIndex = gi + 1;
        var found = groups[gi].cities.map(cityName).indexOf(name);
        cityIndex = found >= 0 ? found : 0;
      }
    }
    if (provinceIndex === 0) {
      cityValues = ['请先选择省份'];
      cityIndex = 0;
    } else {
      cityValues = groups[provinceIndex - 1].cities.map(cityName);
    }
    modal.hidden = false;
    document.body.classList.add('p18-locked');
    // 先显示再渲染，确保列表有布局高度，scrollTop 才能定位。
    renderCol('p');
    renderCol('c');
  }
  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove('p18-locked');
  }

  placeBtn.addEventListener('click', openModal);
  modal.addEventListener('click', function (ev) { if (ev.target.getAttribute('data-close')) closeModal(); });

  okBtn.addEventListener('click', function () {
    // 手动拖动后按钮可能早于 90ms 回写：未在动画中时以实际滚动位置为准。
    if (!animating['p']) {
      var pIdx = wheelIndex('p');
      if (pIdx !== provinceIndex) { provinceIndex = pIdx; rebuildCities(''); }
    }
    if (!animating['c']) {
      var cIdx = wheelIndex('c');
      if (cIdx !== cityIndex && cIdx < cityValues.length) cityIndex = cIdx;
    }
    commit();
    refreshLabel();
    closeModal();
  });

  // 页面回显：仅当原生控件里的城市确实属于某个分组时才恢复选择。
  (function syncFromControl() {
    var value = String(citySelect.value || '');
    if (!value) { refreshLabel(); return; }
    var name = value.split('|')[0];
    var gi = groups.findIndex(function (g) {
      return g.cities.some(function (c) { return cityName(c) === name; });
    });
    if (gi < 0) {
      // 旧数据里直辖市存的是“北京”这类省级名：落到该组首个区县，经度不变。
      var gj = groups.findIndex(function (g) { return g.name === name; });
      if (gj < 0) { refreshLabel(); return; }
      provinceIndex = gj + 1;
      cityValues = groups[gj].cities.map(cityName);
      cityIndex = 0;
      commit();
      refreshLabel();
      return;
    }
    provinceIndex = gi + 1;
    cityValues = groups[gi].cities.map(cityName);
    var found = cityValues.indexOf(name);
    cityIndex = found >= 0 ? found : 0;
    commit();
    refreshLabel();
  })();

  refreshLabel();
})();
