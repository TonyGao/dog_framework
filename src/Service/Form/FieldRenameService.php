<?php

namespace App\Service\Form;

use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use App\Service\Platform\View\ViewPathResolver;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 字段改名：重写引用 / rewrite field references on rename.
 *
 * 改模型列名时，视图里的字段名、条件、公式、数据关联、图形绑定以及设计稿里的
 * data-* 引用必须一起改；否则运行期仍指向旧字段。
 * Renaming a model column must rewrite the field name, conditions, formulas, data
 * links, graphic bindings and the design HTML in one place.
 */
final class FieldRenameService
{
    /**
     * 只改这些属性里的引用 / attributes that may reference a field name.
     */
    private const HTML_ATTRIBUTES = [
        'data-field-name',
        'data-formula-expr',
        'data-show-condition',
        'data-graphic-bind-field',
        'data-graphic-branches',
        'data-from-field',
        'data-to-field',
        'data-source-field',
        'data-link-source',
    ];

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ViewFieldSnapshotService $snapshotService,
        private readonly ViewPathResolver $pathResolver,
    ) {}

    /**
     * 递归重写配置 / recursively rewrite a config array.
     *
     * @param array<string, mixed> $config
     * @return array<string, mixed>
     */
    public function rewriteConfig(array $config, string $old, string $new): array
    {
        foreach ($config as $key => $value) {
            if (\is_array($value)) {
                $config[$key] = $this->rewriteConfig($value, $old, $new);

                continue;
            }
            if (!\is_string($value)) {
                continue;
            }
            $config[$key] = 'formula' === $key
                ? $this->replaceToken($value, $old, $new)
                : ($value === $old ? $new : $value);
        }

        return $config;
    }

    /**
     * 重写设计稿里的引用 / rewrite references in the design HTML.
     */
    public function rewriteHtml(string $html, string $old, string $new): string
    {
        if ('' === $old || '' === $new || $old === $new) {
            return $html;
        }

        $useErrors = libxml_use_internal_errors(true);
        $dom = new \DOMDocument();
        $dom->loadHTML('<?xml encoding="UTF-8"><div>'.$html.'</div>', LIBXML_NOWARNING | LIBXML_NOERROR);
        libxml_use_internal_errors($useErrors);
        $xpath = new \DOMXPath($dom);

        foreach ($xpath->query('//*') as $node) {
            if (!$node instanceof \DOMElement) {
                continue;
            }
            foreach (self::HTML_ATTRIBUTES as $attribute) {
                if (!$node->hasAttribute($attribute)) {
                    continue;
                }
                $value = $node->getAttribute($attribute);
                $rewritten = 'data-field-name' === $attribute || str_ends_with($attribute, '-field')
                    ? ($value === $old ? $new : $value)
                    : $this->replaceToken($value, $old, $new);
                if ($rewritten !== $value) {
                    $node->setAttribute($attribute, $rewritten);
                }
            }
        }

        $container = $dom->getElementsByTagName('div')->item(0);
        if (!$container instanceof \DOMElement) {
            return $html;
        }
        $out = '';
        foreach ($container->childNodes as $child) {
            $out .= $dom->saveHTML($child);
        }

        return '' !== $out ? $out : $html;
    }

    /**
     * 字段改名：工作集 + 版本快照 + 设计稿 / rename in working set, snapshot and design files.
     *
     * @return string[] 警告 / warnings
     */
    public function renameReferences(View $view, string $version, string $old, string $new): array
    {
        if ('' === $old || '' === $new || $old === $new) {
            return [];
        }

        $warnings = [];

        // 1. 工作集 / working set
        $rows = $this->em->getRepository(ViewField::class)->findBy(['view' => $view]);
        foreach ($rows as $field) {
            if ($field->getFieldName() === $old) {
                $field->setFieldName($new);
            }
            $field->setConfig($this->rewriteConfig($field->getConfig() ?? [], $old, $new));
        }
        $this->em->flush();

        // 2. 版本快照（即使冻结也更新：属于 schema 迁移而非编辑）/ snapshot (force on migration)
        $fields = $this->snapshotService->fields($view, $version);
        if (null !== $fields) {
            $rewritten = [];
            foreach ($fields as $data) {
                if (($data['fieldName'] ?? null) === $old) {
                    $data['fieldName'] = $new;
                }
                if (\is_array($data['config'] ?? null)) {
                    $data['config'] = $this->rewriteConfig($data['config'], $old, $new);
                }
                $rewritten[] = $data;
            }
            $this->snapshotService->replaceSnapshot($view, $version, $rewritten);
        }

        // 3. 设计稿（design + html）/ design files
        foreach ([$this->pathResolver->designFile($view, $version), $this->pathResolver->htmlFile($view, $version)] as $file) {
            if (!$file || !is_file($file)) {
                continue;
            }
            try {
                $html = (string) file_get_contents($file);
                $updated = $this->rewriteHtml($html, $old, $new);
                if ($updated !== $html) {
                    file_put_contents($file, $updated);
                }
            } catch (\Throwable $e) {
                $warnings[] = basename((string) $file).': '.$e->getMessage();
            }
        }

        return $warnings;
    }

    /**
     * 按标识符边界替换（用于公式与 JSON 属性）/ token-boundary replacement.
     */
    private function replaceToken(string $value, string $old, string $new): string
    {
        $pattern = '/(?<![A-Za-z0-9_])'.preg_quote($old, '/').'(?![A-Za-z0-9_])/';

        return (string) preg_replace($pattern, $new, $value);
    }
}
