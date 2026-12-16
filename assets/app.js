(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const form = $('#birth-form');
  const errorBox = $('#error');
  const results = $('#results');
  const pillarsBox = $('#pillars');
  const content = $('#tab-content');
  let lastBirth = null, lastChart = null, lastLuck = null, lastFavorable = null, activeTab = 'overview';
  // P2 时间轴选择状态：默认在排盘完成后定位到当前大运、当前流年与第一步流月。
  // 大运 / 流年 / 流月共用同一份状态，所有视图（细盘、标签页、关系）只从这里读取。
  let selectedLuckIndex = null, selectedAnnualYear = null, selectedMonthOrdinal = 1;
  // 流月默认不进入原盘对比（对照问真八字口径）：细盘默认只有大运、流年两列岁运；
  // 流月在下方「流月」轨道中始终完整列出，只有用户主动点选某一节月后，才把流月列加入细盘与关系对照。
  // 切换大运 / 流年 / 重新排盘都会自动退回未纳入状态，避免旧年份的节月继续参与对比。
  let monthIncluded = false;
  const elementFor = {'甲':'木','乙':'木','寅':'木','卯':'木','丙':'火','丁':'火','巳':'火','午':'火','戊':'土','己':'土','辰':'土','戌':'土','丑':'土','未':'土','庚':'金','辛':'金','申':'金','酉':'金','壬':'水','癸':'水','子':'水','亥':'水'};
  const elementClass = (text) => 'el-' + (elementFor[text] || '土');
  const safe = (s) => String(s ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // 干支逐字着色：天干、地支各自按五行上色。
  const gzHtml = (value) => String(value == null ? '' : value).split('').map(ch => {
    const element = elementFor[ch];
    return element ? '<span class="gz-el-' + element + '">' + safe(ch) + '</span>' : safe(ch);
  }).join('');
  // 简单吉凶归向：按《渊海子平》合冲刑害的基础规则，只给三档倾向，不作具体应事断语。
  // 合（天干五合、六合）主和顺为“吉顺”；半三合力弱为“偏吉”；冲、害、刑主不和为“多阻”；自刑偏内耗为“自阻”。
  const relationOmen=(x)=>{
    const type=String(x&&x.type||'');
    const omenMap={
      '天干五合':['good','吉顺'],
      '天干相冲':['bad','多阻'],
      '六合':['good','吉顺'],
      '六冲':['bad','多阻'],
      '六害':['bad','多阻'],
      '相刑':['bad','多阻'],
      '自刑':['flat','自阻'],
      '六破':['bad','多阻'],
      '半三合':['flat','偏吉']
    };
    const hit=omenMap[type];
    if(!hit) return {tone:'flat',label:'—'};
    return {tone:hit[0],label:hit[1]};
  };
  function getBeijingNow() {
    try {
      const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
      const values=Object.fromEntries(parts.filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
      const result={year:values.year,month:values.month,day:values.day,hour:values.hour,minute:values.minute};
      return Object.values(result).every(Number.isFinite)?result:null;
    } catch (_) { return null; }
  }
  function getCurrentAnnualInfo() {
    const engine=window.BaziEngine||{};
    const now=getBeijingNow();
    if(!now) return {year:null,profile:null,now:null,error:'无法取得北京时间'};
    if(typeof engine.lichunOf!=='function'||typeof engine.yearProfile!=='function') return {year:null,profile:null,now,error:'当前流年资料暂不可用'};
    try{
      const lichun=engine.lichunOf(now.year);
      if(!lichun) throw new Error('缺少当前年份立春资料');
      const before=now.month<lichun.month||
        (now.month===lichun.month&&now.day<lichun.day)||
        (now.month===lichun.month&&now.day===lichun.day&&now.hour<lichun.hour)||
        (now.month===lichun.month&&now.day===lichun.day&&now.hour===lichun.hour&&now.minute<lichun.minute);
      const year=now.year-(before?1:0);
      if(typeof engine.zodiacIndexFromDateTime==='function'&&Array.isArray(engine.BRANCHES)){
        const bi=engine.zodiacIndexFromDateTime(now.year,now.month,now.day,now.hour,now.minute);
        const expected=typeof engine.yearGanzhi==='function'?engine.yearGanzhi(year).charAt(1):'';
        if(bi==null||!expected||engine.BRANCHES[bi]!==expected) throw new Error('当前流年资料校验未通过');
      }
      const profile=engine.yearProfile(year);
      if(!profile||!profile.ganzhi) throw new Error('当前流年资料暂不可用');
      return {year,profile,now,error:''};
    }catch(e){return {year:null,profile:null,now,error:e&&e.message?e.message:'当前流年不可用'};}
  }
  function getSelectedLuckPillar() {
    const items=Array.isArray(lastLuck?.pillars)?lastLuck.pillars:[];
    if(!items.length) return null;
    const found=items.find(p=>Number(p.index)===Number(selectedLuckIndex));
    return found||null;
  }
  function renderTimelineSelectors(options) {
    const engine=window.BaziEngine||{};
    const items=Array.isArray(lastLuck?.pillars)?lastLuck.pillars:[];
    const luckSelect=options.luck?'<label class="timeline-select-label">参与关系的大运<select data-select-luck><option value="">不指定大运</option>'+items.map(p=>'<option value="'+safe(p.index)+'" '+(Number(p.index)===Number(selectedLuckIndex)?'selected':'')+'>第'+safe(p.index)+'步 · '+safe(p.ganzhi)+'（'+safe(p.yearLabel||'年份未知')+'）</option>').join('')+'</select></label>':'';
    const annualYears=Array.isArray(options.annualYears)?options.annualYears:[];
    const annualSelect=options.annual&&annualYears.length?'<label class="timeline-select-label">参与关系的流年<select data-select-annual>'+annualYears.map(y=>{
      let profile=null;try{profile=engine.yearProfile(y);}catch(_){}
      return '<option value="'+safe(y)+'" '+(Number(y)===Number(selectedAnnualYear)?'selected':'')+'>'+safe(y)+' · '+safe(profile?.ganzhi||'干支资料不可用')+'</option>';
    }).join('')+'</select></label>':'';
    const months=Array.isArray(options.months)?options.months:[];
    const monthSelect=options.month&&months.length?'<label class="timeline-select-label">参与关系的流月<select data-select-month><option value="" '+(monthIncluded?'':'selected')+'>不参与对比</option>'+months.map(item=>'<option value="'+safe(item.ordinal)+'" '+(monthIncluded&&Number(item.ordinal)===Number(selectedMonthOrdinal)?'selected':'')+'>第'+safe(item.ordinal)+'节月 · '+safe(item.ganzhi||'—')+'（'+safe(item.jie||'节令未知')+'）</option>').join('')+'</select></label>':'';
    return '<div class="timeline-controls">'+luckSelect+annualSelect+monthSelect+'</div>';
  }
  // ---- 岁运时间轴：唯一的读取与选择入口 ----
  // 大运 / 流年 / 流月的选择状态只在 app.js 内维护；外部脚本通过 window.BaziApp 读取，
  // 避免 layout-p13 / layout-p14 等装饰脚本各自读表单、重算命盘造成前后不一致。
  function getSelectedAnnualProfile() {
    const engine=window.BaziEngine||{};
    const year=selectedAnnualYear==null||selectedAnnualYear===''?NaN:Number(selectedAnnualYear);
    if(!Number.isInteger(year)||typeof engine.yearProfile!=='function') return null;
    try {
      const profile=engine.yearProfile(year);
      return profile&&profile.ganzhi?profile:null;
    } catch (_) { return null; }
  }
  function getSelectedMonthItem() {
    const profile=getSelectedAnnualProfile();
    const months=profile&&Array.isArray(profile.months)?profile.months:[];
    return months.find(item=>Number(item.ordinal)===Number(selectedMonthOrdinal))||null;
  }
  // 参与对比的流月：默认关闭。所有“是否出现流月”的视图都必须读这里，
  // 不要直接调用 getSelectedMonthItem()，否则流月又会默认回到原盘。
  function getActiveMonthItem() {
    return monthIncluded?getSelectedMonthItem():null;
  }
  // ---- 岁运细盘的作用关系（刑冲合害破与合局参考）----
  // 只整理引擎 stemRelation / branchRelations / BRANCH_BREAK / BRANCH_TRINE / BRANCH_MEETING / PUNISH_GROUPS
  // 已收录的结构关系；不判断合化是否成立、不比较力量、不转成吉凶结论。
  const relationFamily=(type)=>({
    '天干五合':'合','六合':'合','半三合':'合','拱合':'合','三合':'合',
    '三会':'会',
    '天干相冲':'冲','六冲':'冲',
    '六害':'害',
    '相刑':'刑','自刑':'刑','三刑':'刑',
    '六破':'破',
    '伏吟':'伏'
  }[type]||'');
  function relationStage(a,b) {
    const an=a.id.indexOf('natal-')===0,bn=b.id.indexOf('natal-')===0;
    const la=a.id==='luck-selected',lb=b.id==='luck-selected';
    const aa=a.id==='annual-selected',ab=b.id==='annual-selected';
    const ma=a.id==='month-selected',mb=b.id==='month-selected';
    if(an&&bn) return {key:'natal-internal',label:'原局四柱',order:0};
    if((an&&lb)||(bn&&la))return {key:'natal-luck',label:'本命 × 大运',order:1};
    if((an&&ab)||(bn&&aa))return {key:'natal-annual',label:'本命 × 流年',order:2};
    if((la&&ab)||(lb&&aa))return {key:'luck-annual',label:'大运 × 流年',order:3};
    if((an&&mb)||(bn&&ma))return {key:'natal-month',label:'本命 × 流月',order:4};
    if((la&&mb)||(lb&&ma))return {key:'luck-month',label:'大运 × 流月',order:5};
    if((aa&&mb)||(ab&&ma))return {key:'annual-month',label:'流年 × 流月',order:6};
    return null;
  }
  function buildTimelineRelations() {
    const empty={ready:false,pairGroups:[],combos:[],counts:{合:0,会:0,冲:0,刑:0,害:0,破:0,伏:0},total:0,hasMonth:false};
    const engine=window.BaziEngine||{};
    const ready=!!(lastChart&&lastChart.pillars&&!results.hidden);
    if(!ready||typeof engine.stemRelation!=='function'||typeof engine.branchRelations!=='function') return empty;
    const participants=[];
    [['year','年柱'],['month','月柱'],['day','日柱'],['time','时柱']]
      .filter(([key])=>key!=='time'||!(lastBirth&&lastBirth.unknownTime))
      .forEach(([key,label])=>{
        const pillar=lastChart.pillars&&lastChart.pillars[key];
        if(pillar&&pillar.ganzhi&&pillar.ganzhi.length>=2) participants.push({id:'natal-'+key,layer:'本命',label,gz:pillar.ganzhi,key,isNatal:true});
      });
    const luck=getSelectedLuckPillar();
    if(luck&&luck.ganzhi&&luck.ganzhi.length>=2) participants.push({id:'luck-selected',layer:'大运',label:'第'+luck.index+'步大运',gz:luck.ganzhi,index:luck.index});
    const annual=getSelectedAnnualProfile();
    if(annual&&annual.ganzhi&&annual.ganzhi.length>=2) participants.push({id:'annual-selected',layer:'流年',label:String(annual.year||selectedAnnualYear||'')+'年',gz:annual.ganzhi,year:annual.year||selectedAnnualYear});
    const month=getActiveMonthItem();
    if(month&&month.ganzhi&&month.ganzhi.length>=2) participants.push({id:'month-selected',layer:'流月',label:'第'+month.ordinal+'节月',gz:month.ganzhi,ordinal:month.ordinal});
    if(participants.length<2) return empty;
    // 单柱内部干支关系：盖头＝干克支，截脚＝支克干；只标注根由，不据此断吉凶。
    const WUXING_KE = {'木':'土','土':'水','水':'火','火':'金','金':'木'};
    participants.forEach(p=>{
      const g=p.gz.charAt(0), b=p.gz.charAt(1), ge=elementFor[g], be=elementFor[b];
      p.innerRel=[];
      if(WUXING_KE[ge]===be) p.innerRel.push({type:'盖头',detail:'干克支',family:'盖'});
      if(WUXING_KE[be]===ge) p.innerRel.push({type:'截脚',detail:'支克干',family:'截'});
    });
    const branchSet=[...new Set(participants.map(p=>p.gz.charAt(1)))];
    // 三支齐备的组合：同一组三合不再逐对重复标半三合。
    const fullTrines=(Array.isArray(engine.BRANCH_TRINE)?engine.BRANCH_TRINE:[])
      .filter(g=>Array.isArray(g.branches)&&g.branches.length===3&&g.branches.every(branch=>branchSet.includes(branch)));
    const combos=[];
    fullTrines.forEach(g=>combos.push({type:'三合',detail:'三支齐备',element:g.element||'',members:g.branches.slice(),family:'合'}));
    (Array.isArray(engine.BRANCH_MEETING)?engine.BRANCH_MEETING:[]).forEach(g=>{
      if(!Array.isArray(g.branches)||g.branches.length!==3) return;
      if(g.branches.every(branch=>branchSet.includes(branch))) combos.push({type:'三会',detail:(g.dirCn?g.dirCn+' · ':'')+'三支齐备',element:g.element||'',members:g.branches.slice(),family:'会'});
    });
    (Array.isArray(engine.PUNISH_GROUPS)?engine.PUNISH_GROUPS:[]).forEach(g=>{
      if(!Array.isArray(g.branches)||g.branches.length!==3) return;
      if(g.branches.every(branch=>branchSet.includes(branch))) combos.push({type:'三刑',detail:g.kind||'三支齐备',element:'',members:g.branches.slice(),family:'刑'});
    });
    const makeHit=(x,layer,a,b)=>{
      let type=String(x.type||'');
      let element=x.element||'';
      // 三合缺中神时按拱合标注，和「干支关系」页保持同一口径。
      if(type==='半三合'&&Array.isArray(engine.BRANCH_TRINE)){
        const group=engine.BRANCH_TRINE.find(g=>Array.isArray(g.branches)&&g.branches.includes(a.gz.charAt(1))&&g.branches.includes(b.gz.charAt(1)));
        if(group&&group.branches[1]!==a.gz.charAt(1)&&group.branches[1]!==b.gz.charAt(1)){type='拱合';element=group.element||element;}
      }
      return {layer,type,detail:String(x.kind||''),element,family:relationFamily(type)};
    };
    const groups=new Map();
    for(let i=0;i<participants.length;i++) for(let j=i+1;j<participants.length;j++){
      const a=participants[i],b=participants[j];
      const stage=relationStage(a,b);
      if(!stage) continue;
      let stems=[],branches=[];
      try { stems=engine.stemRelation(a.gz.charAt(0),b.gz.charAt(0))||[]; } catch (_) {}
      try { branches=engine.branchRelations(a.gz.charAt(1),b.gz.charAt(1))||[]; } catch (_) {}
      // 六破在引擎独立表中，branchRelations 不含；此处补入展示，不改动排盘引擎。
      if(engine.BRANCH_BREAK&&engine.BRANCH_BREAK[a.gz.charAt(1)]===b.gz.charAt(1)&&!branches.some(x=>x.type==='六破')) branches.push({type:'六破',typeEn:'six break'});
      const hits=[];
      stems.forEach(x=>hits.push(makeHit(x,'天干',a,b)));
      branches.forEach(x=>{
        if(x.type==='半三合'&&fullTrines.some(g=>g.branches.includes(a.gz.charAt(1))&&g.branches.includes(b.gz.charAt(1)))) return;
        hits.push(makeHit(x,'地支',a,b));
      });
      // 整柱关系：伏吟＝两柱干支全同；反吟＝天干相冲且地支六冲（天克地冲）。
      const stemClash = stems.some(x=>x.type==='天干相冲');
      const branchClash = branches.some(x=>x.type==='六冲');
      if(a.gz===b.gz) hits.push({layer:'整柱',type:'伏吟',detail:'干支相同',element:'',family:'伏'});
      if(stemClash&&branchClash) hits.push({layer:'整柱',type:'反吟',detail:'天克地冲',element:'',family:'冲'});
      if(!hits.length) continue;
      if(!groups.has(stage.key)) groups.set(stage.key,{key:stage.key,label:stage.label,order:stage.order,items:[]});
      groups.get(stage.key).items.push({
        a:{id:a.id,layer:a.layer,label:a.label,gz:a.gz,innerRel:a.innerRel||[]},
        b:{id:b.id,layer:b.layer,label:b.label,gz:b.gz,innerRel:b.innerRel||[]},
        hits
      });
    }
    const counts={合:0,会:0,冲:0,刑:0,害:0,破:0,伏:0};
    groups.forEach(group=>group.items.forEach(pair=>pair.hits.forEach(hit=>{if(counts[hit.family]!=null) counts[hit.family]++;})));
    combos.forEach(combo=>{if(counts[combo.family]!=null) counts[combo.family]++;});
    const pairGroups=[...groups.values()].sort((x,y)=>x.order-y.order);
    return {
      ready:true,
      pairGroups,
      combos,
      counts,
      // 汇总项数 = 两两关系命中数 + 三支组合数，与上方分项计数相加一致。
      total:pairGroups.reduce((sum,group)=>sum+group.items.reduce((n,pair)=>n+pair.hits.length,0),0)+combos.length,
      hasMonth:participants.some(p=>p.id==='month-selected')
    };
  }
  // 选中大运时，流年范围取该步大运的十个年份；未指定大运时退回当前流年起的十年。
  function getLuckYearRange() {
    const luck=getSelectedLuckPillar();
    const start=luck?Number(luck.startYear):NaN, end=luck?Number(luck.endYear):NaN;
    if(Number.isInteger(start)&&Number.isInteger(end)&&end>=start) return {start,end};
    const current=getCurrentAnnualInfo().year;
    if(current==null) return null;
    return {start:current,end:current+9};
  }
  function getAnnualYearList() {
    const range=getLuckYearRange();
    if(!range) return [];
    const years=[];
    for(let year=range.start;year<=range.end;year++) years.push(year);
    return years;
  }
  function normalizeTimelineSelection() {
    const pillars=Array.isArray(lastLuck&&lastLuck.pillars)?lastLuck.pillars:[];
    if(selectedLuckIndex!=null&&!pillars.some(p=>Number(p.index)===Number(selectedLuckIndex))) selectedLuckIndex=null;
    const range=getLuckYearRange();
    if(range){
      let year=selectedAnnualYear==null||selectedAnnualYear===''?NaN:Number(selectedAnnualYear);
      if(!Number.isInteger(year)) year=getCurrentAnnualInfo().year??range.start;
      if(year<range.start) year=range.start;
      if(year>range.end) year=range.end;
      selectedAnnualYear=year;
    }
    const profile=getSelectedAnnualProfile();
    const months=profile&&Array.isArray(profile.months)?profile.months:[];
    let ordinal=Number(selectedMonthOrdinal);
    if(!Number.isInteger(ordinal)||ordinal<1) ordinal=1;
    if(months.length&&ordinal>months.length) ordinal=months.length;
    selectedMonthOrdinal=ordinal;
  }
  function hiddenGansOf(branch) {
    const engine=window.BaziEngine||{};
    if(!branch||typeof engine.branchProfile!=='function') return [];
    try {
      const profile=engine.branchProfile(branch);
      if(!profile||!Array.isArray(profile.hidden)) return [];
      return profile.hidden.map(item=>typeof item==='string'?item:item&&item.gan).filter(Boolean);
    } catch (_) { return []; }
  }
  function nayinOfGz(gz) {
    const engine=window.BaziEngine||{};
    if(!gz||typeof engine.nayinOf!=='function') return '—';
    try {
      const result=engine.nayinOf(gz);
      return result&&(result.cn||typeof result==='string')?result.cn||result:'—';
    } catch (_) { return '—'; }
  }
  function tenGodOfStem(stem) {
    const engine=window.BaziEngine||{};
    const dayMaster=lastChart&&lastChart.meta&&lastChart.meta.dayMaster||lastChart&&lastChart.pillars&&lastChart.pillars.day&&lastChart.pillars.day.ganzhi&&lastChart.pillars.day.ganzhi.charAt(0);
    if(!dayMaster||!stem||typeof engine.tenGodOf!=='function') return '—';
    try { return engine.tenGodOf(dayMaster,stem)||'—'; } catch (_) { return '—'; }
  }
  function timelineColumn(kind,label,gz,options) {
    const opts=options||{};
    const text=String(gz||'');
    return {
      kind,label,
      stem:text.charAt(0)||'',
      branch:text.charAt(1)||'',
      god:opts.god||'—',
      hidden:Array.isArray(opts.hidden)?opts.hidden:[],
      nayin:opts.nayin||'—',
      meta:opts.meta||'',
      isCurrent:!!opts.isCurrent
    };
  }
  function getAppState() {
    return {
      ready:!!(lastChart&&lastChart.pillars&&!results.hidden),
      birth:lastBirth,
      chart:lastChart,
      luck:lastLuck,
      favorable:lastFavorable,
      selection:{luckIndex:selectedLuckIndex,annualYear:selectedAnnualYear,monthOrdinal:selectedMonthOrdinal},
      currentAnnualYear:getCurrentAnnualInfo().year
    };
  }
  function getTimelineSnapshot() {
    normalizeTimelineSelection();
    const engine=window.BaziEngine||{};
    const ready=!!(lastChart&&lastChart.pillars&&!results.hidden);
    const currentAnnualYear=getCurrentAnnualInfo().year;
    const dayMaster=lastChart&&lastChart.meta&&lastChart.meta.dayMaster||'—';
    const selectedLuck=getSelectedLuckPillar();
    const annualProfile=getSelectedAnnualProfile();
    const monthItem=getActiveMonthItem();
    const birthZodiac=(()=>{
      const yearPillar=lastChart&&lastChart.pillars&&lastChart.pillars.year;
      if(!yearPillar||!yearPillar.ganzhi||typeof engine.branchProfile!=='function') return '—';
      try { const profile=engine.branchProfile(yearPillar.ganzhi.charAt(1)); return profile&&profile.animalCn||'—'; } catch (_) { return '—'; }
    })();
    const natal=[];
    [['year','年柱','祖上宫'],['month','月柱','父母事业宫'],['day','日柱','自身'],['time','时柱','子女宫']]
      .filter(([key])=>key!=='time'||!(lastBirth&&lastBirth.unknownTime))
      .forEach(([key,label,palace])=>{
        const pillar=lastChart&&lastChart.pillars&&lastChart.pillars[key];
        if(!pillar||!pillar.ganzhi) return;
        natal.push(timelineColumn('natal',label,pillar.ganzhi,{
          god:pillar.shiShenGan||(key==='day'?'日主':''),
          hidden:pillar.hideGan,
          nayin:pillar.naYin,
          meta:palace
        }));
      });
    const luckColumn=selectedLuck&&selectedLuck.ganzhi
      ? timelineColumn('luck','大运',selectedLuck.ganzhi,{
          god:selectedLuck.stemTenGod&&selectedLuck.stemTenGod.god||tenGodOfStem(selectedLuck.ganzhi.charAt(0)),
          hidden:selectedLuck.hideGan,
          nayin:selectedLuck.naYin||nayinOfGz(selectedLuck.ganzhi),
          meta:selectedLuck.yearLabel||'',
          isCurrent:!!selectedLuck.isCurrent
        })
      : {kind:'luck',label:'大运',stem:'',branch:'',god:'—',hidden:[],nayin:'—',meta:'未选大运',isCurrent:false,empty:true};
    const annualColumn=annualProfile
      ? timelineColumn('annual','流年',annualProfile.ganzhi,{
          god:tenGodOfStem(annualProfile.stem),
          hidden:hiddenGansOf(annualProfile.branch),
          nayin:annualProfile.nayin||nayinOfGz(annualProfile.ganzhi),
          meta:String(annualProfile.year||selectedAnnualYear||''),
          isCurrent:Number(annualProfile.year)===Number(currentAnnualYear)
        })
      : {kind:'annual',label:'流年',stem:'',branch:'',god:'—',hidden:[],nayin:'—',meta:'流年资料不可用',isCurrent:false,empty:true};
    const monthColumn=monthItem&&monthItem.ganzhi
      ? timelineColumn('month','流月',monthItem.ganzhi,{
          god:tenGodOfStem(monthItem.stem),
          hidden:hiddenGansOf(monthItem.branch),
          nayin:nayinOfGz(monthItem.ganzhi),
          meta:[monthItem.jie,monthItem.month?monthItem.month+'月建':''].filter(Boolean).join(' · ')
        })
      // 未主动纳入流月时返回 null，细盘不生成流月列（默认只有大运、流年两列岁运）。
      : null;
    const luckTrack=(Array.isArray(lastLuck&&lastLuck.pillars)?lastLuck.pillars:[]).map(p=>({
      value:p.index,
      ganzhi:p.ganzhi||'—',
      meta:[p.yearLabel||'',p.startAgeSui!=null?'虚岁 '+p.startAgeSui+'–'+(p.endAgeSui??''):''].filter(Boolean).join(' · '),
      isCurrent:!!p.isCurrent,
      isSelected:Number(p.index)===Number(selectedLuckIndex)
    }));
    const annualTrack=getAnnualYearList().map(year=>{
      let profile=null;try{profile=engine.yearProfile(year);}catch(_){}
      return {
        value:year,
        ganzhi:profile&&profile.ganzhi||'—',
        meta:String(year)+(profile&&profile.zodiacCn?' · '+profile.zodiacCn:''),
        isCurrent:Number(year)===Number(currentAnnualYear),
        isSelected:Number(year)===Number(selectedAnnualYear)
      };
    });
    const monthTrack=(annualProfile&&Array.isArray(annualProfile.months)?annualProfile.months:[]).map(item=>({
      value:item.ordinal,
      ganzhi:item.ganzhi||'—',
      meta:item.jie||'节令未知',
      isCurrent:false,
      isSelected:monthIncluded&&Number(item.ordinal)===Number(selectedMonthOrdinal)
    }));
    return {
      ready,
      birth:lastBirth?{...lastBirth}:null,
      chart:lastChart,
      luck:lastLuck,
      favorable:lastFavorable,
      dayMaster,
      birthZodiac,
      currentAnnualYear,
      selection:{luckIndex:selectedLuckIndex,annualYear:selectedAnnualYear,monthOrdinal:selectedMonthOrdinal},
      range:getLuckYearRange(),
      selectedLuck:selectedLuck||null,
      annualProfile:annualProfile||null,
      monthItem:monthItem||null,
      // 流月列只在 monthIncluded 为 true 时存在；filter(Boolean) 保证默认口径是「大运 + 流年 + 四柱」。
      columns:[luckColumn,annualColumn,monthColumn].filter(Boolean).concat(natal),
      natal,
      tracks:{luck:luckTrack,annual:annualTrack,month:monthTrack},
      // 岁运细盘下方的作用关系块：与表格、轨道读取同一份选择状态。
      relations:buildTimelineRelations()
    };
  }
  const timelineSubscribers=new Set();
  function notifyTimeline() {
    const snapshot=getTimelineSnapshot();
    timelineSubscribers.forEach(callback=>{
      try { callback(snapshot); } catch (error) { console.warn('岁运面板刷新失败：',error); }
    });
  }
  function subscribeTimeline(callback) {
    if(typeof callback!=='function') return ()=>{};
    timelineSubscribers.add(callback);
    try { callback(getTimelineSnapshot()); } catch (error) { console.warn('岁运面板初始化失败：',error); }
    return ()=>timelineSubscribers.delete(callback);
  }
  function selectLuck(index) {
    const pillars=Array.isArray(lastLuck&&lastLuck.pillars)?lastLuck.pillars:[];
    let next=null;
    if(index!==null&&index!==''&&index!==undefined){
      const numeric=Number(index);
      if(!pillars.some(p=>Number(p.index)===numeric)) return false;
      next=numeric;
    }
    selectedLuckIndex=next;
    const range=getLuckYearRange();
    if(range){
      const current=getCurrentAnnualInfo().year;
      let year=current==null?range.start:current;
      if(year<range.start) year=range.start;
      if(year>range.end) year=range.end;
      selectedAnnualYear=year;
    }
    selectedMonthOrdinal=1;
    monthIncluded=false;
    normalizeTimelineSelection();
    renderTab();
    notifyTimeline();
    return true;
  }
  function selectAnnual(year) {
    const numeric=Number(year);
    if(!getAnnualYearList().includes(numeric)) return false;
    selectedAnnualYear=numeric;
    selectedMonthOrdinal=1;
    monthIncluded=false;
    normalizeTimelineSelection();
    renderTab();
    notifyTimeline();
    return true;
  }
  // 主动点选流月才纳入原盘对比；再次点击同一节月等于退出，恢复默认细盘。
  function selectMonth(ordinal) {
    const profile=getSelectedAnnualProfile();
    const months=profile&&Array.isArray(profile.months)?profile.months:[];
    const numeric=Number(ordinal);
    if(!months.some(item=>Number(item.ordinal)===numeric)) return false;
    if(monthIncluded&&numeric===Number(selectedMonthOrdinal)){
      monthIncluded=false;
    }else{
      selectedMonthOrdinal=numeric;
      monthIncluded=true;
    }
    normalizeTimelineSelection();
    renderTab();
    notifyTimeline();
    return true;
  }
  // 显式开关，供「不参与对比」选项与外部脚本调用。
  function setMonthIncluded(on) {
    monthIncluded=!!on;
    normalizeTimelineSelection();
    renderTab();
    notifyTimeline();
    return true;
  }
  function showError(message) { errorBox.textContent = message; errorBox.hidden = false; }
  function hideError() { errorBox.hidden = true; errorBox.textContent = ''; }
  function objectEntries(obj) { return obj && typeof obj === 'object' ? Object.entries(obj) : []; }
  function drawPillars(chart) {
    // 四柱只渲染引擎真实返回的干支；属性由引擎公开常量/函数映射，不另造命理结果。
    const engine = window.BaziEngine || {};
    const labels = [['year','年柱'],['month','月柱'],['day','日柱'],['time','时柱']]
      .filter(([key]) => key !== 'time' || !(lastBirth && lastBirth.unknownTime));
    // 神煞只取本地引擎真实扫描结果，按命中地支归入对应四柱卡片。
    const shenshaWhere = {year:'年支',month:'月支',day:'日支',time:'时支'};
    let pillarShenshaHits = [];
    if (typeof engine.shenshaScan === 'function') {
      try {
        const scanPillars = ['year','month','day','time'].map(k => chart.pillars?.[k]?.ganzhi || '');
        const scanned = engine.shenshaScan(scanPillars);
        pillarShenshaHits = Array.isArray(scanned) ? scanned : [];
      } catch (e) { console.warn('四柱卡片神煞扫描失败：', e); }
    }
    const elementColorClass = (el) => 'el-' + (['木','火','土','金','水'].includes(el) ? el : '未知');
    // 五行符号：由 CSS/SVG 生成统一徽章（替换早期 emoji 图标，提升质感）
    const elementSymbol = (el) => ['木','火','土','金','水'].includes(el) ? '<i class="w5-sym w5-' + el + '" aria-hidden="true"></i>' : '<i class="w5-sym" aria-hidden="true"></i>';
    const stemAttr = (gan) => {
      const i = Array.isArray(engine.STEMS) ? engine.STEMS.indexOf(gan) : -1;
      if (i < 0) return {element:'—',polarity:'—'};
      return {element:engine.STEM_ELEMENT?.[i] || '—',polarity:engine.STEM_POLARITY?.[i] || '—'};
    };
    const branchAttr = (zhi) => {
      const i = Array.isArray(engine.BRANCHES) ? engine.BRANCHES.indexOf(zhi) : -1;
      if (i < 0) return {element:'—',polarity:'—'};
      return {element:engine.BRANCH_ELEMENT?.[i] || '—',polarity:i % 2 === 0 ? '阳' : '阴'};
    };
    // 阴阳与五行合并显示为“阳木 / 阴火”等直观标签；仅格式化引擎属性，不改变排盘结果。
    const attrTag = (attr, kind) => {
      const polarity = attr.polarity === '阳' ? '阳' : attr.polarity === '阴' ? '阴' : '';
      const element = ['木','火','土','金','水'].includes(attr.element) ? attr.element : '未知';
      const label = polarity && element !== '未知' ? polarity + element : '—';
      const title = kind === '干' ? '天干' : '地支';
      return '<span class="pillar-attr '+elementColorClass(attr.element)+'" aria-label="'+safe(title)+'属性：'+safe(label)+'">'+elementSymbol(attr.element)+'<b><span class="polarity polarity-'+(polarity === '阳' ? 'yang' : polarity === '阴' ? 'yin' : 'unknown')+'">'+safe(polarity || '—')+'</span><span class="attr-element">'+safe(element)+'</span></b></span>';
    };
    pillarsBox.classList.toggle('three-pillars', labels.length === 3);
    pillarsBox.innerHTML = labels.map(([key,label],i) => {
      const p = chart.pillars?.[key] || {};
      const gz = p.ganzhi || '';
      const stem = String(gz).charAt(0);
      const branch = String(gz).charAt(1);
      if (!stem || !branch) return '<article class="pillar"><div class="pillar-label">'+label+'</div><div class="empty">暂无该柱资料</div></article>';
      const stemInfo = stemAttr(stem), branchInfo = branchAttr(branch);
      const dayClass = key === 'day' ? ' pillar-day-master' : '';
      const palace = ({year:'祖上宫',month:'父母事业宫',day:'自身',time:'子女宫'})[key] || '—';
      let stemGod = p.shiShenGan || (key === 'day' ? '日主' : '');
      if (!stemGod && key !== 'day' && typeof engine.tenGodOf === 'function') {
        try { stemGod = engine.tenGodOf(chart.meta?.dayMaster || chart.pillars?.day?.ganzhi?.charAt(0), stem) || ''; } catch (_) {}
      }
      const tombBadge = ['辰','戌','丑','未'].includes(branch) ? '<span class="tomb-badge">墓库</span>' : '';
      const hidden = Array.isArray(p.hideGan) ? p.hideGan : [];
      const hiddenHtml = hidden.map((gan,idx) => {
        const info = stemAttr(gan);
        let god = '';
        if (typeof engine.tenGodOf === 'function') {
          try { god = engine.tenGodOf(chart.meta?.dayMaster || chart.pillars?.day?.ganzhi?.charAt(0), gan) || ''; } catch (_) {}
        }
        const pos = idx === 0 ? '本气' : idx === 1 ? '中气' : '余气';
        return '<div class="hidden-stem-row '+elementColorClass(info.element)+'"><b class="hidden-stem-gan">'+safe(gan)+'</b><span class="hidden-stem-attr"><span class="polarity polarity-'+(info.polarity === '阳' ? 'yang' : info.polarity === '阴' ? 'yin' : 'unknown')+'">'+safe(info.polarity || '—')+'</span><span class="hidden-stem-element '+elementColorClass(info.element)+'">'+safe(info.element)+'</span></span><em class="hidden-stem-god">'+safe(god || '—')+'</em><small class="hidden-stem-pos">'+pos+'</small></div>';
      }).join('');
      const nayinText = p.naYin || '—';
      const nayinElement = ['木','火','土','金','水'].includes(nayinText.slice(-1)) ? nayinText.slice(-1) : '';
      const nayinClass = nayinElement ? ' ' + elementColorClass(nayinElement) : '';
      return '<article id="pillar-'+key+'" class="pillar'+dayClass+'" style="animation-delay:'+i*65+'ms">'+
        '<div class="pillar-label">'+label+tombBadge+'</div><div class="pillar-palace">'+palace+'</div>'+
        '<div class="pillar-stem-god">'+safe(stemGod || '—')+'</div>'+
        '<div class="pillar-character '+elementColorClass(stemInfo.element)+'"><strong>'+safe(stem)+'</strong><div class="pillar-attrs">'+attrTag(stemInfo,'干')+'</div></div>'+
        '<div class="pillar-character '+elementColorClass(branchInfo.element)+'"><strong>'+safe(branch)+'</strong><div class="pillar-attrs">'+attrTag(branchInfo,'支')+'</div></div>'+
        '<div class="pillar-hidden"><div class="pillar-hidden-group"><span class="pillar-hidden-title">藏干 · 十神</span><div class="hidden-stem-list">'+(hiddenHtml || '<span class="muted">—</span>')+'</div></div><div class="pillar-nayin"><span>纳音</span><b class="pillar-nayin-value'+nayinClass+'">'+safe(nayinText)+'</b></div><div class="pillar-shensha"><span>神煞</span><div class="pillar-shensha-list">'+(pillarShenshaHits.filter(hit=>String(hit.where||'').includes(shenshaWhere[key])).map(hit=>'<em>'+safe(hit.cn||hit.key||'神煞')+'</em>').join('')||'<small>—</small>')+'</div></div></div></article>';
    }).join('');
    const dm = chart.meta?.dayMaster || chart.pillars?.day?.ganzhi?.charAt(0) || '—';
    $('#day-master').textContent = '日主 ' + dm + (chart.meta?.dayElement ? ' · ' + chart.meta.dayElement : '');
    const chartName = $('#chart-name');
    if (chartName) {
      const name = String(lastBirth?.name || '').trim();
      chartName.textContent = name ? '命主 · ' + name : '';
      chartName.hidden = !name;
    }
  }
  function renderOverview() {
    const data = lastChart?.fiveElements || {};
    const selected = data.withHiddenHalfWeight || data.withHiddenStems || data.stemsBranchesOnly || {};
    const entries = objectEntries(selected);
    if (!entries.length) return '<section class="fy-final fy-final-empty">当前命盘暂时没有可显示的五行统计资料。</section>';

    const keys = ['木','火','土','金','水'];
    const values = Object.fromEntries(keys.map(k => [k, Math.max(0, Number(selected[k]) || 0)]));
    const total = keys.reduce((sum,k) => sum + values[k], 0);
    if (!total) return '<section class="fy-final fy-final-empty">当前命盘的五行统计值为零，暂时无法生成扶抑分析。</section>';
    const percent = n => (n / total * 100);
    const pctText = n => percent(n).toFixed(1) + '%';

    // 五行生克环：相生 木火土金水；相克 木土水火金。
    const sheng = ['木','火','土','金','水'];
    const ke = ['木','土','水','火','金'];
    const dayGan = lastChart.meta?.dayMaster || lastChart.pillars?.day?.ganzhi?.charAt(0) || '—';
    const dayElement = lastChart.meta?.dayElement || elementFor[dayGan] || '—';
    const monthBranch = String(lastChart.pillars?.month?.ganzhi || '').charAt(1) || '';
    const monthElement = monthBranch ? (elementFor[monthBranch] || '—') : '—';
    const si = sheng.indexOf(dayElement), ki = ke.indexOf(dayElement);
    const roles = si < 0 || ki < 0 ? null : {
      '印': sheng[(si + 4) % 5],
      '比劫': dayElement,
      '食伤': sheng[(si + 1) % 5],
      '财': ke[(ki + 1) % 5],
      '官杀': ke[(ki + 4) % 5]
    };
    if (!roles) return '<section class="fy-final fy-final-empty">日主五行资料暂不可用，暂时无法建立十神关系。</section>';

    const helpElements = [roles['印'], roles['比劫']];
    const drainElements = [roles['食伤'], roles['财'], roles['官杀']];
    const helpScore = helpElements.reduce((sum,e) => sum + values[e], 0);
    const drainScore = drainElements.reduce((sum,e) => sum + values[e], 0);
    const helpPct = percent(helpScore), drainPct = percent(drainScore);
    const helpNames = helpElements.filter((e,i,arr) => arr.indexOf(e) === i && values[e] > 0);
    const drainNames = drainElements.filter((e,i,arr) => arr.indexOf(e) === i && values[e] > 0);
    const deLing = monthElement === roles['印'] || monthElement === roles['比劫'];

    // W-5 根气细化：本气根 / 余气根 / 墓库根，记录所在柱位；规则层只标注根类，不量化通根深浅。
    const ROOT_GRAVE = {'木':'未','火':'戌','金':'丑','水':'辰','土':'辰'};
    const ROOT_POS_CN = {year:'年',month:'月',day:'日',time:'时'};
    const rootInfo = {ben:[], yu:[], grave:[]};
    for (const key of ['year','month','day','time']) {
      const pillar = lastChart.pillars?.[key];
      if (!pillar) continue;
      const branch = String(pillar.ganzhi||'').charAt(1);
      const hidden = Array.isArray(pillar.hideGan) ? pillar.hideGan : [];
      if (hidden[0] && elementFor[hidden[0]] === dayElement) rootInfo.ben.push(key);
      if (hidden.slice(1).some(stem => elementFor[stem] === dayElement)) rootInfo.yu.push(key);
      if (branch && ROOT_GRAVE[dayElement] === branch) rootInfo.grave.push(key);
    }
    const rootPosCn = k => ROOT_POS_CN[k] + '支';
    let rootLabel, rootDetail;
    if (rootInfo.ben.length) { rootLabel = '本气根'; rootDetail = '本气通根于 ' + rootInfo.ben.map(rootPosCn).join('、'); }
    else if (rootInfo.yu.length) { rootLabel = '余气根'; rootDetail = '余气通根于 ' + rootInfo.yu.map(rootPosCn).join('、'); }
    else if (rootInfo.grave.length) { rootLabel = '墓库根'; rootDetail = '墓库根在 ' + rootInfo.grave.map(rootPosCn).join('、'); }
    else { rootLabel = '无根'; rootDetail = '四柱不见本气、余气或墓库通根'; }
    const deDi = rootLabel !== '无根';

    const favorable = Array.isArray(lastFavorable?.fuYang?.favorable) ? lastFavorable.fuYang.favorable : [];
    const unfavorable = Array.isArray(lastFavorable?.fuYang?.unfavorable) ? lastFavorable.fuYang.unfavorable : [];
    const useElements = [...new Set(favorable.map(item => item?.element).filter(e => keys.includes(e)))];
    const tabooElementsAll = [...new Set(unfavorable.map(item => item?.element).filter(e => keys.includes(e)))];
    // W-4 喜忌分层：用神=首选（扶抑第一优先）；喜神=辅佐次席；忌神=仇忌方；闲神=用方与忌方之外的五行。仇神不单列。
    const firstUse = useElements[0] || '';
    const xiElements = useElements.slice(1);
    const idleElements = keys.filter(e => !useElements.includes(e) && !tabooElementsAll.includes(e));
    const strengthMap = {strong:'偏强',weak:'偏弱',balanced:'中和'};
    const strength = strengthMap[lastFavorable?.score?.verdict] || '待判断';
    const sortedElements = keys.slice().sort((a,b) => values[b] - values[a]);
    const relationOf = element => {
      if (element === roles['印']) return {god:'印',camp:'帮扶',effect:'生身',tone:'help'};
      if (element === roles['比劫']) return {god:'比劫',camp:'帮扶',effect:'助身',tone:'help'};
      if (element === roles['食伤']) return {god:'食伤',camp:'克泄耗',effect:'泄身',tone:'drain'};
      if (element === roles['财']) return {god:'财',camp:'克泄耗',effect:'耗身',tone:'drain'};
      return {god:'官杀',camp:'克泄耗',effect:'克身',tone:'drain'};
    };
    const causeRows = sortedElements.map(element => {
      const relation = relationOf(element);
      const action = relation.god === '印' ? '生我' : relation.god === '比劫' ? '同我' : relation.god === '食伤' ? '我生' : relation.god === '财' ? '我克' : '克我';
      return '<div class="fy-final-row"><span class="fy-final-element el-'+element+'"><b>'+element+'</b><small>'+pctText(values[element])+'</small></span><span class="fy-final-god">'+relation.god+'<small>'+action+'</small></span><span class="fy-final-camp '+relation.tone+'">'+relation.camp+' · '+relation.effect+'</span></div>';
    }).join('');

    // —— W-2 逐字力量计分表（折叠细节区）：天干1 · 地支本气1 · 藏干0.5，月令×2；仅透明化计分口径，不据此单独断吉凶。 ——
    const brk = Array.isArray(lastFavorable?.score?.breakdown) ? lastFavorable.score.breakdown : [];
    const POS_LABEL = {year:'年柱',month:'月柱',day:'日柱',time:'时柱'};
    const KIND_LABEL = {'stem':'天干','branch-main-qi':'地支本气','branch-hidden':'藏干余气'};
    const brkRows = brk.map(it => {
      const rel = relationOf(it.element);
      const wNum = Number(it.weight) || 0;
      return '<div class="fy-final-brk-row">'+
        '<span class="fy-final-brk-pos">'+(POS_LABEL[it.pos]||it.pos)+'</span>'+
        '<span class="fy-final-brk-char el-'+it.element+'">'+safe(it.char)+'</span>'+
        '<span class="fy-final-brk-kind">'+(KIND_LABEL[it.kind]||it.kind)+'</span>'+
        '<span class="fy-final-brk-god">'+rel.god+'</span>'+
        '<span class="fy-final-brk-w">'+wNum.toFixed(1)+(it.monthBoosted?'<em>×2</em>':'')+'</span>'+
        '</div>';
    }).join('');
    const breakdownHtml = brk.length
      ? '<details class="fy-final-detail"><summary>逐字力量计分表 <small>天干1 · 本气1 · 藏干0.5，月令加权 ×2</small></summary>'+
        '<div class="fy-final-brk-head"><span>柱位</span><span>字</span><span>类型</span><span>十神</span><span>分值</span></div>'+
        '<div class="fy-final-brk">'+brkRows+'</div></details>'
      : '';

    const drainRanked = drainNames.slice().sort((a,b) => values[b] - values[a]);
    const helpRanked = helpNames.slice().sort((a,b) => values[b] - values[a]);
    const pickTaboo = (pool) => {
      if (!pool.length) return [];
      const usable = pool.filter(e => !useElements.includes(e));
      if (!usable.length) return [];
      const top = values[usable[0]];
      return usable.filter(e => values[e] === top);
    };
    // 忌神与用神互斥，并按旺衰方向取对立阵营占比最高者：身旺忌帮扶（印比）、身弱忌克泄耗（食财官）；中和/待判断仍以克泄耗侧慎叠加参考。
    const tabooElements = strength === '偏强' ? pickTaboo(helpRanked) : pickTaboo(drainRanked);
    const useText = useElements.length ? useElements.join(' · ') : (strength === '偏弱' ? helpNames.join(' · ') : '以当前用神参考结果为准');
    const tabooText = tabooElements.length ? tabooElements.join(' · ') : '暂无明显忌神';
    const useRoleText = useElements.length ? useElements.map(e => relationOf(e).god).join(' · ') : (strength === '偏弱' ? '印 · 比劫（阵营参考）' : '以当前分析结果为准');
    const tabooRoleText = tabooElements.length ? tabooElements.map(e => relationOf(e).god).join(' · ') : '当前未见突出项';
    // W-4 四分层卡：用神（首选）/ 喜神（辅佐）/ 忌神（仇忌全方）/ 闲神（用忌之外）。
    const xiText = xiElements.length ? xiElements.join(' · ') : '—';
    const idleText = idleElements.length ? idleElements.join(' · ') : '—';
    const tabooAllText = tabooElementsAll.length ? tabooElementsAll.join(' · ') : '暂无明显忌神';
    const xiRoleText = xiElements.length ? xiElements.map(e => relationOf(e).god).join(' · ') : '辅佐用神';
    const idleRoleText = idleElements.length ? idleElements.map(e => relationOf(e).god).join(' · ') : '不涉用忌';
    const firstRoleText = firstUse ? relationOf(firstUse).god : '待确认';

    let basis = '目前尚无明确旺衰结论，以下阵营比例仅作五行关系参考。';
    if (strength === '偏弱') basis = (deLing ? '得令' : '失令') + '、' + (deDi ? '得地' : '失地') + '；虽有令根，但克泄耗占'+drainPct.toFixed(1)+'%、帮扶占'+helpPct.toFixed(1)+'%，克泄耗一方更重，故综合仍偏弱。';
    else if (strength === '偏强') basis = (deLing ? '得令' : '失令') + '、' + (deDi ? '得地' : '失地') + '；'+(deLing ? '得令且有根，帮扶基础较足' : '虽失令，但帮扶力量占'+helpPct.toFixed(1)+'%，整体支持较重')+'，故综合偏强，宜适度疏泄制衡。';
    else if (strength === '中和') basis = (deLing ? '得令' : '失令') + '、' + (deDi ? '得地' : '失地') + '；帮扶占'+helpPct.toFixed(1)+'%，克泄耗占'+drainPct.toFixed(1)+'%，整体较为均衡。';

    const leadDrain = drainRanked[0] || '';
    let keyInsight = leadDrain
      ? '关键：'+leadDrain+'占比'+pctText(values[leadDrain])+'，对应'+relationOf(leadDrain).god+'（'+(relationOf(leadDrain).effect)+'），属于克泄耗阵营；该五行数量增加并不等于日主变强。数量 ≠ 强弱。'
      : '关键：当前未统计到明显克泄耗五行；五行数量只表示分布，不直接等同日主旺衰。';
    if (strength === '偏弱' && leadDrain) keyInsight += ' 综合判断为身弱，宜优先扶身。';
    const advice = strength === '偏弱'
      ? '①补'+(useElements.length ? useElements.join('、') : '印比')+'（印生身、比劫助身）固本；②结合实际生活节奏沉淀积累；③慎叠加'+(tabooText === '暂无明显克泄耗五行' ? '克泄耗力量' : tabooText+'（'+tabooRoleText+'）')+'。'
      : strength === '偏强'
        ? '①优先参考用神方向疏泄制衡；②减少继续叠加印比帮扶；③结合完整命局与调候灵活取舍。'
        : strength === '中和'
          ? '①维持现有平衡；②结合季节调候作细节调整；③避免只按单一五行数量盲目增减。'
          : '①先观察五行分布与十神关系；②待旺衰结论明确后再定补益方向。';
    const climate = lastFavorable?.tiaoHou?.ruleCn || '暂无调候结果';
    const badge = (label,good) => '<span class="fy-final-badge '+(good?'good':'bad')+'">'+label+(good?' ✓':' ✗')+'</span>';
    const elementList = arr => arr.length ? arr.map(e=>'<b class="fy-final-pill el-'+e+'">'+e+'</b>').join('') : '<span class="fy-final-muted">暂无相关资料</span>';
    // —— 月令格局（子平取格·主流口径）：以月令本气定格，透干者为准；比劫月令入建禄/月劫，不入正八格。仅定格与透干状态，不作成格/破格推断。 ——
    const monthHiddenList = Array.isArray(lastChart.pillars?.month?.hideGan) ? lastChart.pillars.month.hideGan : [];
    const geJuStems = ['year','month','day','time'].map(k=>String(lastChart.pillars?.[k]?.ganzhi||'').charAt(0)).filter(Boolean);
    const outerStems = geJuStems.filter((_,i)=> i!==2); // 透干看年/月/时三干（日干为日主，不计入取格透干）
    const godOfStem = stem => { if(!stem || typeof (window.BaziEngine||{}).tenGodOf!=='function') return ''; try { return window.BaziEngine.tenGodOf(dayGan, stem) || ''; } catch(_) { return ''; } };
    const geJuNameMap = {'正官':'正官格','七杀':'七杀格','正财':'正财格','偏财':'偏财格','正印':'正印格','偏印':'偏印格','食神':'食神格','伤官':'伤官格','比肩':'建禄格','劫财':'月劫格'};
    let geJuStem = monthHiddenList[0] || String(lastChart.pillars?.month?.ganzhi||'').charAt(0) || '';
    let geJuGod = godOfStem(geJuStem);
    let geJuTou = '', geJuNote = '';
    if (outerStems.includes(geJuStem)) {
      geJuTou = '本气透干';
    } else if (monthHiddenList.length > 1) {
      const found = monthHiddenList.slice(1).find(s=> outerStems.includes(s));
      if (found) {
        const foundGod = godOfStem(found);
        // 子平取格规范：建禄/月劫仅指月令本气为比劫；透干比劫不单独立正八格，回退以本气参考。
        if (foundGod === '比肩' || foundGod === '劫财') {
          geJuGod = godOfStem(monthHiddenList[0]); geJuStem = monthHiddenList[0];
          geJuTou = '本气未透'; geJuNote = '月令本气 '+monthHiddenList[0]+'（'+geJuGod+'）未透；所透藏干 '+found+' 为比劫，子平按例不单独立正八格，暂以本气参考定格。';
        } else {
          geJuGod = foundGod; geJuStem = found; geJuTou = '以透干取格'; geJuNote = '月令本气 '+monthHiddenList[0]+'（'+godOfStem(monthHiddenList[0])+'）未透，取所透藏干 '+found+'（'+geJuGod+'）定格。';
        }
      }
      else { geJuTou = '本气未透'; geJuNote = '月令本气 '+monthHiddenList[0]+'（'+godOfStem(monthHiddenList[0])+'）未透，暂以本气参考定格。'; }
    }
    const geJu = geJuNameMap[geJuGod] || (geJuGod ? geJuGod+'格' : '格局待定');
    const geJuMeta = (label,val,sub)=> '<div class="fy-final-geju-item"><small>'+safe(label)+'</small><strong>'+safe(val)+'</strong><em>'+safe(sub||'')+'</em></div>';
    const gejuHtml = '<div class="fy-final-geju">'+
      '<div class="fy-final-geju-head"><span>月令格局 <small>子平取格 · 透干为准</small></span><b class="el-'+elementFor[monthBranch]+'">'+safe(geJu)+'</b></div>'+
      '<div class="fy-final-geju-meta">'+
        geJuMeta('月令', monthBranch||'—', monthElement) +
        geJuMeta('定格干', geJuStem||'—', geJuGod||'—') +
        geJuMeta('透干', geJuTou||'本气未透', '') +
      '</div>'+
      '<p class="fy-final-geju-note">'+safe(geJuNote || (geJuTou === '本气透干' ? '月令本气 '+monthHiddenList[0]+'（'+geJuGod+'）透于年/月/时干，格局明确。' : '以月令本气 '+monthHiddenList[0]+'（'+geJuGod+'）参考定格。'))+'</p>'+
      '<p class="fy-final-geju-caveat">格局以月令为主、透干定格；比劫月令入建禄/月劫，不入正八格。此处仅列定格与透干状态，不作成格/破格推断，也不据此单独论吉凶。</p>'+
      '</div>';

    return '<section class="fy-final">'+
      '<header class="fy-final-heading"><div><span>五行结构 · 旺衰喜忌</span><h3>日主旺衰 · 喜用神诊断</h3><p>子平扶抑 · 身弱喜印比帮身，身旺喜财官食伤泄耗</p></div></header>'+
      gejuHtml +
      '<div class="fy-final-anchor"><div class="fy-final-day"><small>日主</small><strong>'+safe(dayGan)+'</strong><em>'+safe(dayElement)+'</em></div><div class="fy-final-month"><small>月令</small><strong>'+safe(monthBranch||'—')+'</strong><em>'+safe(monthElement)+'</em></div><div class="fy-final-badges">'+badge(deLing?'得令':'失令',deLing)+badge(deDi?'得地':'失地',deDi)+badge(helpScore>drainScore?'得势':'失势',helpScore>drainScore)+'</div></div>'+
      '<div class="fy-final-verdict"><div class="fy-final-verdict-main"><span>日主旺衰</span><strong>'+safe(strength)+'</strong></div><p>'+safe(basis)+'</p><p class="fy-final-root">根气：<b>'+safe(rootLabel)+'</b> · '+safe(rootDetail)+'</p></div>'+
      '<section class="fy-final-section"><div class="fy-final-section-title">力量对比 <small>五行阵营统计值</small></div><div class="fy-final-balance-labels"><strong class="help">帮扶 '+helpPct.toFixed(1)+'%</strong><strong class="drain">克泄耗 '+drainPct.toFixed(1)+'%</strong></div><div class="fy-final-bar"><i class="help" style="width:'+helpPct.toFixed(2)+'%"></i><i class="drain" style="width:'+drainPct.toFixed(2)+'%"></i></div><div class="fy-final-composition"><span class="help">帮扶：'+safe(helpNames.join(' · ')||'无')+'（'+safe([roles['印'],roles['比劫']].filter((e,i,arr)=>arr.indexOf(e)===i).map(e=>relationOf(e).god).join(' · '))+'）</span><span class="drain">克泄耗：'+safe(drainNames.join(' · ')||'无')+'（'+safe(drainNames.map(e=>relationOf(e).god).join(' · ')||'无')+'）</span></div></section>'+
      '<section class="fy-final-section"><div class="fy-final-section-title">五行 → 十神 → 阵营 <small>按五行点数由高到低</small></div><div class="fy-final-cause">'+causeRows+'</div><p class="fy-final-insight">'+safe(keyInsight)+'</p></section>'+
      breakdownHtml+
      '<div class="fy-final-gods four">'+
        '<article class="fy-final-god-card use"><span>用神 · 首选</span><strong>'+safe(firstUse||'—')+'</strong><small>'+safe(firstRoleText)+' · 宜补益</small></article>'+
        '<article class="fy-final-god-card xi"><span>喜神 · 辅佐</span><strong>'+safe(xiText)+'</strong><small>'+safe(xiRoleText)+'</small></article>'+
        '<article class="fy-final-god-card taboo"><span>忌神 · 仇忌</span><strong>'+safe(tabooAllText)+'</strong><small>'+safe(tabooRoleText||'忌神全方 · 慎叠加')+'</small></article>'+
        '<article class="fy-final-god-card idle"><span>闲神 · 中性</span><strong>'+safe(idleText)+'</strong><small>'+safe(idleRoleText)+'</small></article>'+
      '</div>'+
      '<section class="fy-final-advice"><div><strong>行动建议</strong><p>'+safe(advice)+'</p></div><div class="fy-final-advice-meta"><small>调候参考：'+safe(climate)+'</small><footer>以上为传统流派规则推演，仅供文化研究参考，不作为人生决策依据。</footer></div></section>'+
      '</section>';
  }
  function renderTwelveStages() {
    const pillars = lastChart?.pillars || {};
    const rows = [['year','年柱'],['month','月柱'],['day','日柱'],['time','时柱']]
      .filter(([key]) => key !== 'time' || !(lastBirth && lastBirth.unknownTime));
    return '<h3 class="subhead">十二长生</h3><p class="muted">以各柱天干为参照，查看其与对应地支的阶段关系。</p><div class="twelve-stage-grid">'+rows.map(([key,label])=>{
      const p=pillars[key]||{};
      const gz=String(p.ganzhi||'');
      const stem=gz.charAt(0), branch=gz.charAt(1);
      let stage='—';
      if(stem&&branch&&window.BaziEngine&&typeof window.BaziEngine.twelveStage==='function'){
        try{const result=window.BaziEngine.twelveStage(stem,branch);stage=result?.stage||'—';}catch(_){}
      }
      return '<article class="twelve-stage-card"><span>'+label+'</span><div class="twelve-stage-gz">'+safe(gz||'—')+'</div><strong>'+safe(stage)+'</strong><small>天干坐支</small></article>';
    }).join('')+'</div>';
  }
  function renderDetails() {
    const engine=window.BaziEngine||{};
    const ps=lastChart.pillars||{};
    const dayGan=lastChart.meta?.dayMaster||ps.day?.ganzhi?.charAt(0);
    const labels=[['year','年柱'],['month','月柱'],['day','日柱'],['time','时柱']];
    const cards=labels.filter(([key])=>key!=='time'||!lastBirth?.unknownTime).map(([key,label])=>{
      const p=ps[key]||{};
      const branch=String(p.ganzhi||'').charAt(1);
      let stage='—';
      if(branch&&dayGan&&typeof engine.twelveStage==='function'){
        try{const result=engine.twelveStage(dayGan,branch);stage=result?.stage||'—';}catch(_){}
      }
      return '<div class="data-card"><h3>'+label+' · '+gzHtml(p.ganzhi)+'</h3><p>天干十神：'+safe(p.shiShenGan||'—')+'</p><p>藏干：'+(Array.isArray(p.hideGan)?p.hideGan.map(x=>{let god='';try{if(dayGan&&typeof engine.tenGodOf==='function')god=engine.tenGodOf(dayGan,x)||'';}catch(_){}return '<span class="chip '+elementClass(x)+'">'+safe(x)+(god?' · '+safe(god):'')+'</span>';}).join(''):'—')+'</p><p>纳音：'+safe(p.naYin||'—')+'</p><p>十二长生（以日干为参照）：<span class="chip '+elementClass(dayGan||'')+'">'+safe(stage)+'</span></p></div>';
    }).join('');
    const unknownNote=lastBirth?.unknownTime?'<div class="empty">出生时辰未知：本页不生成时柱，也不会把中午参考时刻当作真实时柱。</div>':'';

    let dayCard='';
    const dayGz=ps.day?.ganzhi;
    if(dayGz&&typeof engine.dayPillarProfile==='function'){
      try{
        const d=engine.dayPillarProfile(dayGz);
        if(d){
          const hidden=Array.isArray(d.hidden)?d.hidden.map(x=>'<span class="chip">'+safe(x.gan)+' · '+safe(x.god||'—')+'（'+safe(x.posCn)+'）</span>').join(''):'—';
          dayCard='<div class="data-card"><h3>日柱剖面 · '+safe(d.gz)+'</h3><p>日干坐支：'+safe(d.seatCn||'—')+'</p><p>日柱纳音：'+safe(d.nayin||'—')+' · 配对：'+safe(d.nayinPartner||'—')+'</p><p>日干坐支长生：'+safe(d.stage||'—')+'</p><p>日柱藏干十神：'+(hidden||'—')+'</p><p class="muted">坐支关系是五行生克分类，不直接等同婚姻或吉凶判断。</p></div>';
        }
      }catch(e){console.warn('日柱剖面读取失败：',e);}
    }

    const branchCards=[];
    if(typeof engine.branchProfile==='function'){
      labels.filter(([key])=>key!=='time'||!lastBirth?.unknownTime).forEach(([key,label])=>{
        const p=ps[key];
        const branch=p?.ganzhi?.charAt(1);
        if(!branch)return;
        try{
          const b=engine.branchProfile(branch);
          if(!b)return;
          const hidden=Array.isArray(b.hidden)?b.hidden.map(x=>'<span class="chip">'+safe(x.gan)+'（'+safe(x.posCn)+'）</span>').join(''):'—';
          const rules=[
            b.sixHe?.branch?'六合 '+b.sixHe.branch:'',
            b.clash?.branch?'六冲 '+b.clash.branch:'',
            b.harm?.branch?'六害 '+b.harm.branch:'',
            b.trine?.members?.length?'三合组 '+b.trine.members.join('、'):'',
            b.meeting?.members?.length?'三会组 '+b.meeting.members.join('、'):''
          ].filter(Boolean);
          branchCards.push('<div class="data-card"><h3>'+label+'地支 · '+safe(branch)+'</h3><p>五行 / 阴阳：'+safe(b.element||'—')+' / '+safe(b.polarity||'—')+'</p><p>生肖 / 方位：'+safe(b.animalCn||'—')+' / '+safe(b.dirCn||'—')+'</p><p>时辰范围：'+safe(b.hour?.text||'—')+' · 节令：'+safe(b.jie||'—')+' · '+safe(b.season||'—')+'</p><p>藏干：'+(hidden||'—')+'</p><p>地支规则资料：'+(rules.length?rules.map(x=>'<span class="chip">'+safe(x)+'</span>').join(''):'—')+'</p><p class="muted">以上合冲刑害与三合三会为该地支的规则资料；是否在命盘中实际构成，仍需结合参与地支判断。</p></div>');
        }catch(e){console.warn('地支剖面读取失败：',e);}
      });
    }

    let kongWangCard='';
    if(dayGz&&typeof engine.kongWangOfDayGz==='function'){
      try{
        const kw=engine.kongWangOfDayGz(dayGz);
        if(kw&&Array.isArray(kw.voids)){
          const matched=labels.filter(([key])=>key!=='time'||!lastBirth?.unknownTime).map(([key,label])=>{
            const branch=ps[key]?.ganzhi?.charAt(1);
            return branch&&kw.voids.includes(branch)?label+'（'+branch+'）':null;
          }).filter(Boolean);
          kongWangCard='<div class="data-card"><h3>日柱旬空</h3><p>旬首：'+safe(kw.xunStart||'—')+'</p><p>旬空地支：'+kw.voids.map(safe).join('、')+'</p><p>本命命中：'+(matched.length?matched.map(safe).join('、'):'本命已知柱未见旬空地支')+'</p><p class="muted">旬空以日柱所在旬计算；未知时辰不参与命中判断。</p></div>';
        }
      }catch(e){console.warn('日柱旬空读取失败：',e);}
    }

    // 十神 × 宫位规则矩阵：调用引擎 tenGodPillarProfile，按本命日主取对应行。
    // 日柱为日主本身，不套用年/月/时柱位矩阵；表为规则参考，不对本命柱位下断语。
    function renderTenGodMatrix() {
      const engine=window.BaziEngine||{};
      if(typeof engine.tenGodPillarProfile!=='function'||!Array.isArray(engine.TEN_GOD_ORDER)||!Array.isArray(engine.PILLAR_POS)) return '';
      const dayGan=lastChart?.meta?.dayMaster||lastChart?.pillars?.day?.ganzhi?.charAt(0);
      if(!dayGan) return '';
      const presentGods=new Set();
      try{
        const ps=lastChart?.pillars||{};
        for(const k of ['year','month','day','time']){
          const p=ps[k]; if(!p) continue;
          if(p.shiShenGan) presentGods.add(p.shiShenGan);
          if(Array.isArray(p.hideGan)) p.hideGan.forEach(g=>{if(typeof engine.tenGodOf==='function'){const god=engine.tenGodOf(dayGan,g);if(god) presentGods.add(god);}});
        }
      }catch(_){}
      const posDefs=engine.PILLAR_POS;
      const cards=engine.TEN_GOD_ORDER.map(god=>{
        let groupCn='';
        let posRows='';
        posDefs.forEach((pd,pi)=>{
          let p2=null; try{p2=engine.tenGodPillarProfile(god,pd.id);}catch(_){}
          if(!p2||!Array.isArray(p2.rows)) return;
          if(pi===0) groupCn=p2.groupCn||'';
          const row=p2.rows.find(r=>r.dayGan===dayGan);
          if(!row) return;
          const el=['木','火','土','金','水'].includes(row.ganElement)?row.ganElement:'土';
          posRows+='<div class="tg-row"><span class="tg-pos">'+safe(pd.palaceCn||pd.cn||'—')+'</span><b class="tg-gan el-'+el+'">'+safe(row.gan)+'</b><small class="tg-attr">'+safe(row.ganElement||'—')+' · '+safe(row.ganPolarity||'—')+'</small><em class="tg-rel">'+safe(row.relation||'—')+'</em></div>';
        });
        if(!posRows) return null;
        return '<div class="data-card tg-card'+(presentGods.has(god)?' tg-present':'')+'"><h3>'+safe(god)+(groupCn?'<span class="chip">'+safe(groupCn)+'</span>':'')+(presentGods.has(god)?'<span class="chip tg-now">本命现</span>':'')+'</h3><div class="tg-rows">'+posRows+'</div></div>';
      }).filter(Boolean);
      if(!cards.length) return '';
      return '<details class="ten-god-matrix"><summary><span>十神 × 宫位资料矩阵</span><small>规则参考 · 以本命日主对照</small></summary><p class="muted">本表为引擎十神柱位规则查询矩阵：同一十神落在年、月、时柱的传统宫位含义对照，以本命日主'+safe(dayGan)+'为参照取对应天干。日柱为日主本身，不套用此矩阵。「本命现」表示该十神在当前命盘天干或藏干中实际出现。此表是规则资料，不是对本命柱位的直接断语。</p><div class="tg-grid">'+cards.join('')+'</div></details>';
    }

    return '<h3 class="subhead">藏干、十神与十二长生</h3><p class="muted">十二长生以日干为参照；以下为四柱相关的补充资料。</p><div class="data-grid">'+unknownNote+cards+dayCard+branchCards.join('')+kongWangCard+'</div>'+renderTenGodMatrix()+'<p class="muted">地支关系资料不代表命盘已构成相应组合；旬空按日柱统一计算。排盘资料在当前浏览器本地生成。</p>';
  }
  function renderRelations() {
    const engine=window.BaziEngine||{};
    const natalLabels=[['year','年柱'],['month','月柱'],['day','日柱'],['time','时柱']];
    const participants=natalLabels
      .filter(([key])=>key!=='time'||!(lastBirth&&lastBirth.unknownTime))
      .map(([key,label])=>{
        const p=lastChart.pillars&&lastChart.pillars[key];
        return p&&p.ganzhi?{id:'natal-'+key,layer:'本命',label,gz:p.ganzhi,key}:null;
      }).filter(Boolean);
    const currentLuck=lastLuck&&lastLuck.current&&lastLuck.current.pill;
    const selectedLuck=getSelectedLuckPillar();
    if(selectedLuck&&selectedLuck.ganzhi&&selectedLuck.ganzhi.length>=2){
      participants.push({id:'luck-selected',layer:'所选大运',label:'第'+selectedLuck.index+'步大运',gz:selectedLuck.ganzhi,index:selectedLuck.index});
    }
    const annualInfo=getCurrentAnnualInfo();
    const currentYearError=annualInfo.error;
    const activeAnnualYear=selectedAnnualYear==null?annualInfo.year:selectedAnnualYear;
    let selectedYearProfile=null;
    if(activeAnnualYear!=null){try{selectedYearProfile=engine.yearProfile(activeAnnualYear);}catch(_){}}
    if(selectedYearProfile&&selectedYearProfile.ganzhi){
      participants.push({id:'annual-selected',layer:'所选流年',label:'流年 '+selectedYearProfile.year,gz:selectedYearProfile.ganzhi,year:activeAnnualYear});
    }
    const monthItem=getActiveMonthItem();
    if(monthItem&&monthItem.ganzhi){
      participants.push({id:'month-selected',layer:'所选流月',label:'第'+monthItem.ordinal+'节月',gz:monthItem.ganzhi,ordinal:monthItem.ordinal});
    }
    const relationBuckets=[
      {id:'natal-internal',label:'本命内部关系',description:'四柱之间的两两关系',items:[]},
      {id:'natal-luck',label:'本命与大运关系',description:'本命四柱与当前所选大运的关系',items:[]},
      {id:'natal-annual',label:'本命与流年关系',description:'本命四柱与当前所选流年的关系',items:[]},
      {id:'luck-annual',label:'大运与流年关系',description:'所选大运与所选流年之间的关系',items:[]},
      {id:'natal-month',label:'本命与流月关系',description:'本命四柱与当前所选流月的关系',items:[]},
      {id:'luck-month',label:'大运与流月关系',description:'所选大运与所选流月之间的关系',items:[]},
      {id:'annual-month',label:'流年与流月关系',description:'所选流年与所选流月之间的关系',items:[]}
    ];
    const bucketFor=(a,b)=>{
      const natalA=a.id.startsWith('natal-'),natalB=b.id.startsWith('natal-');
      const luckA=a.id==='luck-selected',luckB=b.id==='luck-selected';
      const annualA=a.id==='annual-selected',annualB=b.id==='annual-selected';
      const monthA=a.id==='month-selected',monthB=b.id==='month-selected';
      if(natalA&&natalB)return relationBuckets[0];
      if((natalA&&luckB)||(natalB&&luckA))return relationBuckets[1];
      if((natalA&&annualB)||(natalB&&annualA))return relationBuckets[2];
      if((luckA&&annualB)||(luckB&&annualA))return relationBuckets[3];
      if((natalA&&monthB)||(natalB&&monthA))return relationBuckets[4];
      if((luckA&&monthB)||(luckB&&monthA))return relationBuckets[5];
      if((annualA&&monthB)||(annualB&&monthA))return relationBuckets[6];
      return null;
    };
    for(let i=0;i<participants.length;i++) for(let j=i+1;j<participants.length;j++){
      const a=participants[i],b=participants[j];
      let sr=[],br=[];
      try{if(typeof engine.stemRelation==='function')sr=engine.stemRelation(a.gz[0],b.gz[0])||[];}catch(_){}
      try{if(typeof engine.branchRelations==='function')br=engine.branchRelations(a.gz[1],b.gz[1])||[];}catch(_){}
      // 六破在引擎独立表中；补入两两关系，和「大运 / 流年」联动视图保持同一口径。
      if(engine.BRANCH_BREAK&&engine.BRANCH_BREAK[a.gz[1]]===b.gz[1]&&!br.some(x=>x.type==='六破'))br.push({type:'六破',typeEn:'six break'});
      const describeRelation=(x,layer)=>{
        const type=String(x.type||'');
        const element=x.element?'；对应五行：'+x.element:'';
        const kind=x.kind?'；细分类型：'+x.kind:'';
        const descriptions={
          '天干五合':'传统天干五合规则将这两个天干列为配对关系'+element+'。这只表示五合规则命中，不代表已经合化；按简化规则归向为和顺。',
          '天干相冲':'传统天干相冲规则将这两个天干列为相冲配对。这里只记录规则命中，按简化规则归向为多阻，不作具体应事断语。',
          '六合':'传统地支六合规则将这两个地支列为配对关系'+element+'。这里只表示六合规则命中，不代表已经合化；按简化规则归向为和顺。',
          '六冲':'传统地支六冲规则将这两个地支列为相冲配对。这里只记录规则命中，按简化规则归向为多阻，不作具体应事断语。',
          '六害':'传统地支六害规则将这两个地支列为相害配对。这里只记录规则命中，按简化规则归向为多阻，不作具体应事断语。',
          '相刑':'传统相刑分类将这两个地支归入同一刑组'+kind+'。这里只说明规则归组，按简化规则归向为多阻，不扩展为现实事件判断。',
          '自刑':'传统自刑规则包含该地支；此项表示同一地支触发自刑规则，按简化规则归向为自阻、宜自省，不作具体应事断语。',
          '六破':'传统六破规则将这两个地支列为相破配对。这里只记录规则命中，按简化规则归向为多阻，不作具体应事断语；六破与六合在寅亥、巳申两组可能同时命中，本页分别列出。',
          '半三合':'按传统三合分类，这两个不同地支同属一组三合，故标记为半三合'+element+'。此类规则在不同流派中存在争议；不等于三支齐全或合化成立，归向偏吉而力弱。'
        };
        const punishmentNameNote=type==='相刑'&&['恃势之刑','无恩之刑'].includes(x.kind)
          ?' 刑名提示：部分典籍与流派对寅巳申、丑戌未两组刑名存在互换说法；本站按所采用的规则名称展示，具体分组以实际成员为准。'
          :'';
        const source=layer==='天干'
          ?'规则说明：按传统天干关系分类整理；吉凶归向为简化参考。'
          :'规则说明：按传统地支关系分类整理；部分刑名与半合条件存在流派差异，吉凶归向为简化参考。';
        return {label:layer+' '+type+(x.kind?' · '+x.kind:'')+(x.element?' · '+x.element:''),description:(descriptions[type]||'本站识别到该关系类别；目前仅展示名称与简化归向。')+punishmentNameNote,source,omen:relationOmen(x)};
      };
      const items=sr.map(x=>describeRelation(x,'天干')).concat(br.map(x=>describeRelation(x,'地支')));
      const bucket=bucketFor(a,b);
      if(items.length&&bucket){
        bucket.items.push('<div class="data-card relation-result"><div class="relation-result-heading"><span class="relation-icon" aria-hidden="true">⟷</span><strong>命中关系</strong></div><div class="relation-participants">'+locateButton(a)+'<span class="relation-connector">与</span>'+locateButton(b)+'</div><div class="relation-result-items">'+items.map(x=>'<div class="relation-explanation">'+(x.omen&&x.omen.label&&x.omen.label!=='—'?'<span class="chip omen omen-'+safe(x.omen.tone)+'">'+safe(x.omen.label)+'</span>':'')+'<span class="chip">'+safe(x.label)+'</span><p>'+safe(x.description)+'</p><small>'+safe(x.source)+'</small></div>').join('')+'</div></div>');
      }
    }
    const pairCount=relationBuckets.reduce((sum,b)=>sum+b.items.length,0);
    function locateButton(p){let attrs='';if(p.id.startsWith('natal-'))attrs=' data-locate-kind="natal" data-locate-key="'+safe(p.key)+'"';else if(p.id==='luck-selected')attrs=' data-locate-kind="luck" data-locate-value="'+safe(p.index)+'"';else if(p.id==='annual-selected')attrs=' data-locate-kind="annual" data-locate-value="'+safe(p.year)+'"';else if(p.id==='month-selected')attrs=' data-locate-kind="month" data-locate-value="'+safe(p.ordinal)+'"';return '<button type="button" class="relation-locator"'+attrs+'>'+safe(p.layer)+' · '+safe(p.label)+' '+gzHtml(p.gz)+'<span aria-hidden="true"> ↗</span></button>';}
    const branches=participants.map(p=>({branch:p.gz[1],participant:p}));
    const groupCards=[];
    [['三合',engine.BRANCH_TRINE],['三会',engine.BRANCH_MEETING]].forEach(([name,defs])=>{
      if(!Array.isArray(defs))return;
      defs.forEach(g=>{
        const members=Array.isArray(g.branches)?g.branches:[];
        if(members.length!==3||!members.every(branch=>branches.some(x=>x.branch===branch)))return;
        const sources=members.map(branch=>{
          const found=branches.filter(x=>x.branch===branch);
          return '<div class="relation-group-member"><strong>'+safe(branch)+'</strong>'+found.map(x=>locateButton(x.participant)).join('')+'</div>';
        });
        groupCards.push('<div class="data-card relation-group-card"><h3>'+safe(name)+' · '+safe(g.element||'')+'</h3><p>组合成员：'+safe(members.join('、'))+'</p><div class="relation-group-members">'+sources.join('')+'</div><p class="muted">三个不同成员均在本命、所选大运、所选流年或所选流月实际出现；这里只提示组合成员齐备，不判断合化或吉凶。</p><small class="relation-evidence">规则说明：本站按传统三合、三会组合分类识别；'+(g.element?'对应五行 '+safe(g.element)+'。':'')+(g.dirCn?'方位 '+safe(g.dirCn)+'。':'')+'此处说明的是组合成员是否齐备，不作为古籍原文或合化结论。</small></div>');
      });
    });
    const layerStatus=[
      '<span class="chip">本命 '+participants.filter(p=>p.layer==='本命').length+' 柱</span>',
      '<span class="chip">'+(selectedLuck?'已选大运 '+selectedLuck.ganzhi:(currentLuck?'当前大运未选':'当前未起运/无当前大运'))+'</span>',
      '<span class="chip">'+(selectedYearProfile?'已选流年 '+selectedYearProfile.ganzhi:'流年不可用')+'</span>',
      '<span class="chip">'+(monthItem?'已选流月 '+monthItem.ganzhi:'流月未纳入')+'</span>'
    ].join('');
    const selectorYears=getAnnualYearList();
    const relationSections=relationBuckets.filter(b=>b.items.length).map(b=>'<section class="relation-category" id="relation-'+b.id+'"><div class="relation-category-heading"><div><h4>'+safe(b.label)+'</h4><p class="muted">'+safe(b.description)+'</p></div><span class="relation-count">'+b.items.length+' 项</span></div><div class="relation-category-grid">'+b.items.join('')+'</div></section>').join('');
    const overview=[
      {id:'natal-internal',label:'本命内部',count:relationBuckets[0].items.length},
      {id:'natal-luck',label:'本命 × 大运',count:relationBuckets[1].items.length},
      {id:'natal-annual',label:'本命 × 流年',count:relationBuckets[2].items.length},
      {id:'luck-annual',label:'大运 × 流年',count:relationBuckets[3].items.length},
      {id:'natal-month',label:'本命 × 流月',count:relationBuckets[4].items.length},
      {id:'luck-month',label:'大运 × 流月',count:relationBuckets[5].items.length},
      {id:'annual-month',label:'流年 × 流月',count:relationBuckets[6].items.length},
      {id:'triads',label:'三合 / 三会',count:groupCards.length}
    ];
    const overviewHtml=overview.map(x=>'<button type="button" class="relation-overview-item" data-relation-jump="'+x.id+'" '+(x.count?'':'disabled')+'><span>'+safe(x.label)+'</span><strong>'+x.count+'</strong></button>').join('');
    return '<h3 class="subhead">本命 · 大运 · 流年 · 流月关系</h3><p class="muted">本命四柱固定不变；大运、流年、流月共用上方岁运时间轴与下方选择器。默认定位当前大运、当前流年与第一步流月；切换任一运柱都会同步更新。未知时辰、未起运或无法确认的对象不会被补造；关系命中不代表合化成立，也不直接代表吉凶。</p>'+renderTimelineSelectors({luck:true,annual:true,annualYears:selectorYears,month:true,months:selectedYearProfile&&Array.isArray(selectedYearProfile.months)?selectedYearProfile.months:[]})+'<div class="data-card"><div class="annual-relations">'+layerStatus+'</div>'+(currentYearError?'<p class="muted">当前流年资料暂不可用：'+safe(currentYearError)+'</p>':'')+'</div><div class="relation-overview"><div class="relation-overview-title"><strong>关系总览</strong><span class="muted">共 '+pairCount+' 项两两关系 · '+groupCards.length+' 组三支组合</span></div><div class="relation-overview-grid">'+overviewHtml+'</div></div>'+(relationSections||'<div class="empty">当前参与对象之间未命中已收录的两两干支关系。</div>')+(groupCards.length?'<section class="relation-category" id="relation-triads"><div class="relation-category-heading"><div><h4>三合 / 三会组合</h4><p class="muted">按实际出现的三个成员分组展示来源</p></div><span class="relation-count">'+groupCards.length+' 组</span></div><div class="relation-category-grid">'+groupCards.join('')+'</div></section>':'')+'<div class="customer-note"><span class="note-mark">金</span><div><strong>关系说明与依据</strong><p>两两关系按传统天干、地支分类规则识别；三合、三会则检查相应组合成员是否齐备。页面只展示符合条件的关系，不据此直接推断合化或吉凶。</p><p>本页的规则说明是对传统分类的简要整理，并非《渊海子平》原文逐字引述。古籍参考请查看本知识库对应条目的书名与篇目说明。</p></div></div>';
  }
  function renderShensha() {
    const engine=window.BaziEngine||{};
    if(typeof engine.shenshaScan!=='function') return '<div class="empty">当前版本暂时无法显示神煞资料，请以其他排盘信息为准。</div>';
    const labels=[['year','年柱'],['month','月柱'],['day','日柱'],['time','时柱']];
    const gz=labels.map(([key])=>{
      const p=lastChart.pillars&&lastChart.pillars[key];
      return p&&p.ganzhi?p.ganzhi:'';
    });
    let hits=[];
    try { hits=engine.shenshaScan(gz)||[]; } catch(e) { console.warn('神煞扫描失败：',e); }
    if(!Array.isArray(hits)) hits=[];
    const cards=hits.map(hit=>'<div class="data-card shensha-card"><div class="luck-card-top"><h3><span class="relation-icon" aria-hidden="true">✧</span>'+safe(hit.cn||hit.key||'未命名神煞')+'</h3><span class="chip">'+safe(hit.where||'命中位置未返回')+'</span></div><p>查法提示：'+safe(hit.anchor||'按传统干支条件查取')+'</p><p class="muted">此处仅列出符合条件的神煞名称与所在柱位，不单独据此判定吉凶。</p></div>').join('');
    return '<h3 class="subhead">神煞扫描</h3><p class="muted">本页按传统神煞规则整理四柱中的相关标记。不同典籍与流派对部分神煞的起法和名称存在差异，结果仅供查询参考，不单独作为吉凶结论。</p><div class="shensha-summary"><span>四柱已扫描</span><strong>'+gz.filter(Boolean).length+' / 4</strong><span>命中规则</span><strong>'+hits.length+'</strong></div><div class="data-grid">'+(cards||'<div class="empty">当前四柱没有显示符合条件的神煞标记。</div>')+'</div>';
  }
  function getBasicLuckTrend(p) {
    const unknown = (lastBirth && lastBirth.unknownTime) || (lastFavorable && lastFavorable.unknownTime);
    if (unknown) return {grade:'暂不判断',tone:'unknown',reason:'出生时辰未知，当前为三柱参考；免费版不提供趋势分级。'};
    if (!p || !lastFavorable || !lastFavorable.score || !lastFavorable.fuYang) return {grade:'暂不判断',tone:'unknown',reason:'基础扶抑参考或大运五行资料不完整，暂不生成趋势提示。'};
    const verdict=lastFavorable.score.verdict;
    if (verdict!=='strong' && verdict!=='weak') return {grade:'暂不判断',tone:'unknown',reason:'现有简化扶抑参考未给出明确方向，暂不生成有利或谨慎等级。'};
    const favorable=new Set((lastFavorable.fuYang.favorable||[]).map(x=>x&&x.element).filter(Boolean));
    const unfavorable=new Set((lastFavorable.fuYang.unfavorable||[]).map(x=>x&&x.element).filter(Boolean));
    const stemElement=p.element||elementFor[p.stem];
    const branchElement=p.branchElement||elementFor[p.branch];
    const valid=['木','火','土','金','水'];
    if (!valid.includes(stemElement) || !valid.includes(branchElement)) return {grade:'暂不判断',tone:'unknown',reason:'大运天干或地支五行资料不完整，暂不生成趋势提示。'};
    // ① 五行阵营方向（原有）：按喜用神元素判断有利/谨慎/中性
    const direction=element=>{const isFav=favorable.has(element),isUnfav=unfavorable.has(element);if(isFav===isUnfav)return 'none';return isFav?'favorable':'cautious';};
    const stemDirection=direction(stemElement),branchDirection=direction(branchElement);
    const stemText='天干'+p.stem+'（'+stemElement+'）';
    const branchText='地支'+p.branch+'（主气'+branchElement+'）';
    // ② 十神层面（子平扶抑）：身弱喜印比帮身、忌财官食伤耗身；身旺喜财官食伤泄耗、忌印比助旺。
    const helpGods=['正印','偏印','比肩','劫财'];
    const drainGods=['正财','偏财','正官','七杀','食神','伤官'];
    const stemGod=(p.stemTenGod&&p.stemTenGod.god)||'';
    const branchGod=(p.branchTenGod&&p.branchTenGod.god)||'';
    const strength=verdict==='weak'?'身弱':(verdict==='strong'?'身旺':'中和');
    const godSignal=god=>{
      if(!god) return 'none';
      const isHelp=helpGods.includes(god),isDrain=drainGods.includes(god);
      if(!isHelp&&!isDrain) return 'none';
      const helpful=(verdict==='weak'&&isHelp)||(verdict==='strong'&&isDrain);
      const harmful=(verdict==='weak'&&isDrain)||(verdict==='strong'&&isHelp);
      return helpful?'favorable':(harmful?'cautious':'none');
    };
    const stemGodSignal=godSignal(stemGod),branchGodSignal=godSignal(branchGod);
    const godParts=[];
    if(stemGod) godParts.push('天干十神'+stemGod+(stemGodSignal==='favorable'?'（'+strength+'喜用）':stemGodSignal==='cautious'?'（'+strength+'忌神）':'（不参与喜忌单判）'));
    if(branchGod) godParts.push('地支十神'+branchGod+(branchGodSignal==='favorable'?'（'+strength+'喜用）':branchGodSignal==='cautious'?'（'+strength+'忌神）':'（不参与喜忌单判）'));
    // ③ 汇总五行方向 + 十神喜忌信号，综合定档
    let favorableSignals=0,cautiousSignals=0;
    [stemDirection,branchDirection].forEach(d=>{if(d==='favorable')favorableSignals++;else if(d==='cautious')cautiousSignals++;});
    [stemGodSignal,branchGodSignal].forEach(d=>{if(d==='favorable')favorableSignals++;else if(d==='cautious')cautiousSignals++;});
    let grade,tone;
    if(favorableSignals>=3&&cautiousSignals===0){grade='明显偏有利';tone='favorable';}
    else if(favorableSignals>cautiousSignals&&favorableSignals>=2){grade='基础偏有利';tone='favorable';}
    else if(cautiousSignals>=3&&favorableSignals===0){grade='明显偏谨慎';tone='cautious';}
    else if(cautiousSignals>favorableSignals&&cautiousSignals>=2){grade='基础偏谨慎';tone='cautious';}
    else {grade='因素交错';tone='mixed';}
    const directionCn=d=>d==='favorable'?'偏喜用方向':d==='cautious'?'偏忌神方向':'方向中性';
    const detail=[stemText+'五行'+directionCn(stemDirection),branchText+'五行'+directionCn(branchDirection)].concat(godParts);
    const helpDrainCn=strength==='身弱'?'以印比帮身为喜、财官食伤为忌':'以财官食伤泄耗为喜、印比为忌';
    return {grade,tone,reason:'当前命局判定为'+strength+'（'+helpDrainCn+'）。综合五行方向与十神喜忌：'+detail.join('；')+'。据此给出一档倾向供传统文化参考，不作具体断语。'};
  }
  // 统一的本命—大运—流年联动视图：只呈现引擎已收录的两两干支关系及三支组合成员，不推断合化或具体吉凶。
  function renderLayerLinkage() {
    const engine=window.BaziEngine||{};
    const participants=[];
    const natalLabels=[['year','年柱'],['month','月柱'],['day','日柱'],['time','时柱']];
    natalLabels.filter(([key])=>key!=='time'||!(lastBirth&&lastBirth.unknownTime)).forEach(([key,label])=>{
      const p=lastChart&&lastChart.pillars&&lastChart.pillars[key];
      if(p&&p.ganzhi&&p.ganzhi.length>=2) participants.push({id:'natal-'+key,layer:'本命',label,gz:p.ganzhi,key});
    });
    const luck=getSelectedLuckPillar();
    if(luck&&luck.ganzhi&&luck.ganzhi.length>=2) participants.push({
      id:'luck-selected',layer:'所选大运',label:'第'+luck.index+'步大运',gz:luck.ganzhi,index:luck.index
    });
    const annualInfo=getCurrentAnnualInfo();
    const year=selectedAnnualYear==null?annualInfo.year:selectedAnnualYear;
    let profile=null;
    if(year!=null&&typeof engine.yearProfile==='function'){try{profile=engine.yearProfile(year);}catch(_){}}
    if(profile&&profile.ganzhi&&profile.ganzhi.length>=2) participants.push({
      id:'annual-selected',layer:'所选流年',label:'流年 '+profile.year,gz:profile.ganzhi,year
    });
    const monthItem=getActiveMonthItem();
    if(monthItem&&monthItem.ganzhi&&monthItem.ganzhi.length>=2) participants.push({
      id:'month-selected',layer:'所选流月',label:'第'+monthItem.ordinal+'节月',gz:monthItem.ganzhi,ordinal:monthItem.ordinal
    });

    function locate(p){
      let attrs='';
      if(p.id.indexOf('natal-')===0) attrs=' data-locate-kind="natal" data-locate-key="'+safe(p.key)+'"';
      else if(p.id==='luck-selected') attrs=' data-locate-kind="luck" data-locate-value="'+safe(p.index)+'"';
      else if(p.id==='annual-selected') attrs=' data-locate-kind="annual" data-locate-value="'+safe(p.year)+'"';
      else if(p.id==='month-selected') attrs=' data-locate-kind="month" data-locate-value="'+safe(p.ordinal)+'"';
      return '<button type="button" class="relation-locator"'+attrs+'>'+safe(p.layer)+' · '+safe(p.label)+' '+gzHtml(p.gz)+'<span aria-hidden="true"> ↗</span></button>';
    }
    // 四柱位置说明采用常见传统宫位口径，仅提示关系落点，不据此推断具体事件。
    const pillarPosition={
      year:{name:'年柱',scope:'家族背景、早年环境'},
      month:{name:'月柱',scope:'成长环境、父母手足与事业环境'},
      day:{name:'日柱',scope:'自身状态与伴侣关系'},
      time:{name:'时柱',scope:'子女、晚年与后续发展'}
    };
    function positionNote(p){
      if(!p||!p.key||!pillarPosition[p.key])return '';
      const info=pillarPosition[p.key];
      return '<span class="relation-position-chip">'+safe(info.name)+'</span><span class="relation-position-scope">'+safe(info.scope)+'</span>';
    }
    const buckets=[
      {id:'natal-internal',label:'原局内部',description:'四柱之间的关系',items:[]},
      {id:'natal-luck',label:'原局 × 大运',description:'所选大运与原局各柱的关系',items:[]},
      {id:'natal-annual',label:'原局 × 流年',description:'所选流年与原局各柱的关系',items:[]},
      {id:'luck-annual',label:'大运 × 流年',description:'所选大运与所选流年的关系',items:[]},
      {id:'natal-month',label:'原局 × 流月',description:'所选流月与原局各柱的关系',items:[]},
      {id:'luck-month',label:'大运 × 流月',description:'所选大运与所选流月的关系',items:[]},
      {id:'annual-month',label:'流年 × 流月',description:'所选流年与所选流月的关系',items:[]}
    ];
    function bucketFor(a,b){
      const an=a.id.indexOf('natal-')===0,bn=b.id.indexOf('natal-')===0;
      const la=a.id==='luck-selected',lb=b.id==='luck-selected';
      const aa=a.id==='annual-selected',ab=b.id==='annual-selected';
      const ma=a.id==='month-selected',mb=b.id==='month-selected';
      if(an&&bn)return buckets[0];
      if((an&&lb)||(bn&&la))return buckets[1];
      if((an&&ab)||(bn&&aa))return buckets[2];
      if((la&&ab)||(lb&&aa))return buckets[3];
      if((an&&mb)||(bn&&ma))return buckets[4];
      if((la&&mb)||(lb&&ma))return buckets[5];
      if((aa&&mb)||(ab&&ma))return buckets[6];
      return null;
    }
    for(let i=0;i<participants.length;i++){
      for(let j=i+1;j<participants.length;j++){
        const a=participants[i],b=participants[j],bucket=bucketFor(a,b);
        if(!bucket)continue;
        let stems=[],branches=[];
        try{if(typeof engine.stemRelation==='function')stems=engine.stemRelation(a.gz[0],b.gz[0])||[];}catch(_){}
        try{if(typeof engine.branchRelations==='function')branches=engine.branchRelations(a.gz[1],b.gz[1])||[];}catch(_){}
        // 六破在引擎独立规则表中；这里补入逐柱关系展示，不改动排盘引擎。
        if(engine.BRANCH_BREAK&&engine.BRANCH_BREAK[a.gz[1]]===b.gz[1]){
          branches.push({type:'六破',typeEn:'six break'});
        }
        const pairStage=(()=>{
          const an=a.id.indexOf('natal-')===0,bn=b.id.indexOf('natal-')===0;
          if(an&&bn)return '原局固有';
          if((an&&b.id==='luck-selected')||(bn&&a.id==='luck-selected'))return '大运与原局该柱发生作用';
          if((an&&b.id==='annual-selected')||(bn&&a.id==='annual-selected'))return '流年与原局该柱发生作用';
          if((an&&b.id==='month-selected')||(bn&&a.id==='month-selected'))return '流月与原局该柱发生作用';
          if((a.id==='luck-selected'&&b.id==='annual-selected')||(b.id==='luck-selected'&&a.id==='annual-selected'))return '大运与流年直接作用';
          if((a.id==='luck-selected'&&b.id==='month-selected')||(b.id==='luck-selected'&&a.id==='month-selected'))return '大运与流月直接作用';
          if((a.id==='annual-selected'&&b.id==='month-selected')||(b.id==='annual-selected'&&a.id==='month-selected'))return '流年与流月直接作用';
          return '跨层关系';
        })();
        const hits=stems.map(x=>'天干 · '+x.type+(x.element?'（'+x.element+'）':''))
          .concat(branches.map(x=>{
            let type=x.type;
            // 六害在部分命理语境中也称相穿；并列标明，避免把术语差异误认为另一组地支。
            if(type==='六害')type='六害（又称相穿）';
            // 三合缺中神时为拱合；含中神的两支才标作半三合，避免把两种结构混称。
            if(type==='半三合'&&Array.isArray(engine.BRANCH_TRINE)){
              const group=engine.BRANCH_TRINE.find(g=>Array.isArray(g.branches)&&g.branches.includes(a.gz[1])&&g.branches.includes(b.gz[1]));
              if(group&&group.branches[1]!==a.gz[1]&&group.branches[1]!==b.gz[1])type='拱合';
            }
            return '地支 · '+type+(x.kind?'（'+x.kind+'）':'')+(x.element?'（'+x.element+'）':'');
          }));
        if(!hits.length)continue;
        const natalPositions=[a,b].filter(p=>p.key&&pillarPosition[p.key]);
        const positionHtml=natalPositions.length
          ? '<div class="relation-position-note"><strong>原局落点</strong>'+natalPositions.map(p=>'<span class="relation-position-item">'+positionNote(p)+'</span>').join('')+'</div>'
          : '<div class="relation-position-note"><strong>原局落点</strong><span class="relation-position-scope">此项为岁运各层之间的关系，不直接落在某一原局柱位。</span></div>';
        bucket.items.push('<article class="data-card relation-result"><div class="relation-participants">'+locate(a)+'<span class="relation-connector">与</span>'+locate(b)+'</div>'+positionHtml+'<div class="relation-stage-note"><strong>作用阶段：</strong>'+safe(pairStage)+'</div><div class="relation-result-items">'+hits.map(x=>'<div class="relation-explanation"><span class="chip">'+safe(x)+'</span></div>').join('')+'</div><p class="muted">这里只标明两柱之间已收录的干支关系及其来源层级。六害亦有称相穿的用法；六破与六合在部分地支组合中可能并列出现，本站分别展示。关系不等于合化，也不单独代表吉凶。</p></article>');
      }
    }
    const pillarGroups=[
      {key:'year',label:'年柱',scope:'家族背景、早年环境'},
      {key:'month',label:'月柱',scope:'成长环境、父母手足与事业环境'},
      {key:'day',label:'日柱',scope:'自身状态与伴侣关系'},
      {key:'time',label:'时柱',scope:'子女、晚年与后续发展'}
    ].filter(g=>!(g.key==='time'&&lastBirth&&lastBirth.unknownTime)).map(g=>{
      const natalId='natal-'+g.key;
      const related=buckets.filter(b=>b.id==='natal-luck'||b.id==='natal-annual'||b.id==='natal-month').flatMap(b=>b.items).filter(card=>card.includes('data-locate-key="'+g.key+'"'));
      return {...g,items:related};
    });
    const branchSources=participants.map(p=>({branch:p.gz[1],participant:p}));
    const combinations=[];
    function groupCard(name,group,present,state,note,stage){
      const members=Array.isArray(group.branches)?group.branches:[];
      const sources=members.filter(branch=>present.includes(branch)).map(branch=>{
        const found=branchSources.filter(x=>x.branch===branch);
        return '<div class="relation-group-member"><strong>'+safe(branch)+'</strong>'+found.map(x=>locate(x.participant)).join('')+'</div>';
      });
      return '<article class="data-card relation-group-card"><h4>'+safe(name)+' · '+safe(group.element||group.kind||'')+'</h4><p><strong>'+safe(state)+'</strong>　成员：'+safe(present.join('、'))+'</p><p class="relation-group-stage"><span class="chip">形成阶段：'+safe(stage||'当前结构')+'</span></p><div class="relation-group-members">'+sources.join('')+'</div><p class="muted">'+safe(note)+'</p></article>';
    }
    const presentBranches=[...new Set(branchSources.map(x=>x.branch))];
    const natalBranches=new Set(branchSources.filter(x=>x.participant.id.indexOf('natal-')===0).map(x=>x.branch));
    const beforeAnnualBranches=new Set(branchSources.filter(x=>{
      const id=x.participant.id;
      return id.indexOf('natal-')===0||id==='luck-selected';
    }).map(x=>x.branch));
    function formationStage(members,requiredCount){
      const countIn=set=>members.filter(branch=>set.has(branch)).length;
      const natalCount=countIn(natalBranches);
      const beforeAnnualCount=countIn(beforeAnnualBranches);
      const totalCount=countIn(new Set(presentBranches));
      if(natalCount>=requiredCount){
        const repeated=branchSources.some(x=>x.participant.id.indexOf('natal-')!==0&&members.includes(x.branch));
        return repeated?'原局固有 · 岁运同支再现':'原局固有';
      }
      if(beforeAnnualCount>=requiredCount)return requiredCount===3?'大运加入后形成完整组合':'大运加入后出现第二支';
      if(totalCount>=requiredCount)return requiredCount===3?'流年或流月加入后形成完整组合':'流年或流月加入后出现第二支';
      if(natalCount>0)return '原局已有部分成员';
      if(beforeAnnualCount>0)return '大运参与后出现部分成员';
      return '流年或流月参与后出现部分成员';
    }
    // 三合：三支齐备记完整三合；两支含中神为半三合，缺中神为拱合。
    (Array.isArray(engine.BRANCH_TRINE)?engine.BRANCH_TRINE:[]).forEach(group=>{
      const members=Array.isArray(group.branches)?group.branches:[];
      if(members.length!==3)return;
      const present=members.filter(branch=>presentBranches.includes(branch));
      if(present.length===3){
        combinations.push(groupCard('三合',group,present,'三支齐备','三合成员已齐；是否合化仍须结合月令、旺衰及全局条件判断。',formationStage(members,3)));
      }else if(present.length===2){
        const hasCenter=present.includes(members[1]);
        combinations.push(groupCard(hasCenter?'半三合':'拱合',group,present,hasCenter?'半三合':'拱合（缺中神）',
          hasCenter?'两支同属一组三合且包含中神，作为半三合结构提示。':'两支同属一组三合但缺少中神，作为拱合结构提示；不等同完整三合。',formationStage(members,2)));
      }
    });
    // 三会：两支同方仅提示方位相连，三支齐备才列为完整三会。
    (Array.isArray(engine.BRANCH_MEETING)?engine.BRANCH_MEETING:[]).forEach(group=>{
      const members=Array.isArray(group.branches)?group.branches:[];
      if(members.length!==3)return;
      const present=members.filter(branch=>presentBranches.includes(branch));
      if(present.length===3)combinations.push(groupCard('三会',group,present,'三支齐备','三会成员已齐；这里只提示结构，不据此认定会化或吉凶。',formationStage(members,3)));
      else if(present.length===2)combinations.push(groupCard('同方两支',group,present,'两支同方（未成三会）','两支属于同一方位组合，但第三支未出现，因此不称完整三会。',formationStage(members,2)));
    });
    // 三刑必须检查三支成员是否同时出现；两支之间的相刑仍保留在上方两两关系中。
    (Array.isArray(engine.PUNISH_GROUPS)?engine.PUNISH_GROUPS:[]).forEach(group=>{
      const members=Array.isArray(group.branches)?group.branches:[];
      if(members.length!==3||!members.every(branch=>presentBranches.includes(branch)))return;
      combinations.push(groupCard('三刑',group,members,'三支齐备',group.note||'三刑成员已齐；具体作用仍须结合全局判断。',formationStage(members,3)));
    });
    const selectedLuckText=luck?'已选 '+luck.ganzhi:'未指定大运';
    const selectedAnnualText=profile?'已选 '+profile.ganzhi:'流年资料暂不可用';
    const selectedMonthText=monthItem?'已选 '+monthItem.ganzhi:'流月未纳入';
    const pillarSections=pillarGroups.map(g=>'<section class="relation-category pillar-relation-category"><div class="relation-category-heading"><div><h4>'+safe(g.label)+' · 岁运作用</h4><p class="muted">'+safe(g.scope)+' · 分别查看大运、流年、流月与本柱的关系</p></div><span class="relation-count">'+g.items.length+' 项</span></div><div class="relation-category-grid">'+(g.items.join('')||'<p class="muted">所选大运、流年与流月暂未发现本柱对应的已收录关系。</p>')+'</div></section>').join('');
    const summaryBuckets=buckets.filter(b=>['natal-internal','luck-annual','luck-month','annual-month'].includes(b.id));
    const sections=summaryBuckets.map(b=>'<section class="relation-category"><div class="relation-category-heading"><div><h4>'+safe(b.label)+'</h4><p class="muted">'+safe(b.description)+'</p></div><span class="relation-count">'+b.items.length+' 项</span></div><div class="relation-category-grid">'+(b.items.join('')||'<p class="muted">当前未命中已收录的两两关系。</p>')+'</div></section>').join('');
    return '<section class="layer-linkage"><h3 class="subhead">本命 · 大运 · 流年 · 流月联动</h3><div class="data-card"><div class="annual-relations"><span class="chip">本命 '+participants.filter(p=>p.id.indexOf('natal-')===0).length+' 柱</span><span class="chip">'+safe(selectedLuckText)+'</span><span class="chip">'+safe(selectedAnnualText)+'</span><span class="chip">'+safe(selectedMonthText)+'</span></div><p class="muted">先按年、月、日、时柱查看岁运对本柱的作用，再查看原局内部、大运与流年、以及流月与岁运各层的直接关系。切换时间后同步更新；关系命中只作结构资料，不等同合化或吉凶结论。</p></div><section class="relation-category"><div class="relation-category-heading"><div><h4>逐柱查看岁运作用</h4><p class="muted">每一柱分别列出所选大运、流年、流月与本柱发生的关系</p></div><span class="relation-count">'+pillarGroups.reduce((n,g)=>n+g.items.length,0)+' 项</span></div>'+pillarSections+'</section>'+sections+(combinations.length?'<section class="relation-category"><div class="relation-category-heading"><div><h4>多支组合与形成阶段</h4><p class="muted">区分原局已有结构，以及大运、流年、流月加入后新增的成员；同支重复出现不重复计数</p></div><span class="relation-count">'+combinations.length+' 组</span></div><div class="relation-category-grid">'+combinations.join('')+'</div></section>':'')+'</section>';
  }

  function renderLuck() {
    if (lastBirth.gender === null || lastBirth.gender === undefined) return '<div class="empty">请在上方选择性别并重新排盘，才能计算大运。</div>';
    if (!lastLuck) return '<div class="empty">当前暂时无法显示大运资料，请重新排盘或稍后再试。</div>';
    const s=lastLuck.start||{}, chosen=s.chosen||{}, pre=lastLuck.preLuck||{};
    const direction=lastLuck.direction&&typeof lastLuck.direction==='object'?(lastLuck.direction.forward?'顺排':'逆排'):(lastLuck.direction||'—');
    const items=Array.isArray(lastLuck.pillars)?lastLuck.pillars:[];
    const selectedLuck=getSelectedLuckPillar();
    const annualInfoForLinkage=getCurrentAnnualInfo();
    const selector=renderTimelineSelectors({luck:true,annual:annualInfoForLinkage.year!=null,annualYears:getAnnualYearList()});
    const selectedLuckSummary=selectedLuck?'<div class="data-card selected-time-context"><h3>关系对照大运：第'+safe(selectedLuck.index)+'步 · '+gzHtml(selectedLuck.ganzhi)+'</h3><p>时间范围：'+safe(selectedLuck.yearLabel||'年份未返回')+' · 虚岁 '+safe(selectedLuck.startAgeSui??'—')+'–'+safe(selectedLuck.endAgeSui??'—')+'</p><p>天干十神：'+safe(selectedLuck.stemTenGod&&selectedLuck.stemTenGod.god||'—')+'　地支十神：'+safe(selectedLuck.branchTenGod&&selectedLuck.branchTenGod.god||'—')+'</p><p>藏干：'+safe(Array.isArray(selectedLuck.hideGan)?selectedLuck.hideGan.join('、'):'—')+'　十二长生：'+safe(selectedLuck.stage||'—')+'</p><p class="muted">该大运将与本命及所选流年共同参与关系对照。</p></div>':'<div class="data-card selected-time-context"><h3>关系对照大运：未指定</h3><p class="muted">选择一部大运后，才会把它加入关系对照；本命和所选流年仍可单独参与。</p></div>';
    const selectedTrend=selectedLuck?getBasicLuckTrend(selectedLuck):null;
    const selectedTrendCard=selectedTrend?'<div class="data-card luck-trend-card"><div class="luck-trend-heading"><h3>基础大运趋势</h3><span class="luck-trend-label '+selectedTrend.tone+'">'+safe(selectedTrend.grade)+'</span></div><p>'+safe(selectedTrend.reason)+'</p><p class="muted">仅依据本站简化扶抑参考与大运天干、地支主气五行生成；不进行月令司令、格局、调候、通关及刑冲合会的综合分析；简化参考本身包含月柱权重。</p></div>':'';
    const cards=items.map(p=>{const picked=!!selectedLuck&&Number(selectedLuck.index)===Number(p.index);const trend=getBasicLuckTrend(p);const trendChip='<span class="luck-trend-mini '+trend.tone+'">'+safe(trend.grade)+'</span>';return '<button type="button" class="luck-item timeline-pick '+(p.isCurrent?'current ':'')+(picked?'selected':'')+'" data-pick-luck-index="'+safe(p.index)+'" aria-pressed="'+String(picked)+'" aria-label="选择第'+safe(p.index)+'步大运 '+safe(p.ganzhi||'')+'"><div class="data-card"><h3><span class="relation-icon" aria-hidden="true">⌁</span>'+gzHtml(p.ganzhi)+(p.isCurrent?' · 当前':'')+(picked?' · 关系已选':'')+'</h3><p class="luck-trend-mini-line">'+trendChip+'</p><p>第'+safe(p.index)+'步 · '+safe(p.yearLabel||'年份未知')+'</p><p>虚岁 '+safe(p.startAgeSui??'—')+'–'+safe(p.endAgeSui??'—')+'</p><p><span class="chip">天干 '+safe(p.stemTenGod&&p.stemTenGod.god||'—')+'</span></p><p><span class="chip">地支 '+safe(p.branchTenGod&&p.branchTenGod.god||'—')+'</span></p><p>藏干：'+safe(Array.isArray(p.hideGan)?p.hideGan.join('、'):'—')+'</p><p>十二长生：'+safe(p.stage||'—')+'</p></div></button>';}).join('');
    const unknown=lastBirth.unknownTime&&lastLuck.unknownTime;
    let unknownNote='';
    if(unknown){
      const lo=unknown.low&&unknown.low.traditional||{}, hi=unknown.high&&unknown.high.traditional||{};
      const fmt=x=>safe(x.years??'—')+'年 '+safe(x.months??'—')+'个月 '+safe(x.days??'—')+'天';
      unknownNote='<div class="data-card"><h3>未知时辰：起运范围提示</h3><p>上方起运日期与年龄按中午参考时刻计算，不应视为精确结果。</p><p>按当天时辰范围估算：较早端约 '+fmt(lo)+'；较晚端约 '+fmt(hi)+'。</p><p>节气是否跨界：'+(unknown.jieAmbiguous?'当天不同时间可能对应不同节气，年/月柱及起运依据需重点复核。':'当前扫描范围未发现前后节气名称变化，但起运时间仍可能随出生时刻变化。')+'</p><p class="muted">要缩小范围，请补充出生时辰；若出生时刻接近立春或节气交界，建议按准确时刻重新排盘。</p></div>';
    }
    const todayNote=lastLuck.today?'<p class="muted">当前大运判断日期：北京时间 '+safe(lastLuck.today)+'（按日期判断当前大运步，不使用当天具体时分）。</p>':'';
    return '<h3 class="subhead">起运信息</h3><div class="data-grid"><div class="data-card"><p>大运方向：'+safe(direction)+'</p><p>起运日期：'+safe(s.startDateTime||s.startDate||'—')+'</p><p>起运年龄：'+safe(chosen.years??'—')+'年 '+safe(chosen.months??0)+'个月 '+safe(chosen.days??0)+'天</p><p>起运前：'+safe(pre.startYear||'—')+' 至 '+safe(pre.endYear||'—')+' 年</p><p class="muted">起运日期和年龄会因出生时间及采用的起运方法不同而有所差异。</p></div>'+unknownNote+'</div>'+todayNote+selector+selectedLuckSummary+selectedTrendCard+renderLayerLinkage()+'<h3 class="subhead" style="margin-top:20px">十年大运时间轴</h3><div class="luck-timeline">'+(cards||'<div class="empty">暂时没有可显示的大运序列。</div>')+'</div>';
  }
  function renderAnnual() {
    const engine=window.BaziEngine||{};
    if(typeof engine.yearProfile!=='function'||typeof engine.tenGodOf!=='function'||typeof engine.lichunOf!=='function') return '<div class="empty">当前版本暂时无法显示流年资料，请稍后重试。</div>';
    const dayGan=lastChart.meta&&lastChart.meta.dayMaster||lastChart.pillars&&lastChart.pillars.day&&lastChart.pillars.day.ganzhi&&lastChart.pillars.day.ganzhi.charAt(0);
    if(!dayGan) return '<div class="empty">命盘日主资料暂不可用，暂时无法生成流年对照。</div>';
    const annualInfo=getCurrentAnnualInfo();
    const beijingNow=annualInfo.now;
    const currentYear=annualInfo.year;
    if(!beijingNow||currentYear==null) return '<div class="empty">'+safe(annualInfo.error||'当前流年不可用')+'，已暂停展示，避免给出错误年份。</div>';
    normalizeTimelineSelection();
    const range=getLuckYearRange();
    let activeYear=Number(selectedAnnualYear);
    if(!range||!Number.isInteger(activeYear)||activeYear<range.start||activeYear>range.end){
      activeYear=range?Math.min(Math.max(currentYear,range.start),range.end):currentYear;
      selectedAnnualYear=activeYear;
    }
    let selectedProfile=null;try{selectedProfile=engine.yearProfile(activeYear);}catch(_){}
    if(!selectedProfile||!selectedProfile.ganzhi) selectedProfile=null;
    const monthItem=getActiveMonthItem();
    const natal=[['year','年柱'],['month','月柱'],['day','日柱'],['time','时柱']]
      .filter(([key])=>key!=='time'||!(lastBirth&&lastBirth.unknownTime))
      .map(([key,label])=>{const p=lastChart.pillars&&lastChart.pillars[key];return p&&p.ganzhi?{label,gz:p.ganzhi}:null;}).filter(Boolean);
    const cards=[];
    for(let y=range.start;y<=range.end;y++){
      let profile;try{profile=engine.yearProfile(y);}catch(_){profile=null;}
      if(!profile) continue;
      let god='—';try{god=engine.tenGodOf(dayGan,profile.stem)||'—';}catch(_){}
      const relations=[];
      natal.forEach(p=>{
        let sr=[],br=[];try{sr=engine.stemRelation(p.gz[0],profile.stem)||[];}catch(_){}
        try{br=engine.branchRelations(p.gz[1],profile.branch)||[];}catch(_){}
        const all=sr.map(x=>'天干'+x.type).concat(br.map(x=>'地支'+x.type+(x.kind?'（'+x.kind+'）':'')));
        if(all.length) relations.push('<span class="chip">'+safe(p.label)+'：'+safe(all.join('、'))+'</span>');
      });
      const jie=profile.lichun&&profile.lichun.text||'立春日期未返回';
      const currentMark=y===currentYear?'<span class="chip">当前流年</span>':'';
      const isPicked=y===activeYear;
      const selectedMark=isPicked?'<span class="chip">关系已选</span>':'';cards.push('<button type="button" class="data-card annual-card timeline-pick '+(isPicked?'annual-selected':'')+'" data-pick-annual-year="'+safe(y)+'" aria-pressed="'+String(isPicked)+'" aria-label="选择流年 '+safe(profile.year)+' '+safe(profile.ganzhi)+'"><div class="luck-card-top"><h3>'+safe(profile.year)+' · '+gzHtml(profile.ganzhi)+'</h3><span class="chip">'+safe(profile.zodiacCn||profile.branch)+'</span>'+currentMark+selectedMark+'</div><div class="annual-meta"><span>流年天干十神</span><strong>'+safe(god)+'</strong><span>五行</span><strong>'+safe(profile.stemElement)+' / '+safe(profile.branchElement)+'</strong><span>纳音</span><strong>'+safe(profile.nayin||'—')+'</strong><span>立春交界</span><strong>'+safe(jie)+'</strong></div><div class="annual-relations"><span class="annual-relations-label">与本命干支的直接关系：</span>'+(relations.join('')||'<span class="muted">未发现符合条件的两两关系</span>')+'</div></button>');
    }
    let monthRows=[];
    try{
      if(selectedProfile&&Array.isArray(selectedProfile.months)) monthRows=selectedProfile.months.map(item=>{
        const isPicked=monthIncluded&&Number(item.ordinal)===Number(selectedMonthOrdinal);
        let god='—';try{god=engine.tenGodOf(dayGan,item.stem)||'—';}catch(_){}
        return '<button type="button" class="annual-month-row timeline-pick'+(isPicked?' annual-month-selected':'')+'" data-pick-month="'+safe(item.ordinal)+'" aria-pressed="'+String(isPicked)+'"><span class="annual-month-period">第'+safe(item.ordinal)+'节月 · '+safe(item.jie||'—')+'</span><strong class="annual-month-gz">'+gzHtml(item.ganzhi)+'</strong><small class="annual-month-meta">'+safe(item.month)+'月建 · '+safe(god)+'</small></button>';
      });
    }catch(_){}
    // 太岁关系：读取所选流年 yearProfile().relations，列出犯太岁生肖并与本命柱支比对。
    // 值/冲/刑/害/破五类为传统规则命中，仅作资料展示与本命柱位对应，不单独判定吉凶。
    const taiSuiSection=(()=>{
      if(!selectedProfile||!Array.isArray(selectedProfile.relations)) return '';
      const kindCn={'zhi':'值太岁','chong':'冲太岁','xing':'刑太岁','hai':'害太岁','po':'破太岁'};
      const yearBranch=selectedProfile.branch||'—';
      const yearAnimal=selectedProfile.zodiacCn||yearBranch;
      const offenders=selectedProfile.relations.filter(r=>Array.isArray(r.kinds)&&r.kinds.length);
      const natalBranchLabels=natal.filter(p=>p.gz&&p.gz[1]).map(p=>({branch:p.gz[1],label:p.label}));
      const offenderCards=offenders.map(r=>{
        const kindLabels=r.kinds.map(k=>'<span class="chip">'+safe(kindCn[k]||k)+'</span>').join('');
        const hit=natalBranchLabels.filter(x=>x.branch===r.branch);
        const hitNote=hit.length
          ? '<p class="tai-sui-hit">本命命中：'+hit.map(x=>'<span class="chip">'+safe(x.label)+'（'+safe(x.branch)+'）</span>').join('')+'</p>'
          : '<p class="muted">本命现有柱支未直接对应此生肖。</p>';
        return '<div class="data-card tai-sui-card"><div class="luck-card-top"><h3><span class="relation-icon" aria-hidden="true">☯</span>'+safe(r.animalCn||r.branch||'—')+'</h3><span class="chip">'+safe(r.branch||'—')+'</span></div><div class="tai-sui-kinds">'+kindLabels+'</div>'+hitNote+'</div>';
      });
      return '<section class="tai-sui-panel"><div class="module-heading"><span class="kicker">太岁与生肖</span><span>犯太岁关系 · 与本命柱位比对</span></div>'
        +'<div class="data-card tai-sui-head"><h3>流年太岁：'+safe(yearBranch)+' · '+safe(yearAnimal)+'</h3><p class="muted">太岁即流年地支所在方位；生肖与流年地支的关系按值、冲、刑、害、破五类规则整理。这里仅列出规则命中与命盘柱支对应情况，不据此单独判定吉凶或应事。</p></div>'
        +(offenderCards.length?'<div class="tai-sui-grid">'+offenderCards.join('')+'</div>':'<p class="muted">当前资料未返回犯太岁关系。</p>')
        +'</section>';
    })();
    // 流年简测·吉凶归向：按《渊海子平》合冲刑害与犯太岁的简化规则，汇总所选流年与本命的关系信号。
    const annualOmenSection=(()=>{
      if(!selectedProfile||!selectedProfile.ganzhi) return '';
      const k2={zhi:'值太岁',chong:'冲太岁',xing:'刑太岁',hai:'害太岁',po:'破太岁'};
      const taiSuiSignal={chong:'bad',xing:'bad',hai:'bad',zhi:'flat',po:'flat'};
      let good=0,bad=0;const signals=[];
      natal.forEach(p=>{
        if(!p.gz) return;
        let sr=[],br=[];try{sr=engine.stemRelation(p.gz[0],selectedProfile.stem)||[];}catch(_){}
        try{br=engine.branchRelations(p.gz[1],selectedProfile.branch)||[];}catch(_){}
        sr.concat(br).forEach(x=>{
          const o=relationOmen(x);
          if(o.tone==='good')good++;else if(o.tone==='bad')bad++;
          if(o.label&&o.label!=='—')signals.push(o.label);
        });
      });
      if(Array.isArray(selectedProfile.relations)){
        // yearProfile.relations 是流年对十二地支的规则索引；只有本命实际出现该地支时，才算作本命犯太岁信号。
        const natalBranchSet=new Set(natal.map(p=>p.gz&&p.gz[1]).filter(Boolean));
        selectedProfile.relations.forEach(r=>{
          if(!r||!natalBranchSet.has(r.branch)||!Array.isArray(r.kinds))return;
          r.kinds.forEach(k=>{
            const t=taiSuiSignal[k];if(!t)return;
            if(t==='bad')bad++;
            signals.push(k2[k]||k);
          });
        });
      }
      // ③ 大运 × 流年关系：若已选大运，分析其与流年的天干地支两两关系，并单独检测天克地冲。
      const luckP=getSelectedLuckPillar();
      if(luckP&&luckP.ganzhi&&luckP.ganzhi.length>=2){
        let srL=[],brL=[];
        try{srL=engine.stemRelation(luckP.ganzhi[0],selectedProfile.stem)||[];}catch(_){}
        try{brL=engine.branchRelations(luckP.ganzhi[1],selectedProfile.branch)||[];}catch(_){}
        srL.concat(brL).forEach(x=>{
          const o=relationOmen(x);
          if(o.tone==='good')good++;else if(o.tone==='bad')bad++;
          if(o.label&&o.label!=='—')signals.push(o.label+'（大运×流年）');
        });
        const stemClash=srL.some(x=>x.type==='天干相冲');
        const branchClash=brL.some(x=>x.type==='六冲');
        if(stemClash&&branchClash){bad+=2;signals.push('天克地冲（大运×流年）');}
      }
      if(good+bad===0) return '';
      let tone='flat',head='平稳';
      if(bad>good&&bad>0){tone='bad';head='多阻';}
      else if(good>bad){tone='good';head='吉顺';}
      const note={
        good:'和合信号偏多，简化规则偏顺。宜顺势而为，仍以实际事态为准。',
        flat:'和顺与阻隔信号大致相抵或信号不多，简化规则判为平稳。宜守常行事。',
        bad:'阻隔信号偏多（多源于冲刑害或犯太岁），简化规则偏慎。宜静守审慎、不宜冒进。'
      }[tone];
      const unique=[...new Set(signals)].slice(0,6).join('、');
      return '<section class="annual-omen"><div class="module-heading"><span class="kicker">流年吉凶 · 简化参考</span><span>按《渊海子平》合冲刑害、犯太岁与大运×流年规则归向</span></div><div class="data-card omen-card omen-'+tone+'"><h3>'+safe(selectedProfile.year)+' · '+gzHtml(selectedProfile.ganzhi)+' 简测：<strong>'+head+'</strong></h3><p>'+(unique?'相关信号：'+safe(unique)+'。':'当前未识别到明显关系信号。')+'</p><p>'+safe(note)+'</p><p class="muted">本小节按合冲刑害、犯太岁，以及本命/所选大运与流年的两两干支关系作简化倾向归向；天克地冲计为较强的阻隔信号。非古籍逐字结论，也不构成对财运、事业、健康等具体事件的判断；仅供娱乐参考。</p></div></section>';
    })();
    let selectedGod='—';
    if(selectedProfile){try{selectedGod=engine.tenGodOf(dayGan,selectedProfile.stem)||'—';}catch(_){}}
    const selectedMonthLine=monthItem?'<p>所选流月：第'+safe(monthItem.ordinal)+'节月 · '+gzHtml(monthItem.ganzhi)+'（'+safe(monthItem.jie||'节令未知')+'，'+safe(monthItem.month)+'月建）</p>':'';
    const selectedAnnualSummary=selectedProfile?'<div class="data-card selected-time-context"><h3>关系对照流年：'+safe(selectedProfile.year)+' · '+gzHtml(selectedProfile.ganzhi)+'</h3><p>天干十神：'+safe(selectedGod)+'　五行：'+safe(selectedProfile.stemElement)+' / '+safe(selectedProfile.branchElement)+'</p><p>纳音：'+safe(selectedProfile.nayin||'—')+'　生肖：'+safe(selectedProfile.zodiacCn||selectedProfile.branch||'—')+'</p><p>立春资料：'+safe(selectedProfile.lichun&&selectedProfile.lichun.text||'未返回')+'</p>'+selectedMonthLine+'<p class="muted">该流年及所选流月将与本命、所选大运共同参与关系对照。</p></div>':'<div class="data-card selected-time-context"><h3>所选流年资料暂不可用</h3><p class="muted">该年份的资料暂不完整，因此暂不加入关系对照。</p></div>';
    const timeText=beijingNow.year+'-'+String(beijingNow.month).padStart(2,'0')+'-'+String(beijingNow.day).padStart(2,'0')+' '+String(beijingNow.hour).padStart(2,'0')+':'+String(beijingNow.minute).padStart(2,'0');
    const annualSelector=renderTimelineSelectors({luck:Array.isArray(lastLuck?.pillars)&&lastLuck.pillars.length>0,annual:true,annualYears:getAnnualYearList()});
    const rangeTitle=getSelectedLuckPillar()?'所选大运十年流年（'+safe(range.start)+'–'+safe(range.end)+'）':'当前流年与未来十年';
    return '<h3 class="subhead">'+rangeTitle+'</h3>'+annualSelector+selectedAnnualSummary+renderLayerLinkage()+'<p class="muted">查询时刻：北京时间 '+safe(timeText)+'。当前干支年按立春时间判断；立春前仍归上一干支年。当前流年起点：'+safe(currentYear)+' 年。选择大运后，流年列表会对齐该步大运的十个年份；未来或过去的大运不会被标成“当前”。流年天干十神以本命日主为参照；关系区域仅列出符合条件的两两干支关系。</p><div class="annual-timeline">'+(cards.join('')||'<div class="empty">暂时没有可显示的流年资料。</div>')+'</div>'+taiSuiSection+annualOmenSection+(monthRows.length?'<h3 class="subhead" style="margin-top:20px">所选流年 '+safe(activeYear)+' 的十二节月</h3><p class="muted">点击任一节月即可同步上方岁运细盘与关系对照。当前资料未提供十二个交节的精确时刻，因此不标记当前节月，也不把节月序号当作公历月份边界。</p><div class="annual-month-grid">'+monthRows.join('')+'</div>':'');
  }
    function renderSidePanels() {
    // 五行总览保留在主命盘下方；大运与流年只在下方标签中按需展开。
    const overview = $('#overview-panel');
    if (overview) {
      // 每次排盘都彻底清空旧节点，再写入当前版本的五行扶抑分析。
      overview.replaceChildren();
      overview.dataset.renderVersion = '20261101d';
      overview.insertAdjacentHTML('afterbegin', renderOverview());
    }
  }
  function renderTab() {
    normalizeTimelineSelection();
    const tabGuides = {
      details: {text:'这里查看四柱中的藏干、十神与纳音资料；十神以日主为参照，可结合各柱位置对照。',links:[['十神资料','ten-gods'],['藏干与纳音','hidden-stems']]},
      relations: {text:'这里汇总本命、所选大运与所选流年之间的干支关系；点击关系来源可返回对应柱位或时间轴。',links:[['干支关系说明','relations']]},
      shensha: {text:'这里列出符合条件的神煞名称及所在柱位；不同流派的起法与名称差异请查看资料说明。',links:[['神煞资料','shensha']]},
      luck: {text:'这里查看起运信息和各步大运；选择某一步后，可与本命及所选流年进行关系对照。',links:[['大运与起运','luck'],['排盘时间规则','rules']]},
      annual: {text:'这里查看当前干支年及后续流年；选择年份后，可同步查看该年的节月资料和关系对照。',links:[['流年与节月','luck'],['立春换年规则','rules']]},
      twelve: {text:'这里查看十二长生在本命各柱上的对应资料；也可在大运详情中对照所选大运。',links:[['十二长生资料','twelve-stages']]}
    };
    const guide = tabGuides[activeTab];
    const guideBox = $('#tab-guide');
    if (guideBox) {
      guideBox.innerHTML = guide
        ? '<span class="tab-guide-text">'+guide.text+'</span><span class="tab-guide-links">'+guide.links.map(([label,topic])=>'<a href="./guide/category.html?topic='+topic+'">'+label+' <span aria-hidden="true">↗</span></a>').join('')+'</span>'
        : '';
      guideBox.hidden = !guide;
    }
    document.querySelectorAll('.tab').forEach(b=>{const on=b.dataset.tab===activeTab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});
    const renderers={details:renderDetails,relations:renderRelations,shensha:renderShensha,luck:renderLuck,annual:renderAnnual,twelve:renderTwelveStages,overview:renderOverview};
    content.innerHTML=(renderers[activeTab]||renderDetails)();
    if (activeTab === 'overview') content.innerHTML = '<p class="muted">五行总览已固定显示在本命面板中。</p>';
    content.querySelectorAll('[data-select-luck]').forEach(el=>el.addEventListener('change',()=>{selectLuck(el.value===''?null:Number(el.value));}));
    content.querySelectorAll('[data-select-annual]').forEach(el=>el.addEventListener('change',()=>{selectAnnual(Number(el.value));}));
    content.querySelectorAll('[data-select-month]').forEach(el=>el.addEventListener('change',()=>{if(el.value==='') setMonthIncluded(false); else selectMonth(Number(el.value));}));
  }
  // 时间轴卡片使用按钮语义；父容器事件委托在重绘后仍然有效。
  content.addEventListener('click',event=>{
    const target=event.target;
    if(!target||typeof target.closest!=='function') return;
    const luckButton=target.closest('[data-pick-luck-index]');
    if(luckButton&&content.contains(luckButton)){
      selectLuck(Number(luckButton.dataset.pickLuckIndex));
      return;
    }
    const annualButton=target.closest('[data-pick-annual-year]');
    if(annualButton&&content.contains(annualButton)){
      selectAnnual(Number(annualButton.dataset.pickAnnualYear));
      return;
    }
    const monthButton=target.closest('[data-pick-month]');
    if(monthButton&&content.contains(monthButton)){
      selectMonth(Number(monthButton.dataset.pickMonth));
      return;
    }
    const relationJump=target.closest('[data-relation-jump]');
    if(relationJump&&content.contains(relationJump)&&!relationJump.disabled){
      const section=content.querySelector('#relation-'+relationJump.dataset.relationJump);
      if(section)section.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
      return;
    }
    const locator=target.closest('[data-locate-kind]');
    if(locator&&content.contains(locator)){
      const kind=locator.dataset.locateKind;
      let destination=null;
      if(kind==='natal') destination=document.getElementById('pillar-'+locator.dataset.locateKey);
      else if(kind==='luck'){
        const index=Number(locator.dataset.locateValue);
        if(Array.isArray(lastLuck?.pillars)&&lastLuck.pillars.some(p=>Number(p.index)===index)){
          activeTab='luck';
          selectLuck(index);
          destination=content.querySelector('[data-pick-luck-index="'+index+'"]');
        }
      }else if(kind==='annual'){
        const year=Number(locator.dataset.locateValue);
        if(getAnnualYearList().includes(year)){
          activeTab='annual';
          selectAnnual(year);
          destination=content.querySelector('[data-pick-annual-year="'+year+'"]');
        }
      }else if(kind==='month'){
        const ordinal=Number(locator.dataset.locateValue);
        if(getSelectedMonthItem()){
          activeTab='annual';
          selectMonth(ordinal);
          destination=content.querySelector('[data-pick-month="'+ordinal+'"]');
        }
      }
      if(destination){
        document.querySelectorAll('.relation-target-focus').forEach(el=>el.classList.remove('relation-target-focus'));
        destination.classList.add('relation-target-focus');
        destination.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
      }
    }
  });
  // 夏令时选择「不使用」时，按引擎导出的中国夏令时区间判断，并把钟表时间预先 +1 小时，
  // 抵消引擎对 1986–1991 夏令时的自动 −1 小时；未知时辰引擎本来就不减，交给引擎原样处理。
  function shiftClock(birth, minutes) {
    const shifted = new Date(Date.UTC(birth.year, birth.month - 1, birth.day, birth.hour, birth.minute) + minutes * 60000);
    return {
      year: shifted.getUTCFullYear(),
      month: shifted.getUTCMonth() + 1,
      day: shifted.getUTCDate(),
      hour: shifted.getUTCHours(),
      minute: shifted.getUTCMinutes()
    };
  }
  function compute(event) {
    event.preventDefault(); hideError();
    // 新提交先清理旧命盘，避免新输入无效或计算失败时仍展示上一张命盘。
    lastBirth=null; lastChart=null; lastLuck=null; lastFavorable=null;
    selectedLuckIndex=null; selectedAnnualYear=null; selectedMonthOrdinal=1; monthIncluded=false; activeTab='overview';
    results.hidden=true;
    pillarsBox.replaceChildren();
    pillarsBox.classList.remove('three-pillars');
    content.replaceChildren();
    notifyTimeline();
    const overviewPanel=$('#overview-panel');
    if(overviewPanel) overviewPanel.replaceChildren();
    const dayMasterLabel=$('#day-master');
    if(dayMasterLabel) dayMasterLabel.textContent='日主 —';
    const chartNameLabel=$('#chart-name');
    if(chartNameLabel){ chartNameLabel.textContent=''; chartNameLabel.hidden=true; }
    if (!window.BaziEngine || typeof window.BaziEngine.computeBazi !== 'function') {
      showError('排盘功能暂时无法启动，请刷新页面后重试；如果仍无法使用，请联系维护者。'); return;
    }
    const fd=new FormData(form);
    // 出生日期使用 <input type="date">，值为 YYYY-MM-DD；空/格式非法直接拦截，不猜测补全。
    const birthdateRaw=String(fd.get('birthdate')||'').trim();
    const bdMatch=/^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdateRaw);
    const year=bdMatch?Number(bdMatch[1]):NaN,month=bdMatch?Number(bdMatch[2]):NaN,day=bdMatch?Number(bdMatch[3]):NaN;
    const hourRaw=fd.get('hour'),hour=hourRaw===''?null:Number(hourRaw),minute=Number(fd.get('minute'));
    const longitudeRaw=fd.get('longitude'),genderRaw=fd.get('gender'),tzOffsetHours=Number(fd.get('tzOffsetHours'));
    const nameRaw=String(fd.get('name')||'').trim();
    const useTrueSolar=String(fd.get('trueSolar')||'1')!=='0';
    const sect=Number(fd.get('sect'))===2?2:1;
    const dstMode=String(fd.get('dst')||'auto')==='off'?'off':'auto';
    const birth={year,month,day,hour,minute,longitude:longitudeRaw===''?null:Number(longitudeRaw),tzOffsetHours,unknownTime:hour===null,sect};
    const validDate=Number.isInteger(year)&&Number.isInteger(month)&&Number.isInteger(day)&&(()=>{const d=new Date(Date.UTC(year,month-1,day));return d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day;})();
    const validHour=hour===null||(Number.isInteger(hour)&&hour>=0&&hour<=23);
    if (![year,month,day,minute].every(Number.isFinite) || year<1900 || year>2100 || month<1 || month>12 || day<1 || day>31 || !validDate || !validHour || minute<0 || minute>59 || !Number.isFinite(tzOffsetHours) || tzOffsetHours < -12 || tzOffsetHours > 14 || Math.abs(tzOffsetHours*4-Math.round(tzOffsetHours*4))>1e-8 || (birth.longitude!==null && (!Number.isFinite(birth.longitude)||birth.longitude < -180||birth.longitude>180))) {
      showError('请检查出生日期是否真实有效（包括闰年与每月天数），并确认时分、UTC 时区偏移和经度范围正确。'); return;
    }
    // 交给引擎的输入：真太阳时关闭时不传经度；夏令时选择「不使用」时抵消引擎自动减掉的 1 小时。
    const engineBirth={...birth};
    if(!useTrueSolar) engineBirth.longitude=null;
    if(dstMode==='off' && !birth.unknownTime && birth.tzOffsetHours===8 && typeof window.BaziEngine.inCnDst==='function' && window.BaziEngine.inCnDst(birth.year,birth.month,birth.day)){
      const shifted=shiftClock(birth,60);
      engineBirth.year=shifted.year; engineBirth.month=shifted.month; engineBirth.day=shifted.day;
      engineBirth.hour=shifted.hour; engineBirth.minute=shifted.minute;
    }
    try {
      const chart=window.BaziEngine.computeBazi(engineBirth);
      if (!chart || !chart.pillars) throw new Error('排盘资料不完整，请检查出生信息后重试。');
      // computeBazi 返回四柱与五行；喜用/旺衰/调候由 v0.6.0 独立接口返回。
      console.log('[BaziEngine.computeBazi] 完整返回结构：', chart);
      lastFavorable = null;
      if (typeof window.BaziEngine.computeFavorableElement === 'function') {
        try {
          lastFavorable = window.BaziEngine.computeFavorableElement(engineBirth);
          console.log('[BaziEngine.computeFavorableElement] 完整返回结构：', lastFavorable);
        } catch (favorableError) { console.warn('喜用参考计算暂不可用：', favorableError); }
      }
      lastBirth={...birth,name:nameRaw,gender:genderRaw===''?null:Number(genderRaw)};
      lastChart=chart; lastLuck=null; selectedLuckIndex=null; selectedAnnualYear=null; selectedMonthOrdinal=1; monthIncluded=false;
      if (lastBirth.gender!==null && typeof window.BaziEngine.computeLuckPillars==='function') {
        try {
          const beijingNow=getBeijingNow();
          if(!beijingNow) throw new Error('无法取得北京时间，不能确定当前大运日期');
          const today=beijingNow.year+'-'+String(beijingNow.month).padStart(2,'0')+'-'+String(beijingNow.day).padStart(2,'0');
          lastLuck=window.BaziEngine.computeLuckPillars({...engineBirth,gender:lastBirth.gender,count:10,today});
          selectedLuckIndex=lastLuck?.current?.pill?.index??null;
        } catch (e) { console.warn('大运计算暂不可用：',e); }
      }
      const annualInfo=getCurrentAnnualInfo();
      selectedAnnualYear=annualInfo.year;
      drawPillars(chart);
      results.hidden=false; activeTab='details'; renderSidePanels(); renderTab(); notifyTimeline();
      results.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
    } catch (e) {
      console.error(e); showError('排盘失败：'+(e && e.message ? e.message : '未知错误')+'。请检查出生信息是否正确；如果问题持续，请联系维护者。');
    }
  }
  form.addEventListener('submit',compute);
  // 出生城市快捷选择：选中即自动填好出生地经度与 UTC 时区偏移（仍可手动微调）。
  const citySelect=form.querySelector('[name="city"]');
  if(citySelect){
    citySelect.addEventListener('change',()=>{
      const val=String(citySelect.value||'');
      if(!val) return;
      const parts=val.split('|');
      if(parts.length<3) return;
      const lng=Number(parts[1]),tz=Number(parts[2]);
      const lngInput=form.querySelector('[name="longitude"]');
      const tzInput=form.querySelector('[name="tzOffsetHours"]');
      if(lngInput&&Number.isFinite(lng)) lngInput.value=lng;
      if(tzInput&&Number.isFinite(tz)) tzInput.value=tz;
      hideError();
    });
  }
  document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{activeTab=b.dataset.tab;renderTab();}));
  // 供装饰脚本（岁运细盘、五行条）读取同一份已计算状态；不暴露写入后门。
  window.BaziApp={
    getState:getAppState,
    getTimeline:getTimelineSnapshot,
    selectLuck,
    selectAnnual,
    selectMonth,
    setMonthIncluded,
    subscribe:subscribeTimeline
  };
  if (!window.BaziEngine) {
    window.addEventListener('load',()=>{if(!window.BaziEngine)showError('排盘功能暂时无法启动，请刷新页面后重试；如果仍无法使用，请联系维护者。');});
  }
})();