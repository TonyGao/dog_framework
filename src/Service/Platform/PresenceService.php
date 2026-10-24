<?php

namespace App\Service\Platform;

use Psr\Cache\CacheItemPoolInterface;

/**
 * 用户在线状态追踪服务 / User online-presence service.
 *
 * 在线状态存于缓存（心跳续期，超时视为离线），并在状态变化时通过 Mercure 主题
 * `/presence` 实时推送，前端用 SSE（Mercure，由 Go 承载）订阅，不再依赖 PHP 长连接。
 * Presence is cached (heartbeat renews a TTL); changes are pushed in real time over the public
 * Mercure topic `/presence`, so the browser subscribes via the Mercure hub (Go) instead of a PHP stream.
 */
class PresenceService
{
    private const CACHE_PREFIX = 'presence_user_';
    private const INDEX_KEY = 'presence_index';
    // 连接式在线：不再周期性续期，TTL 仅作为异常（标签页崩溃未注销）的兜底。
    // Connect-based presence: no periodic renewal; the TTL is only a safety net for crashed tabs.
    private const ONLINE_TIMEOUT = 7200; // 2 小时 / 2 hours

    /** @var array<string, int> userId => lastSeen (for fast listing) */
    private static array $indexCache = [];

    public function __construct(
        private readonly CacheItemPoolInterface $cache,
        private readonly ?MercureService $mercure = null,
    ) {
    }

    /**
     * 更新用户在线状态（心跳），并推送在线事件 / update presence and publish an online event.
     */
    public function heartbeat(string $userId): void
    {
        $item = $this->cache->getItem(self::CACHE_PREFIX . $userId);
        $wasOnline = $item->isHit();

        $now = time();
        $item->set($now);
        $item->expiresAfter(self::ONLINE_TIMEOUT);
        $this->cache->save($item);

        $this->indexSet($userId, $now);

        // 每次心跳都广播一次在线（订阅端据此刷新 lastSeen）/ broadcast online on every heartbeat
        $this->publishPresence($userId, 'online', $now, $wasOnline ? 'ping' : 'online');
    }

    /**
     * 判断用户是否在线 / whether the user is online.
     */
    public function isOnline(string $userId): bool
    {
        return $this->cache->hasItem(self::CACHE_PREFIX . $userId);
    }

    /**
     * 获取用户最后活跃时间 / last-seen timestamp.
     */
    public function getLastSeen(string $userId): ?int
    {
        $item = $this->cache->getItem(self::CACHE_PREFIX . $userId);
        if (!$item->isHit()) {
            return null;
        }

        return (int) $item->get();
    }

    /**
     * 手动标记用户离线，并推送离线事件 / mark offline and publish an offline event.
     */
    public function markOffline(string $userId): void
    {
        $wasOnline = $this->isOnline($userId);
        $this->cache->deleteItem(self::CACHE_PREFIX . $userId);
        $this->indexRemove($userId);

        if ($wasOnline) {
            $this->publishPresence($userId, 'offline', time(), 'offline');
        }
    }

    /**
     * 当前在线用户 id 列表 / list of currently-online user ids.
     *
     * @return string[]
     */
    public function getOnlineUserIds(): array
    {
        $index = $this->indexLoad();
        $online = [];
        $changed = false;
        foreach ($index as $userId => $lastSeen) {
            if ($this->isOnline($userId)) {
                $online[] = (string) $userId;
            } else {
                unset($index[$userId]);
                $changed = true;
            }
        }
        if ($changed) {
            $this->indexSave($index);
        }

        return $online;
    }

    private function publishPresence(string $userId, string $status, int $ts, string $kind): void
    {
        if ($this->mercure === null) {
            return;
        }
        try {
            $this->mercure->publish('/presence', [
                'type' => 'presence',
                'user' => $userId,
                'status' => $status,   // online | offline
                'kind' => $kind,       // online | ping | offline
                'timestamp' => $ts,
            ], false); // 公开主题，客户端无需 JWT 即可订阅 / public topic, no subscriber JWT needed
        } catch (\Throwable) {
            // 推送失败不影响心跳 / a failed push must not break the heartbeat
        }
    }

    /** @return array<string, int> */
    private function indexLoad(): array
    {
        $item = $this->cache->getItem(self::INDEX_KEY);
        if (!$item->isHit()) {
            return [];
        }
        $data = $item->get();

        return is_array($data) ? $data : [];
    }

    private function indexSave(array $index): void
    {
        $item = $this->cache->getItem(self::INDEX_KEY);
        $item->set($index);
        $item->expiresAfter(self::ONLINE_TIMEOUT * 10);
        $this->cache->save($item);
    }

    private function indexSet(string $userId, int $ts): void
    {
        $index = $this->indexLoad();
        $index[$userId] = $ts;
        $this->indexSave($index);
    }

    private function indexRemove(string $userId): void
    {
        $index = $this->indexLoad();
        if (isset($index[$userId])) {
            unset($index[$userId]);
            $this->indexSave($index);
        }
    }
}
