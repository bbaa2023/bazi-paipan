# AGENTS.md

## What this is

Pure static, Chinese-language Bazi (四柱八字) site. There is no `package.json`, bundler, lint/test config, CI, or build step. Do not introduce one unless asked — deployment is a plain `git pull` of static files.

- Production branch is `main` only (VPS1, `/www/wwwroot/bazi.xiulian.lat`). Never merge or deploy `backup/*` or `feat/gold-theme-customer-ui` (if those branches exist in a clone).

## Run and verify

```bash
python -m http.server 8000
# then open http://localhost:8000/index.html, /tools.html, /guide/
```

- No test suite. Parse-check changed scripts with `node --check assets/app.js` (same for `assets/tools.js` and `guide/assets/guide.js`). `node --check sw.js` and `node --check assets/pwa.js` likewise for the PWA shell.
- **Before every deploy, run `node scripts/check-pwa-versions.js`.** It cross-checks every page's `?v=` against `sw.js` `PRECACHE`, verifies cross-page version consistency, file existence, manifest icons and `CACHE_VERSION` format. Exit code 1 means do not push. Out of scope: Nginx `no-cache` on `sw.js`, and real-device install behaviour.
- Manual regression checklist: `docs/ACCURACY_TEST_CASES.md`. A quick smoke input is the default `1990-06-15 12:00`; the console logs full engine payloads and should show no errors.
- `assets/layout-*.js` decorate the app **after** render via `MutationObserver`/`setTimeout`. Inspect the DOM after a tick, and exercise tab switches, not just first paint.
- Bump the `?v=` query on every changed CSS/JS in every HTML that loads it. Shared assets appear in multiple pages: `style.css`, `style-mobile.css`, `style-pwa.css`, `pwa.js` in `index.html` / `tools.html` / `guide/*.html`; `guide/assets/*` in all three `guide/*.html`. Never let cross-page versions drift.

## Architecture

- `index.html` — main chart page. Deferred script order is load-bearing: `vendor/lunar.js` → `vendor/bazi-engine.web.js` → `assets/app.js` → `layout-p8` → `layout-p13` → `mobile-fold` → `mobile-cards` → `layout-p14` → `layout-p17` → `city-data` → `layout-p18` → `layout-theme` → `ai-prompt` → `pwa`.
- CSS quirks: `style-mobile.css` must load **last** (after `style-pwa.css` / `style-ai-prompt.css`). `style-dark.css` and `layout-theme.js` are loaded only on `index.html`; `tools.html` and the guide are light-only.
- `assets/app.js` — one IIFE, no exports. Owns form submit/validation, engine calls (`computeBazi`, `computeFavorableElement`, `computeLuckPillars`), tab routing, and all result HTML. Key renderers: `drawPillars`, `renderOverview`, `renderDetails`, `renderRelations`, `renderShensha`, `renderLuck`, `renderAnnual`, `renderTwelveStages`, `renderSidePanels`, `renderTab`. Edit by function; avoid whole-file rewrites.
- `assets/layout-p*.js` — independent IIFEs that patch the app's output:
  - `p8` restyles pillar cards.
  - `p13` injects the “大运流年联动细盘” side panel.
  - `p14` recomputes 五行个数/帮扶-克泄耗 from the form and rewrites the `.fy-final` balance bar.
  - `p17` replaces the date/time input with a custom picker.
  - `p18` builds the province/city picker from `assets/city-data.js` (`window.CITY_DATA`).
  - These scripts match specific IDs/classes (`#overview-panel`, `.results-primary`, `.result-title`, `#pillars`, `.fy-final-*`). Renaming markup in `app.js` silently disables the decoration.
  - `layout-p9/p10.js` and `style-p9/p10.css` are orphaned (not referenced by any HTML). `style-p15.css` **is** loaded by `index.html`. Check the actual `<script>`/`<link>` tags before editing any `layout-p*`/`style-p*` file.
