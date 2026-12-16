/* ===== PWA：乾元排盘 =====
 * 1. 注册 Service Worker（静默更新，下次启动生效）
 * 2. 检测到新版本时底部提示「立即更新」（点击后 SKIP_WAITING + 刷新一次）
 * 3. 同步 theme-color 与暗色主题
 * 4. Android / 桌面 Chrome 安装入口
 * 5. iOS「添加到主屏幕」引导
 *
 * 本文件不读写任何出生信息，只使用 localStorage 记录 iOS 引导是否已关闭。
 */
(function () {
  'use strict';

  var THEME_DARK = '#0a1628';
  var THEME_LIGHT = '#f3f0e8';
  var IOS_HINT_KEY = 'qianyuan-ios-hint-dismissed';
  var deferredPrompt = null;

  function isStandalone() {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    return window.navigator.standalone === true;
  }

  function isIOS() {
    var ua = window.navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    // iPadOS 13+ 默认使用桌面 UA
    return window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  }

  function syncThemeColor() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    var dark = document.documentElement.classList.contains('dark');
    meta.setAttribute('content', dark ? THEME_DARK : THEME_LIGHT);
  }

  function observeTheme() {
    syncThemeColor();
    if (typeof MutationObserver === 'undefined') return;
    new MutationObserver(syncThemeColor).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });
  }

  /* ---------- 新版本提示 ----------
   * Service Worker 采用「静默更新」：新版本装好后进入 waiting，等下次冷启动接管。
   * 这带来一个运维问题——部署后用户（以及维护者自己）会长时间停在旧版本。
   * 这里补一个轻提示：检测到 waiting/installed 时提示「立即更新」，
   * 点击后向 SW 发 SKIP_WAITING，controllerchange 时刷新一次。
   * 首次安装（页面原本没有 controller）不弹提示、也不刷新。
   */
  var hadController = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  var refreshing = false;

  function reloadOnce() {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  }

  function showUpdateBar(worker) {
    if (document.querySelector('.pwa-update-bar')) return;
    var bar = document.createElement('div');
    bar.className = 'pwa-update-bar';
    bar.setAttribute('role', 'status');
    bar.innerHTML =
      '<span class="pwa-update-text">乾元排盘有新版本</span>' +
      '<button type="button" class="pwa-update-apply">立即更新</button>' +
      '<button type="button" class="pwa-update-later" aria-label="稍后更新">×</button>';

    bar.querySelector('.pwa-update-apply').addEventListener('click', function () {
      var btn = bar.querySelector('.pwa-update-apply');
      btn.textContent = '更新中…';
      btn.disabled = true;
      if (worker && worker.postMessage) worker.postMessage({ type: 'SKIP_WAITING' });
      else window.location.reload();
    });

    bar.querySelector('.pwa-update-later').addEventListener('click', function () {
      if (bar.parentNode) bar.parentNode.removeChild(bar);
    });

    document.body.appendChild(bar);
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      // 只有「页面加载时已有 controller」才说明是版本更新，首次安装不刷新
      if (hadController) reloadOnce();
    });

    navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(function (reg) {
      // 上次提示过但没点更新就关了页面，这里补提示
      if (reg.waiting && navigator.serviceWorker.controller) showUpdateBar(reg.waiting);

      reg.addEventListener('updatefound', function () {
        var worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', function () {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBar(worker);
          }
        });
      });
    }).catch(function (err) {
      console.warn('[pwa] Service Worker 注册失败', err);
    });
  }

  function removeInstallButton() {
    var btn = document.querySelector('.pwa-install-btn');
    if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
    document.body.classList.remove('pwa-installable');
    deferredPrompt = null;
  }

  function mountInstallButton() {
    if (isStandalone()) return;
    var host = document.querySelector('.topbar-tools') || document.querySelector('.guide-topbar nav');
    if (!host || host.querySelector('.pwa-install-btn')) return;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pwa-install-btn';
    btn.setAttribute('aria-label', '安装乾元排盘到主屏幕');
    btn.innerHTML = '<span aria-hidden="true">⤓</span><span class="pwa-install-text">安装</span>';
    btn.addEventListener('click', function () {
      if (!deferredPrompt) return;
      var prompt = deferredPrompt;
      deferredPrompt = null;
      prompt.prompt();
      if (prompt.userChoice && prompt.userChoice.then) {
        prompt.userChoice.then(function (choice) {
          if (choice && choice.outcome === 'accepted') removeInstallButton();
        }, function () {});
      }
    });

    host.appendChild(btn);
    document.body.classList.add('pwa-installable');
  }

  function showIosHint() {
    if (!isIOS() || isStandalone()) return;
    try {
      if (localStorage.getItem(IOS_HINT_KEY) === '1') return;
    } catch (e) {}

    var hint = document.createElement('div');
    hint.className = 'pwa-ios-hint';
    hint.setAttribute('role', 'dialog');
    hint.setAttribute('aria-label', '安装到主屏幕');
    hint.innerHTML =
      '<div><b>安装「乾元排盘」到主屏幕</b>' +
      '<span>点 Safari 底部「分享」，选择「添加到主屏幕」</span></div>' +
      '<button type="button" class="pwa-ios-hint-close" aria-label="关闭">×</button>';

    hint.querySelector('.pwa-ios-hint-close').addEventListener('click', function () {
      try { localStorage.setItem(IOS_HINT_KEY, '1'); } catch (e) {}
      if (hint.parentNode) hint.parentNode.removeChild(hint);
    });

    document.body.appendChild(hint);
  }

  // 1. 主题色（独立窗口状态栏跟随暗/亮主题）
  observeTheme();

  // 2. Service Worker
  registerServiceWorker();

  // 3. 安装入口
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    mountInstallButton();
  });

  window.addEventListener('appinstalled', function () {
    removeInstallButton();
  });

  // 4. iOS 引导（延迟出现，避免影响首屏）
  setTimeout(showIosHint, 1500);
})();
