# AGENT 变更记录

> 本文件记录由 AI Agent 完成的代码改动，供后续模型与维护者快速定位「改了哪里、为什么改、怎么验收」。
> 新增改动请追加到最上方，保持结构一致；每条必须写明涉及文件、精确位置与验收方式。

## 2026-12-18 · 岁运列位置左移至原局左侧，移除顶栏本地计算字样

### 改动意图

按方案 A 统一细盘表格与关系连线盘的列序：岁运居原局左侧，从左到右为 流月 → 流年 → 大运 → 本命四柱；大运紧挨原局、流年紧挨大运，流月仅在纳入时出现在流年左侧。同时删除顶栏可见的「浏览器本地计算」字样；其余干支、十神、关系判定与样式不变。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/app.js` | `getTimeline` 返回的 `columns` 拼接由 `[luckColumn,annualColumn,monthColumn].concat(natal)` 改为 `[monthColumn,annualColumn,luckColumn].filter(Boolean).concat(natal)`。 |
| `assets/layout-p13.js` | `boardParticipants()` 先收集本命节点，再按 流月 → 流年 → 大运 → 本命 顺序返回 `[monthNode,annualNode,luckNode].filter(Boolean).concat(natalNodes)`。 |
| `index.html` | 删除顶栏 `<span class="privacy">浏览器本地计算</span>`；`app.js`、`layout-p13.js` 的 `?v=` 升至 `20261217i`。 |
| `tools.html` | 删除顶栏 `<span class="privacy">浏览器本地计算</span>`。 |
| `sw.js` | `CACHE_VERSION` → `20261217i`；PRECACHE 中 `app.js`、`layout-p13.js` 版本号同步。 |

### 口径与边界

- 仅调换列/节点顺序与删除顶栏字样；连线按节点 id 定位，关系判定、十神、藏干、纳音、神煞规则均未改。
- 默认未纳入流月时，顺序为 流年 → 大运 → 四柱。
- `.privacy` 残留 CSS 规则未删（元素已不渲染，无视觉影响）；`meta description` 中「浏览器本地计算」SEO 文案保留。

### 验收

- `node --check assets/app.js`、`node --check assets/layout-p13.js` 通过；`node scripts/check-pwa-versions.js` 退出码 0（6 页面、43 条，`CACHE_VERSION = 20261217i`）。
- 待人工浏览器核对：细盘表格与关系盘列序一致；流月纳入时位于流年左侧；顶栏不再显示本地计算字样。

## 2026-12-17 · 入口按钮与弹窗标题改名：「AI 指令」→「AI 解读」

### 改动意图

按要求把结果页操作区的入口按钮文案由「AI 指令」改为「AI 解读」，弹窗标题同步改为「AI 解读 · 按项目复制提示词」，并更新 README 对应小节标题；功能与提示词内容不变。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/ai-prompt.js` | `mountButton()` 中 `.ai-prompt-btn` 文案 `'AI 指令'` → `'AI 解读'`；`openModal()` 弹窗 `<h3>` 文案改为 `AI 解读 · 按项目复制提示词`。 |
| `README.md` | 功能小节标题 `AI 指令拼装（纯前端）` → `AI 解读拼装（纯前端）`。 |
| `index.html` | `ai-prompt.js` 的 `?v=20261217f` → `20261217g`。 |
| `sw.js` | `CACHE_VERSION` `20261217g` → `20261217h`；`PRECACHE` 中 `/assets/ai-prompt.js?v=20261217f` → `?v=20261217g`。 |

### 口径与边界

- 仅改可见文案与版本号；提示词内容、项目分类、免责声明、复制逻辑、引擎调用与不联网/不持久化边界均未改。
- 历史 changelog 条目保留当时的旧称，不回溯改写。

### 验收

- `node --check assets/ai-prompt.js`、`node --check sw.js` 通过；`node scripts/check-pwa-versions.js` 退出码 0（6 页面、43 条 PRECACHE，`CACHE_VERSION = 20261217h`）。
- 无头 Chrome（CDP）26/26 通过：按钮文案为「AI 解读」，弹窗标题为「AI 解读 · 按项目复制提示词」，8 个项目切换、复制反馈、390 / 360px 布局与无控制台错误均保持通过。未做真机 PWA 安装测试与独立历书核对。

## 2026-12-17 · AI 指令按项目生成对应提示词 / 移除约束段 / 保留免责声明

### 改动意图

原「AI 指令」八个场景只在末尾替换一行 `scene.ask`，其余命盘资料与【约束】段完全相同，用户看到的提示词几乎一样。本轮改为按「全项 / 事业 / 财运 / 婚恋 / 子女 / 六亲 / 健康 / 学业」分别组织命盘资料与解读方向：从引擎与 `window.BaziApp.getTimeline()` 快照中提取各项目对应的宫位、十神分组、配偶星 / 子女星参考、神煞筛选、重点宫位关系与五行/调候数据；同时按用户要求移除【约束】段与预留占位语，保留独立的【免责声明】。仍为纯前端本地拼词与复制，不调用第三方模型、不上传出生信息。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/ai-prompt.js` | ① 重写 `SCENES`：每个项目新增 `title`、`intro`、`groups`（关联十神分组）、`palaces`（重点宫位）、`relationIds` / `relationGroup`（重点关系筛选）、`shenshaKeywords` / `shenshaPillars`（相关神煞筛选）与定制 `directions`；婚恋另加 `spouseStar`，健康加 `showWuxing`。② 新增本地派生函数：`godOf` / `hiddenOfBranch` / `tenGodPositions`（年/月/时干与各柱藏干十神归位）、`pillarDetail`（天干十神、藏干十神、纳音、十二长生）、`wuxingCountLine`、`shenshaEntries` / `shenshaText` / `filterShensha`（拆分 where 多柱位并去除查法注记）、`relationSummary` / `hitText` / `relationListLines`（输出实际两两关系与组合，支持按宫位/关系层筛选）、`luckSummary` / `annualSummary` / `monthSummary` / `luckSequenceLine`（所选大运、所选流年、流月、完整大运序列）、`spouseStarLine`。③ 重写 `buildPrompt`：统一输出四柱排盘、五行与旺衰、十神分布、岁运选择、神煞、干支关系，再输出项目专属【本项重点】与【解读方向】，末尾附【免责声明】；删除【约束】段与「后续可接入」占位语，加入「可自由发挥，不必受固定格式或条数限制」说明。④ 弹窗标题/提示/免责声明文案同步更新，切换项目时清空旧复制状态并回到预览顶部；`copyText` 保存到剪贴板逻辑不变。 |
| `index.html` | `ai-prompt.js` 的 `?v=20261217a` → `20261217f`。 |
| `sw.js` | `CACHE_VERSION` `20261217f` → `20261217g`；`PRECACHE` 中 `/assets/ai-prompt.js?v=20261217a` → `?v=20261217f`。 |

### 口径与边界

- 命盘计算字段仍全部来自引擎与同一份 `getTimeline()` 快照，新增十神/十二长生/神煞均调用 `window.BaziEngine` 公开函数；前端只做项目归类与文字组织，不改计算口径、不替外部模型下结论。
- 各项目提示词在【本项重点】的数据与【解读方向】两层均不同；未知时辰仍为三柱并注明时柱/子女宫缺失；婚恋配偶星按性别标注为传统参考；健康与财运等方向保留不作医疗/投资建议的免责声明。
- 已移除原【约束】段及站尾预留占位语；每份提示词末尾保留独立【免责声明】，弹窗底部同步显示免责声明。未改 `vendor/`、`window.BaziApp` 导出形状、不联网与不持久化出生数据约束不变。

### 验收

- `node --check assets/ai-prompt.js`、`node --check sw.js` 通过；`node scripts/check-pwa-versions.js` 退出码 0（6 页面、43 条 PRECACHE，`CACHE_VERSION = 20261217g`）。
- 无头 Chrome（CDP）主流程 26/26 通过：默认 `1990-06-15 12:00` 排盘后按钮挂载，弹窗 8 个项目；逐项切换后【本项重点】与【解读方向】均命中对应项目关键词，8 份提示词两两不同且重点数据块互不相同；全部包含四柱/十神/岁运/神煞/干支关系/免责声明，均无【约束】段、无「仅依据上述传统规则整理」与旧占位语；复制按钮写入内容与预览一致并显示「已复制」；切换项目清空旧状态，Esc 与关闭按钮可关闭；390px / 360px 弹窗无横向溢出、8 个标签可见、滚动预览与复制按钮在视口内、无控制台错误。另跑变体检查 5/5 通过：女命未知时辰 + `UTC+9` 提示词标注「女（坤造）」「UTC+9」「传统配偶星参考（女命以官杀为参考）」，三柱提示不出现时柱，子女项目标注时柱信息缺失；提示词无 `[object Object]` / `undefined` / `NaN`。未做真机 PWA 安装测试与独立历书核对。

## 2026-12-17 · 02 四柱命局取消日柱特殊框选；手机端 390 / 360px 适配复核

### 改动意图

02 板块「四柱命局」里日柱此前额外带 `pillar-day-master` 类，被浅色 / 暗色样式单独加上金色双层边框、浅金底、外发光、金色标签，并在 `.pillar-stem-god`（日主）上再叠一层金框，视觉上像把日柱单独圈出来。本轮移除日柱的特殊类与全部专属样式，让四柱只保留正常的卡片边框，日柱仅通过「日柱 / 自身 / 日主」文字与自然五行色区分。同时按要求复核手机端：03 合参盘、盘头与 04 明细头筛选标签、02 四柱、全部标签页和工具页在 390px / 360px 下的布局与点击链路。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/app.js` | `renderPillars()`：删除 `const dayClass = key === 'day' ? ' pillar-day-master' : '';`，四柱统一输出 `<article id="pillar-...">` 的 `class="pillar"`；保留 `label=日柱`、`palace=自身`、`stemGod=日主` 文字与元素颜色。 |
| `assets/layout-p8.js` | `fill()`：移除从 `.pillar-day-master` 判断 `isDay` 及给内嵌条追加 `ps-day` 类的逻辑（`#pillars-inline` 仍由 `style-p13.css` 隐藏，无可见变化）。 |
| `assets/style-early.css` | `.pillars` 行删除 `.pillar-day-master`、`.pillar-day-master .pillar-character`、`.pillar-day-master .pillar-label` 专属边框 / 底色 / 标签色规则；模块末尾删除 `.pillar-day-master .pillar-stem-god` 金框覆盖。 |
| `assets/style.css` | 删除 `.pillar-day-master{box-shadow:0 0 0 3px rgba(190,150,70,.18),var(--shadow-1)}`。 |
| `assets/style-dark.css` | 删除 `html.dark .pillar-day-master` 系列暗色金框 / 金色渐变底 / 发光、`.pillar-day-master .pillar-character`、`.pillar-day-master .pillar-label`、`.pillar-day-master .pillar-stem-god` 覆盖；保留普通 `.pillar-stem-god` 暗色样式。 |
| `assets/style-p8.css` | 删除 `.ps-pillar.ps-day` 与 `.ps-day .ps-gz` 规则。 |
| `index.html` / `tools.html` / `sw.js` | `style-early.css`、`style.css`、`style-p8.css`、`style-dark.css`、`app.js`、`layout-p8.js` 的 `?v=` → `20261217e`（`style-early.css` / `style.css` 同步 `tools.html`）；`sw.js` `CACHE_VERSION` → `20261217f`，对应 6 条 `PRECACHE` 同步。 |

### 口径与边界

- 日柱不再有专属边框、底色、外发光、标签色或「日主」金框；四柱样式完全一致，日柱信息仍由卡片内「日柱 / 自身 / 日主」文字呈现。未改四柱排盘、十神、藏干、纳音、关系等任何计算与文案。
- 手机端复核未新增规则：沿用 `assets/style-mobile.css` 已有 `@media (max-width:480px)` 规则；390 / 360px 下 02 四柱为 2 列卡片，03 合参盘 6 列直线分道不溢出，盘头 8 个筛选标签与 04 明细头 8 个标签均换行为 2 行且可点，收起按钮不遮挡标签；未改 `vendor/`、不联网与不持久化出生数据约束不变。

### 验收

- `node --check assets/app.js`、`node --check assets/layout-p8.js`、`node --check assets/layout-p13.js`、`node --check sw.js` 通过；`node scripts/check-pwa-versions.js` 退出码 0（6 页面、43 条 PRECACHE，`CACHE_VERSION = 20261217f`）。
- 无头 Chrome（CDP）手机专项 61/61 通过：390px 暗色 / 浅色与 360px 暗色下，四柱均为 `class="pillar"`，无 `.pillar-day-master` / `.ps-day`，四柱计算后的边框、背景、阴影、标签与干神样式完全一致；日柱文字为「日柱 / 自身 / 日主」；页面与 03 合参盘、04 筛选标签、6 个标签页均无横向溢出；真实坐标点击盘头「合」后由 11 条线变为 2 条 `.crb-line-he`，再次点击恢复；在 04 明细头点「合」可展开合参盘并只显示合线；`tools.html` 360px 无横向溢出；无控制台错误。另跑桌面 / 390 / 360 回归 52/52 通过。已查看 390 / 360 暗色与 390 浅色截图。未做真机 PWA 安装测试与独立历书核对。

## 2026-12-17 · 合参盘筛选交互修正：0 项可点 / 04 明细头联动 / 空盘提示

### 改动意图

