/* ===== 手机端：岁运轨道折叠 =====

   背景：手机端把 .sy-track 从横滑布局改成了 2 列网格（见 style-mobile.css），
   换来的是不用左右滑，代价是 10 张大运 + 10 张流年全部摊开，细盘区高度
   从 1737px 涨到 2540px。这里把超长轨道折起来。

   规则（改动前请先读 docs/CHANGELOG_AGENT.md 对应条目）：

   1. 只处理「大运」「流年」两条轨道。流月是供用户点选的列表，折叠反而
      增加操作步骤，所以不碰。
   2. 折叠时保留前 6 张（2 列 × 3 行），其余用 inline display:none 收起。
      用 inline style 而不是 CSS 类，是为了绕开 .sy-chip 原有的 display 声明，
      不需要和既有样式比特异性。
   3. **.is-current 的卡片永远可见。** 用户第一眼要看到的就是自己正处在
      哪一步大运、哪一年。当前项若落在折叠区间内，它会单独留下一张卡。
   4. 每次点选流年，app.js 会整块重绘 timeline，DOM 是新的。所以「已展开」
      状态记在内存对象里，重绘后按 label 恢复，不会把用户刚展开的轨道又收回去。
   5. 只在 ≤480px 生效；视口变宽时把所有 inline display 还原。 */
