<?php

namespace App\Service\AI\Tool;

use App\Service\Organization\Option\OptionSetService;
use Symfony\AI\Agent\Toolbox\Attribute\AsTool;

/**
 * 选项/枚举 AI 工具 / Option (dictionary) AI tools.
 *
 * 供 AI 在应用构建等上下文中列出/创建选项集，实现"加一个『紧急程度』下拉"时自动建集并绑定。
 * Lets the AI list/create option sets so phrasing like "add an urgency dropdown" auto-creates a set.
 */
#[AsTool(name: 'option_list', description: '列出可用的选项集（字典）。参数 namespace=可选命名空间(sys/org/app/form)，q=可选关键字', method: 'listSets')]
#[AsTool(name: 'option_create', description: '创建一个选项集并发布。参数 code=编码(如 app.<appId>.urgency)、name=名称、items=选项数组[{value,label,labelEn}]、namespace=命名空间、cascade=是否级联', method: 'createSet')]
class OptionToolProvider
{
    public function __construct(private readonly OptionSetService $service)
    {
    }

    public function listSets(?string $namespace = null, ?string $q = null): array
    {
        try {
            return array_map(static fn (array $s) => [
                'code' => $s['code'],
                'name' => $s['name'],
                'namespace' => $s['namespace'],
                'valueType' => $s['valueType'],
                'cascade' => $s['cascade'],
                'itemCount' => $s['itemCount'] ?? null,
                'currentVersion' => $s['currentVersion'],
            ], $this->service->listSets($namespace, $q));
        } catch (\Throwable $e) {
            return ['error' => 'option.err.not_found', 'detail' => $e->getMessage()];
        }
    }

    /**
     * @param array<int,array{value?:string,label?:string,labelEn?:string}> $items
     */
    public function createSet(string $code, string $name, array $items = [], ?string $namespace = 'app', bool $cascade = false): array
    {
        try {
            $set = $this->service->createSet([
                'code' => $code,
                'name' => $name,
                'namespace' => $namespace ?: 'app',
                'cascade' => $cascade,
            ]);
            $normalized = [];
            foreach ($items as $it) {
                $value = (string) ($it['value'] ?? $it['label'] ?? '');
                if ('' === $value) {
                    continue;
                }
                $row = ['value' => $value, 'label' => (string) ($it['label'] ?? $value), 'state' => true];
                if (!empty($it['labelEn'])) {
                    $row['labels'] = ['en' => (string) $it['labelEn']];
                }
                if (!empty($it['children'])) {
                    $row['children'] = $it['children'];
                }
                $normalized[] = $row;
            }
            $this->service->saveItems((string) $set->getId(), $normalized);
            $this->service->publish((string) $set->getId(), 'ai');

            return ['code' => $set->getCode(), 'id' => (string) $set->getId(), 'version' => $set->getCurrentVersion()];
        } catch (\InvalidArgumentException $e) {
            return ['error' => $e->getMessage()];
        } catch (\Throwable $e) {
            return ['error' => 'option.err.not_found', 'detail' => $e->getMessage()];
        }
    }
}