上一轮筛选有两个实际使用阻碍：① 0 项类别按钮被置灰禁用，若所测命盘恰好没有「合」等关系，点击无任何反馈，看起来像筛选未实现；② 04 作用关系明细头的同款计数标签仍是不可点击的 `span`，用户在那里点击也不会触发筛选。本轮取消 0 项禁用（点击后显示空盘与提示）、把 04 明细头计数标签一并改为可点击筛选（合参盘收起时自动展开并定位），并同步两处标签的激活态、高亮图例文案。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/layout-p13.js` | ① `relCountChips(data, interactive)` 不再给 0 项类别按钮加 `disabled`，保留 `.is-zero` 淡显样式；② `renderRelations()` 的 04 明细头改用 `relCountChips(data, true)`，与盘头共用 `button[data-rel-family]` / `aria-pressed`；③ 新增 `syncFilterChipUi()`，每次重绘合参盘或切换筛选后同步盘头与 04 明细头所有标签的 `.is-active` / `aria-pressed`；④ `renderRelationBoard()` 删除「筛选类别计数为 0 自动复位」逻辑，允许保持 0 项筛选并输出 `.crb-empty` 空盘提示；图例未筛选时补充「点击上方类别标签可只看该类连线」；⑤ 文档点击监听移除 `chip.disabled` 拦截；若从 `.sy-relations` 点击且合参盘处于收起状态，调用 `setRelBoardOpen(true, { scroll: true })` 展开并滚动到盘面。 |
| `assets/style-p13.css` | 新增 `.sy-rel-count.is-zero.is-active { opacity: 1; }`，移除 `:disabled` hover/cursor 限制，0 项标签仍可悬停、聚焦与点击；`html.dark` 激活态沿用既有覆盖。 |
| `assets/style-mobile.css` | 在 `@media (max-width:480px)` 第 9 节补充 `.sy-rel-tools .sy-rel-count.is-filter` 手机内边距与字号，使 04 明细头筛选标签也便于点按。 |
| `index.html` / `tools.html` / `sw.js` | `style-p13.css`、`layout-p13.js`、`style-mobile.css` 的 `?v=` → `20261217d`（`style-mobile.css` 同步 `tools.html`）；`sw.js` `CACHE_VERSION` → `20261217e`，对应 `PRECACHE` 3 条同步。 |

### 口径与边界

- 点击盘头或 04 明细头的 `合 / 会 / 冲 / 刑 / 害 / 破 / 伏` 均筛选合参盘连线与相关节点高亮；点击「全部」或再次点击已选类别恢复全部。04 关系文字明细列表本身保持完整、不随筛选隐藏。
- 0 项类别激活时合参盘显示空盘与「当前盘未命中「X」关系」提示，不出现无反馈点击；切换流年 / 大运时保留当前筛选类别，计数变化后按新盘重绘。
- 未改引擎调用、`vendor/`、`window.BaziApp` 导出形状与不联网 / 不持久化出生数据的约束。

### 验收

- `node --check assets/layout-p13.js`、`node --check sw.js` 通过；`node scripts/check-pwa-versions.js` 退出码 0（6 页面、43 条 PRECACHE，`CACHE_VERSION = 20261217e`）。
- 无头 Chrome（CDP）真实鼠标点击（`Input.dispatchMouseEvent`）命中盘头「合」标签（`elementFromPoint` 落在按钮内），盘面由 11 条线变为 2 条 `.crb-line-he` 线并高亮激活态；桌面 1200px、手机 390px / 360px 共 52 项检查全部通过：盘头与 04 明细头共 16 个类别 / 全部按钮均可点击；0 项类别点击后激活、连线清零并出现空盘提示，点「全部」恢复；在 04 明细头点击「合」时若合参盘收起会自动展开并只显示合线，两处标签激活态同步；7 列流月盘、浅色 / 暗色、无横向溢出、无控制台错误均保持通过。已查看更新后的截图。未做真机 PWA 安装测试与独立历书核对。

## 2026-12-17 · 合参盘归位 03 岁运流转 / 直线分道重绘 / 关系类别点击筛选

### 改动意图

上一轮把旺衰喜忌移到岁运流转之前后，仍挂在 `.chart-frame` 内的全局合参盘会展开在旺衰喜忌上方，位置不对；原盘采用二次贝塞尔弧线并逐条命中叠线，线密难辨。另按要求让盘头的合 / 会 / 冲 / 刑 / 害 / 破 / 伏计数标签可点击，只保留对应类别的连线。本轮把合参盘移入 03 岁运流转内部、改为直线分道并合并重复命中，再给盘头计数标签加上筛选交互；不改计算与明细列表口径。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `index.html` | 从 `.chart-frame` 内移除 `#chart-relations`，改挂在 `#sy-timeline` 内（`#sy-body` 之后）作为持久节点；`layout-p13.js` 每次渲染把它移入 `#sy-body` 的 `.sy-rel-slot`（位于 `.sy-head` 之后、`.sy-context` 之前），即 03 模块内部标题下方。 |
| `assets/layout-p13.js` | ① `render()` 的 `#sy-body` 模板在 `.sy-head` 与 `renderContext()` 之间新增 `<div class="sy-rel-slot" data-rel-slot></div>`，`body.innerHTML` 重建后把持久 `#chart-relations` 重新挂入该槽；`!ready` 分支同步清空筛选状态。② 重写连线：新增 `collectBoardEdges(snapshot, familyFilter)`，把同一对柱、同一层（天干 / 地支）的多条命中合并为一条边，整柱关系（伏吟 / 反吟）优先并入已有天干 / 地支边，避免重复叠线；标签合并去重。③ `drawRelationLines()` 改为纯直线分道：天干边画在柱头上方、地支边画在柱底下方，每侧按跨度由短到长由内向外分道（窄屏间距 16px、桌面 20px），用垂直短线 `.crb-stub` 从节点边缘引到各自横线 `<line>`，不再输出 `Q` / `C` 曲线；动态设置 `.crb-cols` 的 `--crb-head-gap` 与舞台 `paddingBottom` 预留分道区，标签落在各自横线并夹在舞台内。④ 盘头 `relCountChips(data, true)` 把 7 个类别与「全部」输出为 `button[data-rel-family]`（`aria-pressed`、0 项类别 `disabled`），文档点击监听处理筛选；新增 `relFamilyFilter` 状态，再次点击已选标签或点「全部」恢复，切换岁运后若当前类别为 0 自动复位；图例追加「当前只显示「X」关系…」提示。⑤ 明细区 `renderRelations()` 仍用非交互计数 span，文案与列表不变。⑥ 开关按钮副文案改为「展开全盘关系 / 收起全盘关系」。 |
| `assets/style-p13.css` | ① 新增 `.sy-rel-slot` 与 `.sy-rel-slot > .chart-relations` 内嵌间距（窄屏媒体查询同步 14px）；`.crb-stage` 默认留白收窄，分道空间改由脚本按实际边数设置；`.crb-col-head` 增加 `margin-bottom: var(--crb-head-gap, 0px)`。② 新增 `.sy-rel-count.is-filter` 按钮态（hover / focus-visible / disabled / `.is-active` 金色高亮）、`.crb-filter-on` 筛选提示；补充 `html.dark` 下筛选激活态与 `.crb-stub` 暗色描边。③ 线色、标签底色、图例与空态沿用既有关系族配色；图例文案更新为「上：天干关系 · 下：地支关系；同一侧由内向外按跨度分道…虚线为单独的整柱关系」。 |
| `assets/style-mobile.css` | 在既有 `@media (max-width:480px)` 第 9 节内：`.sy-rel-slot` 手机内边距 `0 10px 10px`；盘头 `.crb-head` 相对定位、右侧留 38px，`.crb-close` 绝对定位到右上角，`.crb-head-right` 占满整行，计数标签保持可点击尺寸（`padding: 4px 8px; font-size: 10.5px`）。仍保持 `style-mobile.css` 最后加载。 |
| `index.html` / `tools.html` / `sw.js` | `style-p13.css`、`layout-p13.js`、`style-mobile.css` 的 `?v=` → `20261217c`（`style-mobile.css` 同步 `tools.html`）；`sw.js` `CACHE_VERSION` → `20261217d`，对应 `PRECACHE` 3 条同步。 |

### 口径与边界

- 筛选只影响合参盘内的连线、相关节点高亮与图例提示；不筛选 04 作用关系明细列表，不重算引擎关系、不判断合化成立或吉凶。流月仍遵循「用户点选节月才加入」的既有口径。
- 盘头计数与关系族仍完全取自 `snapshot.relations`；0 项类别按钮置灰禁用，避免点出空盘；切换流年 / 大运后若当前筛选类别计数为 0 自动回到「全部」。
- 暗色覆盖仍仅在 `html.dark` 作用域；`vendor/`、`window.BaziApp` 导出形状、`app.js` 与 `docs/` 其他口径未改，不引入网络请求或出生数据持久化。

### 验收

- `node --check assets/layout-p13.js`、`node --check sw.js` 通过；`node scripts/check-pwa-versions.js` 退出码 0（6 页面、43 条 PRECACHE，`CACHE_VERSION = 20261217d`）。
- 无头 Chrome（CDP）桌面 1200px、手机 390px / 360px 共 47 项检查全部通过：合参盘位于 `#sy-timeline` 内部的 `.sy-rel-slot`（`.sy-head` 之后、`.sy-context` 之前）；桌面 6 列绘出 11 条关系线与 11 个标签；SVG 中无 `Q` / `C` 曲线命令，全部为水平 `<line>`，分道 y 值唯一、天干线在柱头上方 / 地支线在柱底下方、标签均在舞台内且互不重叠；360 / 390px 文档与 `body` 零横向溢出；点击「合」后仅剩 2 条 `.crb-line-he` 连线，点击「冲」后仅剩 3 条 `.crb-line-chong` 连线，再点该标签或点「全部」恢复 11 条；0 项类别按钮为 disabled；切换流年后筛选状态保持一致；收起 / 重开合参盘正常；浅色与暗色切换后盘面与筛选 UI 均保持；390px 点选流月后 7 列盘无横向溢出且直线 / 标签检查通过；无运行时或控制台错误。已人工查看浅色 / 暗色全量与筛选态、390px / 360px 全量盘面截图。未做真机 PWA 安装测试与独立历书核对。

## 2026-12-17 · 命盘总览流程调整：旺衰喜忌移到岁运流转之前

### 改动意图

原顺序为「02 命盘总览（四柱命盘）→ 03 岁运流转 → 五行结构·旺衰喜忌 → 命盘详参」，先看大运流年再回看旺衰喜忌，流程不顺。按要求把旺衰喜忌模块与岁运流转模块互换位置，形成「先排盘 → 再看旺衰喜忌 → 再看大运流年」的阅读顺序；只调整 DOM 顺序，不改任何计算、文案、编号与交互逻辑。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `index.html` | `.results-primary` 内把 `<div id="overview-panel" class="overview-panel">` 从 `#sy-timeline` 之后移到 `.chart-frame` 之后、`#sy-timeline` 之前；`#pillars-inline`（`display:none !important`，仅保留给 `layout-p8.js` 观察器兜底）仍在 `#sy-timeline` 之后。其他 ID、类名、结构与脚本顺序不变。 |
| `sw.js` | `CACHE_VERSION` → `20261217c`（`/index.html` 在 `PRECACHE` 列表中，页面骨架变更需要换缓存版本）；未改 CSS/JS，故无需调整任何 `?v=` 与 `PRECACHE` URL。 |

### 口径与边界

- 仅移动容器在 DOM 中的位置；`layout-p13.js` 通过 `#sy-timeline` / `#overview-panel` ID 读取与渲染，`layout-p8.js`、`layout-p14.js`、`app.js` 的引用不受顺序影响。
- 编号维持原状：`02 / 命盘总览` →（旺衰喜忌面板）→ `03 / 岁运流转` → `04 / 作用关系`；作用关系盘 `#chart-relations` 仍挂在 `.chart-frame` 内，开关与滚动定位不变。
- 未改 `vendor/`、引擎调用、`window.BaziApp` 导出形状与数据口径。

### 验收

- `node --check sw.js`、`node scripts/check-pwa-versions.js` 通过（6 页面、43 条 PRECACHE，`CACHE_VERSION = 20261217c`）。
- 无头 Chrome（CDP）桌面 1200px、手机 390px / 360px 共 10 项检查通过：三种宽度下 `.results-primary` 可见顺序均为 `.chart-frame` → `#overview-panel` → `#sy-timeline` → `.tabs`，几何位置满足命盘底部 ≤ 喜忌顶部、喜忌底部 ≤ 岁运顶部且岁运在标签之前；`body` / 文档无横向溢出；点「作用关系」仍在 `.chart-frame` 内展开 6 列合参盘；无运行时/控制台错误。已在桌面浏览器目视确认暗色下旺衰喜忌面板紧接命盘框、标题顺序正确。未做真机 PWA 安装测试。

## 2026-12-17 · 暗色命盘总览补齐 / 板块编号与标题调整 / 作用关系改版与全局合参盘

### 改动意图

按第二轮界面反馈调整三处：① 暗色皮肤下命盘总览（命盘框、四柱卡、总览面板、标签栏等）仍露浅色底，且总览缺少序号、「本命四柱」标题不够雅致；②「03 作用关系」标题下不宜直写刑冲合害破，改换更含蓄的标题；③ 作用关系原卡片内小连线图分散、割裂，看关系还要回原盘对照，改为紧凑配对行并在岁运流转/作用关系处提供「作用关系」开关，在命盘框内同屏展示原局四柱 + 所选大运 + 流年（及可选流月）的整盘关系连线。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `index.html` | ① 总览标题改为 `02 / 命盘总览` + `<h2>四柱命局</h2>`；② 命盘框左上角改为 `原局命盘`；③ 在 `.chart-frame` 内 `#pillars` 之后新增 `<div id="chart-relations" class="chart-relations" hidden></div>` 作为整盘关系统一挂载点。 |
| `assets/layout-p13.js` | ① 岁运细盘标题编号改 `03 / 岁运流转`，头部右侧新增 `.sy-head-tools` 包裹提示与 `.sy-rel-toggle`（`data-rel-toggle`、`aria-controls="chart-relations"`）；② 作用关系标题改 `04 / 作用关系`，副题改 `干支交感 · 气机呼应`，保留计数 chip / 提示口径，头部加 `.sy-rel-board-btn` 同步开关；③ 关系明细由旧的节点小图（`nodeGraph` / `pairCard` / `.sy-graph-*` / `.sy-rel-pair` / `.sy-rel-strip`）改为紧凑配对行 `relParty` / `innerRelRow` / `relationRow`（`.sy-rel-item` > `.sy-rel-duo` + `.sy-rel-hits` + 可选 `.sy-rel-innerline`），保持 `.sy-rel-group` / `.sy-rel-items` / `.sy-rel-combos` 结构以兼容 `mobile-fold.js`；④ 新增全局合参盘：`BOARD_KEYS` / `boardParticipants` / `boardColumnHtml` / `renderRelationBoard` / `drawRelationLines` / `scheduleRelLines` / `syncRelToggleUi` / `scrollRelBoardIntoView` / `setRelBoardOpen`，按 `snapshot` 绘制四柱列 + 大运列 + 流年列（`snapshot.monthItem` 存在时才加流月列），SVG 贝塞尔曲线连接天干/地支节点、按关系族着色（整柱为虚线）、标签做避让并夹在舞台内；⑤ `render()` 末尾刷新合参盘与按钮态，早退分支隐藏并清空挂载点；⑥ 监听 `[data-rel-toggle]` 点击与 `resize` 防抖重绘，打开时滚动到盘面。 |
| `assets/style-p13.css` | ① 新增 `.sy-head-tools` / `.sy-rel-toggle`（含 `.is-active` 金色态）/ `.sy-rel-tools` / `.sy-rel-board-btn`；② 新增配对行样式 `.sy-rel-item` / `.sy-rel-duo` / `.sy-rel-party` / `.sy-rel-side` / `.sy-rel-gz` / `.sy-rel-link` / `.sy-rel-hits` / `.sy-rel-innerline` / `.sy-rel-innerlabel`，删除旧 `.sy-graph*` / `.sy-rel-pair` / `.sy-rel-strip` 规则；③ 新增 `.chart-relations` / `.crb-*` 合参盘样式（列网格 `--crb-cols`、圆形节点、节点上十神、曲线与各关系族配色、标签底色、图例/空态/注记），并同步补充 `html.dark` 下的合参盘、开关、配对行暗色覆盖；④ 窄屏媒体查询改为配对行单列与合参盘收紧（移除旧 `.sy-graph*` 覆盖）。 |
| `assets/style-dark.css` | 新增命盘总览暗色覆盖：`html.dark .el-木/火/土/金/水` 设暗色 `--el`；覆盖 `.chart-frame`（含角花/印/底栏）、`.pillar*`（卡片、日主、干神、字符、藏干行、纳音、神煞、阴阳、十二长生、墓库徽标）、`.pillar-day-master`、`.overview-panel`、`.day-master`、`.fy-final-geju*`、`.tabs` / `.tab` / `.tab-guide`、`.subhead` / `.empty` / `.relation-icon` / `.shensha-summary` / `.customer-note` / `.twelve-stage-card`，并补齐暗色下仍露浅色的 `.relation-locator`、`.relation-position-note` / `.relation-position-chip`、`.luck-trend-label` / `.luck-trend-mini`。 |
| `assets/style-mobile.css` | 在 `@media (max-width:480px)` 内新增第 9 节：合参盘窄屏收紧（6–7 列一行、节点 34px、字 18px、列距 3px、舞台上下留白收窄，不横向滚动）及 `.sy-rel-toggle` / 配对行紧凑规则。仍保持 `style-mobile.css` 最后加载。 |
| `index.html` / `tools.html` / `sw.js` | `style-p13.css`、`style-dark.css`、`style-mobile.css`、`layout-p13.js` 的 `?v=` → `20261217b`（`style-mobile.css` 同步 `tools.html`）；`sw.js` `CACHE_VERSION` → `20261217b`，对应 `PRECACHE` 4 条同步。 |

