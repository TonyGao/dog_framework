<?php

namespace App\Service\Form;

use App\Entity\Platform\EntityProperty;
use App\Entity\Platform\ModelVersion;
use App\Entity\Platform\View;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 按记录钉定的模型版本解析展示字段 / resolve display fields by the record's schema version.
 *
 * 记录带 `schema_version` 时优先使用 `platform_model_version` 的 schema 快照：
 * 后加的字段不显示、修改过的标签按当时版本显示；找不到快照时回退到当前业务字段。
 * Prefers the version snapshot: fields added later stay hidden and labels are the
 * ones from that release; falls back to current business fields when unavailable.
 */
class RecordSchemaResolver
{
    public function __construct(private readonly EntityManagerInterface $em) {}

    /**
     * @return array{version: ?string, fields: array<int, array{name: string, label: string}>}
     */
    public function resolve(View $view, object $record): array
    {
        $version = method_exists($record, 'getSchemaVersion') ? (string) $record->getSchemaVersion() : '';
        $entity = $view->getFormEntity();

        if ('' !== $version && null !== $entity) {
            $row = $this->em->getRepository(ModelVersion::class)
                ->findOneBy(['entity' => $entity, 'version' => $version]);
            if ($row instanceof ModelVersion) {
                $fields = [];
                foreach ($row->getSchema()['properties'] ?? [] as $property) {
                    $name = (string) ($property['name'] ?? '');
                    if ('' === $name || 'schema_version' === $name) {
                        continue;
                    }
                    $fields[] = ['name' => $name, 'label' => (string) ($property['label'] ?? $name)];
                }
                if ([] !== $fields) {
                    return ['version' => $version, 'fields' => $fields];
                }
            }
        }

        return ['version' => '' !== $version ? $version : null, 'fields' => $this->currentFields($view)];
    }

    /**
     * @return array<int, array{name: string, label: string}>
     */
    private function currentFields(View $view): array
    {
        $entity = $view->getFormEntity();
        if (null === $entity) {
            return [];
        }

        $fields = [];
        foreach ($this->em->getRepository(EntityProperty::class)
            ->findBy(['entity' => $entity, 'businessField' => true], ['orderNum' => 'ASC']) as $property) {
            $fields[] = [
                'name' => (string) $property->getPropertyName(),
                'label' => (string) ($property->getComment() ?: $property->getPropertyName()),
            ];
        }

        return $fields;
    }
}
