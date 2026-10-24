<?php

namespace App\Service\App\Build\Steps;

use App\Entity\Platform\View;
use App\Lib\Str;
use App\Service\App\AppService;
use App\Service\App\Build\BuildStepInterface;
use App\Service\Platform\View\ViewPathResolver;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 页面步骤 / Page step.
 *
 * 把 BuildPlan 的 page 节点落地为一个 page 形态视图，并把静态页面壳写入设计文件。
 * Materializes a page-type view and writes the static shell to the design file.
 */
final class PageStep implements BuildStepInterface
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ViewPathResolver $pathResolver,
        private readonly AppService $appService,
    ) {}

    public function type(): string
    {
        return 'page';
    }

    public function apply(array $node, array $context, ?callable $progress = null): array
    {
        $name = (string) ($node['key'] ?? '') !== '' ? (string) $node['key'] : 'page_'.substr(sha1((string) microtime(true)), 0, 8);

        $view = $this->em->getRepository(View::class)->findOneBy(['name' => $name]);
        if ($view === null) {
            $view = new View();
            $view->setName($name)
                ->setLabel((string) ($node['name'] ?? $name))
                ->setType('view')
                ->setBuiltIn(false)
                ->setCurrentVersion('1_0')
                ->setSectionConfig(['render_mode' => 'page'])
                ->setPath('apps/'.Str::tableize($name));
            $this->em->persist($view);
            $this->em->flush();
        }

        $html = (string) ($node['html'] ?? '');
        if ($html !== '') {
            $designFile = $this->pathResolver->designFile($view, '1_0');
            if ($designFile !== null) {
                $dir = \dirname($designFile);
                if (!is_dir($dir)) {
                    mkdir($dir, 0755, true);
                }
                file_put_contents(
                    $designFile,
                    '<section class="section"><div class="section-content">'.$html.'</div></section>'
                );
            }
        }

        $appId = $context['appId'] ?? null;
        if ($appId) {
            $this->appService->attach((string) $appId, 'view', (string) $view->getId(), 'detail');
        }

        return ['assetType' => 'view', 'assetId' => (string) $view->getId()];
    }
}