### 口径与边界

- 合参盘只把引擎已给出的 `snapshot.relations`（天干/地支/整柱关系及合局参考）画在同一张盘上，不判断合化是否成立、不比较力量、不转成吉凶结论；流月遵循既有口径，仅当 `snapshot.monthItem` 存在（用户点选流月）时加入，不默认显示。
- 未改动 `vendor/`、引擎调用、`window.BaziApp` 导出形状；不引入网络请求或出生数据持久化。
- 暗色改动仅在 `html.dark` 作用域内，浅色主题与 `tools.html` / `guide/` 不受影响；仍为纯静态，无构建步骤。

### 验收

- `node --check assets/layout-p13.js`、`node --check sw.js` 通过。
- `node scripts/check-pwa-versions.js` 退出码 0（6 页面、43 条 PRECACHE，`CACHE_VERSION = 20261217b`）。
- 无头 Chrome（CDP）桌面 1200px + 手机 390px / 360px 共 24 项检查全部通过：新版本资源加载；标题/编号全部更新且无「本命四柱」残留；暗色下命盘框 / 四柱 / 总览 / 标签 / 除总览外 6 个标签页无浅色底块；开关可打开/关闭合参盘并滚入视野，按钮文案与 `aria-pressed` 同步，盘面位于 `.chart-frame` 内；切换流年、纳入流月后盘面重绘（6 列 / 7 列）；浅色主题切换后命盘恢复浅底且盘面保持；390px / 360px 初始与 7 列盘均无 `body` / 文档横向溢出且节点不越出盘框；新配对行下 `mobile-fold.js` 折叠/展开仍生效（仅 2 项可见 + 展开按钮）；无运行时/控制台错误。已人工查看暗色桌面盘面、暗色关系明细、390px 七列盘、360px 总览与浅色盘面截图；未做真机 PWA 安装测试与独立历书核对。

## 2026-12-17 · 审计缺陷修复：手机关系折叠 / 未知分钟 / AI 指令口径 / 五行口径 / 万年历

### 改动意图

修复 2026-12-16 审计确认的功能缺陷与口径不一致：①手机端「作用关系」分组折叠选择器写错导致直接返回；②分钟选「未知」被表单当成 0 分；③AI 指令写死北京时间、把所选岁运标成当前；④五行总览结论百分比与 p14 个数条/固定顺序互相矛盾；⑤万年历缺少选中态、年份可传小数、年干支口径未说明且首次进入空白。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/mobile-fold.js` | `relList()` 统一读取 `.sy-rel-items, .sy-rel-combos`（原 `.sy-rel-pairs` 不存在）；`setupRelation` / `paintRelation` / `restoreRelations` 全部改用 `.sy-rel-items`。 |
| `assets/layout-p17.js` | 分钟列仅当时辰未知时提供「未知」；时辰已知时只给 0–59；`setVal('h')` 在切换未知/已知时同步清空或默认 `mi=0`；`renderCol('mi')` 兜底，避免“12:未知”被静默当成 12:00。 |
| `assets/app.js` | ① `renderOverview` 改用 `stemsBranchesOnly`（主气个数）作为展示口径，与 p14 个数条一致；② `idleElements` 在无喜忌资料时不再把五行全归闲神，行动建议改用 `tabooElementsAll`，与四分层卡一致；③ `compute` 中分钟空值按小时是否未知区分：小时未知允许留空（按 0 占位并由 `unknownTime` 决定三柱），小时已知则拦截；④ 力量对比标签细化为「帮扶 N 个（X%）」。 |
| `assets/layout-p14.js` | 五行条按点数降序重排（同点数按木火土金水稳定排序），与标题「按五行点数由高到低」一致；阵营标签保留个数并补百分比，与 App 结论文字/比例条同口径。 |
| `assets/ai-prompt.js` | ① 出生行按 `birth.tzOffsetHours` 输出「北京时间 UTC+8」或 `UTC±H`，不再写死北京时间；时辰未知时注明；② 岁运行改为「所选大运 / 所选流年」，并按 `isCurrent` / `currentAnnualYear` 标注「当前」或「所选非当前」；③ 关系概要补「伏」；④ 神煞按名称归并柱位（去除 `where` 内查法注记）；⑤ 比值判空兼容 `null/undefined`。 |
| `assets/tools.js` | ① 万年历详情拆分「农历年份（春节换年）」与「干支年（立春换年）」，年干支用 `getYearInGanZhiByLiChun()` 并注明口径；② 日期格增加 `.cal-selected` 与 `aria-pressed` 选中态，点击同步单选；③ 年份校验要求整数；④ `calendar` 增加 `autoRun`，切入即渲染当前月。 |
| `assets/style.css` | 新增 `.cal-cell.cal-selected` 及数字高亮样式。 |
| `assets/style-p13.css` | 删除已无 DOM 使用的 `.sy-rel-pairs` 规则与窄屏覆盖。 |
| `index.html` / `tools.html` / `sw.js` | `app.js`、`layout-p14.js`、`layout-p17.js`、`mobile-fold.js`、`ai-prompt.js`、`tools.js`、`style.css`、`style-p13.css` 的 `?v=` → `20261217a`；`CACHE_VERSION` → `20261217a`，PRECACHE 同步。 |

### 口径与边界

- 五行展示统一为主气天干地支个数；引擎的旺衰 / 喜忌仍以 `lastFavorable` 为准，前端不重算引擎规则。
- 未知时辰仍为三柱；已知时辰必须带具体分钟。AI 指令提示词仍只本地拼词，不联网、不存盘。
- 万年历为历法对照：农历生肖按春节、干支年按立春；不排日宜忌、不断吉凶。

### 验收

- `node scripts/check-pwa-versions.js` 通过（6 页面、43 条 PRECACHE，`CACHE_VERSION = 20261217a`）。
- `node --check` 通过：`assets/app.js`、`tools.js`、`ai-prompt.js`、`mobile-fold.js`、`layout-p14.js`、`layout-p17.js`、`sw.js`。
- 无头 Chrome（CDP）41 项页面检查全部通过：390px / 360px 无横向溢出；手机关系分组正常折叠、展开、宽屏还原；p17 已知时辰分钟无「未知」、未知时辰可排三柱；AI 提示词显示北京时间 `UTC+8` / 东京 `UTC+9`、区分所选与当前岁运、关系含「伏」、神煞带柱位；总览五行标签与结论、p14 条形、排序一致；万年历切入自动渲染、日期单选高亮、小数年份被拒、2026-02-10 显示农历乙巳年 + 干支丙午年。未做真机安装与独立历书核对。

## 2026-12-16 · README 重构为产品型介绍

### 改动意图

原 README 以内部分支、提交 SHA、部署运维纪律为主，对外不像产品介绍。重写为「产品定位 → 功能特性 → 隐私边界 → 技术栈 → 本地预览 → 文件地图 → 维护纪律」结构，保留分支不混用、三处版本同步、引擎归属等关键规则；移除陈旧的历史版本号滞后说明与逐提交 SHA 表格。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `README.md` | 全文重写：新增简介、功能特性（本命排盘 / 旺衰喜忌 / 关系可视化 / 岁运联动 / AI 指令拼装 / 工具集 / PWA 体验）、隐私与合规边界、技术栈、本地预览、精简文件地图、部署纪律与文档链接；引用 `assets/icons/icon-192.png` 作为品牌图 |

### 口径与边界

- 功能名与工具集入口（合盘、嫁娶择日、六十四卦、八宅命卦、姓名五行、每日干支、万年历）按 `tools.js` 实际 `title` 核对；旺衰 / 关系模块按当前已闭环口径描述。
- 合规措辞：干支关系、神煞、择日、历法对照标注为传统结构资料与民俗参考，不排日宜忌、不断吉凶；未知时辰不补时柱。
- README 不被 `check-pwa-versions.js` 扫描，本次未改资源版本号。

### 验收

- `check-pwa-versions.js` 退出码 0（6 页面、43 条，资源版本一致）。
- 文档链接指向 `docs/` 下实际存在的文件；品牌图路径 `assets/icons/icon-192.png` 已确认存在。

## 2026-12-16 · P2 暗色模式覆盖补全（变量映射 + 旺衰面板/新模块）

### 改动意图

静态审查发现暗色皮肤只重定义了部分令牌：`--panel/--panel2/--paper/--muted/--line-strong` 在 `:root` 有值但 `html.dark` 未映射，导致走这些变量的 AI 弹窗、chip、标签在暗色下仍是浅色块；旺衰喜忌面板（`.fy-final*`）大量硬编码浅底色（#fffdf8/#fff/#f7f4ec/#f8f5ed 及四色分卡）未被暗色选择器覆盖，在深蓝暗背景上露白。本轮补全变量映射并为硬编码浅色组件加暗色覆盖，不改逻辑与数据口径。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/style-dark.css` | ① `html.dark` 令牌块补 `--panel:var(--card)`、`--panel2:var(--card2)`、`--paper:var(--bg)`、`--muted:var(--text2)`、`--line-strong:var(--line2)`；② 末尾追加旺衰面板暗色覆盖段：容器/锚定行/分区/计分行/计分表/建议框/逐字行/标题与辅助文字跟随暗色变量；善/忌徽章与帮身/泄耗营、用神/忌神/喜神/闲神四宫卡压暗并提亮语义色；五行元素色暗色提亮；整柱条兜底跟随；③ 补漏：十神矩阵（`.ten-god-matrix/.tg-row`）、组合成员卡（`.relation-group-member`）、流年卡片（`.annual-card.timeline-pick`）及通用 `.chip`、五行概览卡 `.element-card` 硬编码浅底兜底 |
| `index.html` / `sw.js` | `style-dark.css` → `20261216i`；`CACHE_VERSION` → `20261216i`，PRECACHE 同步 |

### 口径与边界

- 四节点连线图、AI 弹窗、整柱条原本即走 `--card/--card2/--panel/--panel2/--bg/--line/--gold` 等变量，补映射后自动跟随，未逐节点硬改。
- 语义分卡暗色采用半透明叠底 + 提亮文字，保留善/忌、用/忌/喜/闲色相区分，不做吉凶断语。
- 未处理：tools 页未挂 `style-dark.css` 与主题脚本（永久亮色，属独立架构项）；四柱窄列 8/9px 标注小字为空间约束，未批量上调；early.css 存量组件（`.empty`/`.relation-icon`/`.shensha-summary`/`.customer-note`/`.annual-meta` 等浅底）本轮未逐一适配，列入后续暗色全面适配清单。

### 验收

- `check-pwa-versions.js` 退出码 0（6 页面、43 条，跨页版本一致）。
- 无头环境视口尺寸为 0，无法真机截图；建议本地切暗色复核旺衰面板无浅色块、四宫卡语义色可读。

## 2026-12-16 · P1 手机断点补全（四节点连线图 + AI 弹窗操作行）

### 改动意图

静态审查发现本轮两个新模块在窄屏缺手机断点：四节点连线图中间徽章区固定 118px、圆牌固定 58px，柱位标签无换行兜底；AI 指令弹窗操作行按钮与状态文字横排、未做堆叠。本轮只补 CSS 断点，不动渲染逻辑与数据口径。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/style-p13.css` | `@media(760px)` 段：`.sy-graph-row` 间距收窄、`.sy-graph-col` `min-width:0`、柱位标签省略号兜底、圆牌 50px、干支字 19px、`.sy-graph-mid` 收窄到 92px；`@media(380px)` 段：圆牌 44px、干支字 17px、`.sy-graph-mid` 72px、徽章 gap 3px |
| `assets/style-ai-prompt.css` | `@media(680px)` 段：`.ai-prompt-actions` 允许折行、`.ai-prompt-status` `flex:1 1 auto;min-width:0`，窄屏不再挤压复制按钮 |
| `index.html` / `sw.js` | `style-p13.css` → `20261216d`、`style-ai-prompt.css` → `20261216c`；`CACHE_VERSION` → `20261216h`，PRECACHE 同步 |

### 口径与边界

- 仅布局适配，未改 DOM 结构、关系判定与文案；十神仍只挂天干圆牌，连线仍为细金线。
- 圆牌/字号在 760、380 两档逐级收窄；柱位标签超长走省略号，不撑破栅格。
- 深色模式覆盖、存量 9px 小字、tools 页深色接入属 P2 观感项，本轮未动。

### 验收

- `node --check sw.js` 通过；`check-pwa-versions.js` 退出码 0（43 条，跨页版本一致）。
- 无头环境视口尺寸为 0，无法真机宽度截图；规则按 375/320 窄屏预留，建议本地手机宽度预览四节点图徽章换行与弹窗操作行折行。

## 2026-12-16 · P1 万年历月历网格 + 单日详情

### 改动意图

工具集新增「万年历」入口：按公历月份浏览整月日历，每格显示公历日 + 农历日（或节气 / 节日）；点选某日展开单日详情（农历、年月日干支、生肖、节气、节日、冲煞）。全部本地历法计算，不接后端、不传数据。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/tools.js` | 新增 `calendar` 视图（`toolViews`）：月份选择 + 月历网格 + 单日详情；新增私有辅助 `calendarDayInfo / renderCalendar / renderDayDetail`；`SOLAR_FESTIVALS` 补库内未收录的主要公历节日（元旦 / 劳动 / 国庆等），与库返回的农历节日去重合并 |
| `assets/style.css` | 新增 `.cal-grid / .cal-row / .cal-cell / .cal-num / .cal-sub / .cal-today` 月历网格与今日高亮样式（共享层，不含手机断点） |
| `assets/style-mobile.css` | `@media(max-width:480px)` 内新增日历格高 / 字号紧凑档（遵循 AGENTS.md：手机专属规则不进 style.css） |
| `tools.html` | 标签栏新增「万年历」`data-tab="calendar"`；`style.css` → `20261216c`、`tools.js` → `20261216a`、`style-mobile.css` → `20261216a` |
| `index.html` | `style.css` → `20261216c`、`style-mobile.css` → `20261216a`（跨页一致） |
| `sw.js` | `CACHE_VERSION` → `20261216g`；PRECACHE 同步 `style.css`、`tools.js`、`style-mobile.css` 版本号 |