- `assets/ai-prompt.js` — extra IIFE that reads the current chart only through `window.BaziApp.getTimeline()` and assembles/copies an AI prompt locally (no network/model call). Other add-ons (`layout-p13.js`, `ai-prompt.js`) rely on `window.BaziApp`; keep its export shape stable when touching `app.js`.
- `tools.html` + `assets/tools.js` — separate toolset page sharing `style.css` and the engine. Its tool views live in `toolViews` in `tools.js`.
- `guide/` — static knowledge base. Categories and articles are hardcoded in `guide/assets/guide.js`; adding an article means editing that data object, not a markdown/CMS file.
- `vendor/` — upstream engine. Do not edit it or strip `vendor/LICENSE.bazi-engine` and the bundle attribution.
- PWA shell — `manifest.webmanifest`, `sw.js` (repo root so its scope is `/`), `assets/pwa.js`, `assets/style-pwa.css`, `offline.html`, `assets/icons/`. The app is installable and fully offline; `sw.js` precaches an exact-URL list including each asset's `?v=`, and must be served with `no-cache`. Maintenance rules live in `docs/PWA_PLAN.md`.
- `scripts/check-pwa-versions.js` — release gate (plain Node, no deps, not a build step). Run before committing or deploying; see “Run and verify”.

## Agent 变更记录

- 任何 Agent 改动代码后，必须在 `docs/CHANGELOG_AGENT.md` 顶部追加一条记录：改动意图、根因、涉及文件、逐处位置、验收方式。该文件是跨模型交接的唯一事实来源。
- 流月对比口径（2026-12-06 起）：岁运细盘默认只有「大运 + 流年 + 四柱」，流月在下方轨道中始终可见，**主动点选某一节月才加入**。开关是 `assets/app.js` 的 `monthIncluded`，对外读取入口是 `getActiveMonthItem()` / `snapshot.monthItem`。禁止在渲染逻辑里直接调用 `getSelectedMonthItem()` 来决定「是否显示流月」——它只表示当前指针指向哪一节月。
- 岁运列序（2026-12-18 起）：细盘表格与关系连线盘统一为 **流月 → 流年 → 大运 → 本命四柱**（岁运居原局左侧；未纳入流月时为 流年 → 大运 → 四柱）。列序由 `app.js` 的 `columns` 拼接与 `layout-p13.js` 的 `boardParticipants()` 共同决定，两处须保持一致；连线按节点 id 定位，调换顺序不影响关系判定。

## Domain invariants

- Compute all calendar/astrology data through `window.BaziEngine`. Do not reimplement, “fix,” or infer missing rules in the frontend.
- Frontend five-element ratios are auxiliary display. Never present them as the engine's 旺衰/扶抑 verdict.
- An unknown birth hour means a three-pillar chart. Never invent a time pillar or include one in counts.
- The engine owns 立春 year rollover, solar-term month rollover, 23:00 day rollover, true-solar-time correction, and China DST. Overseas historical DST is not auto-detected (known limitation).
- Do not add code that sends birth date/time/coordinates to a remote service. The only runtime external script is the existing analytics tag, now self-hosted at `tongji.xiulian.lat` (it was `k18.mom` before 2026-12-06; same `data-website-id`); keep the site browser-local.
- PWA cache versions are tri-synced. Changing any CSS/JS requires bumping its `?v=` in every HTML that loads it, `CACHE_VERSION` in `sw.js`, and the matching `PRECACHE` URL. Adding or removing a page requires updating `PRECACHE`. Full rules: `docs/PWA_PLAN.md`. `scripts/check-pwa-versions.js` enforces this mechanically — do not hand-verify only.
- PWA updates are silent by design: a new service worker stays in `waiting` until all pages close. `assets/pwa.js` additionally shows an “立即更新” bar on `updatefound` (skipped on first install); the user triggers `SKIP_WAITING` + one reload. Do not change this to auto-reload — users may be mid-reading a chart.
- Do not store birth data in `localStorage`, `IndexedDB`, or the service worker cache. The PWA layer only caches static assets; the only persisted value is the theme choice and the dismissed iOS install hint.
- Do not claim browser or almanac verification unless it was actually done. Docs explicitly separate “page works” from “calendar accurate.”

