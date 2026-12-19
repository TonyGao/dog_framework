<?php

namespace App\Controller\Admin\Option;

use App\Service\System\LocaleCatalog;
use App\Controller\BaseController;
use App\Service\Organization\Option\OptionConfig;
use App\Service\Organization\Option\OptionSetService;
use App\Service\Organization\Option\OptionValueType;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 选项与枚举管理页 / Option & enum management page.
 */
#[IsGranted('ROLE_ADMIN')]
class OptionSetController extends BaseController
{
    #[Route('/admin/system/option', name: 'admin_option_index')]
    public function index(OptionSetService $service, OptionConfig $config, LocaleCatalog $localeCatalog): Response
    {
        $sets = $service->listSets();

        // 按命名空间分组 / group by namespace
        $groups = [];
        foreach ($sets as $set) {
            $groups[$set['namespace']][] = $set;
        }

        $defaultLocale = $config->defaultLocale();
        $locales = array_values(array_filter(
            $localeCatalog->getSupportedLocales(),
            static fn ($l) => $l !== $defaultLocale
        ));

        return $this->render('admin/system/option/index.html.twig', [
            'sets' => $sets,
            'groups' => $groups,
            'valueTypes' => OptionValueType::all(),
            'defaultLocale' => $defaultLocale,
            'locales' => $locales,
        ]);
    }
}