### 口径与边界

- 基础项只做：农历 / 干支 / 生肖 / 节气 / 节日 / 冲煞；**不含**二十八宿、建除十二神、纳音、旬空、十二时辰。
- 库内无日宜忌表，单日详情**不排日宜忌**，文案标注「民俗参考、不断当日吉凶」；不补神煞与断语。
- 公历节日为前端静态映射（民俗参考）；农历节日（春节 / 端午 / 中秋等）由 lunar 库返回。
- 月历周一为首列，前置空格补齐；今日格高亮，默认选中今日（不在当月则选中 1 日）。

### 验收

- `node --check assets/tools.js` 退出码 0；`check-pwa-versions.js` 退出码 0（43 条，跨页版本一致）。
- 实测：2026-12-16 冬月初八，干支 丙午 / 庚子 / 甲子，生肖马，冲戊午马；2026-12-22 识别节气「冬至」；2027-02-06 春节、2027-06-09 端午、2027-09-15 中秋农历节日正常返回；2026-12 共 31 天、1 日周二，首列偏移正确。

## 2026-12-16 · P0-1 关系四节点连线图 + P0-3 整柱关系与六段归类

### 改动意图

关系联动由原整柱横条升级为「四节点连线」主视图：天干、地支各一圆牌，金线连接，天干圆牌下挂十神；整柱干支条折叠在后。数据层补整柱关系（盖头 / 截脚 / 反吟 / 伏吟），并把原局四柱两两纳入，按 天干 / 地支 / 整柱 三层归类。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/app.js` | `buildTimelineRelations`：① 纳入原局两两（新增「原局四柱」stage，order 0）；② 单柱盖头（干克支）/ 截脚（支克干）判定，挂 `innerRel`；③ 整柱反吟（天干相冲且地支六冲）、伏吟（干支全同）写入 hits；④ counts 与 `relationFamily` 补「伏」家族 |
| `assets/layout-p13.js` | 新增 `nodeGraph` 四节点图：干/支分列、天干地支分线挂徽章、整柱徽章单列一行、盖头截脚小标；十神以 `BaziEngine.tenGodOf(日主, 干)` 现算；整柱横条包进 `<details>` 折叠；汇总计数补「伏」 |
| `assets/style-p13.css` | 新增 `.sy-graph` 栅格 / 圆牌 / 金线 / 徽章 / 折叠条样式，含「伏」紫灰徽章 |
| `index.html` / `sw.js` | `app.js`、`layout-p13.js`、`style-p13.css` 版本号同步 `20261216c`；`CACHE_VERSION` → `20261216e` |

### 口径与边界

- 连线统一细金线，不按关系变色；类型靠徽章文字 + 底色区分（合绿 / 会青 / 冲红 / 刑橙 / 害灰蓝 / 破棕 / 伏紫灰）。
- 十神只挂天干圆牌；地支节点不标天干十神，藏干十神仍走藏干行。
- 盖头 / 截脚只标注干支生克根由，反吟 / 伏吟为结构对照；均不单独断吉凶，不判断合化成败。
- 六段归类：岁运天干 / 地支 / 整柱，原局天干 / 地支 / 整柱；hits 已带 `layer` 字段。

### 验收

- `node --check` 通过（app.js、layout-p13.js）；`check-pwa-versions.js` 退出码 0（43 条，跨页版本一致）。
- 引擎冒烟（1990-06-15 12:00 北京 男）：四柱 庚午 / 壬午 / 辛亥 / 癸巳；庚午截脚、壬午盖头、癸巳盖头；原局辛亥×癸巳 六冲、庚午×壬午 自刑，整柱判定方向正确。

## 2026-12-16 · W-3/W-4/W-5 扶抑路线 · 喜忌分层 · 根气细化

### 改动意图

旺衰面板由「用神 / 忌神」两卡扩为专业四分层，并把根气从三档粗判细化到根类 + 柱位；格局仍只做本气定格 + 透干 + 八格标签，不做藏干备选格。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/app.js` | `renderOverview`：① 根气重算为 本气根 / 余气根 / 墓库根，记录所在柱位；② 读取 `fuYang.unfavorable`，按 用神（首选）/ 喜神（辅佐次席）/ 忌神（仇忌全方）/ 闲神（用忌之外）分层；③ 旺衰结论段补根气详情小注；四宫格 HTML 替换原两卡 |
| `assets/style.css` | 新增 `.fy-final-gods.four` 2×2 宫格、`.xi` 青蓝 / `.idle` 中性灰配色、`.fy-final-root` 根气小注；含 680px 与窄屏两档手机适配 |
| `index.html` / `tools.html` | `style.css`、`app.js` 版本号同步 `20261216b`（跨页一致） |
| `sw.js` | `CACHE_VERSION` → `20261216d`；PRECACHE 版本号同步 |

### 分层口径（规则层，不冒充引擎）

- **用神**：`fuYang.favorable` 首选（扶抑第一优先）；**喜神**：次席辅佐；**忌神**：`fuYang.unfavorable` 仇忌全方；**闲神**：既不在用方也不在忌方的五行。仇神不单列。
- 根类：本气根＝藏干首字与日主同五行；余气根＝藏干余气同五行；墓库根＝地支为日主五行墓库（木未 · 火戌 · 金丑 · 水辰，土从辰）。只标注根类与柱位，不量化通根深浅。
- 次序直接沿用引擎 `favorable` 排列（身弱 印→比劫；身强 食伤→财→官杀）。

### 验收

- `node --check app.js` 通过；`check-pwa-versions.js` 退出码 0（43 条，跨页版本一致）。
- 引擎冒烟（1990-06-15 12:00 北京 男）：fav＝土金（用神土 · 喜神金），unf＝水木火（忌神），闲神为空，分层归属正确。

## 2026-12-16 · W-2 逐字力量计分表接入旺衰面板（折叠细节区）

### 改动意图

现有旺衰面板只有五行阵营占比，缺引擎已返回的逐字计分明细；按「首页结论 + 折叠细节」原则，把 `score.breakdown` 逐字力量表接入细节区，透明化计分口径，不单独断吉凶。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/app.js` | `renderOverview` 新增 breakdown 构造：柱位 / 字 / 类型 / 十神 / 分值，月令 ×2 标注；插入 return HTML 的折叠 `<details>` |
| `assets/style.css` | 新增 `.fy-final-detail` 折叠卡 + `.fy-final-brk` 五列表格样式，含 680px 手机适配 |
| `index.html` / `tools.html` | `style.css`、`app.js` 版本号同步 `20261216a`（跨页一致） |
| `sw.js` | `CACHE_VERSION` → `20261216c`；PRECACHE 版本号同步 |

### 字段口径

- breakdown 项：`{pos, kind:'stem'|'branch-main-qi'|'branch-hidden', char, element, weight, monthBoosted}`。
- 权重：天干 1 · 地支本气 1 · 藏干 0.5；月令加权 ×2。
- 十神 / 阵营复用现有 `relationOf` 映射。

### 验收

- `node --check app.js` 通过；`check-pwa-versions.js` 退出码 0（43 条，跨页版本一致）。
- 引擎冒烟（1990-06-15 12:00 北京 男）：breakdown 16 条，首项字段一致；身弱，帮扶 3.5 / 克泄耗 11，用方土金、忌方水木火。

## 2026-12-16 · P0-2 AI 指令复制（纯前端本地拼词）

### 改动意图

对标问真「AI 指令」：结果页挂「AI 指令」按钮，选八项场景，本地把已计算命盘结构拼成提示词，一键复制到剪贴板；站内不调模型、不存盘、不上传出生信息，解读完全交给第三方模型。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/ai-prompt.js` | **新增** IIFE：订阅 `BaziApp` 快照，拼词弹窗、八项场景切换、剪贴板复制（`navigator.clipboard` + `execCommand` 降级） |
| `assets/style-ai-prompt.css` | **新增** 遮罩 / 卡片 / 场景 chip / 预览 / 按钮 / 状态样式，360px 适配 |
| `index.html` | 引入新 CSS/JS（`?v=20261216b`），JS 置于 `pwa.js` 之前 |
| `sw.js` | `CACHE_VERSION` → `20261216b`；`PRECACHE` 新增 `ai-prompt.js` 与 `style-ai-prompt.css` |

### 字段来源（不重算引擎）

- 快照：`BaziApp.getTimeline()` → `birth` / `chart.pillars` / `favorable`（`dayMaster`、`score`、`fuYang`、`tiaoHou`、`synthesis`）/ `selectedLuck` / `annualProfile` / `relations`。
- 四柱字段：`ganzhi / shiShenGan / hideGan / naYin`；神煞现算 `BaziEngine.shenshaScan(gz[])`，只取名与柱位。

### 边界

- 八项场景：全项 / 事业 / 财运 / 婚恋 / 子女 / 六亲 / 健康 / 学业；诉求文案只作结构梳理。
- 提示词站尾私域引导语为预留占位，本期不放实际微信 / AI 产品入口链接。
- 免责语：不单独下吉凶、富贵高低或人生决策断言。

### 验收

- `node --check ai-prompt.js` 通过；`check-pwa-versions.js` 退出码 0（43 条清单，版本号 / 图标存在性一致）。
- 字段名与引擎 `computeBazi` / `computeFavorableElement` 返回一致；未知时辰不补时柱。

## 2026-12-16 · 品牌徽标换乾元印章图 + 主题色统一深蓝 + README 更名

### 改动意图

1. 顶栏徽标原为单字「易」，与桌面新图标（乾元印章）不统一；用户拍板徽标一并换成乾元印章图标。
2. 工具集 / 知识库三页 `theme-color` 原为米白 `#f3f0e8`，与排盘页、manifest 的深蓝 `#0a1628` 不一致；统一为深蓝。
3. README 标题由「独立八字排盘站」更名为「乾元排盘」。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `index.html` | 顶栏 `.brand-mark` 由「易」字 `span` 换为 `img` 印章图；`style-early.css` 升 `?v=20261216a` |
| `tools.html` | 同上；`theme-color` `#f3f0e8` → `#0a1628`；`style-early.css` 升 `?v=20261216a` |
| `guide/index.html`、`guide/category.html`、`guide/article.html` | `.brand-seal` 由 `span` 换 `img`（`../assets/icons/icon-192.png`）；`theme-color` → `#0a1628`；`guide.css` 升 `?v=20261216a` |
| `assets/style-early.css` | `.brand-mark` 改方形圆角（8px）、`object-fit:cover`，去掉圆形渐变底与文字字体 |
| `guide/assets/guide.css` | `.brand-seal` 同上 |
| `sw.js` | `CACHE_VERSION` → `20261216a`；`PRECACHE` 同步 `style-early.css` / `guide.css` 新版本号 |
| `README.md` | 标题改为「乾元排盘｜四柱八字排盘」 |

### 细节与取舍

- 印章图为方形红底金印，原圆形裁切（`border-radius:50%`）会切掉边角回纹，故徽标改方形圆角；`img` 直接覆盖 `icon-192.png`，`alt="乾元排盘"`。
- 本次只改 `meta theme-color`（状态栏/浏览器顶栏配色口径），页面米白背景配色体系未动。
- 未引用的旧模块 `style-p9/p10.css`、`layout-p9/p10.js` 与旧源图 `logo/yuan.png` 本次未清理（见 AGENTS.md 第 35 行孤儿文件说明）。

### 验收

- `node scripts/check-pwa-versions.js` 退出码 0：6 个页面、41 条 `PRECACHE`，版本号 / SW 清单 / 图标存在性一致。
- 全站搜「易」字徽标、`#f3f0e8` 主题色、旧版本号 `20261106b` / `20261104a` 无残留。

## 2026-12-11 · 手机端适配第三批：岁运表格转卡片 + 作用关系折叠

### 改动意图

前两批之后仍有两处手机端体验差：

1. 岁运对比表 `.sy-table` 宽 691px，手机只能看到两列半，要看四柱对比必须左右滑。
2. 「03 / 作用关系」区在手机上一屏放不下，四组分组合计 7 项，占了将近半屏。

用户要求：表格改卡片、作用关系也折叠。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/mobile-cards.js` | **新增**，把 `.sy-table` 转成卡片 DOM |
| `assets/mobile-fold.js` | 新增 `.sy-rel-group` 折叠逻辑 |
| `assets/style-mobile.css` | 新增 `.sy-cards` / `.sy-card*` 卡片样式；`.rel-fold-btn` 与 `.sy-fold-btn` 合并 |
| `index.html` | `mobile-fold.js` 之后引入 `mobile-cards.js` |
| `sw.js` | `CACHE_VERSION` → `20261211i`；`PRECACHE` 新增 `mobile-cards.js`（41 条） |

### 1. 表格 → 卡片（`mobile-cards.js`）

- **只搬 DOM，不重算数据。** 每个 `<td>` 里已经是渲染好的 HTML（`sy-gz` 带五行色类），直接取 `innerHTML` 塞进卡片，配色和字形与桌面端完全一致。
- 一张卡 = 一根柱（大运 / 流年 / 年 / 月 / 日 / 时），卡内竖排 主星 / 天干 / 地支 / 藏干 / 纳音 / 备注。
- 卡片继承列的修饰类（`is-current` / `is-selected` / `is-empty` / `sy-col-*`），但剔掉 `sy-col`（那是表格列宽专用）。
- 原 `.sy-table-scroll` 用 `hidden` + `display:none` 收起，避免 Tab 键和读屏落到看不见的横向滚动区。
- 宽屏（>480px）自动还原。

**取舍**：放弃并排横向对比（这是表格唯一的价值），换来不用横滑。卡片区 537px，比原表格约多 56px——高度没省，省的是操作。

### 2. 作用关系折叠（`mobile-fold.js`）

**注意 DOM 来源**：「03 / 作用关系」由 `layout-p13.js` 的 `renderRelations` 生成：

```
section.sy-relations
  └ .sy-rel-group          ← 折叠单位
      ├ .sy-rel-group-head （标题 + N 处，不动）
      └ .sy-rel-pairs / .sy-rel-combos
          └ .sy-rel-pair / .sy-rel-combo   ← 卡片
