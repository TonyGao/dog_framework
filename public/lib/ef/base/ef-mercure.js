/**
 * ef-mercure.js
 * 企业框架通用 Mercure (SSE) 客户端库
 */
(function ($) {
  'use strict';

  const EF_MERCURE = {
    eventSource: null,
    topics: new Set(),
    listeners: {},
    connectTimer: null,
    presenceUsers: {},   // userId -> { online: bool, lastSeen: number }
    presenceTimer: null,
    config: {
      hubUrl: $('meta[name="mercure-hub-url"]').attr('content'),
      presenceTopic: '/presence',
    },

    /**
     * 初始化 Mercure 连接
     * @param {Object} options
     */
    init: function (options = {}) {
      // iframe 复用宿主标签页的 SSE 连接：浏览器的同源连接数有限（HTTP/1.1 约 6 个），
      // 多个 iframe 各占一条会把连接额度吃满，导致后续菜单/接口请求排队。
      // Iframes reuse the host tab's SSE connection: each iframe opening its own long-lived
      // EventSource can exhaust the browser's per-origin connection limit (6 on HTTP/1.1).
      if (window.top !== window.self) {
        return;
      }
      if (!this.config.hubUrl) {
        console.warn('Mercure Hub URL not found in meta tags.');
        return;
      }

      if (options.topics) {
        options.topics.forEach((t) => this.topics.add(t));
      }

      this.connect();
      this._bindAutoSync();
      this._observeDOM(); // 开启 DOM 监听，自动处理动态加载的内容
      this._initPresence(); // 订阅在线状态主题（Mercure SSE）
      this._bindVisibility(); // 后台标签页释放 SSE 连接额度 / free a connection when hidden
    },

    /**
     * 建立连接 (带防抖)
     */
    connect: function () {
      if (this.connectTimer) {
        clearTimeout(this.connectTimer);
      }

      this.connectTimer = setTimeout(() => {
        this._doConnect();
      }, 100); // 100ms 防抖，合并短时间内的多次订阅请求
    },

    /**
     * 实际执行连接逻辑
     */
    _doConnect: function () {
      if (this.eventSource) {
        this.eventSource.close();
        this.eventSource = null;
      }

      if (this.topics.size === 0) {
        return;
      }

      const url = new URL(this.config.hubUrl);
      this.topics.forEach((topic) => {
        url.searchParams.append('topic', topic);
      });

      console.log(
        `[Mercure] Connecting to Hub with ${this.topics.size} topics...`
      );
      this.eventSource = new EventSource(url, { withCredentials: true });

      this.eventSource.onopen = () => {
        // 连接建立/重连 → 重新登记在线 / (re)connected -> re-register online
        this._registerPresence();
        this._handleReconnection();
      };

      this.eventSource.onmessage = (event) => {
        this._handleReconnection(); // 只要收到任何消息，说明连接是通的
        try {
          const data = JSON.parse(event.data);
          this._handleMessage(data);
        } catch (e) {
          console.error('Failed to parse Mercure message:', e, event.data);
        }
      };

      this.eventSource.onerror = (err) => {
        // 浏览器会自动重连，只有彻底 CLOSED 才立即判定断线。
        // CONNECTING 是正常重连过程，若也判定断线会与 onopen 形成"探测→重连"抖动循环。
        // The browser retries automatically; only a fully CLOSED stream is a hard failure.
        // Treating CONNECTING as disconnected causes a probe/reconnect churn loop.
        if (this.eventSource && this.eventSource.readyState === EventSource.CLOSED) {
          this._handleDisconnection();
        }
      };
    },

    /**
     * 订阅新主题
     * @param {string|string[]} newTopics
     */
    subscribe: function (newTopics) {
      const topics = Array.isArray(newTopics) ? newTopics : [newTopics];
      let changed = false;
      topics.forEach((t) => {
        if (t && !this.topics.has(t)) {
          this.topics.add(t);
          changed = true;
        }
      });

      if (changed) {
        this.connect(); // 重新连接以订阅新主题
      }
    },

    /**
     * 开启 DOM 监听，检测动态添加的 data-ef-sync 元素
     */
    _observeDOM: function () {
      const self = this;
      const observer = new MutationObserver((mutations) => {
        let hasNewSync = false;
        let hasNewPresence = false;
        mutations.forEach((mutation) => {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === 1) {
              // Element
              const $node = $(node);
              if (
                $node.attr('data-ef-sync') ||
                $node.find('[data-ef-sync]').length > 0
              ) {
                hasNewSync = true;
              }
              if (
                $node.attr('data-ef-presence-user') ||
                $node.find('[data-ef-presence-user]').length > 0
              ) {
                hasNewPresence = true;
              }
            }
          });
        });

        if (hasNewSync) {
          self._bindAutoSync();
        }
        if (hasNewPresence) {
          if (!self.topics.has(self.config.presenceTopic)) { self._initPresence(); }
          self._applyPresenceDom();
        }
      });

      observer.observe(document.body, { childList: true, subtree: true });
    },

    /**
     * 监听特定事件
     * @param {string} type
     * @param {Function} callback
     */
    on: function (type, callback) {
      if (!this.listeners[type]) {
        this.listeners[type] = [];
      }
      this.listeners[type].push(callback);
    },

    /**
     * 内部消息处理
     */
    _handleMessage: function (data) {
      // 1. 触发通过 .on() 注册的监听器
      if (data.type && this.listeners[data.type]) {
        this.listeners[data.type].forEach((cb) => cb(data));
      }

      // 2. 处理自动同步 (Sync)
      if (data.type === 'sync') {
        this._performAutoSync(data);
      }

      // 3. 处理全局通知
      if (data.type === 'notification') {
        this._showNotification(data);
      }

      // 4. 处理在线状态 (Mercure 推送) / online presence pushed via Mercure
      if (data.type === 'presence' && data.user) {
        this._handlePresence(data);
      }
    },

    /**
     * 自动同步 DOM
     */
    _performAutoSync: function (data) {
      const syncKey = `${data.entity.toLowerCase()}:${data.id}`;
      $(`[data-ef-sync="${syncKey}"]`).each(function () {
        const $el = $(this);
        const refreshUrl = $el.data('ef-sync-url');

        if (refreshUrl) {
          // 如果指定了刷新 URL，则局部加载
          $el.load(refreshUrl);
        } else {
          // 否则触发一个自定义事件，让组件自己决定怎么刷新
          $el.trigger('ef:sync', [data]);
        }
      });
    },

    /**
     * 显示系统通知
     */
    _showNotification: function (data) {
      if (window.ui && window.ui.alert) {
        window.ui.alert.show({
          title: data.title,
          content: data.content,
          type: data.level || 'info',
          icon: data.icon,
        });
      }
    },

    /**
     * 绑定自动同步检测
     */
    _bindAutoSync: function () {
      const self = this;
      // 扫描页面上所有的同步声明，自动订阅主题
      $('[data-ef-sync]').each(function () {
        const syncValue = $(this).data('ef-sync');
        const [entity, id] = syncValue.split(':');
        if (entity && id) {
          self.subscribe(`/entity/${entity.toLowerCase()}/${id}`);
        }
      });
    },

    presenceSource: null,
    legacyHeartbeatTimer: null,
    watchdogTimer: null,
    reconnectProbeTimer: null,
    lastHeartbeatReceived: null,
    isDisconnected: false,

    /**
     * 内部处理：显示断线提醒并启动受控重连探测
     */
    _handleDisconnection: function () {
      if (this.isDisconnected) return;
      this.isDisconnected = true; // 立即锁定状态，防止重复触发

      console.error('[Presence] SERVER DISCONNECTED! Entering probe mode...');

      // 1. 立即关闭所有 EventSource，防止浏览器无限重试
      this.disconnect();
      if (this.presenceSource) {
        this.presenceSource.close();
        this.presenceSource = null;
      }

      // 2. 只在真正需要时显示提醒（不显示红色横幅，只用 console 记录）
      console.warn('[Presence] Connection lost. Will auto-reconnect...');

      // 3. 启动低频探测逻辑
      this._startReconnectionProbe();
    },

    /**
     * 内部处理：恢复连接
     */
    _handleReconnection: function () {
      this.lastHeartbeatReceived = Date.now();

      if (!this.isDisconnected) return;
      this.isDisconnected = false;

      console.log('[Presence] SERVER RECONNECTED! Restoring connections...');

      // 1. 清除提醒
      $('#ef-disconnection-notice').remove();

      // 2. 停止探测和旧的看门狗
      if (this.reconnectProbeTimer) {
        clearInterval(this.reconnectProbeTimer);
        this.reconnectProbeTimer = null;
      }
      if (this.watchdogTimer) {
        clearInterval(this.watchdogTimer);
        this.watchdogTimer = null;
      }

      // 3. 延迟重新初始化连接
      setTimeout(() => {
        this.connect();
        this.startHeartbeat();
      }, 1000);
    },

    /**
     * 启动低频重连探测
     */
    _startReconnectionProbe: function () {
      if (this.reconnectProbeTimer) clearInterval(this.reconnectProbeTimer);

      // 指数退避 + 抖动，避免睡眠唤醒后所有标签页同时探测/重连（重连风暴）。
      // Exponential backoff with jitter so tabs don't stampede after a wake-up.
      this._probeAttempts = 0;
      const schedule = () => {
        const base = Math.min(5000 * Math.pow(2, this._probeAttempts), 30000);
        const delay = base + Math.floor(Math.random() * 2000);
        this.reconnectProbeTimer = setTimeout(() => {
          this._probeAttempts++;
          if (navigator.onLine === false) {
            schedule();
            return;
          }
          console.debug('[Mercure] Probing server status...');
          $.ajax({
            url: '/',
            method: 'HEAD',
            cache: false,
            timeout: 3000,
            success: () => {
              this._handleReconnection();
            },
            error: () => {
              schedule();
            },
          });
        }, delay);
      };
      schedule();
    },

    /**
     * 断开所有连接
     */
    disconnect: function () {
      if (this.eventSource) {
        this.eventSource.close();
        this.eventSource = null;
      }
      if (this.connectTimer) {
        clearTimeout(this.connectTimer);
        this.connectTimer = null;
      }
    },

    /**
     * 后台标签页释放 SSE 连接 / release the SSE connection while the tab is hidden.
     *
     * 浏览器同源连接数有限（HTTP/1.1 约 6 条），多个标签页各保持一条 SSE 会占满额度，
     * 菜单/接口请求只能排队。隐藏 10 秒后断开，切回时自动重连。
     * Browsers allow ~6 connections per origin on HTTP/1.1; several tabs holding SSE leave
     * no room for normal requests. Disconnect 10s after hiding, reconnect when visible.
     */
    _bindVisibility: function () {
      if (this._visibilityBound) { return; }
      this._visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          if (this._hideTimer) { clearTimeout(this._hideTimer); }
          this._hideTimer = setTimeout(() => {
            this._hideTimer = null;
            this.disconnect();
          }, 10000);
          return;
        }
        if (this._hideTimer) { clearTimeout(this._hideTimer); this._hideTimer = null; }
        this.connect();
      });
    },

    /**
     * 开启在线状态（连接式，无周期性心跳）/ enable connect-based presence (no periodic heartbeat).
     *
     * 在线 = 浏览器持有 Mercure SSE 连接：
     *   - 连接建立 / 页面可见时登记在线（一次性 POST /api/presence/online）；
     *   - 页面关闭 / 离开时注销（navigator.sendBeacon /api/presence/offline）。
     */
    startHeartbeat: function () {
      // iframe 内不单独登记在线，由宿主标签页负责 / no separate presence from iframes
      if (window.top !== window.self) {
        return;
      }
      // 清理旧的定时器 / 连接
      if (this.presenceSource) {
        this.presenceSource.close();
        this.presenceSource = null;
      }
      if (this.legacyHeartbeatTimer) {
        clearInterval(this.legacyHeartbeatTimer);
        this.legacyHeartbeatTimer = null;
      }
      if (this.watchdogTimer) {
        clearInterval(this.watchdogTimer);
        this.watchdogTimer = null;
      }

      this.lastHeartbeatReceived = Date.now();
      this._bindPresenceLifecycle();
      this._registerPresence();
      this._startWatchdog();
    },

    /**
     * 看门狗：仅依据 Mercure SSE 连接状态判断是否断线（不再依赖周期性心跳信号）
     * Watchdog: rely solely on the Mercure SSE readyState (no periodic heartbeat signal anymore).
     */
    _startWatchdog: function () {
      if (this.watchdogTimer) clearInterval(this.watchdogTimer);

      console.log('[Presence] Watchdog started.');

      // 前 30 秒不检查，给连接建立时间；后台标签页不做判断（浏览器会节流定时器，
      // 容易造成误判→断开→重连的抖动）。连续两次异常才判定断线。
      // Skip the first 30s (connection setup) and background tabs (throttled timers
      // cause false positives). Require two consecutive failures before disconnecting.
      const watchdogStartTime = Date.now();
      let failures = 0;

      this.watchdogTimer = setInterval(() => {
        if (this.isDisconnected) return;
        if (Date.now() - watchdogStartTime < 30000) return;
        if (document.visibilityState === 'hidden') {
          failures = 0;
          return;
        }
        // 没有订阅主题时不建立 SSE，也不判定断线 / no SSE without topics
        if (this.topics.size === 0) {
          failures = 0;
          return;
        }

        const sse = this.eventSource;
        if (sse && sse.readyState === EventSource.OPEN) {
          failures = 0;
          return;
        }

        failures++;
        if (failures >= 2) {
          console.warn('[Mercure] SSE connection is not OPEN. Triggering disconnection...');
          this._handleDisconnection();
        }
      }, 5000);
    },

    /**
     * 绑定连接式在线状态的页面生命周期 / bind the page lifecycle for connect-based presence.
     */
    _bindPresenceLifecycle: function () {
      if (this._presenceLifecycleBound) return;
      this._presenceLifecycleBound = true;

      // 仅用 pagehide（覆盖关闭/跳转/进 bfcache），避免 beforeunload 重复上报
      // Use pagehide only (close/navigation/bfcache) so the offline beacon isn't sent twice.
      const unregister = () => this._unregisterPresence();
      window.addEventListener('pagehide', unregister);

      // 睡眠唤醒 / 网络恢复后立即自愈，而不是等看门狗（最多 30s+）慢慢发现。
      // Heal immediately after wake / network recovery instead of waiting for the watchdog.
      const heal = () => {
        this._registerPresence();
        if (this.isDisconnected) {
          this._probeNow();
          return;
        }
        const sse = this.eventSource;
        if (!sse || (sse.readyState !== EventSource.OPEN && sse.readyState !== EventSource.CONNECTING)) {
          this.connect();
        }
      };

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') heal();
      });
      window.addEventListener('online', heal);
      window.addEventListener('pageshow', heal);
      // 不再监听 window focus：切换窗口/DevTools 会频繁触发，造成看起来像轮询的重复登记
      // No window focus listener: switching windows/devtools fires it often and looks like polling.
    },

    /**
     * 立即探测一次（用于唤醒/恢复网络）/ run one probe immediately (wake/network recovery).
     */
    _probeNow: function () {
      if (this.reconnectProbeTimer) {
        clearInterval(this.reconnectProbeTimer);
        clearTimeout(this.reconnectProbeTimer);
        this.reconnectProbeTimer = null;
      }
      this._probeAttempts = 0;
      $.ajax({
        url: '/',
        method: 'HEAD',
        cache: false,
        timeout: 3000,
        success: () => this._handleReconnection(),
        error: () => this._startReconnectionProbe(),
      });
    },

    /**
     * 登记在线（一次性，非常驻心跳）。同一标签页内的多个文档（含 iframe）只登记一次。
     * Register online (one-shot, no periodic heartbeat); deduplicated across documents in the same tab.
     */
    _registerPresence: function () {
      const now = Date.now();
      // 同一文档内去重 / dedupe within the document
      if (this._lastPresenceRegister && now - this._lastPresenceRegister < 10000) {
        return;
      }
      this._lastPresenceRegister = now;

      // 跨文档去重（同标签页的 iframe 共享 sessionStorage）/ dedupe across documents sharing the tab
      try {
        const last = parseInt(sessionStorage.getItem('ef_presence_registered') || '0', 10);
        if (last && now - last < 30000) {
          return;
        }
        sessionStorage.setItem('ef_presence_registered', String(now));
      } catch (e) {
        /* ignore */
      }

      const url = '/api/presence/online';
      if (window.ef && window.ef.ajax) {
        window.ef.ajax.post(url, {}, { quiet: true });
      } else {
        $.ajax({ url: url, method: 'POST' });
      }
    },

    /**
     * 注销在线（页面关闭/离开）/ unregister online (page close/leave).
     */
    _unregisterPresence: function () {
      // 注销后清掉登记去重标记，让下一个页面能立即重新登记在线（否则跳转后会被 30s 去重挡住）
      // Clear the dedupe mark so the next page can register online immediately after navigation.
      try { sessionStorage.removeItem('ef_presence_registered'); } catch (e) { /* ignore */ }
      const url = '/api/presence/offline';
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(url);
        } else {
          $.ajax({ url, method: 'POST', async: false });
        }
      } catch (e) {
        /* ignore */
      }
    },

    // ===== 在线状态（Mercure SSE 推送，不占 PHP 线程）/ presence via Mercure =====

    /**
     * 订阅在线状态主题并做一次快照对齐 / subscribe to the presence topic and seed from a snapshot.
     */
    _initPresence: function () {
      // 只有页面上确实有在线状态元素时才订阅 /presence，避免每个页面都占用一条 SSE。
      // Only subscribe to /presence when the page actually renders presence markers, so plain
      // pages don't consume one of the browser's few connections per origin.
      if ($('[data-ef-presence-user]').length === 0) {
        return;
      }
      this.subscribe(this.config.presenceTopic);
      this._refreshPresenceSnapshot();
    },

    /**
     * 从服务端拉取当前在线用户，作为初始状态（同标签页内多文档共享，避免重复请求）
     * Seed the local map from the server; shared across documents in the same tab to avoid duplicate requests.
     */
    _refreshPresenceSnapshot: function () {
      try {
        const cached = sessionStorage.getItem('ef_presence_snapshot');
        const ts = parseInt(sessionStorage.getItem('ef_presence_snapshot_ts') || '0', 10);
        if (cached && Date.now() - ts < 15000) {
          this._applyPresenceSnapshot(JSON.parse(cached));
          return;
        }
      } catch (e) {
        /* ignore */
      }

      // 加超时：服务繁忙时不让快照请求长期挂起（挂起会占用浏览器同源连接）
      // Timeout so a busy server can't leave the snapshot request pending and block other requests.
      $.ajax({ url: '/api/presence/online', method: 'GET', timeout: 6000 }).done((res) => {
        const users = (res && res.data && res.data.users) || [];
        try {
          sessionStorage.setItem('ef_presence_snapshot', JSON.stringify(users));
          sessionStorage.setItem('ef_presence_snapshot_ts', String(Date.now()));
        } catch (e) {
          /* ignore */
        }
        this._applyPresenceSnapshot(users);
      }).fail(() => {
        // 超时/失败时保留 SSE 推送与已有状态 / keep SSE updates and the existing map
      });
    },

    _applyPresenceSnapshot: function (users) {
      const now = Date.now();
      Object.keys(this.presenceUsers).forEach((id) => { this.presenceUsers[id].online = false; });
      users.forEach((id) => { this.presenceUsers[String(id)] = { online: true, lastSeen: now }; });
      this._applyPresenceDom();
      $(document).trigger('ef:presence-snapshot', [users]);
    },

    /**
     * 收到在线状态推送 / handle a presence update pushed over Mercure.
     */
    _handlePresence: function (data) {
      const id = String(data.user);
      const online = data.status === 'online';
      this.presenceUsers[id] = { online: online, lastSeen: Date.now() };
      this._applyPresenceDom();
      $(document).trigger('ef:presence', [id, online]);
    },

    /**
     * 查询某用户是否在线 / whether a user is currently online.
     */
    isUserOnline: function (userId) {
      const u = this.presenceUsers[String(userId)];
      return !!(u && u.online);
    },

    /**
     * 把在线状态反映到 DOM：元素带 data-ef-presence-user="<userId>"，
     * 在线加 class="is-online"，离线加 class="is-offline"（并写 data-presence）。
     */
    _applyPresenceDom: function () {
      const self = this;
      $('[data-ef-presence-user]').each(function () {
        const id = String($(this).attr('data-ef-presence-user'));
        const online = self.isUserOnline(id);
        $(this)
          .toggleClass('is-online', online)
          .toggleClass('is-offline', !online)
          .attr('data-presence', online ? 'online' : 'offline');
      });
    },
  };

  // 暴露给全局 EF 命名空间
  window.EF = window.EF || {};
  window.EF.Mercure = EF_MERCURE;
})(jQuery);
