<?php

namespace App\Controller\Api\Calendar;

use App\Controller\Api\ApiResponse;
use App\Entity\System\SystemCalendarEvent;
use App\Repository\System\SystemCalendarEventRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 系统日历事件（供日期选择器标注法定假日 / 自定义事件）
 * System calendar events, used by date pickers to mark holidays / events.
 */
#[Route('/api/calendar')]
#[IsGranted('ROLE_USER')]
class CalendarEventApiController extends AbstractController
{
    public function __construct(
        private readonly SystemCalendarEventRepository $repo,
    ) {
    }

    /**
     * 指定年月的事件列表 / events of a given month.
     */
    #[Route('/events', name: 'api_calendar_events', methods: ['GET'])]
    public function events(Request $request): ApiResponse
    {
        $year  = max(2000, min(2100, $request->query->getInt('year', (int) date('Y'))));
        $month = max(1, min(12, $request->query->getInt('month', (int) date('m'))));

        $events = $this->repo->findForMonth($year, $month);

        $out = array_map(function (SystemCalendarEvent $event) use ($year): array {
            $date = $event->getDate();
            // 每年重复：把日期解析到请求年份 / annual rules resolve to the requested year
            if ($event->isRecurring() && $date !== null) {
                $rule = $event->getRecurringRule();
                if (isset($rule['type']) && $rule['type'] === 'annual') {
                    $resolved = \DateTimeImmutable::createFromFormat(
                        'Y-m-d',
                        sprintf(
                            '%04d-%02d-%02d',
                            $year,
                            (int) ($rule['month'] ?? $date->format('m')),
                            (int) ($rule['day'] ?? $date->format('d'))
                        )
                    );
                    if ($resolved !== false) {
                        $date = $resolved;
                    }
                }
            }

            return [
                'id'    => (string) $event->getId(),
                'title' => $event->getTitle(),
                'type'  => $event->getType(),
                'date'  => $date?->format('Y-m-d'),
                'note'  => $event->getNote(),
                'color' => $event->getColor(),
            ];
        }, $events);

        return ApiResponse::success(json_encode($out));
    }
}