```

**不要**和 `app.js` 里同名但未被本页调用的 `renderRelations`（输出 `.relation-category`）混淆。第一版就因为选错了选择器，折叠完全没生效（`.relation-category` 数量为 0）。

规则：每组默认显示前 2 张，`>2` 时出现「展开其余 N 项」；分组标题与条数不动，用户仍能看到命中总数。展开状态按分组标题文本记在内存里，重绘后保持。

### 实测数据（390px，1990-06-15 12:00）

| 项 | 改前 | 改后 |
| --- | --- | --- |
| 岁运表 | 691px 宽，横滑看两列半 | 6 张卡，2 列 171px，3 行，无横滑 |
| 作用关系 | 全部展开（本命×大运 2 + 本命×流年 4） | 每组 2 张，4 项的那组出现「展开其余 2 项」 |
| 整页高度 | 9182px | 9238px（基本持平） |

整页没变短是实话：卡片区比表格高约 56px，关系折叠省下的约 200px 被它抵掉大半。这次真正解决的是「横滑」和「关系区冗长」，不是页面长度。

### 验收

```bash
node --check assets/mobile-cards.js
node --check assets/mobile-fold.js
node scripts/check-pwa-versions.js    # EXIT=0，41 条
```

宽屏下表格应复原、卡片消失、折叠按钮消失。

## 2026-12-11 · 手机端适配第二批：岁运轨道折叠

### 改动意图

第一批把 `.sy-track` 从横滑改成 2 列网格后，细盘区涨到 2540px。用户反馈「太长的用折叠卡」。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/mobile-fold.js` | **新增**，约 160 行，纯增强脚本，不参与排盘计算 |
| `assets/style-mobile.css` | 新增 `.sy-fold-btn`、`.sy-fold-gap`，流月轨道改 3 列 |
| `index.html` | 在 `layout-p13.js` 之后引入 `mobile-fold.js` |
| `sw.js` | `CACHE_VERSION` → `20261211g`；`PRECACHE` 新增 `mobile-fold.js`（40 条） |

### 折叠规则（改之前请先读这段）

1. **只折「大运」「流年」。** 流月是供用户点选的列表，折起来反而多一步操作，明确不折。
2. **阈值 6 张**（2 列 × 3 行）。超过 6 张才出现「展开全部 N 个」按钮。
3. **`.is-current` 的卡片永远可见。** 用户第一眼要看到自己正处在第几步大运、哪一年。当前项若落在折叠区间内，会被单独留下，并在它前面插一个 `.sy-fold-gap`（「…」占位），否则时间线看起来像数据错乱（2017-2022 后面突然跳到 2026）。
4. 显隐用 **inline `display`**，不用 CSS 类。原因：`.sy-chip` 各处已有 display 声明，用类选择器要和既有样式比特异性，容易踩到第一批那种「同特异性、位置靠后」的坑。
5. **展开状态记在内存对象里**（`expandedLabels`，按 label 区分）。因为每次点选流年，`app.js` 会整块重绘 timeline，DOM 是全新的；不记状态的话用户刚展开就被收回去。
6. 只在 `≤480px` 生效；视口变宽时还原所有 inline display 并移除按钮。

### 流月改 3 列

流月卡内容短（干支 + 节气名），2 列要占 6 行，3 列只需 4 行。选择器用的是 `layout-p13.js` 写入的 `.sy-track[aria-label="选择流月"]`——**改流月的 aria-label 文案会让这条规则静默失效**，届时同步改 `style-mobile.css`。

### 实测数据（390px 视口，1990-06-15 12:00）

| 项 | 折叠前（第一批） | 折叠后 |
| --- | --- | --- |
| 细盘高度 | 2540px | **2324px** |
| 大运可见卡片 | 10 | 6（当前项在第 3 张，在窗口内） |
| 流年可见卡片 | 10 | 7（6 + 当前项丙午，前面带「…」） |
| 流月可见卡片 | 12（2 列 6 行） | 12（3 列 4 行） |
| 展开后高度 | — | 2510px |

省下来的绝对高度有限（约 216px），因为细盘本身信息量大：大运 10 + 流年 10 + 流月 12 + 关系对照。折叠主要解决的是「一屏塞不下、滚动找不到重点」，不是把页面砍短。

### 验收

```bash
node scripts/check-pwa-versions.js   # EXIT=0，40 条
```

折叠按钮点两次应回到 6 张；宽屏（>480px）不应出现按钮。

## 2026-12-11 · 手机端适配第一批（P0 bug + P1 布局，纯 CSS）

### 改动意图

用户把本项目定位为「免费排盘小工具 + 微信私域成交」，主要流量来自手机。明确要求：手机端不是缩小版桌面端，功能要全、界面要简洁、少横向滚动、以卡片和上下滑动为主；**不要在手机顶栏加「浏览器本地计算」之类的信任条**（用户原话「没有就没有，别加了，显得乱」）。

本轮只做「不加新元素、只修复和重排」的部分，全部是 CSS，没有改任何 JS 逻辑，也没有动 `layout-p8/p13/p17/p18` 的劫持逻辑。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `assets/style-mobile.css` | **新增**，所有规则包在 `@media (max-width:480px)` 内 |
| `assets/style-p16.css` | 修复暗色主题下性别按钮选中态不可见（详见下） |
| `index.html`、`tools.html` | `style-pwa.css` 之后新增 `<link>` 引入 `style-mobile.css`；`style-p16.css?v=` → `20261211a` |
| `sw.js` | `CACHE_VERSION` → `20261211e`；`PRECACHE` 新增 `style-mobile.css`，更新 `style-p16.css`（共 39 条） |

### 1. P0：性别按钮选中态在暗色主题下不可见（真 bug）

现象：暗色下选中「男/女」后，按钮只是多了一圈金边，底色和文字都是深蓝，用户看不出选了哪一个。这个选项直接决定大运顺排还是逆排，选错等于排错盘。

根因：`style-p16.css` 里 `.gender-opt input:checked + span` 设了金色渐变，但紧随其后第 22 行 `html.dark .gender-opt span{background:var(--card2)}` 特异性相同、位置更靠后，把渐变盖掉了。

修法：**不能只改文字颜色**，必须用同等或更高特异性把背景、文字色、边框一起抢回来，写成 `html.dark .gender-opt input:checked + span { background:金色渐变; color:#0a1628; border-color:#d5b77e }`，文件内已加注释说明原因。

### 2. P1：布局适配（`style-mobile.css`）

| 区块 | 原来 | 现在 |
| --- | --- | --- |
| 顶栏 | 「浏览器本地计算」在 360px 下被挤成一个悬空圆点，像坏按钮 | `.privacy` 直接 `display:none` |
| 顶栏空间 | 两个入口是金色实心按钮，各约 140px，四个控件加起来超 470px，必然换行；换行后 `.topbar` 固定 58px 高度，第二行会溢出压到 hero 的太极图标上 | 入口改为细金边小号文字（约 73px）；主题按钮「☀️ 亮色」用 `font-size:0` + 伪元素收成 40×40 图标；品牌隐去副标题「古法四柱排盘」；`.topbar` 加 `flex-wrap:nowrap` |
| 四柱 `.pillars` | 固定 4 列，每列约 85px，`.pillar{overflow:hidden}` 把「阳金」等五行标签裁掉 | 改为 2×2 网格，标签完整可见 |
| 标签栏 `.tabs` | 6 个标签横向溢出滚动，第 6 个被切 | 3×2 网格，一屏看全 |
| 岁运轨道 `.sy-track` | `flex` + `overflow-x:auto`，10 张大运卡横滑 | 改 2 列网格，纵向展开 |
| 岁运表 `.sy-table-scroll` | 691px 宽，右侧列被切且无提示 | 保留横滑（表格转置需要动 DOM，留到 P2），右缘加 `mask-image` 渐隐，暗示还有内容 |
| 字号 | 18 处低于 12px，最小 8px | 关键文字提到 12px 以上，`.kicker`/`.step` 提到 11px |
| 触控 | 部分按钮高 30px 左右 | 主要可点区域拉到 44px |

### 3. 已知取舍（重要，后续勿轻易回退）

- **页面变长**：细盘区 `#sy-timeline` 从 1,737px 增到 **2,540px**，整页 8,156px → **9,215px**。原因是把两处横向轨道改成了纵向网格，10 张大运卡 + 10 张流年卡全部展开。这是用「长度」换「不横滑」的自觉取舍，符合用户「适合上下滑动」的要求；如果之后觉得太长，正确方向是 P2 折叠（默认显示前 5 个 + 展开更多），**不要**改回横滑。
- 字号下限实际落在 11px，不是方案里写的 12px，因为 12px 会让 `.kicker` 这类英文小标签挤爆栏宽。

### 4. 验收方式

```bash
cd C:\Users\Administrator\Desktop\bazi-paipan-main
node scripts/check-pwa-versions.js        # 必须 EXIT=0
python -m http.server 8000 --bind 127.0.0.1
```

手机视口 390 / 360 两档实测结论：横向溢出 0、四柱 4 柱齐全、排盘结果正常（1990-06-15 12:00 → 庚午/壬午/辛亥/癸巳，日主辛金）、顶栏单行不压 hero。

### 5. 未做（留给后续）

- P2：岁运表转置成卡片、大运/流年「默认 5 张 + 展开更多」折叠、表单高级项（真太阳时/早晚子时/夏令时）默认收起。
- 神煞列表折叠、首屏顺序调整。
- 未推送 GitHub，线上仍是旧版本。

## 2026-12-11 · PWA 发布自检脚本 + 新版本提示 + 变更记录修复

### 改动意图

用户提出一个真实运维问题：以后改了代码「直接 git pull 是不是就同步更新了」。答案是否定的——服务器侧立刻更新，但 Service Worker 会让用户端停在旧版本，且三处版本号（HTML 的 `?v=`、`sw.js` 的 `CACHE_VERSION`、`PRECACHE` 清单）必须人工同步，靠记性迟早漏。因此补一个机械化的发布前自检，以及一个「立即更新」提示条。

同时修复上一轮 AI 工具写坏的 `docs/CHANGELOG_AGENT.md`。

### 涉及文件

| 文件 | 改动 |
| --- | --- |
| `scripts/check-pwa-versions.js` | **新增**，发布前自检脚本（纯 Node，零依赖，不是构建步骤） |
| `assets/pwa.js` | 新增 `updatefound` 监听与底部提示条；`controllerchange` 刷新一次；首次安装不弹不刷 |
| `assets/style-pwa.css` | 新增 `.pwa-update-bar` / `.pwa-update-apply` / `.pwa-update-later` 及暗色样式 |
| `index.html`、`tools.html`、`guide/*.html` | `pwa.js`、`style-pwa.css` 的 `?v=` → `20261211b` |
| `sw.js` | `CACHE_VERSION` → `20261211c`；`PRECACHE` 两条 → `20261211b` |
| `docs/PWA_PLAN.md` | 补充自检脚本、更新提示、验收项、已知限制、打包 APK 的前置条件 |
| `AGENTS.md` | 增加 scripts/ 说明、发布前必跑自检的硬规则、更新提示的设计意图 |
| `docs/CHANGELOG_AGENT.md` | 本文件：整份重建（见下） |

### 自检脚本检查项

`node scripts/check-pwa-versions.js`，退出码 1 即不可发布：

1. 所有页面引用的本地 CSS/JS 是否都带 `?v=`；
2. 这些 URL 是否都出现在 `PRECACHE`；
3. 同一资源在不同页面的 `?v=` 是否一致（`tools.html` 曾 pin 旧版本）；
4. `PRECACHE` 与 manifest 图标指向的文件是否真实存在；
5. `CACHE_VERSION` 是否为 `YYYYMMDDx`；
6. manifest 是否有 192/512 图标与 `start_url`。

不覆盖：Nginx 的 `no-cache` 配置、真机安装行为。

### 更新提示的交互契约（后续勿改）

- 只在「页面原本已被 SW 接管」时提示，即版本更新场景；首次安装不提示、不刷新，避免新用户一进来就被打断。
- 点击「立即更新」→ `postMessage({type:'SKIP_WAITING'})` → `controllerchange` → `location.reload()`，且有 `refreshing` 幂等锁，只刷一次。
- 点击「×」只关闭本次提示，下次打开仍会提示。
- **不要改成自动刷新**：用户可能正在看命盘。

### 本次同时修复的遗留问题

- `docs/CHANGELOG_AGENT.md` 曾被工具链以「UTF-8 字节按 GBK 解码再存 UTF-8」的方式写坏（首行中文标题变成一片乱码，1141 处双重编码，不可逆）。已用根目录 `changelog_repaired.md` 重建为 UTF-8 无 BOM，并修正 10 处截断标题（`「乾元排盘。`→`」`、`姓名'+`→`姓名 +`、`合 · 定 · 破`→`合 · 害 · 破` 等），补回缺失的「统计脚本迁移」条目标题。
- 删除根目录 9 个调试残留：`repair_tmp.py`、`repair_dbg.py`、`repair_v2/v3/v4.py`、`repair_eval.py`、`repair_eval2.py`、`repair_apply.py`、`changelog_repaired.md`，以及 `__pycache__/`。

### 验收方式

```bash
node scripts/check-pwa-versions.js    # 应 0 退出
node --check assets/pwa.js
node --check sw.js
node --check scripts/check-pwa-versions.js
```

1. 故意改错一处 `?v=`，重跑自检应报错并退出 1；改回后恢复通过。
2. 浏览器装好 PWA 后改一个 CSS 并三处同步，重新部署：底部应出现「有新版本 / 立即更新」，点击后页面刷新且加载到新样式。
3. 首次安装（清空站点数据后重装）不应出现提示条、不应自动刷新。

## 2026-12-11 · 封装与 PWA，并将全站品牌更名为「乾元排盘」

### 改动意图

用户希望把静态排盘站封装成可安装到手机桌面的 PWA，全站（排盘、工具集、知识库）都可离线使用；同时品牌统一改为「乾元排盘」，不再展示个人名「金镇安·古法修炼研修室」。更新方式要求静默、下次启动生效。

### 根因

- 站点原本没有 `manifest`、Service Worker、图标和任何安装元信息，无法安装；
- 默认暗色主题与 `theme-color` 固定为亮色*`#f3f0e8`，独立窗口状态栏会与页面撞色：
- 顶栏与页面标题仍使用个人 IP 全名，与「乾元排盘」定位不一致。

### 涉及文件

新增，

