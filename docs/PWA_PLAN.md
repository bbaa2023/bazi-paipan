# PWA 封装方案（乾元排盘）

> 目标：把现有静态排盘站封装为可安装的 PWA，在 Android / iOS / 桌面浏览器上以独立窗口运行，并在断网时继续排盘。
> 本文档同时是 PWA 的维护说明。改动与 PWA 相关的静态资源前，先读「四、缓存版本维护规则」。

---

## 一、已确认的产品决策

| 项目 | 决定 |
|---|---|
| 品牌名称 | `乾元排盘`（不再使用个人名与「古法修炼研修室」全名） |
| 安装范围 | 全站：`/index.html`、`/tools.html`、`/guide/*`，`scope` 为 `/` |
| 图标 | 使用 `logo/yuan.png` 裁切生成的「乾元」印章图标 |
| 离线范围 | 全量预缓存（含 `vendor/` 引擎与知识库），约 1.3MB |
| 更新方式 | 静默更新，新版本在用户下次启动 App 时生效，不做强制刷新提示 |
| 页面品牌 | 排盘页、工具集、知识库顶栏统一显示「乾元排盘」 |

---

## 二、为什么用标准 PWA，而不是原生壳

站点本身完全满足 PWA 前提：

- 纯静态页面，部署用 `git pull`，没有构建步骤；
- 排盘调用 `vendor/` 内的本地引擎，运行时**没有一次 `fetch` / `XMLHttpRequest`**；
- 唯一外链是统计脚本 `tongji.xiulian.lat/script.js`，`defer` 加载，离线失败不影响功能；
- HTTPS 已配置。

因此标准 PWA 就能获得「安装到桌面 + 独立窗口 + 离线可用」，无需 Capacitor / TWA / 应用商店。以后若需要上架，现有 PWA 可直接被 TWA 或 Capacitor 复用。

---

## 三、文件清单

### 新增

| 文件 | 作用 |
|---|---|
| `manifest.webmanifest` | 应用名称、图标、启动页、快捷方式、独立窗口配置 |
| `sw.js` | Service Worker，预缓存全站静态资源并处理离线请求 |
| `assets/pwa.js` | 注册 SW、同步 `theme-color`、安装按钮、iOS 安装引导 |
| `assets/pwa.js` | 注册 SW；**检测到新版本时底部提示「立即更新」**（`SKIP_WAITING` + `controllerchange` 刷新一次，首次安装不弹）；同步 `theme-color`；安装按钮；iOS 安装引导 |
| `assets/style-pwa.css` | 安装按钮、iOS 引导条、**版本更新提示条**、刘海屏安全区、`100dvh` 适配 |
| `offline.html` | 完全未缓存页面的离线兜底页（自包含样式） |
| `scripts/check-pwa-versions.js` | **发布前自检脚本**：比对 HTML 中的 `?v=` 与 `sw.js` 的 `PRECACHE`，检查跨页面版本一致性、文件存在性、manifest 图标与 `CACHE_VERSION` 格式。`node scripts/check-pwa-versions.js`，退出码非 0 即不可发布 |
| `assets/icons/icon-192.png` | 标准图标 192px（PNG，保证安装条件） |
| `assets/icons/icon-512.webp` | 标准图标 512px（WebP，约 100KB；Chromium 安装检查接受 PNG/SVG/WebP） |
| `assets/icons/icon-maskable-512.webp` | Android 自适应图标，印章位于安全区内 |
| `assets/icons/apple-touch-icon-180.png` | iOS 主屏图标（PNG，无透明、无圆角） |
| `assets/icons/favicon-48.png`、`favicon-32.png` | 浏览器标签页图标 |

图标由 `logo/yuan.png` 一次性裁切生成（裁切中心 `626,618`，标准图标取 700px 方形区域；maskable 取 1100px 以留出安全区）。**生成产物已入库，不需要构建工具链。**

### 修改

| 文件 | 改动 |
|---|---|
| `index.html` | head 增加 manifest / 图标 / iOS 元信息；`viewport-fit=cover`；引入 `style-pwa.css` 与 `pwa.js`；品牌改为「乾元排盘」 |
| `tools.html` | 同上；品牌改为「乾元排盘」 |
| `guide/index.html`、`guide/category.html`、`guide/article.html` | 同上；品牌副标题改为「乾元排盘」 |
| `docs/CHANGELOG_AGENT.md` | 记录本次改动 |
| `AGENTS.md` | 补充 PWA 文件与缓存维护规则 |
| `README.md` | 文件地图补充 PWA 条目 |