## Conventions

- UI copy and docs are Simplified Chinese; preserve the existing formal tone and the “仅供传统文化参考 / 不构成预测建议” disclaimers.
- CSS: append module-prefixed rules (`p8-`, `p13-`, `p14-`, `p17-`, `p18-`, `fy-final`) instead of rewriting shared layout.

## Mobile (phone-first)

The site's main traffic is phones held vertically. Treat phone layout as a first-class design, not a scaled-down desktop.

- **All phone-only overrides live in `assets/style-mobile.css`**, and every rule must stay inside `@media (max-width:480px)`. Do not scatter new phone rules into `style.css` / `style-p*.css`; those stay shared.
- `style-mobile.css` loads **after** `style-pwa.css` in `index.html` and `tools.html` — last-position is what lets it beat the older `@media(max-width:680px)` blocks. Keep that order.
- Product constraints from the owner: **功能要全、界面要简洁、少横向滚动、以卡片 + 上下滑动为主**. Only subtract or reflow; do not add decorative badges, banners or trust strips on phone (a “浏览器本地计算” chip was explicitly rejected).
- Deliberate trade-off, do not silently revert: the 岁运 tracks (`.sy-track`: 大运 / 流年 chips) are **2-column grids on phone, not horizontal scrollers**. Because that made the detail section very tall, `assets/mobile-fold.js` folds tracks longer than 6 chips behind a “展开全部 N 个” button. Rules: only 大运/流年 fold (流月 is a picker, keep it open); `.is-current` is **always** visible even inside the folded range, preceded by a `.sy-fold-gap` “…” placeholder; visibility is toggled by inline `display`, not by CSS classes; expanded state lives in memory because `app.js` rebuilds the timeline on every 流年 click. Do not go back to `overflow-x:auto`.
- 流月 chip grid is 3 columns via `.sy-track[aria-label="选择流月"]`. If that aria-label text is ever changed in `layout-p13.js`, update `style-mobile.css` too or the rule silently stops applying.
- Topbar is a fixed-height single row. Anything that makes it wrap will overflow onto the hero emblem. The `.privacy` chip（「浏览器本地计算」）was removed from both `index.html` and `tools.html` on 2026-12-18. Phone keeps it single-line by: shrinking `.knowledge-link` to a hairline text pill, collapsing `.theme-toggle` to a 40px icon via `font-size:0` + `::before`, and hiding `.brand small`.
- The `.sy-table-scroll` wide table is **not** scrolled on phone: `assets/mobile-cards.js` transposes it into `.sy-cards` (one card per pillar, six field rows each) and hides the original with `hidden` + `display:none`. It only moves DOM — cell `innerHTML` (with `sy-gz` element classes) is copied verbatim, so coloring stays identical to desktop. Restored above 480px.
- 「03 / 作用关系」折叠 targets `.sy-rel-group` rendered by **`layout-p13.js`**, not the unused `renderRelations` in `app.js` (which emits `.relation-category`). Each group keeps its first 2 cards behind a `.rel-fold-btn`. Picking the wrong selector makes folding silently do nothing — verify `.sy-rel-group` exists in the DOM before trusting a change here.
- Verify phone changes at **390px and 360px** viewports: zero horizontal overflow on `body`, 4 pillar cards present, `1990-06-15 12:00` returns 癸巳 time pillar without console errors. Chrome DevTools device mode is enough; screenshots are cheap.

## Reference docs

`README.md` for deployment/branch rules; `docs/ENGINE_API_AUDIT.md`, `docs/ENGINE_DATA_CONTRACT.md`, and `docs/ENGINE_PAGE_MAPPING.md` for verified engine APIs and field shapes; `docs/ACCURACY_TEST_CASES.md` for manual acceptance; `docs/CURRENT_FEATURE_AUDIT.md` for capabilities and limits; `docs/PWA_PLAN.md` for the install/offline layer and its cache rules; `docs/CHANGELOG_AGENT.md` for the cross-model change log (read it before editing anything non-trivial).