- `manifest.webmanifest`：`id/name/short_name` 为「乾元排盘」，`scope` 与 `./`（即 `/`），`start_url` 与 `./index.html`，`display: standalone`，暗色启动背景 `#0a1628`，含 3 个快捷方式与 192/512/maskable 图标。
- `sw.js`：预缓存 40 项静态资源；导航网络优先（2.5s 超时）→ 缓存 → `offline.html`；同源静态资源缓存优先（精确匹配 `?v=`）；跨域请求放行；安装后为 `skipWaiting`，下次启动生效。
- `assets/pwa.js`：注册 `/sw.js`；用 `MutationObserver` 同步 `theme-color`；注入「安装」按钮；iOS 一次性「添加到主屏幕」引导。
- `assets/style-pwa.css`：`pwa-` 前缀的安装按钮、iOS 引导条；刘海屏安全区；`100dvh` 适配。
- `offline.html`：自包含样式的离线兜底页。
- `assets/icons/`：`icon-192.png`、`icon-512.webp`、`icon-maskable-512.webp`、`apple-touch-icon-180.png`、`favicon-32.png`、`favicon-48.png`，均用 `logo/yuan.png` 裁切生成。

修改；

- `index.html`：
  - head：`viewport` 增加 `viewport-fit=cover`；`theme-color` 改为暗色 `#0a1628`；`title` 改为「乾元排盘｜四柱八字排盘」；新增 manifest、favicon、`apple-touch-icon`、`apple-mobile-web-app-*` 元信息；
  - 样式：在 `style-dark.css` 之后引入 `style-pwa.css?v=20261211a`：
  - 脚本：在 `layout-theme.js` 之后引入 `pwa.js?v=20261211a`：
  - 顶栏品牌：`https://xiulian.lat/` + 个人全名 → `./index.html` + 「乾元排盘 / 古法四柱排盘」。
- `tools.html`：同套 head 元信息；引入 `style-pwa.css`、`pwa.js`；品牌改为「乾元排盘」。
- `guide/index.html`、`guide/category.html`、`guide/article.html`：同套 head 元信息（图标路径与 `../assets/icons/`）；引入 `style-pwa.css`、`pwa.js`；品牌副标题改为「乾元排盘」。
- `AGENTS.md`：Architecture 增补 PWA 文件；Domain invariants 增加缓存版本三同步规则。
- `README.md`：文件地图补入 PWA 条目与文档链接。
- `docs/PWA_PLAN.md`：新增方案与维护文档（决策记录、缓存策略、部署头、验收清单、已知限制）。

未改动：`vendor/` 全部文件、现有 `assets/*.js`、`assets/*.css`、`guide/assets/*` 的既有内容与版本号。

### 验收方式

1. `node --check sw.js`、`node --check assets/pwa.js` 通过。
2. `python -m http.server 8000` 后打开 `index.html`：DevTools → Application 与 Manifest 可安装、SW 与 `activated`、Cache Storage 存在 `qianyuan-20261211b`。
3. 勾选 Offline 刷新：默认命盘、`tools.html`、`guide/*` 均可打开。
4. 安装后独立窗口启动，状态栏颜色随暗/亮主题变化。
5. 全站搜索 `金镇安`、`古法修炼研修室` 无结果。
6. 真机（iOS Safari 添加到主屏、Android Chrome 安装）仍需实际验证，未在本轮完成。



## 2026-12-06 · 统计脚本迁移到自有域名 tongji.xiulian.lat
### 改动意图

用户已把统计服务换到自有域名，要求删除原有 `k18.mom` 追踪脚本，改为自建地址；`data-website-id` 保持不变。

### 涉及位置

- `index.html` 第 20 行（`<head>` 内、`vendor/lunar.js` 之前）：
  - 旧：`<script defer src="https://k18.mom/script.js" data-website-id="0f61d2b9-f6a5-48ca-97be-4540844a474d"></script>`
  - 新：`<script defer src="https://tongji.xiulian.lat/script.js" data-website-id="0f61d2b9-f6a5-48ca-97be-4540844a474d"></script>`
- `AGENTS.md` 的 Domain invariants 条目同步更新外部脚本域名说明（原写 `k18.mom`）。

全站仅此一处统计脚本；`tools.html` 与 `guide/*` 未引用任何外部统计，无需改动。

### 验收方式

1. 页面源码只剩一个外链脚本 `tongji.xiulian.lat/script.js`，全站搜 `k18.mom` 应无结果。
2. `https://tongji.xiulian.lat/script.js` 能 200 返回。
3. 打开页面后，统计后台应在数分钟内出现该 `data-website-id` 的访问记录。
4. 排盘功能不受影响（该脚本与业务 JS 无耦合）。

## 2026-12-06 · 岁运细盘：流月下方新增「刑 · 冲 · 合 · 害 · 破」作用关系联动

### 改动意图

用户指出：命盘页的大运、流年只有细盘表格，缺少刑、冲、合、害、化、破的作用关系；要求在岁运细盘的「流月」轨道下方补一块作用关系联动，并随大运 / 流年 / 流月切换同步更新。规则参照新增的 `skills-sh-86vgJG` 八字技能文档（`references/dayun-liunian.md`、`references/tiangan-dizhi.md`）。

### 根因

- `assets/layout-p13.js` 只渲染横表与三段运柱轨迹，`render()` 中没有关系区块。
- 关系识别与三支组合逻辑此前只存在于 `assets/app.js` 的「干支关系」页和「流年详情」联动视图，岁运细盘拿不到整理后的结果。
- 六破在引擎独立表 `BRANCH_BREAK` 中，`branchRelations()` 不返回，需单独补入。

### 涉及文件

| 文件 | 改动性质 |
| --- | --- |
| `assets/app.js` | 新增岁运关系整理函数，并把结果并入 `getTimelineSnapshot().relations` |
| `assets/layout-p13.js` | 在流月轨道下方渲染作用关系联动块 |
| `assets/style-p13.css` | 新增 `.sy-rel-*` 样式、暗色与窄屏适配 |
| `index.html` | 提升 `app.js`、`layout-p13.js`、`style-p13.css` 的 `?v=` |
| `docs/CURRENT_FEATURE_AUDIT.md` | 岁运细盘一行补充新块说明
|
| `docs/CHANGELOG_AGENT.md` | 本条记录 |

### 逐处

- `assets/app.js`（`getActiveMonthItem()` 之后、`getLuckYearRange()` 之前，
  - 新增 `relationFamily(type)`：把 `天干五合 / 六合 / 半三合// 拱合 / 三合` 归为「合」，`三会` 归为「会」，`天干相冲 / 六冲` 归为「冲」，`六害 / 相刑 / 自刑 / 三刑 / 六破` 分别归为「害 / 分 / 破」。
  - 新增 `relationStage(a,b)`：只允许「本命 × 大运、本命 × 流年、大运 × 流年、本命 × 流月、大运 × 流月、流年 × 流月」六类配对参与，本命内部两两关系仍由原「干支关系」页负责。
  - 新增 `buildTimelineRelations()`：
    - 参与者取自 `lastChart.pillars`（未知时辰不补时柱）、`getSelectedLuckPillar()`、`getSelectedAnnualProfile()`、`getActiveMonthItem()`。
    - 两两关系统一调用引擎 `stemRelation()` / `branchRelations()`；`engine.BRANCH_BREAK` 命中时补 `六破`。
    - 三合缺中神改标 `拱合`，与关系页口径一致；三支齐备的三合不再逐对重复标 `半三合`。
    - 三合 / 三会 / 三刑三支齐备时，另出 `combos`（成员、五行、阶段说明）。
    - 汇态 `counts`（合 / 会 / 冲// 分 / 定 / 破）与 `total`（两两命中数 + 组合数）。
    - 只做结构识别：不判断合化是否成立、不比较力量、不转成吉凶。
  - `getTimelineSnapshot()` 返回值新增 `relations:buildTimelineRelations()`。
  - 既有 `renderRelations()`（「干支关系」页）补入 `engine.BRANCH_BREAK` 六破：`relationOmen()` 增加「六破 → 多阻」，`describeRelation()` 增加六破说明，循环内为 `renderLayerLinkage()` 同口径补条目；不改动引擎与原有分类。
- `assets/layout-p13.js`
  - 新增 `REL_FAMILY_CLASS`、`relationDetail()`、`relChip()`、`pairCard()`、`renderRelations(snapshot)`。
  - `render()` 在 `renderTrack('month', ...)` 之后、`sy-footnote` 之前插入 `renderRelations(snapshot)`。
  - 区块包含：分项计数、规则说明、本命×大运// 本命×流年 / 大运×流年 / 流月三类、三支组合；未纳入流月时提示点选流月轨道。
  - 六合 / 天干五合标注「（化X参考）」，三合标注「（X局）」，三会标注「（X会）」，相刑标注刑名；文案明确「合化是否成立须结合月令与全局旺衰」。
- `assets/style-p13.css`
  - 在 `.sy-footnote` 之后新增 `e) 作用关系联动` 段落：`.sy-relations`、`.sy-rel-head/title/hint/summary/count/group/pairs/pair/gz/hits/hit/combo*`。
  - 关系类别只做颜色区分（合/会绿、冲红、刑琥珀、害灰蓝、破棕），不使用吉凶文案。
  - 暗色皮肤表 `.sy-rel-hit`、`.sy-rel-count-*` 颜色与卡片背景；≠260px 关系卡改为单列。
- `index.html`
  - `app.js?v=20261206d → 20261206f`；`layout-p13.js?v=20261206c → 20261206e`；`style-p13.css?v=20261205b → 20261206d`（本轮先后两次改动，取最终值）。

### 验收方式

1. `node --check assets/app.js`、`node --check assets/layout-p13.js`。
2. 本地 `python -m http.server 8000`，打开 `/index.html`，默认 `1990-06-15 12:00` 男命排盘：
   - 岁运细盘「流月」轨道下方应出现。
3 / 作用关系 · 分 · 冲 · 合 · 害 · 破 联动」。
   - 默认应有「本命 × 大运」「本命 × 流年」「大运 × 流年」分组；点选某一节月后追加「本命 × 流月」「大运 × 流月」「流年 × 流月」。
   - 切换大运 / 流年 / 流月，分组、计数与干支应同步变化；再次点选同一节月应退回流月。
3. 重点核对：六合是否显示「化X参考」、相刑是否显示刑名、三支齐备时是否出现「三合// 三会 / 三刑」组合且不再重复半三合、六破是否出现（如子酉、辰丑）。
4. 未知时辰命例应只有三柱参与，不得出现时柱关系。
5. 360–260px 与暗色皮肤检查关系卡不溢出、颜色可读。

本轮已做一次 Chromium 提交后页面检查：默认命例出现关系块与「本命 × 大运 / 本命 × 流年」分组；点选流月后追加「本命 × 流月 / 大运 × 流月」，再点一次退出；切换大运后计数与流年同步更新；亮色与暗色下未见横向溢出。该检查只证明页面可用，不是历法准确性验证。


## 2026-12-06 · 表单重排：姓名 + 出生时间 + 出生地同排，新增真太阳时 / 早晚子时 / 夏令时

### 改动意图

用户要求：出生地不再独占整行，与出生时间并排；出生时间前增加「命主姓名」；再加入真太阳时、早晚子时、夏令时三个选择框。

### 根因

- 出生在 `.p18-field` 固定 `grid-column: 1 / -1`，表单中单独占满一行。
- 姓名未采集；换日口径只有隐藏的 `name="sect"`，真太阳时与夏令时由引擎自动决定，页面没有可见开关。

### 涉及文件

| 文件 | 改动性质 |
| --- | --- |
| `index.html` | 新增姓名栏、三个选择框；`sect` 由隐藏域改为下拉；结果标题加姓名标签 |
| `assets/app.js` | 读取姓名与三个选项，构造交给引擎的输入；结果显示姓名 |
| `assets/style.css` | 按钮改到第 2 列起；新增 `.chart-name` 样式 |
| `assets/style-p18.css` | 出生地桌面改第 3—  列，≠200px 恢复整行；≤680px 姓名独占整行 |
| `tools.html` | 同步 `style.css` 版本号（共享样式：
|
| `docs/CHANGELOG_AGENT.md` | 本条记录 |

### 逐处

- `index.html`
  - `.form-grid` 首个子项新增 `<label class="form-name">命主姓名（选填） input name="name" type="text" maxlength="20" placeholder="如：张三" autocomplete="off"></label>`。
  - 删除 `<input type="hidden" name="sect" value="1">`，替换为三个可见下拉，
    - `name="trueSolar"`：`1` 按经度修正（默认：
 `0` 用钟表时间；
    - `name="sect"`：`1` 晚子时 23:00（默认）/ `2` 零点换日 00:00：
    - `name="dst"`：`auto` 自动识别（默认）/ `off` 不使用夏令时。
  - 结果标题 `.result-actions` 内新增 `<span id="chart-name" class="chart-name" hidden></span>`。
- `assets/app.js`
  - 新增 `shiftClock(birth, minutes)`：按 UTC 算术平移时分，用于夏令时关闭时的补偿。
  - `compute()` 读取 `name`、`trueSolar`、`sect`、`dst`；`birth` 保留用户原始输入用于展示。
  - 另建 `engineBirth` 交给 `computeBazi` / `computeFavorableElement` / `computeLuckPillars`：
    - 真太阳时关闭 → `engineBirth.longitude = null`（引擎本来就以经纬度决定是否修正，不重写规则）；
    - 夏令时关闭且 `tzOffsetHours === 8`、非未知时辰、`BaziEngine.inCnDst(year, month, day)` 命中 → 预先 +1 小时，抵消引擎对 1986–1991 中国夏令时的自动 −1 小时，
    - 早晚子时直接透传 `sect`：
 晚子时 / 2 零点换日）。
  - `lastBirth` 增加 `name`；`drawPillars()` 渲染「命与 · 姓名」，无姓名时隐藏；重新提交时先清空。
- `assets/style.css`
  - `.form-submit` 用 `grid-column: 3 / -1` 改为 `2 / -1`，与「夏令时」同排并靠右。
  - 新增 `.chart-name` 与 `html.dark .chart-name` 胶囊标签样式。
- `assets/style-p18.css`
  - `.p18-field` 桌面改为 `grid-column: 3 / -1`（与姓名、出生时间同排）；新增 `@media (max-width:900px)` 恢复 `1 / -1`。
  - ≠180px 追加 `.form-name { grid-column: 1 / -1 }`，姓名独占一行；出生时间与出生地仍整行。
- 版本号：`app.js?v=20261206d`、`style.css?v=20261206d`（`index.html`、`tools.html` 同步）、`style-p18.css?v=20261206c`。

### 验收方式

1. 桌面宽度：第一行为「命主姓名 / 出生时间 / 出生地」，出生地占第 3—  列；第二行为经度、性别、真太阳时、早晚子时；第三行为夏令时与「开始排盘」。
2. 姓名填「张三」出盘后，结果标题右侧出现「命与 · 张三」；不填则不显示；重新提交会同步更新或清除。
3. 真太阳时：同一组数据（1990-06-15 12:00，经度
114.51）开启时 `meta.trueSolarOffsetMinutes ≠
-21.96`、时柱为癸巳；关闭时 `trueSolarOffsetMinutes = 0`、`trueSolarTime = null`、时柱为甲午。
4. 早晚子时，1990-06-15 23:30、夏令时选「不使用」时，晚子时日柱为壬子，零点换日为辛亥，时柱均为庚子：
3:08 真太阳时）。
5. 夏令时：1990-06-15 13:00 经度 114.51，自动识别时真太阳时 11:38；选「不使用」时 12:38，两者相州|1 小时。
6. 1990。
991 等非夏令时区间日期，切换夏令时选项结果不变。
7. ≠200px 出生地整行；≠180px 姓名、出生时间、出生地各占整行：
44–260px 下三个下拉不横向溢出；亮色*/ 暗色主题均正常，控制台无报错。
8. `node --check assets/app.js` 通过；`style.css`：170/570）、`style-p18.css`：18/78）括号配平。

