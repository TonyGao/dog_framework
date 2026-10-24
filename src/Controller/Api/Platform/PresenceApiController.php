<?php

namespace App\Controller\Api\Platform;

use App\Controller\Api\ApiResponse;
use App\Service\Platform\PresenceService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

use Symfony\Component\HttpFoundation\Request;

/**
 * 用户在线状态 API
 */
#[Route('/api/presence')]
#[IsGranted('ROLE_USER')]
class PresenceApiController extends AbstractController
{
    private PresenceService $presenceService;

    public function __construct(PresenceService $presenceService)
    {
        $this->presenceService = $presenceService;
    }

    /**
     * 登记在线：Mercure SSE 连接建立时调用一次（非常驻心跳）。
     * Register online: called once when the Mercure SSE connection opens (no periodic heartbeat).
     */
    #[Route('/online', name: 'api_presence_mark_online', methods: ['POST'])]
    public function markOnline(Request $request): Response
    {
        $user = $this->getUser();
        if (!$user) {
            return ApiResponse::error('User not authenticated');
        }

        // 立即关闭并保存 Session，释放 Session 锁，提升后续请求并发能力
        if ($request->hasSession()) {
            $request->getSession()->save();
        }

        $this->presenceService->heartbeat($user->getUserIdentifier());

        return ApiResponse::success(json_encode([
            'status' => 'online',
            'timestamp' => time(),
        ]));
    }

    /**
     * 注销在线：页面关闭/离开时调用（navigator.sendBeacon）。
     * Unregister online: called on page close/leave (navigator.sendBeacon).
     */
    #[Route('/offline', name: 'api_presence_mark_offline', methods: ['POST'])]
    public function markOffline(Request $request): Response
    {
        $user = $this->getUser();
        if (!$user) {
            return ApiResponse::error('User not authenticated');
        }

        if ($request->hasSession()) {
            $request->getSession()->save();
        }

        $this->presenceService->markOffline($user->getUserIdentifier());

        return ApiResponse::success(json_encode([
            'status' => 'offline',
            'timestamp' => time(),
        ]));
    }

    /**
     * 批量检查用户在线状态
     */
    #[Route('/check', name: 'api_presence_check', methods: ['POST'])]
    public function check(Request $request): Response
    {
        $body = json_decode($request->getContent(), true);
        $userIds = $body['userIds'] ?? [];
        $results = [];
        foreach ($userIds as $userId) {
            $results[$userId] = $this->presenceService->isOnline($userId);
        }

        return ApiResponse::success(json_encode($results));
    }

    /**
     * 当前在线用户列表（供前端初始订阅时对齐状态）
     * Current online users, used by the client to seed its presence map on connect.
     */
    #[Route('/online', name: 'api_presence_online', methods: ['GET'])]
    public function online(Request $request): Response
    {
        // 释放 Session 锁，避免并发请求排队 / release the session lock
        if ($request->hasSession()) {
            $request->getSession()->save();
        }

        return ApiResponse::success(json_encode([
            'users' => $this->presenceService->getOnlineUserIds(),
            'timestamp' => time(),
        ]));
    }
}
