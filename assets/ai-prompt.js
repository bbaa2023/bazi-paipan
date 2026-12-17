/* ===== AI 提示词复制（纯前端本地拼词，不调模型、不存盘、不上传） =====
 *
 * 边界（改动前请先读 docs/CHANGELOG_AGENT.md 对应条目）：
 *   1. 站内不调用任何大模型；本模块只把已计算好的命盘结构字段在本地按项目拼成提示词，
 *      由用户自行粘贴到第三方模型；解读结论完全交给外部模型，不添加约束条款。
 *   2. 不保存命盘、不联网发送出生信息；离线可用。
 *   3. 每份提示词均附免责声明：仅作传统规则与结构资料整理，不构成专业建议。
 *
 * 数据来源：window.BaziApp.getTimeline() 提供的同一份已计算快照；十神、
 * 十二长生与神煞均通过 window.BaziEngine 的公开函数现算，不改动排盘引擎。
 */
(function () {
  'use strict';

  var SCENES = [
    {
      key: 'all',
      label: '全项',
      title: '综合解盘',
      intro: '请综合解读整张命盘，从性格心性、事业、财运、婚恋、六亲、子女、健康、学业等角度自由展开。',
      groups: [
        { label: '比劫（比肩 / 劫财）', gods: ['比肩', '劫财'] },
        { label: '食伤（食神 / 伤官）', gods: ['食神', '伤官'] },
        { label: '财星（正财 / 偏财）', gods: ['正财', '偏财'] },
        { label: '官杀（正官 / 七杀）', gods: ['正官', '七杀'] },
        { label: '印星（正印 / 偏印）', gods: ['正印', '偏印'] }
      ],
      palaces: ['year', 'month', 'day', 'time'],
      directions: [
        '整体结构与日主状态：结合日主、月令、季节、五行分布、扶抑与调候参考，说明命局的主要结构特点与可能的性格、处事倾向。',
        '十神与宫位：结合四柱十神、藏干、纳音、十二长生，说明不同人生领域可能呈现的优势、关注点与相处方式。',
        '干支关系：解读原局冲合刑害及所选大运、流年带来的结构变化，区分关系提示与合化是否成立。',
        '岁运节奏：结合所选大运、流年及大运序列，梳理阶段主题、可能的机会与需要留意的方面。',
        '神煞参考：结合命中神煞说明传统象征意义与参考边界。',
        '综合建议：给出贴近日常、可执行的自我观察方向与提醒。'
      ]
    },
    {
      key: 'career',
      label: '事业',
      title: '事业与职场',
      intro: '请围绕事业方向、职场状态与发展节奏，结合命盘结构与岁运信息展开解读。',
      groups: [
        { label: '官杀（正官 / 七杀）', gods: ['正官', '七杀'] },
        { label: '印星（正印 / 偏印）', gods: ['正印', '偏印'] },
        { label: '食伤（食神 / 伤官）', gods: ['食神', '伤官'] },
        { label: '财星（正财 / 偏财）', gods: ['正财', '偏财'] },
        { label: '比劫（比肩 / 劫财）', gods: ['比肩', '劫财'] }
      ],
      palaces: ['month'],
      relationIds: ['natal-month'],
      shenshaKeywords: ['将星', '驿马', '羊刃', '禄神', '天乙', '太极', '华盖', '文昌', '国印', '天德', '月德', '魁罡'],
      directions: [
        '事业方向与工作风格：结合官杀、印星、食伤、财星的分布，以及日主强弱与用忌参考，分析适合的工作方式、管理或协作风格与可能擅长的领域。',
        '职场优势与盲点：结合月柱事业宫、十神组合、藏干与十二长生，说明行动力、专业积累、表达沟通、执行与承压方式，以及容易遇到的瓶颈。',
        '行业与环境倾向：结合五行分布、调候与喜用参考，讨论更适合的行业属性、组织环境、岗位特征或工作节奏（视为传统象征性参考，而非硬性匹配）。',
        '贵人与合作：结合比劫、印星、神煞与命局关系，分析上级、同事、合作伙伴与团队互动中的助力及注意事项。',
        '大运流年节奏：结合所选大运、流年及其十神和与原局的合冲刑害，说明当前阶段及后续大运可能的事业主题、机会与压力期。',
        '现实行动建议：给出职业规划、能力提升、沟通协作与风险管理方面可落地的参考建议。'
      ]
    },
    {
      key: 'wealth',
      label: '财运',
      title: '财运与理财',
      intro: '请围绕求财方式、理财习惯与财务节奏，结合命盘结构与岁运信息展开解读。',
      groups: [
        { label: '财星（正财 / 偏财）', gods: ['正财', '偏财'] },
        { label: '食伤（食神 / 伤官）', gods: ['食神', '伤官'] },
        { label: '比劫（比肩 / 劫财）', gods: ['比肩', '劫财'] },
        { label: '官杀（正官 / 七杀）', gods: ['正官', '七杀'] },
        { label: '印星（正印 / 偏印）', gods: ['正印', '偏印'] }
      ],
      palaces: ['day'],
      shenshaKeywords: ['禄神', '羊刃', '驿马', '将星', '天乙', '金舆', '文昌', '太极', '天财'],
      directions: [
        '财运结构：结合正财、偏财、食伤、比劫、官杀、印星的分布及日主强弱、用忌与调候参考，说明求财方式、资源来源与理财倾向。',
        '收入模式与风险偏好：分析稳定积累、专业技能变现、项目经营、合作分成等不同路径的可能倾向，并提示投机、借贷、担保等风险（不构成投资建议）。',
        '同辈与合作：结合比劫、食伤与命局关系，讨论合伙、分成、人情消费、竞争压力及财务边界。',
        '大运流年节奏：结合所选大运、流年的十神与原局合冲刑害，说明财务机会、支出压力以及适合守成或进取的阶段。',
        '神煞参考：结合命中与财禄相关的神煞，说明传统象征意义与参考边界。',
        '现实理财建议：从预算、储蓄、风险控制、持续学习与信息核实方面给出可执行建议。'
      ]
    },
    {
      key: 'marriage',
      label: '婚恋',
      title: '婚恋与情感',
      intro: '请围绕婚恋观、亲密关系互动与情感节奏，结合命盘结构与岁运信息展开解读。',
      spouseStar: true,
      groups: [
        { label: '比劫（同辈 / 竞争）', gods: ['比肩', '劫财'] },
        { label: '食伤（表达 / 互动）', gods: ['食神', '伤官'] },
        { label: '印星（长辈 / 安全感）', gods: ['正印', '偏印'] },
        { label: '官杀（规则 / 关系压力）', gods: ['正官', '七杀'] },
        { label: '财星（现实 / 情感投入）', gods: ['正财', '偏财'] }
      ],
      palaces: ['day'],
      relationIds: ['natal-day'],
      shenshaKeywords: ['桃花', '红鸾', '天喜', '咸池', '孤辰', '寡宿', '阴差阳错', '日贵', '魁罡'],
      directions: [
        '婚恋观与相处模式：结合日支夫妻宫、日主状态、传统配偶星参考与实际十神分布，分析情感表达、亲密需求、独立性与沟通方式。',
        '伴侣特质与吸引类型：从日支藏干十神、配偶星所在柱位、五行喜忌等传统参考视角，描述可能的相处感受与吸引点（不是对具体人物的画像）。',
        '关系中的课题：结合日柱参与的原局关系及大运流年引动，讨论可能的摩擦点、边界感、信任与沟通方式。',
        '单身 / 恋爱 / 婚姻阶段参考：结合所选大运、流年与夫妻宫、配偶星的关系，梳理关系推进、调整或需要沉淀的时期。',
        '神煞参考：结合桃花、红鸾、天喜、孤辰寡宿等实际命中神煞，说明传统象征与参考边界。',
        '现实关系建议：从尊重差异、有效沟通、情绪管理、共同成长与必要时的现实支持出发给出建议。'
      ]
    },
    {
      key: 'children',
      label: '子女',
      title: '子女与晚辈',
      intro: '请围绕子女缘分、亲子互动与晚辈关系，结合命盘结构与岁运信息展开解读。',
      groups: [
        { label: '子女星传统参考（食伤 / 官杀，两说并列）', gods: ['食神', '伤官', '正官', '七杀'] },
        { label: '印星（长辈 / 保护）', gods: ['正印', '偏印'] },
        { label: '财星（现实资源）', gods: ['正财', '偏财'] },
        { label: '比劫（同辈 / 竞争）', gods: ['比肩', '劫财'] }
      ],
      palaces: ['time'],
      relationIds: ['natal-time'],
      shenshaPillars: ['time'],
      directions: [
        '亲子关系与互动模式：结合时柱子女宫、日主状态与食伤 / 官杀分布，分析对子女或晚辈的态度、沟通方式与相处倾向。',
        '子女缘分与特质参考：从时柱藏干十神、十二长生、神煞等传统视角，说明可能的亲子互动感受与教育关注点（不预测具体子女人数、性别或命运）。',
        '教育沟通课题：结合印星、食伤、财星等分布，讨论规则与自由、鼓励与约束、代际观念差异等常见课题。',
        '大运流年节奏：结合所选大运、流年与时柱 / 子女星的关系，说明与子女、晚辈或创作项目相关阶段可能出现的主题。',
        '神煞参考：结合时柱相关神煞，说明传统象征意义与参考边界。',
        '现实家庭建议：从陪伴、倾听、边界、成长空间与夫妻共同协作角度给出可执行建议。'
      ]
    },
    {
      key: 'relatives',
      label: '六亲',
      title: '六亲与家庭',
      intro: '请围绕原生家庭、六亲互动与家庭角色，结合命盘结构与岁运信息展开解读。',
      groups: [
        { label: '印星（母亲 / 长辈）', gods: ['正印', '偏印'] },
        { label: '财星（父亲 / 家庭资源）', gods: ['正财', '偏财'] },
        { label: '比劫（兄弟姐妹 / 同辈）', gods: ['比肩', '劫财'] },
        { label: '食伤（子女 / 晚辈）', gods: ['食神', '伤官'] },
        { label: '官杀（伴侣 / 权威 / 规则）', gods: ['正官', '七杀'] }
      ],
      palaces: ['year', 'month', 'day', 'time'],
      relationGroup: 'natal-internal',
      directions: [
        '原生家庭与六亲角色：结合年柱祖上宫、月柱父母兄弟宫、日柱自身 / 配偶宫、时柱子女宫，分析家庭背景、成长环境与六亲互动倾向。',
        '与父母长辈的关系：结合印星、财星及年柱、月柱十神与藏干，讨论长辈支持、家庭期待、沟通模式与边界。',
        '同辈与伴侣互动：结合比劫、官杀、日支及相关神煞，分析与兄弟姐妹、同辈朋友、伴侣之间的相处方式与互助 / 竞争倾向。',
        '家庭能量循环：结合五行分布、日主强弱与用忌参考，说明家庭关系中可能反复出现的模式与自身可调整的部分。',
        '大运流年影响：结合所选大运、流年与原局各柱的合冲刑害，梳理家庭关系、居住或角色变化可能出现的阶段主题。',
        '现实关系建议：从界限、表达、责任分担、互相支持与自我成长方面给出建议。'
      ]
    },
    {
      key: 'health',
      label: '健康',
      title: '身心健康与作息',
      intro: '请围绕身心状态、压力反应与生活作息，结合命盘结构与岁运信息展开解读（不作医疗诊断）。',
      showWuxing: true,
      groups: [
        { label: '印星（休养 / 支持）', gods: ['正印', '偏印'] },
        { label: '食伤（宣泄 / 表达）', gods: ['食神', '伤官'] },
        { label: '比劫（体力 / 同辈）', gods: ['比肩', '劫财'] },
        { label: '财星（消耗 / 现实压力）', gods: ['正财', '偏财'] },
        { label: '官杀（压力 / 规则）', gods: ['正官', '七杀'] }
      ],
      palaces: ['day'],
      relationGroup: 'natal-internal',
      shenshaKeywords: ['羊刃', '飞刃', '血刃', '灾煞', '劫煞', '亡神', '天医', '天乙', '天德', '月德'],
      directions: [
        '先天体质与精力倾向：结合五行分布、日主状态、季节与调候参考，从传统养生视角讨论精力高低、寒暖燥湿倾向与作息规律（不作疾病诊断）。',
        '情绪与压力反应：结合十神分布、十二长生与命局关系，分析面对压力、变化与人际冲突时可能出现的情绪模式和恢复方式。',
        '生活习惯与季节养护：结合五行分布、调候参考与喜用元素，给出饮食、运动、睡眠、季节调养等一般性生活参考（不替代医疗建议）。',
        '冲刑关系提示：结合原局及岁运的冲合刑害，提醒在节奏变化、过劳或压力期更需要关注身心平衡。',
        '大运流年阶段：结合所选大运、流年的十神与关系，说明可能精力起伏、压力增加或适合调养的阶段。',
        '现实健康建议：强调规律作息、适量运动、情绪支持与定期体检；如有不适请及时就医，本解读不能用于诊断或治疗。'
      ]
    },
    {
      key: 'study',
      label: '学业',
      title: '学业与进修',
      intro: '请围绕学习方式、考试发挥与进修方向，结合命盘结构与岁运信息展开解读。',
      groups: [
        { label: '印星（学习 / 吸收）', gods: ['正印', '偏印'] },
        { label: '食伤（表达 / 发挥）', gods: ['食神', '伤官'] },
        { label: '官杀（考试 / 规则 / 压力）', gods: ['正官', '七杀'] },
        { label: '比劫（同辈 / 竞争）', gods: ['比肩', '劫财'] },
        { label: '财星（现实目标 / 分心因素）', gods: ['正财', '偏财'] }
      ],
      palaces: ['year', 'month'],
      relationIds: ['natal-year', 'natal-month'],
      shenshaKeywords: ['文昌', '学堂', '词馆', '华盖', '太极', '天乙', '德秀', '魁罡', '国印', '将星'],
      directions: [
        '学习风格与优势：结合印星、食伤、官杀、比劫的分布，以及日主与月令状态，分析记忆、理解、表达、实践与应试方面的可能特点。',
        '学科与专业方向：结合五行分布、调候喜用与十神组合，讨论适合的学科属性、学习方式与技能发展方向（视为象征性参考，不是能力定论）。',
        '考试与压力应对：结合官杀、食伤、十二长生与命局关系，说明面对考试、评价与竞争时可能的发挥模式与压力管理方式。',
        '进修与阶段节奏：结合所选大运、流年及其十神、与原局的关系，梳理适合进修、考试、转专业或技能积累的阶段主题。',
        '神煞与环境参考：结合文昌、学堂、华盖等实际命中神煞，讨论学习环境、导师缘与自主学习的参考方向。',
        '现实学习建议：从目标拆解、复习方法、时间管理、反馈复盘与身心平衡方面给出可执行建议。'
      ]
    }
  ];

  var POS_LABEL = { year: '年柱', month: '月柱', day: '日柱', time: '时柱' };
  var PILLAR_PREFIX = { year: '年', month: '月', day: '日', time: '时' };
  var TEN_GODS = ['比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印'];
  var EL_ORDER = ['木', '火', '土', '金', '水'];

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

  function godOf(dayMaster, stem) {
    var engine = window.BaziEngine || {};
    if (!dayMaster || !stem || typeof engine.tenGodOf !== 'function') return '';
    try { return engine.tenGodOf(dayMaster, stem) || ''; } catch (_) { return ''; }
  }

  function hiddenOfBranch(branch) {
    var engine = window.BaziEngine || {};
    if (!branch) return [];
    try {
      if (typeof engine.branchProfile === 'function') {
        var profile = engine.branchProfile(branch);
        if (profile && Array.isArray(profile.hidden)) {
          return profile.hidden.map(function (item) {
            return typeof item === 'string' ? item : (item && item.gan);
          }).filter(Boolean);
        }
      }
    } catch (_) {}
    return [];
  }

  function tenGodPositions(snap) {
    var chart = snap.chart || {};
    var dm = snap.dayMaster || (chart.meta && chart.meta.dayMaster) || '';
    var map = {};
    TEN_GODS.forEach(function (g) { map[g] = []; });
    ['year', 'month', 'day', 'time'].forEach(function (key) {
      var p = chart.pillars && chart.pillars[key];
      if (!p || !p.ganzhi) return;
      var shortPos = POS_LABEL[key].charAt(0);
      var stem = String(p.ganzhi).charAt(0);
      if (key !== 'day') {
        var sg = p.shiShenGan || godOf(dm, stem);
        if (sg && map[sg] && map[sg].indexOf(shortPos + '干') < 0) map[sg].push(shortPos + '干');
      }
      (Array.isArray(p.hideGan) ? p.hideGan : []).forEach(function (h) {
        var hg = godOf(dm, h);
        var pos = shortPos + '支藏' + h;
        if (hg && map[hg] && map[hg].indexOf(pos) < 0) map[hg].push(pos);
      });
    });
    return map;
  }

  function pillarDetail(key, p, dm) {
    var engine = window.BaziEngine || {};
    var gz = String((p && p.ganzhi) || '');
    if (!gz) return POS_LABEL[key] + '：暂缺';
    var stem = gz.charAt(0);
    var branch = gz.charAt(1);
    var parts = [];
    var stemGod = key === 'day' ? '日主' : (p.shiShenGan || godOf(dm, stem) || '—');
    parts.push('天干' + stem + '（' + stemGod + '）');
    var hidden = Array.isArray(p.hideGan) ? p.hideGan : [];
    if (hidden.length) {
      parts.push('藏干 ' + hidden.map(function (h) {
        var hg = godOf(dm, h);
        return h + (hg ? '→' + hg : '');
      }).join('、'));
    } else {
      parts.push('藏干 —');
    }
    if (p.naYin) parts.push('纳音 ' + p.naYin);
    if (dm && branch && typeof engine.twelveStage === 'function') {
      try {
        var st = engine.twelveStage(dm, branch);
        if (st && st.stage) parts.push('十二长生 ' + st.stage);
      } catch (_) {}
    }
    return POS_LABEL[key] + ' ' + gz + '（' + parts.join('；') + '）';
  }

  function wuxingLine(favorable) {
    var per = favorable && favorable.score && favorable.score.perElement;
    if (!per) return '五行点数：暂缺。';
    var parts = EL_ORDER.map(function (el) { return el + (Number(per[el]) || 0); });
    return '五行点数（引擎扶抑计分）：' + parts.join('、') + '。';
  }

  function wuxingCountLine(chart) {
    var fe = chart && chart.fiveElements && chart.fiveElements.stemsBranchesOnly;
    if (!fe) return '';
    var parts = EL_ORDER.map(function (el) { return el + (Number(fe[el]) || 0); });
    return '五行主气个数（天干地支）：' + parts.join('、') + '。';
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
    var ratioText = (ratio === '' || ratio == null || !Number.isFinite(Number(ratio)))
      ? '' : '，帮扶 ' + support + ' / 克泄耗 ' + drain + '，比值 ' + Number(ratio).toFixed(3);
    return '扶抑参考：' + verdict + ratioText + '。\n用方：' + (fav || '暂无') + '；忌方：' + (unfav || '暂无') + '。';
  }

  function tiaoHouLine(favorable) {
    if (!favorable || !favorable.tiaoHou) return '调候参考：暂缺。';
    var t = favorable.tiaoHou;
    if (!t.applicable) return '调候参考：春秋月无季节级简则，经典调候按日主逐月查表。';
    var agree = favorable.synthesis && favorable.synthesis.agree;
    var agreeText = agree === true ? '扶抑与调候两派同向。'
      : agree === false ? '扶抑与调候两派分歧，并列参考。'
      : '调候与扶抑不涉及明显分歧。';
    return '调候参考：' + (t.ruleCn || '—') + '；' + agreeText;
  }

  function shenshaEntries(chart) {
    var engine = window.BaziEngine || {};
    if (typeof engine.shenshaScan !== 'function' || !chart || !chart.pillars) return [];
    var gz = ['year', 'month', 'day', 'time'].map(function (key) {
      var p = chart.pillars[key]; return p && p.ganzhi ? p.ganzhi : '';
    }).filter(Boolean);
    if (!gz.length) return [];
    var hits = [];
    try { hits = engine.shenshaScan(gz) || []; } catch (_) { return []; }
    var byName = {}, order = [];
    hits.forEach(function (h) {
      var name = h.cn || h.key || '';
      if (!name) return;
      var raw = String(h.where || '');
      // where 可能带查法注记（如“年支（起年支）”），提示词里只保留柱位本身。
      var pieces = raw.split(/[、,，;；\/]/).map(function (part) {
        return part.replace(/（.*$/, '').replace(/\(.*$/, '').trim();
      }).filter(Boolean);
      if (!pieces.length && raw.trim()) pieces.push(raw.replace(/（.*$/, '').trim());
      if (!byName[name]) { byName[name] = { name: name, positions: [] }; order.push(name); }
      pieces.forEach(function (pos) {
        if (byName[name].positions.indexOf(pos) < 0) byName[name].positions.push(pos);
      });
    });
    return order.map(function (name) { return byName[name]; });
  }

  function shenshaText(entries) {
    if (!entries || !entries.length) return '未列出显著神煞';
    return entries.map(function (e) {
      return e.positions.length ? e.name + '（' + e.positions.join('、') + '）' : e.name;
    }).join('、');
  }

  function filterShensha(entries, scene) {
    if (!entries || !entries.length) return [];
    return entries.filter(function (entry) {
      var name = entry.name || '';
      if (scene.shenshaKeywords && scene.shenshaKeywords.some(function (kw) { return name.indexOf(kw) >= 0; })) return true;
      if (scene.shenshaPillars && scene.shenshaPillars.some(function (key) {
        var prefix = PILLAR_PREFIX[key] || '';
        return prefix && entry.positions.some(function (pos) { return pos.indexOf(prefix) === 0; });
      })) return true;
      return false;
    });
  }

  function relationSummary(relations) {
    if (!relations || !relations.counts) return '干支关系概要：暂缺。';
    var c = relations.counts;
    var parts = ['合', '会', '冲', '刑', '害', '破', '伏'].map(function (f) { return f + (c[f] || 0); });
    return '干支关系概要：' + parts.join(' · ') + '。';
  }

  function hitText(h) {
    var text = (h.layer ? h.layer + '·' : '') + (h.type || '');
    if (h.detail) text += '（' + h.detail + '）';
    if (h.element) text += '[' + h.element + ']';
    return text;
  }

  function relationListLines(relations, options) {
    if (!relations || !relations.ready || !Array.isArray(relations.pairGroups)) return [];
    var opts = options || {};
    var ids = opts.ids || null;
    var groupKey = opts.groupKey || null;
    var lines = [];
    relations.pairGroups.forEach(function (group) {
      if (groupKey && group.key !== groupKey) return;
      (group.items || []).forEach(function (pair) {
        if (ids && ids.indexOf(pair.a.id) < 0 && ids.indexOf(pair.b.id) < 0) return;
        var hits = (pair.hits || []).map(hitText).filter(Boolean).join('、');
        if (!hits) return;
        lines.push('· ' + group.label + '：' + pair.a.label + ' ' + pair.a.gz + ' × ' + pair.b.label + ' ' + pair.b.gz + ' → ' + hits);
      });
    });
    if (!ids && !groupKey && Array.isArray(relations.combos)) {
      relations.combos.forEach(function (combo) {
        var members = Array.isArray(combo.members) ? combo.members.join('、') : '';
        var detail = [combo.detail, combo.element].filter(Boolean).join(' · ');
        lines.push('· 组合：' + combo.type + (members ? '（' + members + '）' : '') + (detail ? ' → ' + detail : ''));
      });
    }
    return lines;
  }

  function tzText(tz) {
    if (typeof tz !== 'number' || !Number.isFinite(tz)) return '';
    if (tz === 8) return '北京时间 UTC+8';
    var abs = Math.abs(tz);
    var h = Math.floor(abs);
    var m = Math.round((abs - h) * 60);
    return 'UTC' + (tz < 0 ? '-' : '+') + h + (m ? ':' + pad2(m) : '');
  }

  function luckSummary(luck, dm) {
    if (!luck || !luck.ganzhi) return '未选大运';
    var parts = [luck.isCurrent ? '当前大运' : '所选非当前大运'];
    if (luck.yearLabel) parts.push(luck.yearLabel);
    if (luck.startAgeSui != null) parts.push('虚岁 ' + luck.startAgeSui + '–' + (luck.endAgeSui != null ? luck.endAgeSui : ''));
    var stemGod = (luck.stemTenGod && luck.stemTenGod.god) || godOf(dm, luck.ganzhi.charAt(0));
    var branchGod = (luck.branchTenGod && luck.branchTenGod.god) || godOf(dm, luck.ganzhi.charAt(1));
    if (stemGod || branchGod) parts.push('天干 ' + (stemGod || '—') + ' / 地支 ' + (branchGod || '—'));
    if (Array.isArray(luck.hideGan) && luck.hideGan.length) {
      parts.push('藏干 ' + luck.hideGan.map(function (h) {
        var hg = godOf(dm, h);
        return h + (hg ? '→' + hg : '');
      }).join('、'));
    }
    if (luck.stage) parts.push('十二长生 ' + luck.stage);
    return '第' + luck.index + '步 ' + luck.ganzhi + '（' + parts.join('；') + '）';
  }

  function annualSummary(snap, dm) {
    var annual = snap.annualProfile;
    if (!annual || !annual.ganzhi) return '流年暂缺';
    var year = annual.year || '年份未知';
    var parts = [Number(annual.year) === Number(snap.currentAnnualYear) ? '当前流年' : '所选非当前流年'];
    if (annual.nayin) parts.push('纳音 ' + annual.nayin);
    var stem = annual.stem || annual.ganzhi.charAt(0);
    var branch = annual.branch || annual.ganzhi.charAt(1);
    var stemGod = godOf(dm, stem);
    if (stemGod) parts.push('天干 ' + stemGod);
    var hidden = hiddenOfBranch(branch);
    if (hidden.length) {
      parts.push('藏干 ' + hidden.map(function (h) {
        var hg = godOf(dm, h);
        return h + (hg ? '→' + hg : '');
      }).join('、'));
    }
    return year + ' ' + annual.ganzhi + '（' + parts.join('；') + '）';
  }

  function monthSummary(snap, dm) {
    var item = snap.monthItem;
    if (!item || !item.ganzhi) return '';
    var parts = ['已纳入关系对照'];
    if (item.jie) parts.push(item.jie);
    var stem = item.stem || item.ganzhi.charAt(0);
    var branch = item.branch || item.ganzhi.charAt(1);
    var stemGod = godOf(dm, stem);
    if (stemGod) parts.push('天干 ' + stemGod);
    var hidden = hiddenOfBranch(branch);
    if (hidden.length) {
      parts.push('藏干 ' + hidden.map(function (h) {
        var hg = godOf(dm, h);
        return h + (hg ? '→' + hg : '');
      }).join('、'));
    }
    return '所选流月：' + item.ganzhi + '（' + parts.join('；') + '）';
  }

  function luckSequenceLine(snap) {
    var list = snap.luck && Array.isArray(snap.luck.pillars) ? snap.luck.pillars : [];
    if (!list.length) return '大运序列：暂缺。';
    var parts = list.map(function (p) {
      var gods = [];
      if (p.stemTenGod && p.stemTenGod.god) gods.push('干' + p.stemTenGod.god);
      if (p.branchTenGod && p.branchTenGod.god) gods.push('支' + p.branchTenGod.god);
      var meta = [];
      if (p.yearLabel) meta.push(p.yearLabel);
      if (p.startAgeSui != null) meta.push('虚岁 ' + p.startAgeSui + '–' + (p.endAgeSui != null ? p.endAgeSui : ''));
      var tail = [gods.join('/'), meta.join('，')].filter(Boolean).join('；');
      return '第' + p.index + '步 ' + p.ganzhi + (tail ? '（' + tail + '）' : '') + (p.isCurrent ? '·当前' : '');
    });
    return '大运序列：' + parts.join('；') + '。';
  }

  function spouseStarLine(birth, positions) {
    function list(gods) {
      return gods.map(function (g) {
        var pos = positions[g] || [];
        return g + '（' + (pos.length ? pos.join('、') : '未现') + '）';
      }).join('；');
    }
    if (birth && birth.gender === 1) return '传统配偶星参考（男命以财星为参考）：' + list(['正财', '偏财']) + '。';
    if (birth && birth.gender === 0) return '传统配偶星参考（女命以官杀为参考）：' + list(['正官', '七杀']) + '。';
    return '传统配偶星参考（男命多参考财星，女命多参考官杀；性别未注明，均列出）：' + list(['正财', '偏财', '正官', '七杀']) + '。';
  }

  function buildPrompt(snap, scene) {
    var birth = snap.birth || {};
    var chart = snap.chart || {};
    var favorable = snap.favorable || null;
    var dm = snap.dayMaster || (chart.meta && chart.meta.dayMaster) || '';
    var positions = tenGodPositions(snap);
    var shensha = shenshaEntries(chart);

    var genderCn = birth.gender === 1 ? '男（乾造）' : birth.gender === 0 ? '女（坤造）' : '性别未注明';
    var dateText = birth.year
      ? (birth.year + '-' + pad2(birth.month) + '-' + pad2(birth.day) +
        (birth.hour != null ? ' ' + pad2(birth.hour) + ':' + pad2(birth.minute) : '（时辰未知）'))
      : '出生日期未提供';
    var tzLabel = tzText(birth.tzOffsetHours);
    var dmInfo = favorable && favorable.dayMaster ? favorable.dayMaster : null;
    var dmText = dmInfo
      ? dmInfo.stem + '（' + dmInfo.element + '，' + (dmInfo.polarity === 'yang' ? '阳' : dmInfo.polarity === 'yin' ? '阴' : '—') + '）'
      : (dm ? dm + '（日主详细资料暂缺）' : '日主暂缺');
    var monthBranch = favorable && favorable.monthBranch ? favorable.monthBranch : '—';
    var season = favorable && favorable.season ? favorable.season : '';
    var seasonText = season === 'summer' ? '夏月' : season === 'winter' ? '冬月' : season === 'spring' ? '春月' : season === 'autumn' ? '秋月' : '';
    var zodiacText = snap.birthZodiac && snap.birthZodiac !== '—' ? '，生肖 ' + snap.birthZodiac : '';

    var lines = [];
    lines.push('【命盘资料 · 仅供传统文化参考】');
    lines.push('性别：' + genderCn);
    lines.push('出生：公历 ' + dateText + (tzLabel && birth.year ? '（' + tzLabel + '）' : ''));
    lines.push('日主：' + dmText + '，月令 ' + monthBranch + (seasonText ? '（' + seasonText + '）' : '') + zodiacText);
    lines.push('');

    lines.push('【四柱排盘】');
    ['year', 'month', 'day', 'time'].forEach(function (key) {
      if (key === 'time' && birth.unknownTime) return;
      var p = chart.pillars && chart.pillars[key];
      if (p && p.ganzhi) lines.push(pillarDetail(key, p, dm));
    });
    if (birth.unknownTime) lines.push('（时辰未知：仅以年、月、日三柱参考，不包含时柱与子女宫信息）');
    lines.push('');

    lines.push('【五行与旺衰参考】');
    lines.push(wuxingLine(favorable));
    var countLine = wuxingCountLine(chart);
    if (countLine) lines.push(countLine);
    lines.push(campLine(favorable));
    lines.push(tiaoHouLine(favorable));
    lines.push('');

    lines.push('【十神分布】（年 / 月 / 时干与各柱藏干，以日主为参照）');
    TEN_GODS.forEach(function (g) {
      var pos = positions[g] || [];
      lines.push('· ' + g + '：' + (pos.length ? pos.join('、') : '未现'));
    });
    lines.push('');

    lines.push('【岁运选择】');
    lines.push('所选大运：' + luckSummary(snap.selectedLuck, dm));
    lines.push('所选流年：' + annualSummary(snap, dm));
    var monthLine = monthSummary(snap, dm);
    if (monthLine) lines.push(monthLine);
    lines.push(luckSequenceLine(snap));
    lines.push('');

    lines.push('【神煞】');
    lines.push(shenshaText(shensha) + '。');
    lines.push('');

    lines.push('【干支关系】');
    lines.push(relationSummary(snap.relations));
    relationListLines(snap.relations).forEach(function (line) { lines.push(line); });
    lines.push('');

    lines.push('【本项重点 · ' + scene.title + '】');
    lines.push(scene.intro);
    if (scene.palaces && scene.palaces.length) {
      lines.push('重点宫位：' + scene.palaces.map(function (key) { return POS_LABEL[key]; }).join('、'));
      scene.palaces.forEach(function (key) {
        if (key === 'time' && birth.unknownTime) {
          lines.push('· 时柱：时辰未知，时柱与子女宫信息缺失，仅作三柱参考');
          return;
        }
        var p = chart.pillars && chart.pillars[key];
        lines.push('· ' + (p && p.ganzhi ? pillarDetail(key, p, dm) : POS_LABEL[key] + '：暂缺'));
      });
    }
    if (scene.spouseStar) lines.push('· ' + spouseStarLine(birth, positions));
    if (scene.groups) {
      scene.groups.forEach(function (group) {
        lines.push('· ' + group.label + '：' + group.gods.map(function (g) {
          var pos = positions[g] || [];
          return g + '（' + (pos.length ? pos.join('、') : '未现') + '）';
        }).join('；'));
      });
    }
    if (scene.showWuxing) {
      lines.push('· ' + wuxingLine(favorable));
      var focusCount = wuxingCountLine(chart);
      if (focusCount) lines.push('· ' + focusCount);
      lines.push('· ' + campLine(favorable).replace(/\n/g, ' '));
      lines.push('· ' + tiaoHouLine(favorable));
    }
    if (scene.shenshaKeywords || scene.shenshaPillars) {
      var matched = filterShensha(shensha, scene);
      lines.push('· 相关神煞：' + (matched.length ? shenshaText(matched) : '本项未筛出特定神煞（完整神煞见上）') + '。');
    }
    if (scene.relationIds || scene.relationGroup) {
      var focusOpts = scene.relationIds ? { ids: scene.relationIds } : { groupKey: scene.relationGroup };
      var focusRel = relationListLines(snap.relations, focusOpts);
      if (focusRel.length) {
        lines.push('· 重点关系：');
        focusRel.forEach(function (line) { lines.push('  ' + line); });
      } else {
        lines.push('· 重点关系：' + (snap.relations && snap.relations.ready ? '当前未命中与重点宫位直接相关的已收录关系。' : '干支关系资料暂缺。'));
      }
    }
    lines.push('');

    lines.push('【解读方向】');
    scene.directions.forEach(function (d, i) { lines.push((i + 1) + '. ' + d); });
    lines.push('');
    lines.push('（以上方向供切入参考，可自由发挥，不必受固定格式或条数限制。）');
    lines.push('');

    lines.push('【免责声明】');
    lines.push('本提示词所列命盘信息由传统四柱排盘规则整理，仅供传统文化研究、个人了解与娱乐参考，不构成医疗、投资、法律、心理等专业建议，也不应作为人生决策的唯一依据；现实选择请结合自身情况并咨询相关专业人士。');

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
    mask.setAttribute('aria-label', 'AI 提示词复制');

    var chips = SCENES.map(function (s) {
      return '<button type="button" class="ai-prompt-chip' + (s.key === currentScene ? ' active' : '') + '" data-scene="' + esc(s.key) + '">' + esc(s.label) + '</button>';
    }).join('');

    mask.innerHTML =
      '<div class="ai-prompt-modal">' +
        '<div class="ai-prompt-head"><h3>AI 解读 · 按项目复制提示词</h3><button type="button" class="ai-prompt-close" aria-label="关闭">×</button></div>' +
        '<p class="ai-prompt-tip">本地生成，不调用模型、不上传出生信息；选择项目后复制，粘贴到任意第三方大模型即可。</p>' +
        '<div class="ai-prompt-chips" role="group" aria-label="选择解读项目">' + chips + '</div>' +
        '<pre class="ai-prompt-preview" aria-label="提示词预览"></pre>' +
        '<div class="ai-prompt-actions">' +
          '<button type="button" class="ai-prompt-copy primary">复制提示词</button>' +
          '<span class="ai-prompt-status" aria-live="polite"></span>' +
        '</div>' +
        '<p class="ai-prompt-disclaimer">免责声明：内容由传统四柱规则本地整理，仅供传统文化研究与个人参考，不构成医疗、投资、法律、心理等专业建议。</p>' +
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
        preview.scrollTop = 0;
        status.textContent = '';
        return;
      }
      var copyBtn = e.target.closest('.ai-prompt-copy');
      if (copyBtn) {
        copyText(preview.textContent, function () {
          status.textContent = '已复制，可粘贴到第三方大模型对话框。';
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
    btn.textContent = 'AI 解读';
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