### 已知边界

- 引擎没有公开的夏令时开关，页面用 `+1 小时` 抵消其自动 `−1 小时`。若出生时刻正好在夏令时首日 00:00–11:00 或末时 23:00–14:00，补偿会把日期推出夏令时区间，仍可能有 1 小时偏差；其位 1986–1991 夏令时段内行为一致。
- 真太阳时关闭时经度仍保留在表单中，但不传给引擎；重新开启后立即恢复修正。

## 2026-12-06 · 出生地：直辖市拆成一级省份，二级显示下辖区县

### 改动意图

用户要求出生地不要出现「直辖市」这一层；北京、上海、天津、重庆分别直接作为一级省份，二级列出各自下辖区县。

### 根因

- `assets/city-data.js` 的 `domestic` 首项是 `{ p: '直辖市', c: ['北京','上海','天津','重庆'] }`，导致一级列表出现「直辖市」，二级才出现城市。
- `assets/layout-p18.js` 的标签逻辑对 `g.name === '直辖市 ` 有专门分支，只显示城市名。

### 涉及文件

| 文件 | 改动性质 |
| --- | --- |
| `assets/city-data.js` | 拆分「直辖市」分组为北京/上海/天津/重庆四组，二级改为下辖区历 |
| `assets/layout-p18.js` | 标签统一为「省级 · 区县」；回显兼容旧的省级城市值 |
| `index.html` | `city-data.js`、`layout-p18.js` 版本号/bump |
| `docs/CHANGELOG_AGENT.md` | 本条记录 |

### 逐处

- `assets/city-data.js`
  - 删除 `{ p: '直辖市', lng: 116.41, c: ['北京','上海','天津','重庆'] }`。
  - 新增四组：`北京`：26 区，lng 116.4074）、`上海`：26 区，121.4737）、`天津`：26 区，117.2）、`重庆`：18 个区县，106.5516），排在其他省份之前。
  - 更新文件头注释：省级经度取省会或市中心，区县沿用所属直辖市经度。
- `assets/layout-p18.js`
  - `refreshLabel()`：删除 `g.name === '直辖市 ` 分支，统一显示 `省级 · 区县`（如「北京 · 朝阳区」「重庆 · 奉节县」）。
  - `syncFromControl()`：若原生 `city` 值里的名称不是任何区县（旧版存的是「北京」这类省级名），回退按省份名匹配，落到该组首个区县并写回，经度不变。
  - `openModal()`：同样增加省级名回退，保证再次打开时定位到对应分组。
- 版本号：`city-data.js?v=20261206a`、`layout-p18.js?v=20261206c`（仅 `index.html` 引用；`style-p18.css` 本次未改，保持 `20261206b`）。

### 验收方式

1. 打开出生地弹层，一级列表以「北京// 上海 / 天津 / 重庆」开头，不再出现「直辖市」。
2. 选「北京」：二级为东城区、西城区、朝阳区……共 16 个区；选「朝阳区」确定后按钮显示「北京 · 朝阳区」，原生 city 与 `朝阳区|116.4074|8`，经度 `116.4074`、时区/`8`。
3. 选「重庆」：二级包含万州区、奉节县、石柱土家族自治县、秀山土家族苗族自治县等 38 个区县；长名称在 344px 窄弹层（两列同 152px）下不截断、不横向溢出。
4. 再次打开回显上次所选省市；点「开始排盘」正常出盘，控制台无报错。
5. 统一「省级 · 区县」标签后，河区'· 唐山、海外 · 东京等原有选择不受影响。
6. `node --check assets/layout-p18.js` 通过；城市数据无重名省份/区县；`style-p18.css` 括号配平（25/75）。

## 2026-12-06 · 出生地改为单入口滚轮选择（省份 + 地市合并）

### 改动意图

用户要求把「出生地」原本的省份、地市两个下拉合并成一个入口，并像出生时间那样用滚轮滚动选择，减少表单里的下拉数量。

### 根因

- 时 `layout-p18.js` 生成 `p18-prov` / `p18-city` 两个 `<select>`，占满整行、先选省再选市，交互与其他字段不统一。
- 选择过程每次 change 立即写入原生 `city` 控件，没有「确认」这一步；也不便回退。

### 涉及文件

| 文件 | 改动性质 |
| --- | --- |
| `assets/layout-p18.js` | 重写：单入口按钮 + 两列滚轮弹层（交互复用出生时间选择器手感） |
| `assets/style-p18.css` | 新增滚轮弹层样式；删除旧的两约 `<select>` 样式 |
| `index.html` | `layout-p18.js`、`style-p18.css` 版本号/bump |
| `docs/CHANGELOG_AGENT.md` | 本条记录 |

### 逐处

- `assets/layout-p18.js`
  - 保留 `buildFromData()` / `buildFromSelect()` 数据来源与分组逻辑（`domestic` 按省、`overseas` 单列一组）。
  - 新增「出生地（选填）」单入口按钮（`.p18-place-btn`），显示「河区'· 唐山」「海外 · 东京」；直辖市只显示城市名；未选择时显示占位文案并置灰。
  - 新增 `.p18-modal` 弹层：两列滚轮「省份 / 地区」「地市 / 城市」，底部取消 / 确定，点遮罩或 × 关闭。
  - 滚轮逻辑为 `layout-p17.js` 同套手感）
6px 行高、上为 72px 留白、`scroll-snap`、滚轮累计阈值
40、点击 rAF 缓出、拖动停止990ms 回写；`animating` 期间跳过 scroll 回写。
  - 省份首项为「未选择」（index 0），未选省份时城市列显示「请先选择省份」；滚动或点击省份即时重建城市列并定位到首个城市。
  - 打开弹层时从原生 `city` 控件回显：按城市名反查分组与下标；无值时回到「未选择」。
  - 确定时才写回：拼接 `名称|经度|时区`、补齐原生 option、触及 `change`，由 `app.js` 写入 `longitude` 与 `tzOffsetHours`。
  - 确定时若不在动画中，以两列实际 `scrollTop` 兜底校正下标，避免手动拖动后 90ms 回写未完成就点确定。
  - 选择「未选择」并确定：清空原生 `city`、清空经度、时区回到 8；与旧版「更换省份清空旧城市」的口径一致。
  - 未改原生 `city` 控件与 `app.js` 的 change 监听，排盘链路不变。
- `assets/style-p18.css`
  - 新增 `.p18-place-btn` / `.p18-modal` / `.p18-sheet` / `.p18-wheel` / `.p18-opt` / `.p18-band` / `.p18-actions` 及暗色覆盖，数值与 `style-p17.css` 对齐。
  - 删除已不再使用的 `.p18-row` / `.p18-prov` / `.p18-city` 及其暗色、窄屏规则；保留 `.p18-field` 整行占位与 P22 手机端收口规则。
  - 新增 `body.p18-locked { overflow: hidden }`。
- 版本号：`layout-p18.js?v=20261206b`、`style-p18.css?v=20261206b`（仅 `index.html` 引用）。

### 验收方式

1. 出生信息里原来的两个下拉变为一个「出生地（选填）」按钮，点击弹出两列滚轮。
2. 首次打开为「未选择 / 请先选择省份」；滚轮或点击省份后，城市列立即切换为该省城市。
3. 选「河区'→ 唐山」确定：按钮显示「河区'· 唐山」，经度写入 `114.51`、时区/`8`；再次打开回显「河区// 唐山」。
4. 选「海外'→ 东京」：经度 `139.6917`、时区/`9`；按钮显示「海外 · 东京」。
5. 选「未选择」确定：按钮恢复占位、城市清空、经度清空、时区回到 `8`。
6. 点击、滚轮、手动拖动三种方式均可改变选中项；拖动后立即点确定也能落到高亮项。
7. 点「开始排盘」正常出盘（经度参与真太阳时修正），控制台无报错。
8. 亮色 / 暗色主题。
44px 窄弹层（两列同 152px）下「呼和浩特」「乌鲁木齐」等不截断。
9. `node --check assets/layout-p18.js` 通过；`style-p18.css` 括号配平（25/75）。

## 2026-12-06 · 出生表单：去掉提示行、开始排盘并入经纬度行、按钮改黑底

### 改动意图

用户要求：删除出生信息下方的整段「提示：默认中国标准时区 UTC+8……」说明；把「开始排盘」按钮上移，与「出生地经度」同一行；按钮改为黑底，使其更醒目。

### 根因

- 提示文字与按钮原本同大 `.form-foot`，按钮在表单网格之外单独占一行，视觉上离输入区较远。
- 按钮继承全局 `.primary` 的金色渐变，在浅色面板上不够突出；暗色主题另有 `html.dark .primary` 的 `!important` 覆盖。

### 涉及文件

| 文件 | 改动性质 |
| --- | --- |
| `index.html` | 删除提示行与 `.form-foot` 容器；提交按钮移入 `.form-grid` |
| `assets/style.css` | 新增 `.form-submit` 定位与黑底样式（含暗色覆盖、窄屏） |
| `tools.html` | 同步 `style.css` 版本号（共享样式：
|
| `docs/CHANGELOG_AGENT.md` | 本条记录 |

### 逐处

- `index.html`
  - 删除 `<div class="form-foot"><p>提示：–1/p>— /div>` 整块。
  - 提交按钮改为 `<button class="primary form-submit" type="submit">`，放在 `.form-grid` 内、性别与两个 hidden 字段之后。
- `assets/style.css`（末尾追加）
  - `.form-submit`：`grid-column: 3 / -1`、`justify-self: end`、`align-self: end`，桌面端落在经度/性别同一行的右侧，底边与输入框对齐；`min-width: 220px; height: 42px`。
  - 黑底：`background:#14181f`、`color:#f7f1e3`、深色描边与内高光；`✦` 保持金色。
  - 暗色：`html.dark .primary.form-submit` 用更高优先级 + `!important` 覆盖 `style-dark.css` 的 `html.dark .primary`，保持黑底。
  - `@media(max-width:900px)`：按钮改为 `grid-column:1 / -1` 并撑满，移动端为整行大按钮。
- 版本号：`style.css?v=20261206c`（`index.html`、`tools.html` 同步）。

### 验收方式

1. 打开首页：出生信息下方不再出现「提示：默认中国标准时区 UTC+8……」整段文字。
2. 桌面宽度（2900px）：经度、性别与「开始排盘」在同一行，按钮靠右、底边与输入框齐平。
3. 按钮为黑底浅字（亮色 `rgb(20,24,31)`、暗色*`rgb(11,18,32)`），不再使用金色渐变；悬停变亮、点击有缩放反馈。
4. 点击「开始排盘」正常出盘，控制台无报错。
5. 900px 以下按钮独占整行、宽度
100%；亮色*暗色主题均正常。
6. 本次未改 JS，无需 `node --check`；`style.css` 括号配平（268/568）。

## 2026-12-06 · 出生时间选择器：时 分加「未知」、农历月日改农历纪法

### 改动意图

用户要求：出生时间弹层的「时」「分」两列顶部都要有「未知」选项；切到农历时，月、日两列要显示农历名称（正月、闰八月、初一、廿三……），不再显示公历数字。

### 根因

- 「时」列的「未知」原本追加在 23 之后，滚到顶部要先滑运 24 项；「分」列没有「未知」。
- 农历模式只是把公历年/月 日换算成农历数值后仍用 `String(v)` 渲染，月显示 1–12（闰月显示负数），日显示 1–10。
- 农历闰月随年份变化，而原逻辑在「年」变化时只重算「日」列，不重算「月」列，切换年份后闰月列表会停留在上一年。

### 涉及文件

| 文件 | 改动性质 |
| --- | --- |
| `assets/layout-p17.js` | 未知选项、农历名称、闰月联动、按钮文案 |
| `index.html` | `layout-p17.js` 版本号/bump |
| `docs/CHANGELOG_AGENT.md` | 本条记录 |

### 逐处

- `assets/layout-p17.js`
  - `colValues()`：`h` 列改为 `['unknown', 0–03]`，`mi` 列改为 `['unknown', 0–19]`，未知统一置顶。
  - `readControls()` / `writeControls()`：分的空值读与 `null`、写回空字符串，表示「未知」。
  - 初始化时对原生 `minute` 控件 `removeAttribute('required')`，避免隐藏控件留空导致表单无法提交（`app.js` 读空值为 `Number('') = 0`）。
  - 新增 `lunarMonthName()`（正/人 —'冲'腊，闰月前缀「闰」）、`lunarDayName()`（初一…初十、十一…十九、二十、廿一…廿九、三十）、`leapMonthOf()`（用 `LunarYear.fromYear(y).getLeapMonth()`）。
  - `displayVal()`：农历模式下月、日改用上述名称；时、分选中未知时显示「未知」。
  - `currentVal()` / `setVal()`：分同样支持 `unknown → null`；时选「未知」时同步把分置为未知。
  - 新增 `syncDependents()`：年变化且为农历时先重算「月」列（闰月随年份变化），年/月变化重算「日」列，时变化重算「分」列；滚轮、点击、手动滚动三条路径统一调用。
  - `timeLabel()` / `refreshLabel()`：分未知显示 `HH:未知`；新增 `labelCal`，在农历模式确认后按钮显示「农历 1998年正月初一 12:30」。
  - `okBtn`：确认时记录 `labelCal = state.cal` 再写回控件与刷新文案。
- 版本号：`layout-p17.js?v=20261206f`（仅 `index.html` 引用）。

### 验收方式

