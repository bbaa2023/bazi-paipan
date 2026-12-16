/* ===== 手机端：岁运横向表格 → 卡片 =====

   .sy-table 是 6 列（大运 / 流年 / 年柱 / 月柱 / 日柱 / 时柱）× 7 行的对比表，
   桌面端靠并排观察才有意义。手机屏只有 350px 可用，表格实际宽 691px，
   只能看到两列半，必须左右滑。

   在手机上把它转成 2 列 × 3 行卡片：一张卡代表一根柱，卡里竖排
   主星 / 天干 / 地支 / 藏干 / 纳音 / 备注。牺牲「并排对比」换「不用横滑」。

   实现要点：
   1. 只搬 DOM，不重算数据。每个 <td> 里已经是渲染好的 HTML（含 sy-gz 五行色类），
      直接取 innerHTML 塞进卡片，配色和字形完全一致。
   2. 卡片继承列的修饰类（is-current / is-selected / is-empty / sy-col-*），
      但去掉 sy-col，那是表格列宽专用。
   3. 原表格用 hidden + display:none 收起，不留 tabindex，避免读屏和 Tab 键
      落到看不见的横向滚动区。
   4. 宽屏时还原。 */
(function () {
  'use strict';

  var MQ = '(max-width:480px)';
  var scheduled = false;

  function isNarrow() {
    return window.matchMedia(MQ).matches;
  }

  function rowName(tr) {
    var th = tr.querySelector('th');
    if (!th) return '';
    var inner = th.querySelector('.sy-rowhead-inner');
    return (inner || th).textContent.trim();
  }

  function buildCards(scroller) {
    var table = scroller.querySelector('table.sy-table');
    if (!table) return;

    var heads = Array.prototype.slice.call(table.querySelectorAll('thead th'));
    if (heads.length < 2) return;
    heads = heads.slice(1);  // 第一列是「岁运」行标签，不参与

    var trs = Array.prototype.slice.call(table.querySelectorAll('tbody tr'));
    if (!trs.length) return;

    var names = trs.map(rowName);

    var wrap = document.createElement('div');
    wrap.className = 'sy-cards';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', '岁运细盘卡视图');

    heads.forEach(function (th, ci) {
      var mods = (th.className || '').split(/\s+/).filter(function (c) {
        return c && c !== 'sy-col' && c !== 'sy-rowhead';
      });

      var card = document.createElement('div');
      card.className = 'sy-card ' + mods.join(' ');

      var head = document.createElement('div');
      head.className = 'sy-card-head';
      head.innerHTML = th.innerHTML;   // 列名 + 「当前」标记
      card.appendChild(head);

      trs.forEach(function (tr, ri) {
        var tds = tr.querySelectorAll('td');
        var td = tds[ci];
        if (!td) return;
        var row = document.createElement('div');
        row.className = 'sy-card-row';
        var k = document.createElement('span');
        k.className = 'sy-card-k';
        k.textContent = names[ri];
        var v = document.createElement('span');
        v.className = 'sy-card-v';
        v.innerHTML = td.innerHTML;
        row.appendChild(k);
        row.appendChild(v);
        card.appendChild(row);
      });

      wrap.appendChild(card);
    });

    // 收起原表格
    scroller.setAttribute('hidden', '');
    scroller.style.display = 'none';
    scroller.parentNode.insertBefore(wrap, scroller.nextSibling);
  }

  function restore() {
    Array.prototype.forEach.call(document.querySelectorAll('.sy-cards'), function (w) {
      w.remove();
    });
    Array.prototype.forEach.call(document.querySelectorAll('.sy-table-scroll[hidden]'), function (s) {
      s.removeAttribute('hidden');
      s.style.display = '';
      delete s.dataset.cardsReady;
    });
  }

  function scan() {
    if (!isNarrow()) { restore(); return; }
    Array.prototype.forEach.call(document.querySelectorAll('.sy-table-scroll'), function (scroller) {
      if (scroller.dataset.cardsReady === '1') return;
      if (scroller.hasAttribute('hidden')) return;
      scroller.dataset.cardsReady = '1';
      try { buildCards(scroller); } catch (e) { /* 转换失败就保留原表格，不影响使用 */ }
    });
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      try { scan(); } catch (e) { /* 静默 */ }
    }, 80);
  }

  function boot() {
    var obs = new MutationObserver(schedule);
    obs.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
    var mq = window.matchMedia(MQ);
    if (mq.addEventListener) mq.addEventListener('change', schedule);
    else if (mq.addListener) mq.addListener(schedule);
    schedule();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();