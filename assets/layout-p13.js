/* ===== P13 岁运细盘 · 只读视图 =====
   本脚本不再读取出生表单、不再调用 BaziEngine 重算，也不再自行监听 DOM。
   数据与选择状态统一来自 window.BaziApp（app.js）：
   - 大运 / 流年 / 流月共用同一份 selected 状态；
   - 点击任一运柱只调用 BaziApp.selectLuck / selectAnnual / selectMonth；
   - 表格与三段轨迹由 getTimeline() 的快照渲染，切换标签页后仍然同步。 */
(function () {
  'use strict';
  var panel = document.getElementById('sy-timeline');
  var body = document.getElementById('sy-body');
  if (!panel || !body) return;
  var chartRelations = document.getElementById('chart-relations');
  var lastSnapshot = null;
  var relBoardOpen = false;
  var relDrawTimer = 0;
  var relFamilyFilter = '';

  var GAN_ELEM = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  var ZHI_ELEM = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 亥: '水', 子: '水' };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function elementClass(char, map) {
    var element = map[char];
    return element ? ' sy-el-' + element : '';
  }
  function gzSpan(char, map) {
    return char ? '<span class="sy-gz' + elementClass(char, map) + '">' + esc(char) + '</span>' : '<span class="sy-dash">—</span>';
  }
  function hiddenSpan(char) {
    return char ? '<span class="sy-hidden' + elementClass(char, GAN_ELEM) + '">' + esc(char) + '</span>' : '';
  }
  // 干支逐字上色：天干用天干五行，地支用地支五行。
  function gzText(ganzhi) {
    if (!ganzhi) return '<span class="sy-dash">—</span>';
    return String(ganzhi).split('').map(function (char) {
      var element = GAN_ELEM[char] || ZHI_ELEM[char];
      return element ? '<span class="sy-el-' + element + '">' + esc(char) + '</span>' : esc(char);
    }).join('');
  }
  function pad2(value) { return String(value || 0).padStart(2, '0'); }
  function birthText(birth) {
    if (!birth) return '—';
    var text = birth.year + '-' + pad2(birth.month) + '-' + pad2(birth.day);
    if (birth.hour == null) return text + ' · 时辰未知';
    return text + ' ' + pad2(birth.hour) + ':' + pad2(birth.minute);
  }

  function columnClass(column) {
    var classes = ['sy-col', 'sy-col-' + column.kind];
    if (column.kind !== 'natal') classes.push('is-selected');
    if (column.isCurrent) classes.push('is-current');
    if (column.empty) classes.push('is-empty');
    return classes.join(' ');
  }

  function renderTable(snapshot) {
    var head = '<thead><tr><th scope="col" class="sy-rowhead"><span class="sy-rowhead-inner">岁运</span></th>';
    snapshot.columns.forEach(function (column) {
      head += '<th scope="col" class="' + columnClass(column) + '">' +
        '<span class="sy-col-label">' + esc(column.label) + '</span>' +
        (column.isCurrent ? '<span class="sy-col-flag">当前</span>' : '') +
        '</th>';
    });
    head += '</tr></thead>';

    var rows = [
      ['god', '主星', function (column) { return '<span class="sy-god">' + esc(column.god || '—') + '</span>'; }],
      ['stem', '天干', function (column) { return gzSpan(column.stem, GAN_ELEM); }],
      ['branch', '地支', function (column) { return gzSpan(column.branch, ZHI_ELEM); }],
      ['hidden', '藏干', function (column) {
        return column.hidden && column.hidden.length
          ? column.hidden.map(hiddenSpan).join('')
          : '<span class="sy-dash">—</span>';
      }],
      ['nayin', '纳音', function (column) { return '<span class="sy-nayin">' + esc(column.nayin || '—') + '</span>'; }],
      ['meta', '备注', function (column) {
        return column.meta ? '<span class="sy-meta">' + esc(column.meta) + '</span>' : '<span class="sy-dash">—</span>';
      }]
    ];

    var tableBody = rows.map(function (row) {
      var line = '<tr><th scope="row" class="sy-rowhead"><span class="sy-rowhead-inner">' + row[1] + '</span></th>';
      snapshot.columns.forEach(function (column) {
        line += '<td class="' + columnClass(column) + '">' + row[2](column) + '</td>';
      });
      return line + '</tr>';
    }).join('');

    return '<div class="sy-table-scroll" tabindex="0" role="region" aria-label="大运流年流月细盘，可横向滚动">' +
      '<table class="sy-table">' + head + '<tbody>' + tableBody + '</tbody></table>' +
      '</div>';
  }

  function trackButton(zone, item) {
    var classes = ['sy-chip'];
    if (item.isSelected) classes.push('is-selected');
    if (item.isCurrent) classes.push('is-current');
    var flag = item.isCurrent ? '当前' : (item.isSelected ? '已选' : '');
    return '<button type="button" class="' + classes.join(' ') + '" data-sy-' + zone + '="' + esc(item.value) + '" aria-pressed="' + String(!!item.isSelected) + '">' +
      '<span class="sy-chip-gz">' + gzText(item.ganzhi) + '</span>' +
      (item.meta ? '<span class="sy-chip-meta">' + esc(item.meta) + '</span>' : '') +
      (flag ? '<span class="sy-chip-flag">' + flag + '</span>' : '') +
      '</button>';
  }

  function renderTrack(zone, label, items, emptyText) {
    var content = items && items.length
      ? items.map(function (item) { return trackButton(zone, item); }).join('')
      : '<p class="sy-track-empty">' + esc(emptyText) + '</p>';
    return '<div class="sy-track-group">' +
      '<div class="sy-track-head"><span class="sy-track-label">' + esc(label) + '</span><span class="sy-track-count">' + (items ? items.length : 0) + '</span></div>' +
      '<div class="sy-track" role="group" aria-label="选择' + esc(label) + '">' + content + '</div>' +
      '</div>';
  }

  // 作用关系联动：只渲染 app.js 已整理的引擎关系（刑冲合害破与三支组合），
  // 不在此重新推算，也不判断合化成立或吉凶。
  var REL_FAMILY_CLASS = { '合': 'he', '会': 'hui', '冲': 'chong', '刑': 'xing', '害': 'hai', '破': 'po', '伏': 'fu' };
  function relClass(family) { return REL_FAMILY_CLASS[family] || 'other'; }
  function relationDetail(hit) {
    if (hit.type === '天干五合' || hit.type === '六合') return hit.element ? '（化' + hit.element + '参考）' : '';
    if (hit.type === '半三合' || hit.type === '拱合' || hit.type === '三合') return hit.element ? '（' + hit.element + '局）' : '';
    if (hit.type === '三会') return hit.element ? '（' + hit.element + '会）' : '';
    return hit.detail ? '（' + hit.detail + '）' : '';
  }
  function relChip(item) {
    return '<span class="sy-rel-hit sy-rel-' + relClass(item.family) + '">' + esc(String(item.type || '') + relationDetail(item)) + '</span>';
  }
  // 天干十神：以日主天干为参照现算；地支节点不挂天干十神。
  function stemGod(dayMaster, stem) {
    if (!dayMaster || !stem || !(window.BaziEngine && typeof window.BaziEngine.tenGodOf === 'function')) return '';
    try { return window.BaziEngine.tenGodOf(dayMaster, stem) || ''; } catch (_) { return ''; }
  }
  // 合参盘与 04 明细头共用同一组计数标签；均可点击按关系类别筛选合参盘连线。
  // 0 项类别也允许点击（显示空盘提示），避免用户误以为筛选未生效。
  function relCountChips(data, interactive) {
    var counts = data.counts || {};
    var chips = ['合', '会', '冲', '刑', '害', '破', '伏'].map(function (family) {
      var n = counts[family] || 0;
      var active = interactive && relFamilyFilter === family;
      var cls = 'sy-rel-count sy-rel-count-' + relClass(family) + (n ? '' : ' is-zero') +
        (interactive ? ' is-filter' : '') + (active ? ' is-active' : '');
      if (!interactive) return '<span class="' + cls + '"><b>' + family + '</b> ' + n + '</span>';
      return '<button type="button" class="' + cls + '" data-rel-family="' + family + '" aria-pressed="' + (active ? 'true' : 'false') + '"><b>' + family + '</b> ' + n + '</button>';
    }).join('');
    if (!interactive) return chips + '<span class="sy-rel-count"><b>共</b> ' + (data.total || 0) + ' 项</span>';
    var allActive = !relFamilyFilter;
    return chips + '<button type="button" class="sy-rel-count is-filter' + (allActive ? ' is-active' : '') + '" data-rel-family="" aria-pressed="' + (allActive ? 'true' : 'false') + '"><b>全部</b> ' + (data.total || 0) + ' 项</button>';
  }
  function syncFilterChipUi() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-rel-family]'), function (btn) {
      var fam = btn.getAttribute('data-rel-family') || '';
      var active = relFamilyFilter ? fam === relFamilyFilter : fam === '';
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }
  function relParty(side) {
    return '<div class="sy-rel-party">' +
      '<span class="sy-rel-side">' + esc(side.layer + ' · ' + side.label) + '</span>' +
      '<b class="sy-rel-gz">' + gzText(side.gz) + '</b>' +
      '</div>';
  }
  function innerRelRow(pair) {
    var bits = [];
    [pair.a, pair.b].forEach(function (side) {
      (side.innerRel || []).forEach(function (r) {
        bits.push('<span class="sy-rel-hit sy-rel-inner">' + esc(side.label + ' ' + r.type + ' · ' + r.detail) + '</span>');
      });
    });
    return bits.length
      ? '<div class="sy-rel-innerline"><span class="sy-rel-innerlabel">柱内</span>' + bits.join('') + '</div>'
      : '';
  }
  function relationRow(pair) {
    return '<div class="sy-rel-item">' +
      '<div class="sy-rel-duo">' + relParty(pair.a) +
      '<span class="sy-rel-link" aria-hidden="true">↔</span>' +
      relParty(pair.b) + '</div>' +
      '<div class="sy-rel-hits">' + pair.hits.map(relChip).join('') + '</div>' +
      innerRelRow(pair) +
      '</div>';
  }
  function renderRelations(snapshot) {
    var data = snapshot && snapshot.relations;
    if (!data || !data.ready) return '';
    var groups = (data.pairGroups || []).map(function (group) {
      var items = group.items.map(relationRow).join('');
      return '<div class="sy-rel-group">' +
        '<div class="sy-rel-group-head"><span>' + esc(group.label) + '</span><span>' + group.items.length + ' 处</span></div>' +
        '<div class="sy-rel-items">' + items + '</div>' +
        '</div>';
    }).join('');
    var combos = (data.combos || []).length
      ? '<div class="sy-rel-group"><div class="sy-rel-group-head"><span>三支组合</span><span>' + data.combos.length + ' 组</span></div>' +
        '<div class="sy-rel-combos">' + data.combos.map(function (combo) {
          var note = combo.type === '三合' ? '三支齐备，是否成化仍看月令旺衰'
            : combo.type === '三会' ? '三支齐备，只作方位成会结构'
            : '三支齐备，具体作用仍看全局';
          return '<div class="sy-rel-combo">' + relChip(combo) +
            '<span class="sy-rel-combo-members">' + esc(combo.members.join('、')) + '</span>' +
            '<span class="sy-rel-combo-note">' + esc(note) + '</span>' +
            '</div>';
        }).join('') + '</div></div>'
      : '';
    var monthNote = data.hasMonth ? '' : '<span class="sy-rel-month-hint">流月未纳入：点选上方「流月」轨道中的某一节月后，流月与四柱、大运、流年的关系会一并加入。</span>';
    var empty = (!groups && !combos)
      ? '<p class="sy-rel-empty">所选大运、流年与原局之间暂未命中已收录的刑冲合害破关系。</p>'
      : '';
    return '<section class="sy-relations" aria-label="大运流年作用关系联动">' +
      '<div class="sy-rel-head"><div class="sy-rel-title"><span class="sy-kicker">04 / 作用关系</span><h4>干支交感 · 气机呼应</h4></div>' +
      '<div class="sy-rel-tools"><div class="sy-rel-summary">' + relCountChips(data, true) + '</div>' +
      '<button type="button" class="sy-rel-board-btn" data-rel-toggle aria-pressed="' + (relBoardOpen ? 'true' : 'false') + '" aria-controls="chart-relations">' + (relBoardOpen ? '收起全盘关系' : '展开全盘关系') + '</button></div></div>' +
      '<p class="sy-rel-hint">按引擎收录的天干、地支规则，列出本命四柱与所选大运、流年、流月之间的合、会、冲、刑、害、破与半合。合化是否成立须结合月令与全局旺衰，此处只作结构对照，不判断吉凶；六破与六合在寅亥、巳申两组可能并列出现，本站分别列出。' + monthNote + '</p>' +
      empty + groups + combos +
      '</section>';
  }

  // ---- 全局合参盘：原局四柱 + 原局/所选大运/流年/流月，同屏连线 ----
  var BOARD_KEYS = { '年柱': 'natal-year', '月柱': 'natal-month', '日柱': 'natal-day', '时柱': 'natal-time' };
  function boardParticipants(snapshot) {
    var natalNodes = [];
    (Array.isArray(snapshot.natal) ? snapshot.natal : []).forEach(function (col) {
      var id = BOARD_KEYS[col.label];
      if (!id || !col.stem || !col.branch) return;
      natalNodes.push({
        id: id, kind: 'natal', layer: '本命', label: col.label,
        stem: col.stem, branch: col.branch,
        god: col.god && col.god !== '—' ? col.god : ''
      });
    });
    var luckNode = null;
    var luck = snapshot.selectedLuck;
    if (luck && luck.ganzhi && luck.ganzhi.length >= 2) {
      luckNode = {
        id: 'luck-selected', kind: 'luck', layer: '大运', label: '第' + luck.index + '步',
        stem: luck.ganzhi.charAt(0), branch: luck.ganzhi.charAt(1),
        god: stemGod(snapshot.dayMaster, luck.ganzhi.charAt(0)), isCurrent: !!luck.isCurrent
      };
    }
    var annualNode = null;
    var annual = snapshot.annualProfile;
    if (annual && annual.ganzhi && annual.ganzhi.length >= 2) {
      annualNode = {
        id: 'annual-selected', kind: 'annual', layer: '流年', label: String(annual.year || ''),
        stem: annual.ganzhi.charAt(0), branch: annual.ganzhi.charAt(1),
        god: stemGod(snapshot.dayMaster, annual.ganzhi.charAt(0)),
        isCurrent: Number(annual.year) === Number(snapshot.currentAnnualYear)
      };
    }
    var monthNode = null;
    var month = snapshot.monthItem;
    if (month && month.ganzhi && month.ganzhi.length >= 2) {
      monthNode = {
        id: 'month-selected', kind: 'month', layer: '流月', label: '第' + month.ordinal + '节',
        stem: month.ganzhi.charAt(0), branch: month.ganzhi.charAt(1),
        god: stemGod(snapshot.dayMaster, month.ganzhi.charAt(0))
      };
    }
    // 岁运居原局左侧，从左到右：流月 → 流年 → 大运 → 本命四柱。
    return [monthNode, annualNode, luckNode].filter(Boolean).concat(natalNodes);
  }
  function boardColumnHtml(p) {
    var classes = ['crb-col', 'crb-col-' + p.kind];
    if (p.isCurrent) classes.push('is-current');
    return '<div class="' + classes.join(' ') + '" data-cid="' + esc(p.id) + '">' +
      '<div class="crb-col-head"><span class="crb-layer">' + esc(p.layer) + '</span><b>' + esc(p.label) + '</b></div>' +
      '<div class="crb-node crb-node-stem" data-node="' + esc(p.id + ':stem') + '" title="' + esc(p.layer + p.label + '天干 ' + p.stem) + '">' +
      '<span class="crb-char' + elementClass(p.stem, GAN_ELEM) + '">' + esc(p.stem) + '</span>' +
      (p.god ? '<small class="crb-god">' + esc(p.god) + '</small>' : '') +
      '</div>' +
      '<div class="crb-node crb-node-branch" data-node="' + esc(p.id + ':branch') + '" title="' + esc(p.layer + p.label + '地支 ' + p.branch) + '">' +
      '<span class="crb-char' + elementClass(p.branch, ZHI_ELEM) + '">' + esc(p.branch) + '</span>' +
      '</div>' +
      '</div>';
  }
  function renderRelationBoard(snapshot) {
    if (!chartRelations) return;
    var data = snapshot && snapshot.relations;
    if (!snapshot || !snapshot.ready || !data || !data.ready) {
      chartRelations.hidden = true;
      chartRelations.innerHTML = '';
      return;
    }
    lastSnapshot = snapshot;
    var participants = boardParticipants(snapshot);
    if (!participants.length) {
      chartRelations.hidden = true;
      chartRelations.innerHTML = '';
      return;
    }
    var comboHtml = (data.combos || []).length
      ? '<div class="crb-combos">' + data.combos.map(function (combo) {
          return '<span class="sy-rel-hit sy-rel-' + relClass(combo.family) + '">' + esc(combo.type + ' · ' + combo.members.join('、')) + '</span>';
        }).join('') + '</div>'
      : '';
    var emptyText = !data.total ? '<p class="crb-empty">当前所选岁运与原局之间暂未命中已收录的作用关系。</p>' : '';
    var filterCount = relFamilyFilter ? ((data.counts || {})[relFamilyFilter] || 0) : 0;
    var filterEmpty = relFamilyFilter && !filterCount
      ? '<p class="crb-empty">当前盘未命中「' + esc(relFamilyFilter) + '」关系，再点该标签或「全部」恢复全部连线。</p>'
      : '';
    var filterLead = relFamilyFilter
      ? '<b class="crb-filter-on">当前只显示「' + esc(relFamilyFilter) + '」关系（' + filterCount + ' 项）</b>，再点该标签或「全部」恢复；'
      : '点击上方类别标签可只看该类连线；';
    var note = data.hasMonth ? '含流月：流月与四柱、大运、流年的关系一并绘出。' : '流月未纳入；点选「流月」轨道中的某一节月后，流月也会加入此盘。';
    chartRelations.innerHTML =
      '<div class="crb-head">' +
      '<div class="crb-title"><span class="sy-kicker">全局合参</span><h3>原局 · 岁运 作用关系盘</h3></div>' +
      '<div class="crb-head-right"><div class="sy-rel-summary">' + relCountChips(data, true) + '</div>' +
      '<button type="button" class="crb-close" data-rel-toggle aria-label="收起作用关系盘">收起</button></div>' +
      '</div>' +
      '<div class="crb-stage">' +
      '<svg class="crb-lines" aria-hidden="true"></svg>' +
      '<div class="crb-cols" style="--crb-cols:' + participants.length + '">' + participants.map(boardColumnHtml).join('') + '</div>' +
      '</div>' +
      comboHtml +
      '<div class="crb-legend">' + filterLead + '上：天干关系 · 下：地支关系；同一侧由内向外按跨度分道，短连线在内、长连线在外，虚线为单独的整柱关系（伏吟 / 反吟）。柱内盖头 / 截脚见下方作用关系明细。</div>' +
      emptyText + filterEmpty +
      '<p class="crb-note">' + esc(note) + ' 合化是否成立须结合月令与全局旺衰，此盘只作结构对照，不判断吉凶。</p>';
    chartRelations.hidden = !relBoardOpen;
    syncFilterChipUi();
    if (relBoardOpen) scheduleRelLines();
  }
  // 把同一对柱、同一层（天干/地支）的多条命中合并为一条连线；
  // 整柱关系（伏吟 / 反吟）优先并入已有的天干/地支连线，避免重复叠线。
  // familyFilter 非空时只收集该类别的命中，用于盘内筛选。
  function collectBoardEdges(snapshot, familyFilter) {
    var edges = {};
    var groups = snapshot.relations && Array.isArray(snapshot.relations.pairGroups) ? snapshot.relations.pairGroups : [];
    function keyFor(pair, layerKind) { return pair.a.id + '|' + pair.b.id + '|' + layerKind; }
    function ensureEdge(pair, layerKind, group) {
      var key = keyFor(pair, layerKind);
      if (!edges[key]) {
        edges[key] = {
          key: key,
          aId: pair.a.id,
          bId: pair.b.id,
          layerKind: layerKind,
          groupOrder: typeof group.order === 'number' ? group.order : 99,
          hits: [],
          labelHits: [],
          pillarOnly: false
        };
      }
      return edges[key];
    }
    groups.forEach(function (group) {
      (group.items || []).forEach(function (pair) {
        (pair.hits || []).forEach(function (hit) {
          if (hit.layer === '整柱') return;
          if (familyFilter && hit.family !== familyFilter) return;
          var layerKind = hit.layer === '天干' ? 'stem' : 'branch';
          var edge = ensureEdge(pair, layerKind, group);
          edge.hits.push(hit);
          edge.labelHits.push(hit);
        });
      });
    });
    groups.forEach(function (group) {
      (group.items || []).forEach(function (pair) {
        (pair.hits || []).forEach(function (hit) {
          if (hit.layer !== '整柱') return;
          if (familyFilter && hit.family !== familyFilter) return;
          var target = edges[keyFor(pair, 'stem')] || edges[keyFor(pair, 'branch')];
          if (!target) {
            target = ensureEdge(pair, 'stem', group);
            target.pillarOnly = true;
          }
          target.hits.push(hit);
          target.labelHits.push(hit);
        });
      });
    });
    return Object.keys(edges).map(function (key) {
      var edge = edges[key];
      var source = edge.labelHits.length ? edge.labelHits : edge.hits;
      var types = [];
      source.forEach(function (hit) {
        var type = String(hit.type || '');
        if (type && types.indexOf(type) < 0) types.push(type);
      });
      edge.label = types.join(' · ');
      var families = {};
      edge.hits.forEach(function (hit) { if (hit.family) families[hit.family] = 1; });
      var familyKeys = Object.keys(families);
      edge.family = familyKeys.length === 1 ? familyKeys[0] : ((edge.labelHits[0] || edge.hits[0] || {}).family || '');
      if (familyKeys.length > 1) edge.family = '';
      return edge;
    });
  }
  function drawRelationLines(snapshot) {
    if (!relBoardOpen || !chartRelations || chartRelations.hidden || !snapshot) return;
    var svg = chartRelations.querySelector('.crb-lines');
    var stage = chartRelations.querySelector('.crb-stage');
    var cols = chartRelations.querySelector('.crb-cols');
    if (!svg || !stage) return;
    var edges = collectBoardEdges(snapshot, relFamilyFilter);
    var narrow = (window.innerWidth || document.documentElement.clientWidth || 0) <= 480;
    var gap = narrow ? 16 : 20;
    var stemClear = narrow ? 22 : 26;
    var branchClear = narrow ? 12 : 14;
    var stemCount = 0, branchCount = 0;
    edges.forEach(function (edge) {
      if (edge.layerKind === 'stem') stemCount++;
      else branchCount++;
    });
    // 天干关系放到柱头上方留白区（由内向外分道），地支关系放到柱底下方留白区；
    // 预留空间后再测量节点，确保直线分道不会压住标题、十神或图例。
    if (cols) cols.style.setProperty('--crb-head-gap', stemCount ? (stemCount * gap + (narrow ? 24 : 30)) + 'px' : '0px');
    stage.style.paddingBottom = branchCount ? (branchCount * gap + (narrow ? 24 : 28)) + 'px' : '';
    var stageRect = stage.getBoundingClientRect();
    var w = Math.max(1, Math.round(stageRect.width));
    var h = Math.max(1, Math.round(stageRect.height));
    if (!stageRect.width || !stageRect.height) return;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    Array.prototype.forEach.call(stage.querySelectorAll('.crb-node.is-related'), function (el) {
      el.classList.remove('is-related');
    });
    var ns = 'http://www.w3.org/2000/svg';
    var nodeCache = {};
    function nodeCenter(nodeId) {
      if (nodeCache[nodeId]) return nodeCache[nodeId];
      var host = stage.querySelector('[data-node="' + nodeId + '"]');
      if (!host) return null;
      var r = host.getBoundingClientRect();
      var out = {
        x: r.left - stageRect.left + r.width / 2,
        y: r.top - stageRect.top + r.height / 2,
        r: Math.min(r.width, r.height) / 2
      };
      nodeCache[nodeId] = out;
      return out;
    }
    var rendered = [];
    edges.forEach(function (edge) {
      var idA = edge.aId + ':' + edge.layerKind;
      var idB = edge.bId + ':' + edge.layerKind;
      var p1 = nodeCenter(idA), p2 = nodeCenter(idB);
      if (!p1 || !p2) return;
      var hostA = stage.querySelector('[data-node="' + idA + '"]');
      var hostB = stage.querySelector('[data-node="' + idB + '"]');
      if (hostA) hostA.classList.add('is-related');
      if (hostB) hostB.classList.add('is-related');
      var dir = p2.x >= p1.x ? 1 : -1;
      var dxBase = Math.min(narrow ? 8 : 10, p1.r * 0.55);
      function anchor(p, toward) {
        var dx = toward * dxBase;
        var dy = Math.sqrt(Math.max(0, p.r * p.r - dx * dx));
        return { x: p.x + dx, y: edge.layerKind === 'stem' ? p.y - dy : p.y + dy };
      }
      var a1 = anchor(p1, dir);
      var a2 = anchor(p2, -dir);
      rendered.push({
        edge: edge,
        p1: p1, p2: p2,
        a1: a1, a2: a2,
        span: Math.abs(p2.x - p1.x),
        midX: (p1.x + p2.x) / 2
      });
    });
    // 每一侧按跨度从短到长由内向外分道，同一道不重复走线；标注落在各自横线上。
    ['stem', 'branch'].forEach(function (layerKind) {
      var list = rendered.filter(function (item) { return item.edge.layerKind === layerKind; });
      list.sort(function (x, y) {
        return x.span - y.span || x.edge.groupOrder - y.edge.groupOrder || x.midX - y.midX;
      });
      if (!list.length) return;
      var base = layerKind === 'stem'
        ? Math.min.apply(null, list.map(function (item) { return Math.min(item.p1.y - item.p1.r, item.p2.y - item.p2.r); }))
        : Math.max.apply(null, list.map(function (item) { return Math.max(item.p1.y + item.p1.r, item.p2.y + item.p2.r); }));
      list.forEach(function (item, index) {
        item.laneY = layerKind === 'stem'
          ? base - stemClear - index * gap
          : base + branchClear + index * gap;
      });
    });
    rendered.forEach(function (item) {
      var stub = document.createElementNS(ns, 'path');
      stub.setAttribute('d',
        'M ' + item.a1.x.toFixed(1) + ' ' + item.a1.y.toFixed(1) +
        ' L ' + item.a1.x.toFixed(1) + ' ' + item.laneY.toFixed(1) +
        ' M ' + item.a2.x.toFixed(1) + ' ' + item.a2.y.toFixed(1) +
        ' L ' + item.a2.x.toFixed(1) + ' ' + item.laneY.toFixed(1));
      stub.setAttribute('class', 'crb-stub');
      svg.appendChild(stub);
    });
    rendered.forEach(function (item) {
      var cls = relClass(item.edge.family);
      var line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', item.a1.x.toFixed(1));
      line.setAttribute('y1', item.laneY.toFixed(1));
      line.setAttribute('x2', item.a2.x.toFixed(1));
      line.setAttribute('y2', item.laneY.toFixed(1));
      line.setAttribute('class', 'crb-line crb-line-' + cls + (item.edge.pillarOnly ? ' crb-line-pillar' : ''));
      svg.appendChild(line);
    });
    var fontSize = narrow ? 8.5 : 10;
    var textH = fontSize + 6;
    rendered.forEach(function (item) {
      if (!item.edge.label) return;
      var cls = relClass(item.edge.family);
      var textW = item.edge.label.length * fontSize + 10;
      var padX = Math.min(textW / 2 + 1, w / 2);
      var x = Math.max(padX, Math.min(w - padX, item.midX));
      var y = Math.max(textH / 2 + 1, Math.min(h - textH / 2 - 1, item.laneY));
      var g = document.createElementNS(ns, 'g');
      g.setAttribute('class', 'crb-label-group crb-label-' + cls);
      var rectEl = document.createElementNS(ns, 'rect');
      rectEl.setAttribute('x', (x - textW / 2).toFixed(1));
      rectEl.setAttribute('y', (y - textH / 2).toFixed(1));
      rectEl.setAttribute('width', textW.toFixed(1));
      rectEl.setAttribute('height', textH);
      rectEl.setAttribute('rx', (textH / 2).toFixed(1));
      rectEl.setAttribute('class', 'crb-label-bg');
      var textEl = document.createElementNS(ns, 'text');
      textEl.setAttribute('x', x.toFixed(1));
      textEl.setAttribute('y', (y + fontSize * 0.36).toFixed(1));
      textEl.setAttribute('text-anchor', 'middle');
      textEl.setAttribute('font-size', fontSize);
      textEl.setAttribute('class', 'crb-label-text');
      textEl.textContent = item.edge.label;
      g.appendChild(rectEl);
      g.appendChild(textEl);
      svg.appendChild(g);
    });
  }
  function scheduleRelLines() {
    if (!relBoardOpen || !chartRelations || chartRelations.hidden) return;
    var run = function () {
      if (relBoardOpen && chartRelations && !chartRelations.hidden && lastSnapshot) drawRelationLines(lastSnapshot);
    };
    if (window.requestAnimationFrame) window.requestAnimationFrame(run);
    else setTimeout(run, 0);
    if (relDrawTimer) clearTimeout(relDrawTimer);
    relDrawTimer = setTimeout(run, 160);
  }
  function syncRelToggleUi() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-rel-toggle]'), function (btn) {
      btn.setAttribute('aria-pressed', relBoardOpen ? 'true' : 'false');
      if (btn.classList.contains('sy-rel-toggle')) {
        btn.classList.toggle('is-active', relBoardOpen);
        var label = btn.querySelector('.sy-rel-toggle-label');
        if (label) label.textContent = relBoardOpen ? '收起作用关系' : '作用关系';
      } else if (btn.classList.contains('crb-close')) {
        btn.textContent = '收起';
      } else {
        btn.classList.toggle('is-active', relBoardOpen);
        btn.textContent = relBoardOpen ? '收起全盘关系' : '展开全盘关系';
      }
    });
  }
  function scrollRelBoardIntoView() {
    if (!chartRelations || chartRelations.hidden) return;
    var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var run = function () {
      if (!chartRelations || chartRelations.hidden) return;
      var r = chartRelations.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight || 0;
      if (r.top < 70 || r.bottom > vh - 10) {
        try { chartRelations.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'center' }); }
        catch (_) { chartRelations.scrollIntoView(); }
      }
    };
    if (window.requestAnimationFrame) window.requestAnimationFrame(run);
    else setTimeout(run, 0);
  }
  function setRelBoardOpen(next, options) {
    relBoardOpen = !!next;
    if (chartRelations) {
      if (!relBoardOpen) chartRelations.hidden = true;
      else if (lastSnapshot && lastSnapshot.relations && lastSnapshot.relations.ready) {
        chartRelations.hidden = false;
        scheduleRelLines();
        if (options && options.scroll) scrollRelBoardIntoView();
      }
    }
    syncRelToggleUi();
  }

  function renderContext(snapshot) {
    var birth = snapshot.birth || {};
    var genderText = birth.gender === 1 ? '乾造' : birth.gender === 0 ? '坤造' : '未注明性别';
    var zodiacText = snapshot.birthZodiac && snapshot.birthZodiac !== '—' ? ' · 生肖' + snapshot.birthZodiac : '';
    var selected = [];
    if (snapshot.selectedLuck) selected.push(esc('第' + snapshot.selectedLuck.index + '步 ') + gzText(snapshot.selectedLuck.ganzhi));
    else selected.push(esc('未选大运'));
    if (snapshot.annualProfile) selected.push(esc(snapshot.annualProfile.year + ' ') + gzText(snapshot.annualProfile.ganzhi));
    else selected.push(esc('流年不可用'));
    if (snapshot.monthItem) selected.push(esc('第' + snapshot.monthItem.ordinal + '节月 ') + gzText(snapshot.monthItem.ganzhi));
    else selected.push(esc('未含流月'));
    return '<div class="sy-context">' +
      '<span class="sy-context-item"><b>命盘</b>' + esc(genderText + ' · ' + birthText(snapshot.birth) + zodiacText) + '</span>' +
      '<span class="sy-context-item sy-context-focus"><b>查看</b>' + selected.join(' <span class="sy-context-arrow" aria-hidden="true">›</span> ') + '</span>' +
      '</div>';
  }

  function render(snapshot) {
    if (!snapshot || !snapshot.ready) {
      panel.hidden = true;
      lastSnapshot = null;
      relFamilyFilter = '';
      if (chartRelations) {
        chartRelations.hidden = true;
        chartRelations.innerHTML = '';
      }
      return;
    }
    var tracks = snapshot.tracks || { luck: [], annual: [], month: [] };
    var toggleText = relBoardOpen ? '收起作用关系' : '作用关系';
    body.innerHTML =
      '<div class="sy-head">' +
      '<div class="sy-title"><span class="sy-kicker">03 / 岁运流转</span><h3>大运 · 流年 · 流月</h3></div>' +
      '<div class="sy-head-tools">' +
      '<p class="sy-hint">细盘默认只到大运、流年；流月在下方轨道中完整列出，点选某一节月才加入细盘与关系对照，再点一次即退出。</p>' +
      '<button type="button" class="sy-rel-toggle' + (relBoardOpen ? ' is-active' : '') + '" data-rel-toggle aria-pressed="' + (relBoardOpen ? 'true' : 'false') + '" aria-controls="chart-relations"><span class="sy-rel-toggle-icon" aria-hidden="true">⇄</span><span class="sy-rel-toggle-label">' + toggleText + '</span></button>' +
      '</div>' +
      '</div>' +
      '<div class="sy-rel-slot" data-rel-slot></div>' +
      renderContext(snapshot) +
      renderTable(snapshot) +
      '<div class="sy-tracks">' +
      renderTrack('luck', '大运', tracks.luck, '请在上方选择性别并重新排盘，才能计算大运。') +
      renderTrack('annual', '流年', tracks.annual, '当前没有可用的流年资料。') +
      renderTrack('month', '流月', tracks.month, '当前流年的节月资料不可用。') +
      '</div>' +
      renderRelations(snapshot) +
      '<p class="sy-footnote">流月按节令月建排列；当前资料未提供十二交节的精确时刻，因此不标记“当前流月”，也不把节月序号当作公历月份边界。</p>';
    panel.hidden = false;
    var relSlot = body.querySelector('[data-rel-slot]');
    if (relSlot && chartRelations) relSlot.appendChild(chartRelations);
    renderRelationBoard(snapshot);
    syncRelToggleUi();
  }

  panel.addEventListener('click', function (event) {
    var button = event.target && event.target.closest ? event.target.closest('[data-sy-luck],[data-sy-annual],[data-sy-month]') : null;
    if (!button || !panel.contains(button) || !window.BaziApp) return;
    if (button.hasAttribute('data-sy-luck')) window.BaziApp.selectLuck(Number(button.getAttribute('data-sy-luck')));
    else if (button.hasAttribute('data-sy-annual')) window.BaziApp.selectAnnual(Number(button.getAttribute('data-sy-annual')));
    else if (button.hasAttribute('data-sy-month')) window.BaziApp.selectMonth(Number(button.getAttribute('data-sy-month')));
  });

  document.addEventListener('click', function (event) {
    var toggle = event.target && event.target.closest ? event.target.closest('[data-rel-toggle]') : null;
    if (toggle) {
      event.preventDefault();
      setRelBoardOpen(!relBoardOpen, { scroll: !relBoardOpen });
      return;
    }
    var chip = event.target && event.target.closest ? event.target.closest('[data-rel-family]') : null;
    if (!chip) return;
    event.preventDefault();
    var next = chip.getAttribute('data-rel-family') || '';
    relFamilyFilter = relFamilyFilter === next ? '' : next;
    if (!lastSnapshot) return;
    renderRelationBoard(lastSnapshot);
    // 从 04 明细头点击标签时，若合参盘还收着，直接展开并定位到盘面，保证点击有可见反馈。
    if (!relBoardOpen && chip.closest('.sy-relations')) setRelBoardOpen(true, { scroll: true });
  });

  var boardResizeTimer = 0;
  window.addEventListener('resize', function () {
    if (!relBoardOpen || !chartRelations || chartRelations.hidden) return;
    if (boardResizeTimer) clearTimeout(boardResizeTimer);
    boardResizeTimer = setTimeout(function () {
      if (relBoardOpen && chartRelations && !chartRelations.hidden && lastSnapshot) drawRelationLines(lastSnapshot);
    }, 120);
  });

  if (window.BaziApp && typeof window.BaziApp.subscribe === 'function') {
    window.BaziApp.subscribe(render);
  } else {
    panel.hidden = true;
    if (window.console && console.warn) console.warn('[P13] 未找到 BaziApp，岁运细盘暂不显示。');
  }
})();