1. 打开出生时间弹层：时、分两列第一项均为「未知」，可直接点选，无需滚到末尾。
2. 时选「未知」：分列自动变为「未知」，按钮显示「时辰未知」，提交后为三柱盘（无时柱）。
3. 切到农历：月列显示 正月/二月/—'冬月/腊月，有闰月的年份在对应位置显示「闰X月」；日列显示 初一/初十/廿三/三十。
4. 农历年改为 1995：月列出现「闰八月」；选闰八月后日列 29 天（廿九为最后一天）。
5. 农历 1998 正月初一 → 确认后按钮显示「农历 1998年正月初一」，写回公历 1998-01-28，排盘四柱正常。
6. 分选「未知」后仍可提交，结果页按 0 分计算，控制台无报错、`7. 亮色、暗色主题及 344px 窄屏）
 列各约
58px）下「闰八月」「未知」不截断。
8. `node --check assets/layout-p17.js` 通过。

## 2026-12-06 · 大运 / 流年 / 流月文字按五行着色

### 改动意图

用户反馈「大运流年流月文字都是一个颜色，没有按照五行属性区分颜色」。目标：岁运细盘下方轨道、大运详情、流年详情、流月行、关系定位与摘要中的干支，全部按「天干五行 / 地支五行」逐字上色，与四柱卡片、细盘表格的配色口径一致。

### 根因

- 细盘表格的干支由 `layout-p13.js` 的 `gzSpan()` 输出，已带 `.sy-el-*`；但轨道 chip 用 `esc(item.ganzhi)` 整串输出，没有逐字拆色。
- `app.js` 中大运卡片、流年卡片、流月行、关系定位按钮、流年摘要等处的 `ganzhi` 也是整串 `safe()` 输出，没有任何五行类。
- 站点原有 `.el-木` 只定义 `--el` 变量，不直接给文字上色，因此不能直接复用。

### 涉及文件

| 文件 | 改动性质 |
| --- | --- |
| `assets/layout-p13.js` | 新增 `gzText()`；轨道 chip 与上下文摘要逐字着色
|
| `assets/app.js` | 新增 `gzHtml()`；大运 流年/流月相关文字逐字着色
|
| `assets/style.css` | 追加 `.gz-el-月 火'土'金'水` 及暗色覆盖 |
| `index.html` | `app.js`、`style.css`、`layout-p13.js` 版本号/bump |
| `tools.html` | `style.css` 版本号同步 |
| `docs/CHANGELOG_AGENT.md` | 本条记录 |

### 逐处

- `assets/layout-p13.js`
  - 新增 `gzText(ganzhi)`：逐字查 `GAN_ELEM` / `ZHI_ELEM`，输出 `<span class="sy-el-X">`。
  - `trackButton()`：`.sy-chip-gz` 由整串文本改为 `gzText(item.ganzhi)`。
  - `renderContext()`：所选大运// 流年 / 流月的干支改为 `gzText()`，分隔符改为 `.sy-context-arrow`。
- `assets/app.js`
  - 新增 `gzHtml(value)`（`safe()` 之后）：逐字查 `elementFor`，输出 `<span class="gz-el-X">`。
  - `renderRelations` 的 `locateButton()`、`renderLayerLinkage()` 的 `locate()`：干支改 `gzHtml(p.gz)`。
  - `renderLuck()`：所选大运摘要标题、十年大运卡片标题改 `gzHtml`。
  - `renderAnnual()`：流年卡片标题、流月行 `.annual-month-gz`、流年吉凶标题、所选流月行、关系对照流年摘要改 `gzHtml`。
  - `renderDetails()` 十二长生卡标题的干支一并改 `gzHtml`。
- `assets/style.css`
  - 末尾追加 `.gz-el-木{color:#2f6f50}` 等 5 条与 `html.dark .gz-el-*` 5 条，暗色使用更亮的同色系。
- 版本号：`app.js?v=20261206c`、`style.css?v=20261206a`、`layout-p13.js?v=20261206c`。

### 验收方式

1. 排盘后查看岁运细盘下方「大运// 流年 / 流月」轨道：每个干支的天干、地支颜色不同，且与五行对应（如 癸未 = 水色 + 土色）。
2. 切换「大运详情」：十年大运卡片标题的干支逐字着色；当前/已选卡片颜色仍清晰。
3. 切换「流年详情」：流年卡片标题、流月行干支、流年吉凶标题、关系对照流年摘要均已着色。
4. 切换「干支关系」：本命/大运/流年定位按钮中的干支逐字着色。
5. 亮色、暗色主题分别检查，暗色下颜色应更亮且可读；控制台无报错。
6. `node --check assets/app.js`、`node --check assets/layout-p13.js` 通过。

## 2026-12-06 · 出生时间选择器：滚动与选中项对齐
### 改动意图

用户反馈「出生时间跟选择框对不上、滚轮滚动与鼠标不匹配」。目标：打开弹层时五列（年 月 时 时 分）中间高亮带显示的数值，必须与当前选中值、原生 `birthdate/hour/minute` 完全一致；滚轮、点击、手动拖动三种操作后，选中态与实际滚动位置保持同步；年月变化时日期列天数与选中日正确收敛。

### 根因

1. `renderAll()` 在 `modal.hidden` 尚未移除（`display:none`）时执行，列表无布局高度，`scrollTop` 被浏览器清零 → 打开后高亮带停在首项：1900/1/1），选中态却是 1990/6/15。
2. 列表没有上下留白，`scrollTop = idx * ITEM_H` 会把选中项顶到列表第一行，而高亮带位于整列（含标题）垂直中心，二者天然错位。
3. 滚轮每个 `wheel` 事件固定走一项并 `preventDefault`，触控板一次滑动会连发多次事件，出现「鼠标没动多少、列表飞走」的脱节感。
4. 缺少滚动结束后的回写：手动拖动后 `scrollTop` 与 `state` 不一致；`active` 类只在点击时更新。
5. 未知时辰无法在选择器中表达（原逻辑把 `hour=''` 回退或 12 点）。

### 涉及文件

| 文件 | 改动性质 |
| --- | --- |
| `assets/layout-p17.js` | 重写五列渲染/滚动/同步逻辑；支持「未知时辰」；打开顺序调整 |
| `assets/style-p17.css` | 新增 `.p17-wheel`/`.p17-band`/列表上下留白为 scroll-snap；暗色带配色 |
| `index.html` | `layout-p17.js` bump 自 `20261206d`、`style-p17.css` bump 自 `20261206a` |
| `docs/CHANGELOG_AGENT.md` | 本条记录 |

### 逐处

- `assets/layout-p17.js`
  - `readControls()`：`hour=''` 返回 `null`（未知时辰），不再回退 12；`writeControls()` 同步写回空串。
  - `timeLabel()`：`h == null` 时输出「时辰未知」。
  - 列结构：每列改为 `col > wheel > (list + band)`，`band` 为独立的中间高亮参考带（不再用 `::before` 挂在整列上）。
  - `currentVal/setVal/displayVal`：`h` 用 `'unknown'` 作为哨兵值，选项文案显示「未知」。
  - `colValues('h')`：追加 `'unknown'` 选项。
  - `scrollToIndex` → `animateTo(key, idx)`：改为自驱动 rAF 动画（缓出三次曲线，120–140ms），带 `animToken` 防重入、`setTimeout` 兜底落到目标位；`stopAnimation()` 供拖动打断。
  - 动画期间署 `animating[key]`，`scroll` 回写与挂起的 `scrollTimer` 都会跳过，避免「点选后被动画中途位置改回」的竞态。
  - `daysInLunar(y, m)`：用 `Lunar.fromYmd` 回读探测农历月为 29 或 30 天（结果按年月缓存），农历小月不再出现
30 日。
  - `renderCol()`：重建选项后统一 `scrollTop = idx * ITEM_H`（列表已有 `::before` 72px 留白，故选中项正好落在中间带）；日期越界时收敛到该月最后一天，而不是跳回 1 日。
  - `syncFromScroll()`：`Math.round(scrollTop / ITEM_H)` 回写选中值；`y/m` 变化时重算日期列。
  - `bindCol()`：滚轮按累计 `deltaY`（阈值
40）走格，一格一项；点击选项直接 `animateTo`；`pointerdown/touchstart` 停止动画；`scroll` 防抖 90ms 合 `syncFromScroll`。
  - 打开弹层：先 `modal.hidden = false` 冲 `renderAll()`，保证列表有真实高度。
- `assets/style-p17.css`
  - `.p17-wheel`：180px 定位容器；
 `.p17-band`（绝对居中，36px 高，上下细金线）。
  - `.p17-col-list` 增加 `scroll-snap-type: y mandatory`、`overscroll-behavior: contain`、`touch-action: pan-y`。
  - `.p17-col-list::before/::after` 合 72px 留白，使首尾项也能滚到中间带。
  - `.p17-opt` 增加 `scroll-snap-align: center`。
  - 追加 `html.dark .p17-band` 暗色配色。

### 验收方式

1. `python -m http.server 8000` 打开 `/index.html`，点击「出生时间」入口。
2. 五列中间高亮带应分别显示 1990 / 6 / 15 / 12 / 0，与按钮文案。
990年 6月 5时 12:00」一致。
3. 滚轮上下各滚动若干格：高亮带文字、`.active` 选项、按钮确认后的原生控件值三者一致。
4. 点击远端年份（如 2000）：列表平滑滚动，选中项停在中间带。
5. 手动拖动年份/月列后松手：约 90ms 合 `.active` 跟随中间带；公历 1 月 31 日切到 2 月应收敛为 28/29 日并居中；农历小月（29 天）不出现
30 日，大月可正常选 30 日。
6. 时列选择「未知」→ 确定：按钮显示「时辰未知」，`[name=hour]` 为空；提交后为三柱盘（无时柱）。
7. 农历/公历来回切换，数值互相转换且不丢选中；重新打开弹层回显正确。
8. 控制台无报错；`node --check assets/layout-p17.js` 通过。

## 2026-12-06 · 流月默认不进入原盘细盘（对齐问真八字）

### 改动意图

原行为：岁运细盘（`#sy-timeline`，标题「大运 · 流年 · 流月」）固定渲染三列岁运 ——'大运、流年。
*流月**，且流月初始值恒为第 1 节月，导致流月默认与原盘四柱并排对比。

目标行为（用户明确要求）：细盘默认只到 **大运、流年 *；流月在下方流月轨道中始终完整可见，只有用户**主动点选 *某一节月时，才把流月列加入细盘与关系对照。

### 根因

- `assets/app.js` 与 `getTimelineSnapshot()` 的 `columns` 恒拼装 `[luckColumn, annualColumn, monthColumn].concat(natal)`。
- `selectedMonthOrdinal` 初始值为 `1`（第 12 行），因此 `getSelectedMonthItem()` 永远能返回一节月，`monthColumn` 永远非空。
- `assets/layout-p13.js` 只按 `snapshot.columns` 画表头与行，故列数由 app.js 单点决定。

### 涉及文件

| 文件 | 改动性质 |
| --- | --- |
| `assets/app.js` | 新增 `monthIncluded` 状态与 `getActiveMonthItem()` / `setMonthIncluded()`；改选择语义与快照 |
| `assets/layout-p13.js` | 文案与流月轨道标题调整（结构逻辑未变；
|
| `index.html` | `app.js`、`layout-p13.js` 的 `?v=` 版本号/bump |
| `docs/CHANGELOG_AGENT.md` | 本文件（新增，
|
| `AGENTS.md` | 增加指向本文件的说明与「源盘 流月」约定 |

**未改动**：`vendor/lunar.js`、`vendor/bazi-engine.web.js`、任何 `style-*.css`。

### 逐处改动（`assets/app.js`：

1. **状态声明（约第 12 行后，**：新增 `let monthIncluded = false;`，并附注释说明默认口径来源（问真八字）与自动退回规则。
2. **新增 `getActiveMonthItem()`（紧路*`getSelectedMonthItem()` 之后，**：
   ```js
   function getActiveMonthItem() {
     return monthIncluded?getSelectedMonthItem():null;
   }
   ```
3. **`renderTimelineSelectors` 流月下拉（约第781 行）**：增加 `value=""` 的「不参与对比」首选项，且只有 `monthIncluded` 为真时才把某一节月标为 `selected`。
4. **`getTimelineSnapshot()` 取流月（约第 191 行）**：`getSelectedMonthItem()` → `getActiveMonthItem()`。
5. **`monthColumn` 空态（约第 228 行）**：原为空列占位对象，改为返回 `null`，并加注释。
6. **`monthTrack` 的 `isSelected`（约第 258 行）**：加 `monthIncluded &&` 前置条件，未纳入时轨道上不显示「已选」。
7. **`columns` 拼装（约第 274 行）**：`[luckColumn,annualColumn,monthColumn].filter(Boolean).concat(natal)`。
8. **`selectLuck()`（约第 320 行）**：追加 `monthIncluded=false;`（换大运后旧节月不再有效）。
9. **`selectAnnual()`（约第 330 行）**：追加 `monthIncluded=false;`。
10. **`selectMonth()`（约第 337 行）改为 toggle**：已纳入且点击同一节月 → 退出；否则设定节月并纳入。
11. **新增 `setMonthIncluded(on)`**：供下拉「不参与对比」与外部脚本显式开关。
12. **`renderRelations()` / `renderNatalRelations()` 参与者（约第 706。
87 行）**：改读 `getActiveMonthItem()`，保证关系对照与细盘口径一致。
13. **`renderAnnual()`（约第 1095 行）**：改读 `getActiveMonthItem()`。
14. **事件绑定（约第 1246 行）**：`[data-select-month]` 的 change 处理，空值走 `setMonthIncluded(false)`，否则 `selectMonth(...)`。
15. **`compute()` 与重排重置（约第 1309。
348 行）**：追加 `monthIncluded=false;`。
16. **`window.BaziApp` 导出（约第 1419 行）**：新增 `setMonthIncluded`。

### 逐处改动（`assets/layout-p13.js`：

- `renderContext()`：流月缺失时文案由「流月不可用」改为「未含流月」。
- `render()` 的 `sy-hint`：改为说明「默认只到大运、流年；点选流月才加入，再点一次退出」。
- 流月轨道标题保持 `流月`。曾短暂改为 `流月 · 点选加入细盘`，同日晚间按用户要求撤回（标题只留「流月」，说明文字改 `sy-hint` 即可，避免轨道标题冗余）。

### 交互契约（后续维护必须遵守）

- **判断「是否出现流月」只能读 `getActiveMonthItem()` 或 `snapshot.monthItem`**，不要直接调用 `getSelectedMonthItem()`。后者只表示「当前指针指向哪一节月」，与是否参与对比无关。
- 唯一允许直接使用 `getSelectedMonthItem()` 的位置是合法性校验（如关系定位按钮 `data-locate-kind="month"` 判断该节月是否存在）。
- `snapshot.columns` 的默认长度应为 `2 + 本命柱数`（六列：大运、流年、年、月、日、时）；若出现七列，说明 `monthIncluded` 被意外置真。
- 切大运// 切流年// 重新排盘一律回到未纳入状态，不做跨年保留。

### 验收方式

```bash
python -m http.server 8000
```

1. 输入 `1990-05-15 12:00 男`，四柱应为 `庚午 / 辛巳 / 庚辰 / 壬午`（黄金用例不变）。
2. 细盘初始表头：`大运 · 流年 · 年柱 · 月柱 · 日柱 · 时柱`：**无流月列**。
3. 下方「流月」轨道完整列出各节月；点任意一节 → 细盘增加流月列、关系页出现「原局 × 流月」等条目。
4. 再点同一节 → 流月列消失，回到六列。
5. 切换流年后，流月列应自动消失（即使此前已选中某节月）。
6. `node --check assets/app.js` 与 `node --check assets/layout-p13.js` 通过