`vendor/` 未改动，`LICENSE` 保持不变。

---

## 四、缓存版本维护规则（最重要）

`sw.js` 的预缓存清单是**精确 URL**（含 `?v=`），因此三处必须同步：

1. 修改任意 CSS/JS 内容 → 修改所有引用它的 HTML 中的 `?v=`；
2. 修改 `sw.js` 顶部 `CACHE_VERSION`（例如 `20261211b` → `20261212a`）；
3. 修改 `sw.js` 的 `PRECACHE` 里对应 URL 的 `?v=`。

新增或删除页面时，同步增删 `PRECACHE` 条目。

**缺任何一步的后果：**

- 只改文件不改 `?v=`：浏览器与 SW 都继续复用旧文件；
- 改 `?v=` 不改 `CACHE_VERSION`：旧 SW 继续命中旧缓存，新资源只有在联网时才会被顺带缓存；
- 改 `CACHE_VERSION` 不改清单：新 SW 安装时抓取不存在的 URL，`console.warn` 会提示「预缓存失败」，离线时该资源不可用。

`sw.js` 与 `manifest.webmanifest` 本身在 fetch 中直接放行，并应由服务器设置 `no-cache`，否则新版本永远无法被发现。

### 发布前必须运行自检

```bash
node scripts/check-pwa-versions.js
```

脚本会自动完成以下检查，任一不通过即退出码 1，**不要 push**：

1. 所有页面引用的本地 CSS/JS 是否都带 `?v=`；
2. 这些 URL 是否都出现在 `PRECACHE`（漏条目会导致离线时白屏或样式丢失）；
3. 同一资源在不同页面的 `?v=` 是否一致（`tools.html` 曾 pin 旧版本）；
4. `PRECACHE` 与 manifest 图标指向的文件是否真实存在；
5. `CACHE_VERSION` 是否为 `YYYYMMDDx` 格式；
6. manifest 是否具备 192/512 图标与 `start_url`。

脚本只做静态核对，不能替代真机验证。

---

## 五、缓存策略

| 请求 | 策略 |
|---|---|
| 页面导航 | 网络优先（3.5 秒超时）→ 缓存（忽略查询参数）→ `offline.html` |
| 同源 CSS / JS / 图标 | 缓存优先（精确 URL）→ 网络 → 写入缓存 |
| 跨域请求（统计脚本） | 不拦截、不缓存 |
| `/sw.js`、`/manifest.webmanifest` | 直接走网络 |
| 非 GET | 不处理 |

导航忽略查询参数，是为了让 `guide/category.html?topic=xxx`、`guide/article.html?id=xxx` 全部命中预缓存的同一份 HTML；页面内容本身由 `guide.js` 在客户端根据参数渲染，所以离线可用。

**更新时序（静默 + 可选提示）**：新 SW 安装后不调用 `skipWaiting()`，处于 waiting 状态；用户下次冷启动 App、旧页面全部关闭后自动 `activate`，删除旧 `CACHE_*` 并接管。默认没有任何弹窗，不会在用户看盘时强制刷新。

同时 `assets/pwa.js` 会监听 `updatefound`：若页面原本已被 SW 接管（即这是一次版本更新，而非首次安装），底部会出现「乾元排盘有新版本 / 立即更新」提示条。点「立即更新」向 SW 发送 `SKIP_WAITING`，`controllerchange` 后刷新一次；点「×」则本次不更新，下次打开还会再提示。首次安装不弹提示、不刷新。

这条提示解决的是实际痛点：静默更新下，部署后用户（包括维护者自己）可能几天都停在旧版本，误以为改动没生效。

---

## 六、部署配置（宝塔 / Nginx）

```nginx
# Service Worker 必须禁止缓存，否则新版本永不生效
location = /sw.js {
    default_type application/javascript;
    add_header Cache-Control "no-cache, no-store, must-revalidate";
    add_header Service-Worker-Allowed "/";
}

location = /manifest.webmanifest {
    default_type application/manifest+json;
    add_header Cache-Control "no-cache";
}
```

要点：

- `sw.js` 必须位于站点根目录，作用域才是 `/`；放在 `assets/` 只能控制 `/assets/`。
- 若开启宝塔「网站缓存」、CDN 或反代缓存，必须把 `/sw.js` 与 `/manifest.webmanifest` 加入排除列表。
- HTTPS 是 PWA 安装的硬性前提，本站已具备。
- `manifest.webmanifest` 建议返回 `application/manifest+json`；用 `python -m http.server` 本地测试时可能返回 `application/octet-stream`，Chrome 仍能解析，但 DevTools 可能给出 MIME 警告，属正常现象。

