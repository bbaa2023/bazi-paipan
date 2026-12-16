/* ===== AI 指令复制（纯前端本地拼词，不调模型、不存盘、不上传） =====
 *
 * 边界（改动前请先读 docs/CHANGELOG_AGENT.md 对应条目）：
 *   1. 站内不调用任何大模型；本模块只把已计算好的命盘结构字段在本地拼成一段提示词，
 *      由用户自行粘贴到第三方模型；解读结论完全交给外部模型。
 *   2. 不保存命盘、不联网发送出生信息；离线可用。
 *   3. 文案只作传统规则与结构资料整理，不下吉凶、富贵高低或人生决策断言。
 *   4. 站尾私域引导语为预留占位，本期不放实际微信 / AI 产品入口链接。
 *
 * 数据来源：window.BaziApp.getTimeline() 提供的同一份已计算快照；神煞由引擎
 * shenshaScan 现算一次，不改动排盘引擎。
 */
(function () {
  'use strict';

  var SCENES = [
    { key: 'all',       label: '全项',   ask: '综合梳理四柱结构与心性、处事倾向。' },
    { key: 'career',    label: '事业',   ask: '从事业与职场处事方向作结构化梳理。' },
    { key: 'wealth',    label: '财运',   ask: '从求财节奏与理财倾向作结构化参考。' },
    { key: 'marriage',  label: '婚恋',   ask: '从婚恋与人际相处倾向作结构化参考。' },
    { key: 'children',  label: '子女',   ask: '从子女与晚辈相处关系作结构化参考。' },
    { key: 'relatives', label: '六亲',   ask: '从六亲与家庭关系作结构化参考。' },
    { key: 'health',    label: '健康',   ask: '从身心健康与作息倾向作结构化参考（不做医疗判断）。' },
    { key: 'study',     label: '学业',   ask: '从学业与进修方向作结构化参考。' }
  ];

  var POS_LABEL = { year: '年柱', month: '月柱', day: '日柱', time: '时柱' };
  var EL_NAME = { '木': '木', '火': '火', '土': '土', '金': '金', '水': '水' };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pad2(n) { return String(n == null ? '' : n).padStart(2, '0'); }

  function snapshot() {
    try { return (window.BaziApp && typeof window.BaziApp.getTimeline === 'function') ? window.BaziApp.getTimeline() : null; }
    catch (_) { return null; }
  }

  function pillarRows(chart) {
    var out = [];
    if (!chart || !chart.pillars) return out;
    ['year', 'month', 'day', 'time'].forEach(function (key) {
      var p = chart.pillars[key];
      if (!p || !p.ganzhi) return;
      var god = p.shiShenGan || (key === 'day' ? '日主' : '—');
      var hidden = Array.isArray(p.hideGan) ? p.hideGan.join('、') : '—';
      var nayin = p.naYin || '—';
      out.push(POS_LABEL[key] + ' ' + p.ganzhi + '（' + god + ' · 藏' + hidden + ' · ' + nayin + '）');
    });
    return out;
  }

  function wuxingLine(favorable) {
    var per = favorable && favorable.score && favorable.score.perElement;
    if (!per) return '五行点数：暂缺。';
    var order = ['木', '火', '土', '金', '水'];
    var parts = order.map(function (el) { return EL_NAME[el] + (Number(per[el]) || 0); });
    return '五行点数：' + parts.join('、') + '。';
  }

  function campLine(favorable) {
    if (!favorable || !favorable.fuYang) return '扶抑参考：暂缺。';
    function names(arr) { return (arr || []).map(function (x) { return x.element + '（' + x.groupCn + '）'; }).join('、'); }
    var fav = names(favorable.fuYang.favorable);
    var unfav = names(favorable.fuYang.unfavorable);
    var verdict = favorable.score && favorable.score.verdictCn || '待判断';
    var support = favorable.score ? favorable.score.support : '';
    var drain = favorable.score ? favorable.score.drain : '';
    var ratio = favorable.score ? favorable.score.ratio : '';
    var ratioText = ratio === '' ? '' : '，帮扶 ' + support + ' / 克泄耗 ' + drain + '，比值 ' + Number(ratio).toFixed(3);
    return '扶抑参考：' + verdict + ratioText + '。\n用方：' + (fav || '暂无') + '；忌方：' + (unfav || '暂无') + '。';
  }

  function tiaoHouLine(favorable) {
    if (!favorable || !favorable.tiaoHou) return '调候参考：暂缺。';
    var t = favorable.tiaoHou;
    if (!t.applicable) return '调候参考：春秋月无季节级简则，经典调候按日主逐月查表。';
    var agree = favorable.synthesis && favorable.synthesis.agree;
    var agreeText = agree === true ? '扶抑与调候两派同向。'
      : agree === false ? '扶抑与调候两派分歧，并列参考，不替用户取舍。'
      : '调候与扶抑不涉及明显分歧。';
    return '调候参考：' + (t.ruleCn || '—') + '；' + agreeText;
  }

  function shenshaList(chart) {
    var engine = window.BaziEngine || {};
    if (typeof engine.shenshaScan !== 'function' || !chart || !chart.pillars) return [];
    var gz = ['year', 'month', 'day', 'time'].map(function (key) {
      var p = chart.pillars[key]; return p && p.ganzhi ? p.ganzhi : '';
    });
    var hits = [];
    try { hits = engine.shenshaScan(gz) || []; } catch (_) { return []; }
    var seen = {}, out = [];
    hits.forEach(function (h) {
      var name = h.cn || h.key || '';
      if (name && !seen[name]) { seen[name] = 1; out.push(name); }
    });
    return out;
  }

  function relationSummary(relations) {
    if (!relations || !relations.counts) return '干支关系概要：暂缺。';
    var c = relations.counts;
    var parts = ['合', '会', '冲', '刑', '害', '破'].map(function (f) { return f + (c[f] || 0); });
    return '干支关系概要：' + parts.join(' · ') + '。';
  }

  function buildPrompt(snap, scene) {
    var birth = snap.birth || {};
    var chart = snap.chart || {};
    var favorable = snap.favorable || null;
    var genderCn = birth.gender === 1 ? '男（乾造）' : birth.gender === 0 ? '女（坤造）' : '性别未注明';
    var dateText = birth.year ? (birth.year + '-' + pad2(birth.month) + '-' + pad2(birth.day) + (birth.hour != null ? ' ' + pad2(birth.hour) + ':' + pad2(birth.minute) : '')) : '出生日期未提供';
    var dm = favorable && favorable.dayMaster ? favorable.dayMaster : null;
    var dmText = dm ? dm.stem + '（' + dm.element + '，' + (dm.polarity === 'yang' ? '阳' : dm.polarity === 'yin' ? '阴' : '—') + '）' : '日主暂缺';
    var monthBranch = favorable && favorable.monthBranch ? favorable.monthBranch : '—';
    var season = favorable && favorable.season ? favorable.season : '';
    var seasonText = season === 'summer' ? '夏月' : season === 'winter' ? '冬月' : season === 'spring' ? '春月' : season === 'autumn' ? '秋月' : '';

    var pillars = pillarRows(chart).join('\n');
    var wuxing = wuxingLine(favorable);
    var camp = campLine(favorable);
    var tiao = tiaoHouLine(favorable);

    var luck = snap.selectedLuck || null;
    var annual = snap.annualProfile || null;
    var luckText = luck && luck.ganzhi ? ('第' + luck.index + '步 ' + luck.ganzhi) : '未选大运';
    var annualText = annual && annual.ganzhi ? (annual.year + ' ' + annual.ganzhi) : '流年暂缺';

    var shensha = shenshaList(chart);
    var shenshaText = shensha.length ? shensha.join('、') : '未列出显著神煞';
    var relText = relationSummary(snap.relations);

    var ask = scene.ask;

    var lines = [];
    lines.push('【命盘资料 · 仅供传统规则参考】');
    lines.push('性别：' + genderCn);
    lines.push('出生：公历 ' + dateText + '（北京时间）');
    lines.push('日主：' + dmText + '，月令 ' + monthBranch + (seasonText ? '（' + seasonText + '）' : ''));
    lines.push('');
    lines.push('四柱：');
    lines.push(pillars || '四柱暂缺');
    lines.push('');
    lines.push(wuxing);
    lines.push(camp);
    lines.push(tiao);
    lines.push('当前大运：' + luckText + '；当前流年：' + annualText + '。');
    lines.push('神煞：' + shenshaText + '。');
    lines.push(relText);
    lines.push('');
    lines.push('【本次诉求】（场景：' + scene.label + '）' + ask);
    lines.push('');
    lines.push('【约束】');
    lines.push('1. 仅依据上述传统规则整理，不补充命主未提供的信息；');
    lines.push('2. 区分「结构倾向」与「现实选择」，不把五行倾向等同于人生定论；');
    lines.push('3. 内容仅供文化研究与个人参考，不构成医疗、投资、法律等专业建议。');
    lines.push('');
    lines.push('（后续可在此接入专属联系方式 / AI 解读入口，本期暂不提供。）');

    return lines.join('\n');
  }

  /* ---------- 弹窗 ---------- */
  var mask = null;
  var currentScene = SCENES[0].key;

  function sceneByKey(key) {
    for (var i = 0; i < SCENES.length; i++) if (SCENES[i].key === key) return SCENES[i];
    return SCENES[0];
  }

  function renderPreview(box) {
    var snap = snapshot();
    if (!snap || !snap.ready) { box.textContent = '当前没有可复制的命盘资料，请先完成排盘。'; return; }
    box.textContent = buildPrompt(snap, sceneByKey(currentScene));
  }

  function copyText(text, done, fail) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done, fail); });
    } else {
      fallbackCopy(text, done, fail);
    }
  }
  function fallbackCopy(text, done, fail) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    document.body.removeChild(ta);
    if (ok) done(); else fail();
  }

  function openModal() {
    var snap = snapshot();
    if (!snap || !snap.ready) { flashButton('请先排盘'); return; }
    if (mask) { closeModal(); }

    mask = document.createElement('div');
    mask.className = 'ai-prompt-mask';
    mask.setAttribute('role', 'dialog');
    mask.setAttribute('aria-modal', 'true');
    mask.setAttribute('aria-label', 'AI 指令复制');

    var chips = SCENES.map(function (s) {
      return '<button type="button" class="ai-prompt-chip' + (s.key === currentScene ? ' active' : '') + '" data-scene="' + esc(s.key) + '">' + esc(s.label) + '</button>';
    }).join('');

    mask.innerHTML =
      '<div class="ai-prompt-modal">' +
        '<div class="ai-prompt-head"><h3>AI 指令 · 复制命盘结构资料</h3><button type="button" class="ai-prompt-close" aria-label="关闭">×</button></div>' +
        '<p class="ai-prompt-tip">本地拼词，不调用模型、不上传出生信息；粘贴到第三方模型后再解读。</p>' +
        '<div class="ai-prompt-chips" role="group" aria-label="选择场景">' + chips + '</div>' +
        '<pre class="ai-prompt-preview" aria-label="提示词预览"></pre>' +
        '<div class="ai-prompt-actions">' +
          '<button type="button" class="ai-prompt-copy primary">复制提示词</button>' +
          '<span class="ai-prompt-status" aria-live="polite"></span>' +
        '</div>' +
        '<p class="ai-prompt-disclaimer">仅作传统规则与结构资料整理，不单独下吉凶、富贵高低或人生决策断言。</p>' +
      '</div>';

    document.body.appendChild(mask);

    var preview = mask.querySelector('.ai-prompt-preview');
    var status = mask.querySelector('.ai-prompt-status');
    renderPreview(preview);

    mask.addEventListener('click', function (e) {
      if (e.target === mask) { closeModal(); return; }
      var closeBtn = e.target.closest('.ai-prompt-close');
      if (closeBtn) { closeModal(); return; }
      var chip = e.target.closest('.ai-prompt-chip');
      if (chip) {
        currentScene = chip.dataset.scene;
        mask.querySelectorAll('.ai-prompt-chip').forEach(function (b) { b.classList.toggle('active', b.dataset.scene === currentScene); });
        renderPreview(preview);
        return;
      }
      var copyBtn = e.target.closest('.ai-prompt-copy');
      if (copyBtn) {
        copyText(preview.textContent, function () {
          status.textContent = '已复制，可粘贴到模型对话框。';
        }, function () {
          status.textContent = '复制失败，请长按预览文字手动复制。';
        });
      }
    });
    document.addEventListener('keydown', onKey);
  }

  function onKey(e) { if (e.key === 'Escape') closeModal(); }

  function closeModal() {
    if (mask && mask.parentNode) mask.parentNode.removeChild(mask);
    mask = null;
    document.removeEventListener('keydown', onKey);
  }

  function flashButton(msg) {
    var btn = document.querySelector('.ai-prompt-btn');
    if (!btn) return;
    var old = btn.textContent;
    btn.textContent = msg;
    setTimeout(function () { btn.textContent = old; }, 1600);
  }

  /* ---------- 入口按钮挂载 ---------- */
  function mountButton() {
    var host = document.querySelector('.result-actions');
    if (!host || host.querySelector('.ai-prompt-btn')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ai-prompt-btn';
    btn.textContent = 'AI 指令';
    btn.addEventListener('click', openModal);
    host.appendChild(btn);
  }

  function boot() {
    if (window.BaziApp && typeof window.BaziApp.subscribe === 'function') {
      window.BaziApp.subscribe(function () { mountButton(); });
    }
    mountButton();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