(function () {
  'use strict';

  var MQ = '(max-width:480px)';
  var FOLD_AT = 6;
  var FOLD_LABELS = { '大运': 1, '流年': 1 };

  var expandedLabels = {};   // label -> true，表示用户已点开
  var scheduled = false;

  function isNarrow() {
    return window.matchMedia(MQ).matches;
  }

  function labelOf(track) {
    var group = track.closest ? track.closest('.sy-track-group') : null;
    if (!group) return '';
    var el = group.querySelector('.sy-track-label');
    return el ? el.textContent.trim() : '';
  }

  function chips(track) {
    return Array.prototype.slice.call(track.querySelectorAll('.sy-chip'));
  }

  function paint(track, folded) {
    var list = chips(track);

    // 先清掉上一轮的省略占位，避免重复插入
    Array.prototype.forEach.call(track.querySelectorAll('.sy-fold-gap'), function (el) {
      el.remove();
    });

    var curIdx = -1;
    for (var j = 0; j < list.length; j++) {
      if (list[j].classList.contains('is-current')) { curIdx = j; break; }
    }

    for (var i = 0; i < list.length; i++) {
      var chip = list[i];
      if (!folded) { chip.style.display = ''; continue; }
      var keep = i < FOLD_AT || chip.classList.contains('is-current');
      chip.style.display = keep ? '' : 'none';
    }

    // 当前项落在折叠区时，它前面会空出一段。补一个「…」占位，
    // 否则看起来像日期错乱（2017-2022 后面突然跳到 2026）。
    if (folded && curIdx >= FOLD_AT) {
      var gap = document.createElement('div');
      gap.className = 'sy-fold-gap';
      gap.setAttribute('aria-hidden', 'true');
      gap.textContent = '…';
      track.insertBefore(gap, list[curIdx]);
    }
  }

  function syncButton(btn, track, folded) {
    if (!btn) return;
    var total = chips(track).length;
    btn.textContent = folded ? '展开全部 ' + total + ' 个' : '收起';
    btn.setAttribute('aria-expanded', folded ? 'false' : 'true');
  }

  function setup(track) {
    var label = labelOf(track);
    if (!FOLD_LABELS[label]) return;

    var list = chips(track);
    if (list.length <= FOLD_AT) return;

    var group = track.closest('.sy-track-group');
    if (!group) return;

    var btn = group.querySelector('.sy-fold-btn');
    if (!btn) {
      btn = document.createElement('button');
      btn.className = 'sy-fold-btn';
      btn.type = 'button';
      group.appendChild(btn);
      btn.addEventListener('click', function () {
        var folded = !track.classList.contains('folded');
        expandedLabels[label] = !folded;
        track.classList.toggle('folded', folded);
        paint(track, folded);
        syncButton(btn, track, folded);
      });
    }

    var folded = !expandedLabels[label];
    track.classList.toggle('folded', folded);
    paint(track, folded);
    syncButton(btn, track, folded);
  }

  /* ---------- 「作用关系」分组折叠 ----------

     注意：这一块 DOM 由 assets/layout-p13.js 的 renderRelations 生成
     （section.sy-relations > .sy-rel-group > .sy-rel-items / .sy-rel-combos），
     **不是** app.js 里同名的 renderRelations。改选择器前先确认来源。

     每组默认只留前 2 张配对卡，其余收进「展开其余 N 项」。
     分组标题与「N 处」计数不动，用户仍能看到总共命中多少。 */
  var REL_AT = 2;
  var relExpanded = {};   // 分组标题文本 -> true

  function relKey(section) {
    var head = section.querySelector('.sy-rel-group-head span');
    return head ? head.textContent.trim() : '';
  }

  function relList(section) {
    return section.querySelector('.sy-rel-items, .sy-rel-combos');
  }

  function setupRelation(section) {
    var list = relList(section);
    if (!list) return;

    var items = Array.prototype.slice.call(list.children);
    if (items.length <= REL_AT) return;

    var key = relKey(section);
    var folded = !relExpanded[key];

    var btn = section.querySelector('.rel-fold-btn');
    if (!btn) {
      btn = document.createElement('button');
      btn.className = 'rel-fold-btn';
      btn.type = 'button';
      section.appendChild(btn);
      btn.addEventListener('click', function () {
        var next = !section.classList.contains('folded');
        relExpanded[key] = !next;
        section.classList.toggle('folded', next);
        paintRelation(section, next);
        syncRelationBtn(btn, items.length, next);
      });
    }

    section.classList.toggle('folded', folded);
    paintRelation(section, folded);
    syncRelationBtn(btn, items.length, folded);
  }

  function paintRelation(section, folded) {
    var list = relList(section);
    if (!list) return;
    var items = Array.prototype.slice.call(list.children);
    for (var i = 0; i < items.length; i++) {
      items[i].style.display = (!folded || i < REL_AT) ? '' : 'none';
    }
  }

  function syncRelationBtn(btn, total, folded) {
    if (!btn) return;
    btn.textContent = folded ? '展开其余 ' + (total - REL_AT) + ' 项' : '收起';
    btn.setAttribute('aria-expanded', folded ? 'false' : 'true');
  }

  function scanRelations() {
    Array.prototype.forEach.call(document.querySelectorAll('.sy-rel-group'), setupRelation);
  }

  function restoreRelations() {
    Array.prototype.forEach.call(document.querySelectorAll('.sy-rel-items > *, .sy-rel-combos > *'), function (c) {
      c.style.display = '';
    });
    Array.prototype.forEach.call(document.querySelectorAll('.rel-fold-btn'), function (b) { b.remove(); });
    Array.prototype.forEach.call(document.querySelectorAll('.sy-rel-group.folded'), function (s) {
      s.classList.remove('folded');
    });
  }

  function scan() {
    if (!isNarrow()) {
      // 宽屏：恢复所有卡片，折叠按钮留着也无意义，直接清掉
      document.querySelectorAll('.sy-track .sy-chip').forEach(function (chip) {
        chip.style.display = '';
      });
      document.querySelectorAll('.sy-fold-btn').forEach(function (b) { b.remove(); });
      document.querySelectorAll('.sy-track.folded').forEach(function (t) {
        t.classList.remove('folded');
      });
      restoreRelations();
      return;
    }
    document.querySelectorAll('.sy-track').forEach(setup);
    scanRelations();
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      try { scan(); } catch (e) { /* 静默：折叠是增强功能，不能影响排盘 */ }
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