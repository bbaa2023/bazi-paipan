#!/usr/bin/env node
/* ================= PWA 版本一致性自检 =================
 *
 * 用途：发布前拦一道，避免「文件改了但 ?v= 没改」或「sw.js 清单没同步」。
 * 用法：node scripts/check-pwa-versions.js
 * 退出码：0 = 全部通过；1 = 发现问题，不要发布。
 *
 * 检查项：
 *   1. 所有 HTML 引用的本地 CSS/JS 都带 ?v=；
 *   2. 这些 URL 必须出现在 sw.js 的 PRECACHE 中（否则离线不可用）；
 *   3. 同一资源在不同页面中的 ?v= 必须一致（tools.html 曾 pin 旧版本）；
 *   4. PRECACHE 与 manifest 图标指向的文件必须真实存在；
 *   5. CACHE_VERSION 格式必须是 YYYYMMDD+字母。
 *
 * 维护：新增页面时无需改本脚本（自动扫描 *.html）。
 * ====================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const problems = [];
const warnings = [];

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

function walkHtml(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (name === 'node_modules' || name.startsWith('.')) continue;
      walkHtml(full, out);
    } else if (name.endsWith('.html')) {
      out.push(path.relative(ROOT, full).split(path.sep).join('/'));
    }
  }
  return out;
}

// ---------- 1. 解析 sw.js ----------
const swText = read('sw.js');
const versionMatch = /CACHE_VERSION\s*=\s*'([^']+)'/.exec(swText);
if (!versionMatch) problems.push('sw.js 中找不到 CACHE_VERSION');
else if (!/^\d{8}[a-z]$/.test(versionMatch[1])) {
  problems.push('CACHE_VERSION 格式应为 YYYYMMDDx，当前为 ' + versionMatch[1]);
}
const cacheVersion = versionMatch ? versionMatch[1] : '(未知)';

const precacheBlock = /var PRECACHE\s*=\s*\[([\s\S]*?)\];/.exec(swText);
if (!precacheBlock) {
  problems.push('sw.js 中找不到 PRECACHE 数组');
}
const precacheSet = new Set();
if (precacheBlock) {
  const re = /'([^']+)'/g;
  let m;
  while ((m = re.exec(precacheBlock[1])) !== null) precacheSet.add(m[1]);
}

// ---------- 2. 扫描所有 HTML 的本地资源引用 ----------
const htmlFiles = walkHtml(ROOT, []);
const refMap = new Map(); // url(不含 query) -> Map(version -> [页面])

for (const page of htmlFiles) {
  const html = read(page);
  const re = /(?:src|href)="([^"]+)"/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    let url = m[1].trim();
    if (!url || /^(https?:)?\/\//.test(url) || url.startsWith('data:')) continue;
    if (url.startsWith('#')) continue;

    // 归一化为站点绝对路径
    let abs = url.replace(/^\.\//, '');
    if (!abs.startsWith('/')) {
      const pageDir = path.posix.dirname('/' + page);
      abs = path.posix.normalize(pageDir + '/' + abs);
    }

    const [pathname, query] = abs.split('?');
    const ver = query ? (/(?:^|&)v=([^&]+)/.exec(query) || [])[1] || null : null;
    const isAsset = /\.(css|js)$/i.test(pathname);

    if (isAsset && !ver) {
      problems.push(page + ' 引用了 ' + pathname + ' 但没有 ?v= 版本号');
    }

    if (!refMap.has(pathname)) refMap.set(pathname, new Map());
    const versions = refMap.get(pathname);
    const key = ver || '(无)';
    if (!versions.has(key)) versions.set(key, []);
    versions.get(key).push(page);

    // 带版本号的资源必须在 PRECACHE 中
    const full = abs;
    if (isAsset && !precacheSet.has(full)) {
      problems.push(page + ' 引用的 ' + full + ' 不在 sw.js PRECACHE 中（离线将不可用）');
    }
  }
}

// ---------- 3. 同资源跨页面版本一致性 ----------
for (const [pathname, versions] of refMap) {
  if (versions.size > 1) {
    const detail = [...versions.entries()]
      .map(([v, pages]) => v + ' ← ' + pages.join(', '))
      .join(' | ');
    problems.push(pathname + ' 在不同页面使用了不同版本：' + detail);
  }
}

// ---------- 4. 文件存在性 ----------
for (const url of precacheSet) {
  const pathname = url.split('?')[0];
  const diskPath = path.join(ROOT, pathname.replace(/^\//, ''));
  if (!fs.existsSync(diskPath)) {
    problems.push('PRECACHE 中的 ' + url + ' 在磁盘上不存在');
  }
}

const manifestText = read('manifest.webmanifest');
let manifest;
try {
  manifest = JSON.parse(manifestText);
} catch (e) {
  problems.push('manifest.webmanifest 不是合法 JSON：' + e.message);
}
if (manifest) {
  for (const icon of manifest.icons || []) {
    const p = path.join(ROOT, (icon.src || '').replace(/^\.\//, ''));
    if (!fs.existsSync(p)) problems.push('manifest 图标不存在：' + icon.src);
    if (!precacheSet.has('/' + String(icon.src).replace(/^\.\//, ''))) {
      warnings.push('manifest 图标未加入 PRECACHE（离线时图标不显示）：' + icon.src);
    }
  }
  if (!manifest.start_url) problems.push('manifest 缺少 start_url');
  if (!manifest.icons || !manifest.icons.some((i) => /192/.test(i.sizes))) {
    problems.push('manifest 缺少 192x192 图标（Chrome 安装条件）');
  }
  if (!manifest.icons || !manifest.icons.some((i) => /512/.test(i.sizes))) {
    problems.push('manifest 缺少 512x512 图标（Chrome 安装条件）');
  }
}

// ---------- 5. 输出 ----------
console.log('PWA 版本自检  ·  CACHE_VERSION = ' + cacheVersion);
console.log('扫描页面 ' + htmlFiles.length + ' 个，PRECACHE 条目 ' + precacheSet.size + ' 条\n');

if (warnings.length) {
  console.log('提示：');
  warnings.forEach((w) => console.log('  · ' + w));
  console.log('');
}

if (problems.length) {
  console.log('发现 ' + problems.length + ' 个问题，不要发布：');
  problems.forEach((p) => console.log('  ✗ ' + p));
  process.exit(1);
}

console.log('全部通过：资源版本号、sw.js 清单、图标与文件存在性一致。');
console.log('提醒：部署后 sw.js 与 manifest.webmanifest 必须 no-cache（见 docs/PWA_PLAN.md 第六节）。');
process.exit(0);