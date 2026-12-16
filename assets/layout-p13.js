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
  function graphChar(char, map) {
    return '<span class="sy-graph-char' + elementClass(char, map) + '">' + esc(char) + '</span>';
  }
  function graphInner(side) {
    return (side.innerRel || []).map(function (r) {
      return '<span class="sy-rel-hit sy-rel-inner">' + esc(r.type + ' · ' + r.detail) + '</span>';
    }).join('');
  }
  function graphCol(side, dayMaster, kind) {
    var stem = side.gz.charAt(0), branch = side.gz.charAt(1);
    if (kind === 'stem') {
      var god = stemGod(dayMaster, stem);
      return '<div class="sy-graph-col">' +
        '<div class="sy-graph-label">' + esc(side.layer + ' · ' + side.label) + '</div>' +
        '<div class="sy-graph-node">' + graphChar(stem, GAN_ELEM) +
        (god ? '<span class="sy-graph-god">' + esc(god) + '</span>' : '') + '</div>' +
        '</div>';
    }
    return '<div class="sy-graph-col"><div class="sy-graph-node sy-graph-branch">' + graphChar(branch, ZHI_ELEM) + '</div></div>';
  }
  function graphMid(hits) {
    if (!hits.length) return '<div class="sy-graph-mid"></div>';
    return '<div class="sy-graph-mid"><span class="sy-graph-line"></span><span class="sy-graph-badges">' + hits.map(relChip).join('') + '</span><span class="sy-graph-line"></span></div>';
  }
  // 方案一：四节点连线（天干/地支各一圆牌），金线连接；整柱关系（反吟/伏吟）单列一行。
  function nodeGraph(pair, dayMaster) {
    var stemHits = pair.hits.filter(function (h) { return h.layer === '天干'; });
    var branchHits = pair.hits.filter(function (h) { return h.layer === '地支'; });
    var pillarHits = pair.hits.filter(function (h) { return h.layer === '整柱'; });
    var pillarBadges = pillarHits.map(relChip).join('');
    return '<div class="sy-graph">' +
      '<div class="sy-graph-row">' + graphCol(pair.a, dayMaster, 'stem') + graphMid(stemHits) + graphCol(pair.b, dayMaster, 'stem') + '</div>' +
      '<div class="sy-graph-row">' + graphCol(pair.a, dayMaster, 'branch') + graphMid(branchHits) + graphCol(pair.b, dayMaster, 'branch') + '</div>' +
      (graphInner(pair.a) || graphInner(pair.b) ? '<div class="sy-graph-inner">' + graphInner(pair.a) + graphInner(pair.b) + '</div>' : '') +
      (pillarBadges ? '<div class="sy-graph-pillar">' + pillarBadges + '</div>' : '') +
      '</div>';
  }
  function pairCard(pair) {
    return '<div class="sy-rel-pair">' +
      '<div class="sy-rel-pair-head">' +
      '<span class="sy-rel-side">' + esc(pair.a.layer + ' · ' + pair.a.label) + '</span>' +
      '<b class="sy-rel-gz">' + gzText(pair.a.gz) + '</b>' +
      '<span class="sy-rel-x" aria-hidden="true">×</span>' +
      '<span class="sy-rel-side">' + esc(pair.b.layer + ' · ' + pair.b.label) + '</span>' +
      '<b class="sy-rel-gz">' + gzText(pair.b.gz) + '</b>' +
      '</div>' +
      '<div class="sy-rel-hits">' + pair.hits.map(relChip).join('') + '</div>' +
      '</div>';
  }
  function renderRelations(snapshot) {
    var data = snapshot && snapshot.relations;
    if (!data || !data.ready) return '';
    var counts = data.counts || {};
    var summary = ['合', '会', '冲', '刑', '害', '破', '伏'].map(function (family) {
      var n = counts[family] || 0;
      return '<span class="sy-rel-count sy-rel-count-' + relClass(family) + (n ? '' : ' is-zero') + '"><b>' + family + '</b> ' + n + '</span>';
    }).join('');
    var dayMaster = snapshot.dayMaster || '';
    var groups = (data.pairGroups || []).map(function (group) {
      var items = group.items.map(function (pair) {
        return '<div class="sy-rel-item">' +
          nodeGraph(pair, dayMaster) +
          '<details class="sy-rel-strip"><summary>整柱干支条 <small>' + esc(pair.a.gz + ' × ' + pair.b.gz) + '</small></summary>' + pairCard(pair) + '</details>' +
          '</div>';
      }).join('');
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
      '<div class="sy-rel-head"><div class="sy-rel-title"><span class="sy-kicker">03 / 作用关系</span><h4>刑 · 冲 · 合 · 害 · 破 联动</h4></div>' +
      '<div class="sy-rel-summary">' + summary + '<span class="sy-rel-count"><b>共</b> ' + (data.total || 0) + ' 项</span></div></div>' +
      '<p class="sy-rel-hint">按引擎收录的天干、地支规则，列出本命四柱与所选大运、流年、流月之间的合、会、冲、刑、害、破与半合。合化是否成立须结合月令与全局旺衰，此处只作结构对照，不判断吉凶；六破与六合在寅亥、巳申两组可能并列出现，本站分别列出。' + monthNote + '</p>' +
      empty + groups + combos +
      '</section>';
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
      return;
    }
    var tracks = snapshot.tracks || { luck: [], annual: [], month: [] };
    body.innerHTML =
      '<div class="sy-head">' +
      '<div class="sy-title"><span class="sy-kicker">02 / 岁运流转</span><h3>大运 · 流年 · 流月</h3></div>' +
      '<p class="sy-hint">细盘默认只到大运、流年；流月在下方轨道中完整列出，点选某一节月才加入细盘与关系对照，再点一次即退出。</p>' +
      '</div>' +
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
  }

  panel.addEventListener('click', function (event) {
    var button = event.target && event.target.closest ? event.target.closest('[data-sy-luck],[data-sy-annual],[data-sy-month]') : null;
    if (!button || !panel.contains(button) || !window.BaziApp) return;
    if (button.hasAttribute('data-sy-luck')) window.BaziApp.selectLuck(Number(button.getAttribute('data-sy-luck')));
    else if (button.hasAttribute('data-sy-annual')) window.BaziApp.selectAnnual(Number(button.getAttribute('data-sy-annual')));
    else if (button.hasAttribute('data-sy-month')) window.BaziApp.selectMonth(Number(button.getAttribute('data-sy-month')));
  });

  if (window.BaziApp && typeof window.BaziApp.subscribe === 'function') {
    window.BaziApp.subscribe(render);
  } else {
    panel.hidden = true;
    if (window.console && console.warn) console.warn('[P13] 未找到 BaziApp，岁运细盘暂不显示。');
  }
})();
