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
        // 浏览器会自动重连
        if (
          this.eventSource.readyState === EventSource.CLOSED ||
          this.eventSource.readyState === EventSource.CONNECTING
        ) {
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

      this.reconnectProbeTimer = setInterval(() => {
        console.debug('[Mercure] Probing server status...');
        // 发送一个极轻量级的 HEAD 请求探测服务器
        $.ajax({
          url: '/',
          method: 'HEAD',
          cache: false, // 禁用缓存，确保真实探测服务器
          timeout: 2000,
          success: () => {
            this._handleReconnection();
          },
          error: () => {
            // 依然失败
          },
        });
      }, 5000); // 缩短探测间隔至 5 秒，让恢复感知更灵敏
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
     * 开启在线状态（连接式，无周期性心跳）/ enable connect-based presence (no periodic heartbeat).
     *
     * 在线 = 浏览器持有 Mercure SSE 连接：
     *   - 连接建立 / 页面可见时登记在线（一次性 POST /api/presence/online）；
     *   - 页面关闭 / 离开时注销（navigator.sendBeacon /api/presence/offline）。
     */
    startHeartbeat: function () {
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

      // 前 10 秒不检查，给连接建立时间 / skip checks for the first 10s
      const watchdogStartTime = Date.now();

      this.watchdogTimer = setInterval(() => {
        if (this.isDisconnected) return;
        if (Date.now() - watchdogStartTime < 10000) return;

        const sse = this.eventSource;
        if (sse && sse.readyState !== EventSource.OPEN) {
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

      const unregister = () => this._unregisterPresence();
      window.addEventListener('pagehide', unregister);
      window.addEventListener('beforeunload', unregister);

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          this._registerPresence();
        }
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
      const url = '/api/presence/offline';
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(url);
        } else {
          $.ajax({ url: url, method: 'POST', async: false });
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

      $.get('/api/presence/online').done((res) => {
        const users = (res && res.data && res.data.users) || [];
        try {
          sessionStorage.setItem('ef_presence_snapshot', JSON.stringify(users));
          sessionStorage.setItem('ef_presence_snapshot_ts', String(Date.now()));
        } catch (e) {
          /* ignore */
        }
        this._applyPresenceSnapshot(users);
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