---

## 七、本地验证

```bash
python -m http.server 8000
# 打开 http://localhost:8000/index.html
```

```bash
# 发布前自检（先跑这个，再开浏览器）
node scripts/check-pwa-versions.js
```

`localhost` 属于安全上下文，Service Worker 可以正常注册。
Chrome DevTools → Application：

1. **Manifest**：名称「乾元排盘」、图标可预览、无红色错误；
2. **Service Workers**：状态 `activated and is running`；
3. **Cache Storage**：存在 `qianyuan-20261211b`，条目数与 `PRECACHE` 一致；
4. 勾选 **Offline** 后刷新：默认 `1990-06-15 12:00` 能排出完整命盘；
5. 离线访问 `/tools.html`、`/guide/`、`/guide/category.html?topic=ten-gods` 均能打开。

---

## 八、验收清单

- [ ] 桌面 / Android Chrome 出现安装入口，安装后独立窗口启动，无地址栏；
- [ ] 安装后状态栏颜色与当前主题一致（暗色 `#0a1628` / 亮色 `#f3f0e8`）；
- [ ] 断网后：排盘、工具集切换、知识库分类与文章全部可用；
- [ ] 断网后切暗/亮主题、切换标签页、打开大运流年细盘均无报错；
- [ ] iOS Safari「分享 → 添加到主屏幕」后图标、名称正确，底部选择器不被 Home 指示条遮挡；
- [ ] 修改一个 CSS 并三处同步版本号后重新部署：第二次冷启动加载到新样式；
- [ ] 同上，但改完不冷启动，而是等底部出现「有新版本 / 立即更新」，点击后页面刷新并拿到新样式；
- [ ] `node scripts/check-pwa-versions.js` 退出码为 0；故意把某处 `?v=` 改错后重跑，应报错并退出码 1；
- [ ] `node --check sw.js`、`node --check assets/pwa.js`、`node --check scripts/check-pwa-versions.js` 通过；
- [ ] 全站搜索 `金镇安`、`古法修炼研修室` 应为 0 结果。

> 本次实现只完成了静态检查与本地文件核对，**未做真机 / 真实浏览器实测**，第八项需在目标设备上执行。

---

## 九、已知限制

| 限制 | 说明 |
|---|---|
| iOS 安装入口隐藏 | iOS 不触发 `beforeinstallprompt`，只能通过 Safari 分享菜单添加；页面会显示一次性引导条 |
| iOS 缓存回收 | 未安装到主屏的站点长期不用可能被系统清理缓存；已安装到主屏的 PWA 相对稳定 |
| 安卓返回键 | 结果展开后按系统返回会直接退出 App（项目未使用 History API）；如需「返回表单」需单独改造 |
| 外部链接 | 知识库参考来源、引擎 GitHub 等外链会跳出 PWA，这是独立窗口的正常行为 |
| 统计脚本 | 离线时 `tongji.xiulian.lat` 请求失败，`console` 可能有网络错误，不影响功能 |
| 版本漂移 | 依赖人工同步 `?v=`、`CACHE_VERSION`、`PRECACHE`。已提供 `scripts/check-pwa-versions.js` 自动核对，**但必须在发布前主动运行**，脚本不会自己拦 push |
| 更新提示依赖 SW | 若 `sw.js` 被服务器或 CDN 缓存，浏览器发现不了新版本，提示条也不会出现。部署时必须确认 `sw.js` 返回 `no-cache` |
| 首次安装不提示 | 第一次注册 SW 时不会弹「有新版本」，这是刻意设计，避免新用户一进来就被刷新打断 |

---

## 十、后续可选增强

- 增加 `screenshots` 字段，让 Android 安装弹窗展示预览图；
- 需要上架时，用 TWA（Android）或 Capacitor（iOS）包装现有 PWA；打包前需补 512×512 **PNG** 图标（当前为 WebP，PWABuilder 不识别），并在站点根放 `/.well-known/assetlinks.json`；
- 若要支持「返回表单」，在结果渲染后 `history.pushState`，并监听 `popstate`；
- 需要更严格的发布卡口时，可把自检脚本挂到 git pre-push hook（`node scripts/check-pwa-versions.js || exit 1`）。
