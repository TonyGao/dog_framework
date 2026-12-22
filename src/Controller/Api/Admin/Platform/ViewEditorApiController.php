<?php

namespace App\Controller\Api\Admin\Platform;

use App\Controller\Api\ApiResponse;
use App\Entity\Platform\Entity;
use App\Entity\Platform\EntityProperty;
use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use App\Service\Utils\DomManipulator;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Filesystem\Filesystem;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Contracts\Translation\TranslatorInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[IsGranted('ROLE_ADMIN')]
class ViewEditorApiController extends AbstractController
{
    /**
     * 保存视图
     * 
     * 1. 从 canvas HTML 中提取字段配置（标签文本等），保存到 ViewField.config JSONB
     * 2. 清理 canvas 的编辑器辅助元素后，保存为设计文件
     * 3. 内置视图不覆盖生产模板，由 FormFieldRenderer 从 ViewField 记录再生
     */
    #[Route(
        '/api/admin/platform/view/save',
        name: 'api_platform_view_save',
        methods: ['POST']
    )]
    public function saveView(
        Request $request,
        EntityManagerInterface $em,
        DomManipulator $domManipulator,
        \App\Service\Platform\View\ViewPathResolver $pathResolver,
        \App\Service\Platform\View\ViewVersionHistory $versionHistory,
        \App\Service\Utils\SvgSanitizer $svgSanitizer,
        \App\Service\Form\ViewFieldSnapshotService $fieldSnapshotService,
        \App\Service\Form\PhoneCandidateSanitizer $phoneCandidateSanitizer
    ): ApiResponse {
        $payload = $request->toArray();
        $viewId = $payload['viewId'] ?? null;
        $canvasHtml = $payload['canvasHtml'] ?? null;
        $targetVersion = $payload['version'] ?? null;

        if (!$viewId || !$canvasHtml) {
            return ApiResponse::error('msg.view.id_canvas_required', 400);
        }

        try {
            $view = $em->getRepository(View::class)->find($viewId);
            if (!$view) {
                return ApiResponse::error('msg.view.not_found', 404);
            }

            // 写入目标版本：默认当前激活版本；编辑器显式携带 ?version 时写入对应版本。
            // 注意：仅决定写哪个版本的 twig 文件，不改变视图的 current_version（当前版本指针）。
            $activeVersion = ($targetVersion && \App\Service\Platform\View\VersionNumber::isValid($targetVersion))
                ? $targetVersion
                : $pathResolver->currentVersion($view);

            // 已冻结版本拒绝保存：发布后字段已冻结，修改需新建版本（§10.8）
            // Frozen versions refuse writes: after publishing, edits require a new version.
            if ($fieldSnapshotService->isFrozen($view, $activeVersion)) {
                return ApiResponse::error('', 409, 'msg.view.version_frozen');
            }

            // 保存前快照当前文件到撤销栈（与工具栏/AI 命令共用同一回滚机制）
            $versionHistory->snapshotOnSave($view, $activeVersion);

            // 保存 sectionConfig（合并已有配置，避免丢失 render_mode 等键）
            // save sectionConfig (merge with existing to keep keys like render_mode)
            if (isset($payload['sectionConfig']) && \is_array($payload['sectionConfig'])) {
                $existingSectionConfig = $view->getSectionConfig() ?? [];
                $view->setSectionConfig(array_merge($existingSectionConfig, $payload['sectionConfig']));
                $em->persist($view);
                $em->flush();
            }

            // 1. 从 canvas HTML 提取字段标签配置（失败不影响保存）
            try {
                // 返回可能因重名治理而改名的画布 HTML，后续落盘使用改名后的版本
                // Returns the canvas HTML with deduplicated field names for persisting.
                $canvasHtml = $this->extractAndPersistFieldConfig($canvasHtml, $view, $em, $svgSanitizer, $phoneCandidateSanitizer);
                // 字段快照：写当前保存版本的快照（§10.8）
                $fieldSnapshotService->saveFromWorkingSet($view, $activeVersion);
            } catch (\Exception $e) {
                // 字段配置提取失败可忽略，设计文件仍可保存
            }

            // 自定义 Twig 表单设计保护：设计文件含 Symfony 表单 Twig 语法时，画布只是渲染预览，
            // 保存不应把渲染后的 HTML 回写覆盖 Twig 源码（否则动态表单退化为静态快照、字段绑定失效）。
            $designFile = $pathResolver->designFile($view, $activeVersion);
            $isCustomTwigForm = $designFile && file_exists($designFile)
                && (bool) preg_match(
                    '/\{(form_start|form_end|form_rest|form_widget|form_label|form_errors|form_row)\}|\{\{\s*(form\b|form_)|form_start\(|form_end\(|form_widget\(|form_label\(|form_errors\(/',
                    (string) file_get_contents($designFile)
                );
            if ($isCustomTwigForm) {
                foreach ($view->getVersions() as $vv) {
                    if ($vv->getVersion() === $activeVersion) {
                        $vv->setUpdatedAt(new \DateTime());
                        $em->persist($vv);
                        break;
                    }
                }
                $em->flush();
                return ApiResponse::success(json_encode(['message' => 'msg.view.design_preserved', 'designPreserved' => true]), 200, 'warning');
            }

            $filesystem = new Filesystem();

            // 去掉动态添加的 section-controls，避免污染设计文件
            $domManipulator->load($canvasHtml);
            $domManipulator->remove('.section-controls');
            // 缩放手柄只是编辑器交互元素，不写入设计文件。
            // Resize handles are editor-only and never persist into the design.
            $domManipulator->remove('.ef-graphic-resize-handle');
            $cleanHtml = $domManipulator->getHtml();

            if ($view->isBuiltIn() && $view->getTemplate()) {
                // 内置视图：只保存设计文件，不覆盖生产模板
                $designFile = $pathResolver->designFile($view, $activeVersion);
                if ($designFile) {
                    $filesystem->mkdir(dirname($designFile), 0755);
                    $filesystem->dumpFile($designFile, $cleanHtml);
                }
                return ApiResponse::success(json_encode(['message' => 'msg.view.saved_field_config']));
            }

            // 2. 非内置视图：保存设计文件 + 清理后可执行文件
            $designFile = $pathResolver->designFile($view, $activeVersion);
            $executableFile = $pathResolver->htmlFile($view, $activeVersion);

            $directory = dirname($designFile);
            if (!$filesystem->exists($directory)) {
                $filesystem->mkdir($directory, 0755);
            }

            $filesystem->dumpFile($designFile, $cleanHtml);

            $domManipulator->remove('.add-section-button');
            $domManipulator->remove('.section-header');
            $domManipulator->removeClass('.section.active', 'active');
            $domManipulator->removeClass('.ui-droppable', 'ui-droppable');
            $domManipulator->removeClass('.ef-component-labels', 'ef-component-labels');
            $domManipulator->processTableCells();
            $domManipulator->processDynamicFields();

            $filesystem->dumpFile($executableFile, $domManipulator->getHtml());

            // 更新版本记录更新时间
            foreach ($view->getVersions() as $vv) {
                if ($vv->getVersion() === $activeVersion) {
                    $vv->setUpdatedAt(new \DateTime());
                    $em->persist($vv);
                    break;
                }
            }
            $em->flush();

            return ApiResponse::success(json_encode(['message' => 'msg.view.saved', 'version' => $activeVersion]));
        } catch (\Exception $e) {
            return ApiResponse::error($translator->trans('msg.view.save_failed') . $e->getMessage(), 500);
        }
    }

    /**
     * 从画布提取字段配置 / extract field configs from the canvas.
     *
     * 字段行与单元格控件统一处理（两者都带 data-field-name / data-field-type）；
     * 同名字段自动加序号并回写画布。返回可能改名后的 HTML，供保存流程落盘。
     * Handles both field rows and in-cell widgets, deduplicates field names and
     * returns the (possibly renamed) HTML so the saved canvas stays consistent.
     */
    private function extractAndPersistFieldConfig(string $html, View $view, EntityManagerInterface $em, \App\Service\Utils\SvgSanitizer $svgSanitizer, \App\Service\Form\PhoneCandidateSanitizer $phoneCandidateSanitizer): string
    {
        $useErrors = libxml_use_internal_errors(true);
        $dom = new \DOMDocument();
        $dom->loadHTML('<?xml encoding="UTF-8"><div>' . $html . '</div>');
        libxml_use_internal_errors($useErrors);
        $xpath = new \DOMXPath($dom);

        // 字段行与单元格控件统一扫描：两者都是 .ef-component 且带 data-field-name
        // Field rows and in-cell widgets are both .ef-component with data-field-name.
        $nodes = $xpath->query("//div[contains(@class, 'ef-component')][@data-field-name]");
        $hadLabelNodes = $nodes && $nodes->length > 0;

        $fieldRepo = $em->getRepository(ViewField::class);
        $processedFieldNames = [];
        $seenNames = [];
        $orderNum = 0;

        if ($nodes && $nodes->length > 0) {
            foreach ($nodes as $node) {
                if (!$node instanceof \DOMElement) {
                    continue;
                }

                $classes = ' ' . $node->getAttribute('class') . ' ';
                $isLabel = str_contains($classes, ' ef-form-label ');
                $isWidget = str_contains($classes, ' ef-form-widget ');
                if (!$isLabel && !$isWidget) {
                    continue;
                }

                $rawName = trim($node->getAttribute('data-field-name'));
                if ($rawName === '') {
                    continue;
                }

                // 字段行内部的控件由字段行处理，跳过以免重复
                // Widgets inside a field row are handled by their label row.
                if ($isWidget && !$isLabel) {
                    $owner = $xpath->query(
                        "ancestor::*[contains(@class, 'editor-field-row')][1]//div[contains(@class, 'ef-form-label')][@data-field-name]",
                        $node
                    )->item(0);
                    if ($owner instanceof \DOMElement) {
                        continue;
                    }
                }

                // 标签：字段行取标签文本，单元格控件取 data-field-alias
                if ($isLabel) {
                    $labelEl = $xpath->query(".//label[contains(@class, 'ef-form-item-label')]", $node)->item(0);
                    if (!$labelEl) {
                        continue;
                    }
                    $labelText = trim($labelEl->textContent);
                } else {
                    $labelText = trim($node->getAttribute('data-field-alias'));
                }
                if ($labelText === '') {
                    $labelText = $rawName;
                }

                // 重名治理：复制表格行的控件会复制 data-field-name，同名字段追加序号并回写画布。
                // Duplicate names get a numeric suffix and the canvas is rewritten.
                $fieldName = $rawName;
                $suffix = 2;
                while (isset($seenNames[$fieldName])) {
                    $fieldName = $rawName . '_' . $suffix;
                    $suffix++;
                }
                if ($fieldName !== $rawName) {
                    $this->renameFieldNode($xpath, $node, $rawName, $fieldName);
                }
                $seenNames[$fieldName] = true;
                $processedFieldNames[] = $fieldName;


                $viewField = $fieldRepo->findOneBy(['view' => $view, 'fieldName' => $fieldName]);
                if (!$viewField) {
                    // 单元格控件是独立控件，不绑定实体属性；字段行才按属性名绑定
                    // In-cell widgets are standalone controls; only field rows bind by property name.
                    $prop = $isLabel
                        ? $em->getRepository(EntityProperty::class)->findOneBy([
                            'entity' => $view->getFormEntity(),
                            'propertyName' => $fieldName,
                        ])
                        : null;
                    $viewField = new ViewField();
                    $viewField->setView($view);
                    $viewField->setFieldName($fieldName);
                    $viewField->setFieldLabel($labelText);
                    if ($prop) {
                        $viewField->setFieldType($prop->getType());
                        $viewField->setEntity($prop->getEntity());
                    } else {
                        // 独立控件（表单控件调色板创建，不绑定实体属性）：类型取自画布控件的 data-field-type
                        // standalone control (created from the form-control palette, not bound to an
                        // entity property): field type comes from the canvas widget's data-field-type
                        $type = $isWidget
                            ? trim($node->getAttribute('data-field-type'))
                            : $this->readStandaloneFieldType($xpath, $node);
                        $viewField->setFieldType($type !== '' ? $type : 'string');
                    }
                    $em->persist($viewField);
                }

                // 自由定位图形曾按 string 建过记录时，补正为 graphic。
                // Correct an existing record created as "string" before the graphic was moved out.
                if ($viewField->getFieldType() !== 'graphic'
                    && $this->readStandaloneFieldType($xpath, $node) === 'graphic') {
                    $viewField->setFieldType('graphic');
                }

                // 独立控件（不绑定实体属性）的控件类型以画布为准：设计器在「数字」里切换「显示为 → 金额」
                // Standalone controls take their type from the canvas: the numeric control can switch to amount.
                $canvasType = $this->readStandaloneFieldType($xpath, $node);
                if ($canvasType !== '' && $canvasType !== $viewField->getFieldType()) {
                    $viewFormEntity = $view->getFormEntity();
                    $boundProperty = $viewFormEntity
                        ? $em->getRepository(EntityProperty::class)->findOneBy([
                            'entity' => $viewFormEntity,
                            'propertyName' => $fieldName,
                        ])
                        : null;
                    if (!$boundProperty) {
                        $viewField->setFieldType($canvasType);
                    }
                }

                // 按 canvas 中的出现顺序维护 sortOrder
                $viewField->setSortOrder($orderNum++);

                $config = $viewField->getConfig() ?? [];
                $config['label'] = $labelText;

                // 从 data-* 属性读取布局/样式配置
                $height = $node->getAttribute('data-height');
                if ($height !== '') {
                    $heightVal = (int) $height;
                    $fieldType = $viewField->getFieldType();
                    if ($fieldType === 'text') {
                        // textarea：兼容旧像素值（>20），归一行数
                        if ($heightVal > 20) {
                            $heightVal = max(1, (int) round($heightVal / 14));
                        }
                    } else {
                        // 非 text 字段：高度为像素值，范围 24-60，异常值回退到 36
                        if ($heightVal < 24 || $heightVal > 60) {
                            $heightVal = 36;
                        }
                    }
                    $config['height'] = $heightVal;
                }
                $rounded = $node->getAttribute('data-rounded');
                if ($rounded !== '') {
                    $config['rounded'] = $rounded === 'true';
                }
                $labelCol = $node->getAttribute('data-label-col');
                if ($labelCol !== '') {
                    $config['labelCol'] = (int) $labelCol;
                }
                $placeholder = $node->getAttribute('data-placeholder');
                if ($placeholder !== '') {
                    $config['placeholder'] = $placeholder;
                }
                $required = $node->getAttribute('data-required');
                if ($required !== '') {
                    $config['required'] = $required === 'true';
                }
                $regularBg = $node->getAttribute('data-regular-bg');
                if ($regularBg !== '') {
                    $config['regularBg'] = $regularBg;
                }
                $requiredBg = $node->getAttribute('data-required-bg');
                if ($requiredBg !== '') {
                    $config['requiredBg'] = $requiredBg;
                }
                $colSpan = $node->getAttribute('data-col-span');
                if ($colSpan !== '') {
                    $config['colSpan'] = (int) $colSpan;
                }

                // 通用配置（描述/隐藏标题/只读/默认值/加入条件判断）
                // common config (description/hide label/readonly/default value/in condition)
                $description = $node->getAttribute('data-description');
                if ($description !== '') {
                    $config['description'] = $description;
                }
                $hideLabel = $node->getAttribute('data-hide-label');
                if ($hideLabel !== '') {
                    $config['hideLabel'] = $hideLabel === 'true';
                }
                $readonly = $node->getAttribute('data-readonly');
                if ($readonly !== '') {
                    $config['readonly'] = $readonly === 'true';
                }
                $defaultValue = $node->getAttribute('data-default-value');
                if ($defaultValue !== '') {
                    $config['defaultValue'] = $defaultValue;
                }

                // 内联选项（单选/复选/下拉）/ inline choices for radio, checkbox and select.
                $choicesJson = $node->getAttribute('data-choices');
                if ('' === $choicesJson) {
                    // 表格单元格里的控件：标签节点可能没有配置，按字段名找回控件
                    // In-cell controls: read data-choices from the widget with the same field name.
                    $choiceFieldName = preg_replace('/[^A-Za-z0-9_.-]/', '', (string) $node->getAttribute('data-field-name'));
                    if ('' !== $choiceFieldName) {
                        $choiceWidget = $xpath->query("//div[contains(@class, 'ef-form-widget')][@data-field-name='{$choiceFieldName}'][@data-choices]")->item(0);
                        if ($choiceWidget instanceof \DOMElement) {
                            $choicesJson = $choiceWidget->getAttribute('data-choices');
                        }
                    }
                }
                // 引用选项集的字段不再写回内联选项（画布可能残留旧 data-choices）
                // Ref-bound fields never write inline choices back (the canvas may still hold a stale copy).
                $isRefBound = 'ref' === ($config['optionMode'] ?? '') && !empty($config['optionSetCode']);
                if ('' !== $choicesJson && !$isRefBound) {
                    $config['choices'] = $this->normalizeChoicesJson($choicesJson);
                }
                $inCondition = $node->getAttribute('data-in-condition');
                if ($inCondition !== '') {
                    $config['inCondition'] = $inCondition === 'true';
                }

                // 进度条 / progress bar
                $progressSource = $node->getAttribute('data-progress-source');
                if ($progressSource !== '') {
                    $config['progressSource'] = $progressSource;
                }
                $progressValue = $node->getAttribute('data-progress-value');
                if ($progressValue !== '') {
                    $config['progressValue'] = is_numeric($progressValue) ? (float) $progressValue : $progressValue;
                }
                $progressField = $node->getAttribute('data-progress-field');
                if ($progressField !== '') {
                    $config['progressField'] = $progressField;
                }
                $progressCurrent = $node->getAttribute('data-progress-current');
                if ($progressCurrent !== '') {
                    $config['progressCurrent'] = $progressCurrent;
                }
                $progressTotal = $node->getAttribute('data-progress-total');
                if ($progressTotal !== '') {
                    $config['progressTotal'] = $progressTotal;
                }
                $progressScale = $node->getAttribute('data-progress-scale');
                if ($progressScale !== '') {
                    $config['progressScale'] = $progressScale;
                }
                $progressShowText = $node->getAttribute('data-progress-show-text');
                if ($progressShowText !== '') {
                    $config['progressShowText'] = $progressShowText;
                }
                $progressDecimals = $node->getAttribute('data-progress-decimals');
                if ($progressDecimals !== '') {
                    $config['progressDecimals'] = (int) $progressDecimals;
                }
                $progressHeight = $node->getAttribute('data-progress-height');
                if ($progressHeight !== '') {
                    $config['progressHeight'] = (int) $progressHeight;
                }
                $progressRounded = $node->getAttribute('data-progress-rounded');
                if ($progressRounded !== '') {
                    $config['progressRounded'] = $progressRounded === 'true';
                }
                $progressColor = $node->getAttribute('data-progress-color');
                if ($progressColor !== '') {
                    $config['progressColor'] = $progressColor;
                }
                $progressTrackColor = $node->getAttribute('data-progress-track-color');
                if ($progressTrackColor !== '') {
                    $config['progressTrackColor'] = $progressTrackColor;
                }
                $progressTextColor = $node->getAttribute('data-progress-text-color');
                if ($progressTextColor !== '') {
                    $config['progressTextColor'] = $progressTextColor;
                }
                $progressEmptyText = $node->getAttribute('data-progress-empty-text');
                if ($progressEmptyText !== '') {
                    $config['progressEmptyText'] = $progressEmptyText;
                }
                $progressThresholds = $node->getAttribute('data-progress-thresholds');
                if ($progressThresholds !== '') {
                    $decodedThresholds = json_decode($progressThresholds, true);
                    if (\is_array($decodedThresholds)) {
                        $config['progressThresholds'] = $decodedThresholds;
                    }
                }

                // 组织类控件配置 / organization control config
                $defaultCurrent = $node->getAttribute('data-default-current');
                if ($defaultCurrent !== '') {
                    $config['defaultCurrent'] = $defaultCurrent === 'true';
                }
                $defaultLocked = $node->getAttribute('data-default-locked');
                if ($defaultLocked !== '') {
                    $config['defaultLocked'] = $defaultLocked === 'true';
                }
                $multiple = $node->getAttribute('data-multiple');
                if ($multiple !== '') {
                    $config['multiple'] = $multiple === 'true';
                }
                // 下拉视图开关 / select view flags (searchable, clearable)
                $searchable = $node->getAttribute('data-searchable');
                if ($searchable !== '') {
                    $config['searchable'] = $searchable === 'true';
                }
                $clearable = $node->getAttribute('data-clearable');
                if ($clearable !== '') {
                    $config['clearable'] = $clearable === 'true';
                }
                // 语言控件是否采用 Locale / whether the language control stores a locale
                $useLocale = $node->getAttribute('data-use-locale');
                if ($useLocale !== '') {
                    $config['useLocale'] = $useLocale === 'true';
                }
                // 树形下拉菜单 / tree-mode select
                $treeMode = $node->getAttribute('data-tree-mode');
                if ($treeMode !== '') {
                    $config['tree'] = $treeMode === 'true';
                }
                // 树形默认展开 / expand all tree nodes by default
                $treeExpand = $node->getAttribute('data-tree-expand');
                if ($treeExpand !== '') {
                    $config['treeExpand'] = $treeExpand === 'true';
                }
                $relatedCompany = $node->getAttribute('data-related-company');
                if ($relatedCompany !== '') {
                    $config['relatedCompany'] = $relatedCompany;
                }
                $displayFields = $node->getAttribute('data-display-fields');
                if ($displayFields !== '') {
                    $config['displayFields'] = array_values(array_filter(array_map('trim', explode(',', $displayFields))));
                }
                // 可选范围 / selection scope (organization controls)
                $scopeMode = $node->getAttribute('data-scope-mode');
                if ($scopeMode !== '') {
                    $config['scopeMode'] = $scopeMode;
                }
                $scopeRef = $node->getAttribute('data-scope-ref');
                if ($scopeRef !== '') {
                    $decodedScopeRef = json_decode($scopeRef, true);
                    if (\is_array($decodedScopeRef)) {
                        $config['scopeRef'] = array_values($decodedScopeRef);
                    }
                }

                // 明细表集合：子字段定义 / collection entry fields
                $entryFields = $node->getAttribute('data-entry-fields');
                if ($entryFields !== '') {
                    $decoded = json_decode($entryFields, true);
                    if (\is_array($decoded)) {
                        $config['entryFields'] = $decoded;
                    }
                }
                $colAllowAdd = $node->getAttribute('data-collection-allow-add');
                if ($colAllowAdd !== '') {
                    $config['allowAdd'] = $colAllowAdd === 'true';
                }
                $colAllowDelete = $node->getAttribute('data-collection-allow-delete');
                if ($colAllowDelete !== '') {
                    $config['allowDelete'] = $colAllowDelete === 'true';
                }

                // 数值配置 / numeric config
                $scale = $node->getAttribute('data-scale');
                if ($scale !== '') {
                    $config['scale'] = (int) $scale;
                }
                $min = $node->getAttribute('data-min');
                if ($min !== '') {
                    $config['min'] = $min;
                }
                $max = $node->getAttribute('data-max');
                if ($max !== '') {
                    $config['max'] = $max;
                }
                $grouping = $node->getAttribute('data-grouping');
                if ($grouping !== '') {
                    $config['grouping'] = $grouping === 'true';
                }
                $showUppercase = $node->getAttribute('data-show-uppercase');
                if ($showUppercase !== '') {
                    $config['showUppercase'] = $showUppercase === 'true';
                }
                $currency = $node->getAttribute('data-currency');
                if ($currency !== '') {
                    $config['currency'] = $currency;
                }
                $fromField = $node->getAttribute('data-from-field');
                if ($fromField !== '') {
                    $config['fromField'] = $fromField;
                }
                $toField = $node->getAttribute('data-to-field');
                if ($toField !== '') {
                    $config['toField'] = $toField;
                }
                $unit = $node->getAttribute('data-unit');
                if ($unit !== '') {
                    $config['unit'] = $unit;
                }
                $durationEditable = $node->getAttribute('data-duration-editable');
                if ($durationEditable !== '') {
                    $config['editable'] = $durationEditable === 'true';
                }

                // 显示条件 / show condition
                $showCondition = $node->getAttribute('data-show-condition');
                if ($showCondition !== '') {
                    $decoded = json_decode($showCondition, true);
                    if (\is_array($decoded)) {
                        $config['showCondition'] = $decoded;
                    }
                }

                // 标题卡片 / section
                $sectionTitle = $node->getAttribute('data-section-title');
                if ($sectionTitle !== '') {
                    $config['sectionTitle'] = $sectionTitle;
                }
                $sectionAlign = $node->getAttribute('data-section-align');
                if ($sectionAlign !== '') {
                    $config['sectionAlign'] = $sectionAlign;
                }
                $sectionDivider = $node->getAttribute('data-section-divider');
                if ($sectionDivider !== '') {
                    $config['sectionDivider'] = $sectionDivider === 'true';
                }
                $sectionExpanded = $node->getAttribute('data-section-expanded');
                if ($sectionExpanded !== '') {
                    $config['sectionExpanded'] = $sectionExpanded === 'true';
                }

                // 计算公式 / formula expression
                $formulaExpr = $node->getAttribute('data-formula-expr');
                if ($formulaExpr !== '') {
                    $config['formula'] = $formulaExpr;
                }

                // 链接地址 / link url
                $linkUrl = $node->getAttribute('data-link-url');
                if ($linkUrl !== '') {
                    $config['linkUrl'] = $linkUrl;
                }
                $linkTarget = $node->getAttribute('data-link-target');
                if ($linkTarget !== '') {
                    $config['linkTarget'] = $linkTarget === 'self' ? 'self' : 'blank';
                }

                // 文本组件样式（纯文本/链接）/ merged text block style
                $descSize = $node->getAttribute('data-desc-font-size');
                if ($descSize !== '') {
                    $config['descFontSize'] = (int) $descSize;
                }
                $descColor = $node->getAttribute('data-desc-color');
                if ($descColor !== '') {
                    $config['descColor'] = $descColor;
                }
                $descAlign = $node->getAttribute('data-desc-align');
                if ($descAlign !== '') {
                    $config['descAlign'] = $descAlign;
                }
                $descMultiline = $node->getAttribute('data-multiline');
                if ($descMultiline !== '') {
                    $config['multiline'] = $descMultiline === 'true';
                }
                $descRows = $node->getAttribute('data-rows');
                if ($descRows !== '') {
                    $config['rows'] = max(1, min(20, (int) $descRows));
                }

                // 徽章控件 / badge widget
                $badgeText = $node->getAttribute('data-badge-text');
                if ($badgeText !== '') {
                    $config['badgeText'] = $badgeText;
                }
                $badgeType = $node->getAttribute('data-badge-type');
                if ($badgeType !== '') {
                    $config['badgeType'] = \in_array($badgeType, ['primary', 'success', 'warning', 'danger', 'info'], true) ? $badgeType : 'primary';
                }
                $badgeSize = $node->getAttribute('data-badge-size');
                if ($badgeSize !== '') {
                    $config['badgeSize'] = \in_array($badgeSize, ['small', 'medium', 'large'], true) ? $badgeSize : 'medium';
                }

                // 文字图形 / text graphic
                $graphicNode = $xpath->query(
                    "ancestor::*[contains(@class, 'editor-field-row')][1]//div[contains(@class, 'ef-graphic')]",
                    $node
                )->item(0);
                if ($graphicNode instanceof \DOMElement) {
                    $config = $this->mergeGraphicConfig($config, $graphicNode, $xpath, $dom, $svgSanitizer);
                }

                // 关联实体目标类 / entity reference target class
                $entityClass = $node->getAttribute('data-entity-class');
                if ($entityClass !== '') {
                    $config['targetClass'] = $entityClass;
                }

                // 关联明细汇总 / related summary
                $relationSource = $node->getAttribute('data-relation-source');
                if ($relationSource !== '') {
                    $config['sourceField'] = $relationSource;
                }
                $relationColumn = $node->getAttribute('data-relation-column');
                if ($relationColumn !== '') {
                    $config['column'] = $relationColumn;
                }
                $relationAgg = $node->getAttribute('data-relation-agg');
                if (\in_array($relationAgg, ['sum', 'count', 'avg', 'min', 'max'], true)) {
                    $config['aggregate'] = $relationAgg;
                }

                // 颜色控件：允许清空 / 显示色值
                // color control: allow clear / show hex value
                $colorAllowClear = $node->getAttribute('data-color-allow-clear');
                if ($colorAllowClear !== '') {
                    $config['colorAllowClear'] = $colorAllowClear !== 'false';
                }
                $colorShowValue = $node->getAttribute('data-color-show-value');
                if ($colorShowValue !== '') {
                    $config['colorShowValue'] = $colorShowValue !== 'false';
                }

                // 电话校验规则 / phone validation rule
                $phoneRule = $node->getAttribute('data-phone-rule');
                if ($phoneRule !== '') {
                    $config['phoneRule'] = $phoneRule;
                }
                $phoneRegex = $node->getAttribute('data-phone-regex');
                if ($phoneRegex !== '') {
                    $config['phoneRegex'] = $phoneRegex;
                }
                $phoneAiPrompt = $node->getAttribute('data-phone-ai-prompt');
                if ($phoneAiPrompt !== '') {
                    $config['phoneAiPrompt'] = $phoneAiPrompt;
                }
                $phoneCandidates = $phoneCandidateSanitizer->normalize($node->getAttribute('data-phone-candidates'));
                if ([] !== $phoneCandidates) {
                    $config['phoneCandidates'] = $phoneCandidates;
                }

                $viewField->setConfig($config);
            }
        }

        // 表格单元格内的控件没有独立的标签节点：选项直接挂在 .ef-form-widget 上。
        // In-cell controls have no standalone label node: choices live on the widget itself.
        $choiceWidgets = $xpath->query("//div[contains(@class, 'ef-form-widget')][@data-field-name][@data-choices]");
        if ($choiceWidgets && $choiceWidgets->length > 0) {
            foreach ($choiceWidgets as $choiceWidget) {
                if (!$choiceWidget instanceof \DOMElement) {
                    continue;
                }
                $choiceFieldName = preg_replace('/[^A-Za-z0-9_.-]/', '', (string) $choiceWidget->getAttribute('data-field-name'));
                if ('' === $choiceFieldName || \in_array($choiceFieldName, $processedFieldNames, true)) {
                    continue;
                }
                $choiceField = $fieldRepo->findOneBy(['view' => $view, 'fieldName' => $choiceFieldName]);
                if (!$choiceField) {
                    $choiceField = new ViewField();
                    $choiceField->setView($view);
                    $choiceField->setFieldName($choiceFieldName);
                    $choiceField->setFieldLabel((string) ($choiceWidget->getAttribute('data-field-alias') ?: $choiceFieldName));
                    $choiceField->setFieldType((string) ($choiceWidget->getAttribute('data-field-type') ?: 'string'));
                    $choiceField->setSortOrder($orderNum++);
                    $em->persist($choiceField);
                }
                $choiceConfig = $choiceField->getConfig() ?? [];
                $choiceRefBound = 'ref' === ($choiceConfig['optionMode'] ?? '') && !empty($choiceConfig['optionSetCode']);
                if (!$choiceRefBound) {
                    $choiceConfig['choices'] = $this->normalizeChoicesJson((string) $choiceWidget->getAttribute('data-choices'));
                }
                $choiceField->setConfig($choiceConfig);
                $processedFieldNames[] = $choiceFieldName;
            }
        }

        // 说明文字/静态文本没有标签节点：文本与文字样式直接挂在画布控件上。
        // Description / static text widgets have no label node: text and style live on the widget itself.
        $descNodes = $xpath->query("//*[@data-field-type='descriptionText' or @data-field-type='staticText']");
        if ($descNodes && $descNodes->length > 0) {
            foreach ($descNodes as $descNode) {
                if (!$descNode instanceof \DOMElement) {
                    continue;
                }
                $descName = $descNode->getAttribute('data-field-name');
                if ($descName === '') {
                    continue;
                }
                $descField = $fieldRepo->findOneBy(['view' => $view, 'fieldName' => $descName]);
                if (!$descField) {
                    continue;
                }
                $descConfig = $descField->getConfig() ?? [];
                $descText = $descNode->getAttribute('data-desc-text');
                if ($descText === '') {
                    $textEl = $xpath->query(".//*[contains(@class, 'ef-description-text')]", $descNode)->item(0);
                    if ($textEl) {
                        $descText = trim($textEl->textContent);
                    }
                }
                if ($descText !== '') {
                    $descConfig['label'] = $descText;
                    $descField->setFieldLabel($descText);
                }
                $descSize = $descNode->getAttribute('data-desc-font-size');
                if ($descSize !== '') {
                    $descConfig['descFontSize'] = (int) $descSize;
                }
                $descColor = $descNode->getAttribute('data-desc-color');
                if ($descColor !== '') {
                    $descConfig['descColor'] = $descColor;
                }
                $descAlign = $descNode->getAttribute('data-desc-align');
                if ($descAlign !== '') {
                    $descConfig['descAlign'] = $descAlign;
                }
                $descMultiline = $descNode->getAttribute('data-multiline');
                if ($descMultiline !== '') {
                    $descConfig['multiline'] = $descMultiline === 'true';
                }
                $descRows = $descNode->getAttribute('data-rows');
                if ($descRows !== '') {
                    $descConfig['rows'] = max(1, min(20, (int) $descRows));
                }
                $descLink = $descNode->getAttribute('data-link-url');
                if ($descLink !== '') {
                    $descConfig['linkUrl'] = $descLink;
                }
                $descLinkTarget = $descNode->getAttribute('data-link-target');
                if ($descLinkTarget !== '') {
                    $descConfig['linkTarget'] = $descLinkTarget === 'self' ? 'self' : 'blank';
                }
                $descField->setConfig($descConfig);
            }
        }

        // 徽章没有标签节点：文本/颜色/尺寸直接挂在画布控件上。
        // Badge widgets have no label node: text, tone and size live on the widget itself.
        $badgeNodes = $xpath->query("//*[@data-field-type='badge']");
        if ($badgeNodes && $badgeNodes->length > 0) {
            foreach ($badgeNodes as $badgeNode) {
                if (!$badgeNode instanceof \DOMElement) {
                    continue;
                }
                $badgeName = $badgeNode->getAttribute('data-field-name');
                if ($badgeName === '') {
                    continue;
                }
                $badgeField = $fieldRepo->findOneBy(['view' => $view, 'fieldName' => $badgeName]);
                if (!$badgeField) {
                    continue;
                }
                $badgeConfig = $badgeField->getConfig() ?? [];
                $badgeText = $badgeNode->getAttribute('data-badge-text');
                if ($badgeText === '') {
                    $badgeTextEl = $xpath->query(".//*[contains(@class, 'ef-badge')]", $badgeNode)->item(0);
                    if ($badgeTextEl) {
                        $badgeText = trim($badgeTextEl->textContent);
                    }
                }
                if ($badgeText !== '') {
                    $badgeConfig['badgeText'] = $badgeText;
                    $badgeConfig['label'] = $badgeText;
                    $badgeField->setFieldLabel($badgeText);
                }
                $badgeType = $badgeNode->getAttribute('data-badge-type');
                if (\in_array($badgeType, ['primary', 'success', 'warning', 'danger', 'info'], true)) {
                    $badgeConfig['badgeType'] = $badgeType;
                }
                $badgeSize = $badgeNode->getAttribute('data-badge-size');
                if (\in_array($badgeSize, ['small', 'medium', 'large'], true)) {
                    $badgeConfig['badgeSize'] = $badgeSize;
                }
                $badgeField->setConfig($badgeConfig);
            }
        }

        // 文字图形没有标签节点：配置直接挂在画布控件上。
        // Text graphics have no label node: read the config from the widget itself.
        $graphicNodes = $xpath->query("//*[@data-field-type='graphic']");
        if ($graphicNodes && $graphicNodes->length > 0) {
            foreach ($graphicNodes as $graphicWidget) {
                if (!$graphicWidget instanceof \DOMElement) {
                    continue;
                }
                $graphicName = $graphicWidget->getAttribute('data-field-name');
                if ($graphicName === '') {
                    continue;
                }
                $graphicField = $fieldRepo->findOneBy(['view' => $view, 'fieldName' => $graphicName]);
                if (!$graphicField) {
                    continue;
                }
                $graphicEl = $xpath->query(".//div[contains(@class, 'ef-graphic')]", $graphicWidget)->item(0);
                if (!$graphicEl instanceof \DOMElement) {
                    continue;
                }
                $graphicConfig = $graphicField->getConfig() ?? [];
                $graphicConfig = $this->mergeGraphicConfig($graphicConfig, $graphicEl, $xpath, $dom, $svgSanitizer);
                $graphicText = (string) ($graphicConfig['graphicText'] ?? '');
                if ($graphicText !== '') {
                    $graphicConfig['label'] = $graphicText;
                    $graphicField->setFieldLabel($graphicText);
                }
                $graphicField->setConfig($graphicConfig);
            }
        }

        // 删除画布中已不存在的字段记录。
        // 自定义表单设计（form_widget 渲染）画布不含 data-field-name 标记，processedFieldNames 为空，
        // 此时保留现有 ViewField（表单绑定字段依赖它们构建 Symfony form），避免误删导致表单失效。
        if ($hadLabelNodes && !empty($processedFieldNames)) {
            $existingFields = $fieldRepo->findBy(['view' => $view]);
            foreach ($existingFields as $existingField) {
                if (!in_array($existingField->getFieldName(), $processedFieldNames)) {
                    $em->remove($existingField);
                }
            }
        }

        $em->flush();

        // 回写改名后的画布 HTML / return the canvas HTML with deduplicated field names
        $container = $dom->getElementsByTagName('div')->item(0);
        if (!$container instanceof \DOMElement) {
            return $html;
        }

        $out = '';
        foreach ($container->childNodes as $child) {
            $out .= $dom->saveHTML($child);
        }

        return $out !== '' ? $out : $html;
    }

    /**
     * 回写重命名后的字段名 / rewrite a renamed field name in the canvas DOM.
     */
    private function renameFieldNode(\DOMXPath $xpath, \DOMElement $node, string $oldName, string $newName): void
    {
        if ($node->getAttribute('data-field-name') === $oldName) {
            $node->setAttribute('data-field-name', $newName);
        }
        foreach ($xpath->query('.//*[@data-field-name]', $node) as $child) {
            if ($child instanceof \DOMElement && $child->getAttribute('data-field-name') === $oldName) {
                $child->setAttribute('data-field-name', $newName);
            }
        }
    }

    /**
     * 合并文字图形配置（类型/尺寸/颜色/文字/宽度/SVG）。
     * Merge the text-graphic config from a .ef-graphic element.
     *
     * @param array<string, mixed> $config
     * @return array<string, mixed>
     */
    private function mergeGraphicConfig(
        array $config,
        \DOMElement $graphicEl,
        \DOMXPath $xpath,
        \DOMDocument $dom,
        \App\Service\Utils\SvgSanitizer $svgSanitizer
    ): array {
        $preset = $graphicEl->getAttribute('data-graphic-preset');
        if ($preset !== '') {
            $preset = preg_replace('/[^a-z0-9-]/', '', strtolower($preset));
            if (\is_string($preset) && $preset !== '') {
                $config['graphicPreset'] = substr($preset, 0, 40);
            }
        }
        $kind = $graphicEl->getAttribute('data-graphic-kind');
        if (\in_array($kind, ['badge', 'tag', 'seal', 'stamp', 'custom'], true)) {
            $config['graphicKind'] = $kind;
        }
        $size = $graphicEl->getAttribute('data-graphic-size');
        if (\in_array($size, ['small', 'medium', 'large'], true)) {
            $config['graphicSize'] = $size;
        }
        $color = $graphicEl->getAttribute('data-graphic-color');
        if ($color !== '') {
            $config['graphicColor'] = $color;
        }
        $textColor = $graphicEl->getAttribute('data-graphic-text-color');
        if ($textColor !== '') {
            $config['graphicTextColor'] = $textColor;
        }
        $text = $graphicEl->getAttribute('data-graphic-text');
        if ($text !== '') {
            $config['graphicText'] = $text;
        }
        $style = $graphicEl->getAttribute('style');
        if ($style !== '' && preg_match('/width:\s*([0-9.]+)px/i', $style, $m)) {
            $config['graphicWidth'] = (float) $m[1];
        }

        // 自由定位 / free positioning
        $position = $graphicEl->getAttribute('data-graphic-position');
        if (\in_array($position, ['flow', 'free'], true)) {
            $config['graphicPosition'] = $position;
        }
        foreach (['graphicX' => 'data-graphic-x', 'graphicY' => 'data-graphic-y'] as $key => $attr) {
            $raw = $graphicEl->getAttribute($attr);
            if ($raw !== '' && is_numeric($raw)) {
                $config[$key] = max(0.0, min(100000.0, (float) $raw));
            }
        }
        $xPercent = $graphicEl->getAttribute('data-graphic-x-percent');
        if ($xPercent !== '' && is_numeric($xPercent)) {
            $config['graphicXPercent'] = max(0.0, min(100.0, (float) $xPercent));
        }
        $z = $graphicEl->getAttribute('data-graphic-z');
        if ($z !== '' && is_numeric($z)) {
            $config['graphicZ'] = max(1, min(9999, (int) $z));
        }

        // 动态内容 / dynamic content
        $bind = $graphicEl->getAttribute('data-graphic-bind');
        if (\in_array($bind, ['static', 'status', 'field', 'conditions'], true)) {
            $config['graphicBind'] = $bind;
        }
        $bindField = trim($graphicEl->getAttribute('data-graphic-bind-field'));
        if ($bindField !== '') {
            $safeField = preg_replace('/[^A-Za-z0-9_.-]/', '', $bindField);
            if (\is_string($safeField) && $safeField !== '') {
                $config['graphicBindField'] = substr($safeField, 0, 120);
            }
        }
        $bindTemplate = $graphicEl->getAttribute('data-graphic-bind-template');
        if ($bindTemplate !== '') {
            $config['graphicBindTemplate'] = mb_substr($bindTemplate, 0, 200);
        }
        $previewStatus = trim($graphicEl->getAttribute('data-graphic-preview-status'));
        if ($previewStatus !== '') {
            $safeStatus = preg_replace('/[^a-zA-Z0-9_-]/', '', $previewStatus);
            if (\is_string($safeStatus) && $safeStatus !== '') {
                $config['graphicPreviewStatus'] = substr($safeStatus, 0, 40);
            }
        }
        $fallback = $graphicEl->getAttribute('data-graphic-fallback');
        if ($fallback !== '') {
            $config['graphicFallback'] = mb_substr($fallback, 0, 200);
        }
        $statusMap = $graphicEl->getAttribute('data-graphic-status-map');
        if ($statusMap !== '') {
            $decodedMap = json_decode($statusMap, true);
            if (\is_array($decodedMap)) {
                $config['graphicStatusMap'] = mb_substr((string) json_encode($decodedMap, JSON_UNESCAPED_UNICODE), 0, 4000);
            }
        }
        $branches = $graphicEl->getAttribute('data-graphic-branches');
        if ($branches !== '') {
            $decodedBranches = json_decode($branches, true);
            if (\is_array($decodedBranches)) {
                $cleanBranches = [];
                foreach ($decodedBranches as $branch) {
                    if (!\is_array($branch)) {
                        continue;
                    }
                    $cleanBranches[] = [
                        'match' => \is_array($branch['match'] ?? null) ? $branch['match'] : null,
                        'text' => mb_substr((string) ($branch['text'] ?? ''), 0, 200),
                    ];
                }
                $config['graphicBranches'] = mb_substr(
                    (string) json_encode($cleanBranches, JSON_UNESCAPED_UNICODE),
                    0,
                    20000
                );
            }
        }
        // 文字字号（鼠标等比缩放时写入）/ text font size written by proportional resize
        $textNode = $xpath->query(
            ".//*[contains(concat(' ', normalize-space(@class), ' '), ' ef-graphic-text ')]",
            $graphicEl
        )->item(0);
        if ($textNode instanceof \DOMElement) {
            $textStyle = $textNode->getAttribute('style');
            if (preg_match('/font-size:\s*([0-9.]+)px/i', $textStyle, $fm)) {
                $config['graphicTextFontSize'] = max(8.0, min(200.0, (float) $fm[1]));
            } else {
                unset($config['graphicTextFontSize']);
            }
        }

        $svgNode = $xpath->query(".//*[local-name()='svg']", $graphicEl)->item(0);
        if ($svgNode instanceof \DOMElement) {
            $svg = $dom->saveXML($svgNode);
            if (\is_string($svg) && $svg !== '') {
                $clean = $svgSanitizer->sanitize($svg);
                if (null !== $clean) {
                    $config['graphicSvg'] = $clean;
                }
            }
        }

        return $config;
    }

    /**
     * 归一化画布 data-choices / normalize canvas choices JSON.
     *
     * @return array<int, array{value: string, label: string}>
     */
    private function normalizeChoicesJson(string $json): array
    {
        $decoded = json_decode($json, true);
        if (!\is_array($decoded)) {
            return [];
        }

        $choices = [];
        $seenValues = [];
        foreach ($decoded as $choice) {
            if (!\is_array($choice)) {
                continue;
            }
            $label = trim((string) ($choice['label'] ?? ''));
            $value = trim((string) ($choice['value'] ?? ''));
            if ('' === $value) {
                $value = $label;
            }
            if ('' === $label) {
                $label = $value;
            }
            if ('' === $value || isset($seenValues[$value])) {
                continue;
            }
            $seenValues[$value] = true;
            $parent = trim((string) ($choice['parent'] ?? ''));
            $row = ['value' => $value, 'label' => $label];
            if ('' !== $parent && $parent !== $value) {
                $row['parent'] = $parent;
            }
            $choices[] = $row;
        }

        // 只允许引用排在前面的选项，天然避免环 / only allow earlier parents, avoiding cycles
        $seenOrder = [];
        foreach ($choices as &$choiceRow) {
            $parent = (string) ($choiceRow['parent'] ?? '');
            if ('' !== $parent && !isset($seenOrder[$parent])) {
                unset($choiceRow['parent']);
            }
            $seenOrder[$choiceRow['value']] = true;
        }
        unset($choiceRow);

        return $choices;
    }

    /**
     * 读取独立控件字段类型：从标签所在字段行的控件节点取 data-field-type。
     * Read the standalone field type from the widget node within the same field row.
     */
    private function readStandaloneFieldType(\DOMXPath $xpath, \DOMNode $labelNode): string
    {
        $widget = $xpath->query(
            "ancestor::*[contains(@class, 'editor-field-row')][1]//div[contains(@class, 'ef-form-widget')][@data-field-type]",
            $labelNode
        )->item(0);

        if ($widget instanceof \DOMElement) {
            return trim($widget->getAttribute('data-field-type'));
        }

        // 自由定位的图形被移出了字段行：按字段名在全画布找回控件。
        // A free graphic lives outside its field row: find the widget by field name.
        $fieldName = preg_replace('/[^A-Za-z0-9_.-]/', '', (string) $labelNode->getAttribute('data-field-name'));
        if ($fieldName === '') {
            return '';
        }
        $escaped = "'" . $fieldName . "'";
        $moved = $xpath->query("//*[@data-field-name={$escaped}][@data-field-type]")->item(0);
        if ($moved instanceof \DOMElement) {
            return trim($moved->getAttribute('data-field-type'));
        }
        $graphic = $xpath->query("//*[@data-field-name={$escaped}]//*[contains(@class, 'ef-graphic')]")->item(0);
        if ($graphic instanceof \DOMElement) {
            return 'graphic';
        }

        return '';
    }

    private function getViewEntityMap(): array
    {
        return [
            'company_edit_form' => [
                'fqn' => 'App\Entity\Organization\Company',
                'template' => 'admin/org/companyEdit.html.twig',
            ],
            'company_structure_form' => [
                'fqn' => 'App\Entity\Organization\Corporation',
                'template' => 'admin/org/corporationEdit.html.twig',
            ],
            'department_edit_form' => [
                'fqn' => 'App\Entity\Organization\Department',
                'template' => 'admin/org/departmentEdit.html.twig',
            ],
            'position_edit_form' => [
                'fqn' => 'App\Entity\Organization\Position',
                'template' => 'admin/org/position/edit_drawer.html.twig',
            ],
            'position_level_edit_form' => [
                'fqn' => 'App\Entity\Organization\PositionLevel',
                'template' => 'admin/org/position/level_edit_drawer.html.twig',
            ],
            'employee_edit_form' => [
                'fqn' => 'App\Entity\Organization\Employee',
                'template' => 'employee/edit_drawer.html.twig',
            ],
        ];
    }

    /**
     * 重置 ViewField：删除旧的，按需从 EntityProperty 重新创建
     *
     * @param string[]|null $fields 可选字段白名单（只创建这些字段，按此顺序）
     */
    private function resetViewFields(
        View $view,
        Entity $entity,
        EntityManagerInterface $em,
        ?array $fields = null
    ): void {
        $oldFields = $em->getRepository(ViewField::class)->findBy(['view' => $view]);
        foreach ($oldFields as $old) {
            $em->remove($old);
        }
        $em->flush();

        $properties = $em->getRepository(EntityProperty::class)
            ->findBy(['entity' => $entity], ['orderNum' => 'ASC']);

        if ($fields !== null) {
            $fieldsMap = array_flip($fields);
            $filtered = [];
            foreach ($properties as $prop) {
                if (isset($fieldsMap[$prop->getPropertyName()])) {
                    $filtered[$prop->getPropertyName()] = $prop;
                }
            }
            $ordered = [];
            foreach ($fields as $name) {
                if (isset($filtered[$name])) {
                    $ordered[] = $filtered[$name];
                }
            }
            $properties = $ordered;
        }

        foreach ($properties as $i => $prop) {
            $field = new ViewField();
            $field->setView($view);
            $field->setEntity($entity);
            $field->setFieldName($prop->getPropertyName());
            $field->setFieldLabel($prop->getComment() ?: $prop->getPropertyName());
            $field->setFieldType($prop->getType());
            $field->setSortOrder($i);

            $fieldConfig = [];
            if ($prop->getValidation()) {
                $fieldConfig['validation'] = $prop->getValidation();
            }
            if ($prop->getFormOptions()) {
                $fieldConfig['formOptions'] = $prop->getFormOptions();
            }
            if ($prop->getTargetEntity()) {
                $fieldConfig['class'] = $prop->getTargetEntity();
            }
            if ($prop->getHeight() !== null) {
                $h = $prop->getHeight();
                if ($prop->getType() === 'text' && $h > 20) {
                    $h = max(1, (int) round($h / 14));
                }
                $fieldConfig['height'] = $h;
            } else {
                $fieldConfig['height'] = 36;
            }
            if ($prop->getRounded() !== null) {
                $fieldConfig['rounded'] = $prop->getRounded();
            } else {
                $fieldConfig['rounded'] = true;
            }
            $field->setConfig(!empty($fieldConfig) ? $fieldConfig : null);

            $em->persist($field);
        }
    }

    /**
     * 自动创建视图并绑定实体（不存在则创建，已存在则直接绑定）
     */
    #[Route(
        '/api/admin/platform/view/auto-bind',
        name: 'api_platform_view_auto_bind',
        methods: ['POST']
    )]
    public function autoBindView(
        Request $request,
        EntityManagerInterface $em
    ): ApiResponse {
        $payload = $request->toArray();
        $viewName = $payload['viewName'] ?? '';
        $viewLabel = $payload['viewLabel'] ?? $viewName;
        $entityFqn = $payload['entityFqn'] ?? '';
        $fields = $payload['fields'] ?? null;

        if (!$viewName || !$entityFqn) {
            return ApiResponse::error('msg.view.binding_required', 400);
        }

        $map = $this->getViewEntityMap();
        $entry = $map[$viewName] ?? null;
        if (!$entry || $entry['fqn'] !== $entityFqn) {
            return ApiResponse::error('msg.view.unsupported_binding', 400);
        }

        // 查找或创建视图
        $view = $em->getRepository(View::class)->findOneBy([
            'name' => $viewName,
            'builtIn' => true,
        ]);

        if (!$view) {
            $view = new View();
            $view->setName($viewName);
            $view->setLabel($viewLabel);
            $view->setType('view');
            $view->setBuiltIn(true);

            $root = $em->getRepository(View::class)->findOneBy(['name' => 'root']);
            if (!$root) {
                $root = new View();
                $root->setName('root');
                $root->setLabel('Root');
                $root->setType('root');
                $em->persist($root);
                $em->flush();
            }
            $view->setParent($root);

            if (!empty($entry['template'])) {
                $view->setTemplate($entry['template']);
            }

            $em->persist($view);
            $em->flush();
        }

        $entity = $em->getRepository(Entity::class)->findOneBy(['fqn' => $entityFqn]);
        if (!$entity) {
            return ApiResponse::error("未找到实体: {$entityFqn}", 404);
        }

        $view->setFormEntity($entity);

        // 视图专属 sectionConfig
        if ($viewName === 'employee_edit_form') {
            $view->setSectionConfig([
                'contentWidth' => 'full-width',
                'columns' => 2,
                'fieldLayout' => 'vertical',
            ]);
        } else {
            $view->setSectionConfig([
                'contentWidth' => 'boxed',
                'width' => 480,
                'unit' => 'px',
            ]);
        }

        $this->resetViewFields($view, $entity, $em, $fields);

        // 视图专属字段配置
        if ($viewName === 'employee_edit_form') {
            $fullWidthFields = ['email', 'mobile', 'company'];
            foreach ($fullWidthFields as $fname) {
                $field = $em->getRepository(ViewField::class)->findOneBy([
                    'view' => $view,
                    'fieldName' => $fname,
                ]);
                if ($field) {
                    $cfg = $field->getConfig() ?? [];
                    $cfg['colSpan'] = 2;
                    $field->setConfig($cfg);
                }
            }
            $companyField = $em->getRepository(ViewField::class)->findOneBy([
                'view' => $view,
                'fieldName' => 'company',
            ]);
            if ($companyField) {
                $cfg = $companyField->getConfig() ?? [];
                $cfg['sectionDivider'] = true;
                $cfg['sectionHeader'] = 'employee.detail.info.org.title';
                $companyField->setConfig($cfg);
                $em->flush();
            }
        }

        $em->flush();

        return ApiResponse::success(json_encode([
            'message' => 'msg.view.created_bound',
            'viewId' => $view->getId(),
            'entityId' => $entity->getId(),
        ]));
    }

    /**
     * 绑定视图到实体
     *
     * 前端可不传 entityId，服务端根据视图名自动匹配对应实体
     * 绑定时会重置 ViewField 配置，从 EntityProperty 重新创建标准字段
     */
    #[Route(
        '/api/admin/platform/view/{id}/bind-entity',
        name: 'api_platform_view_bind_entity',
        methods: ['POST']
    )]
    public function bindEntity(
        string $id,
        Request $request,
        EntityManagerInterface $em
    ): ApiResponse {
        $payload = $request->toArray();
        $entityId = $payload['entityId'] ?? null;

        $view = $em->getRepository(View::class)->find($id);
        if (!$view) {
            return ApiResponse::error('msg.view.not_found', 404);
        }

        if (!$entityId) {
            $map = $this->getViewEntityMap();
            $entry = $map[$view->getName()] ?? null;
            if (!$entry) {
                return ApiResponse::error('msg.view.no_auto_entity', 400);
            }
            $entity = $em->getRepository(Entity::class)->findOneBy(['fqn' => $entry['fqn']]);
            if (!$entity) {
                return ApiResponse::error("未找到实体: {$entry['fqn']}", 404);
            }
            if ($entry['template']) {
                $view->setTemplate($entry['template']);
            }
        } else {
            $entity = $em->getRepository(Entity::class)->find($entityId);
            if (!$entity) {
                return ApiResponse::error('msg.view.entity_not_found', 404);
            }
        }

        $view->setFormEntity($entity);

        // 重置 sectionConfig 为 boxed 默认宽度（绑定即刷新布局）
        $view->setSectionConfig([
            'contentWidth' => 'boxed',
            'width' => 480,
            'unit' => 'px',
        ]);

        $fields = $payload['fields'] ?? null;
        $this->resetViewFields($view, $entity, $em, $fields);

        $em->flush();

        return ApiResponse::success(json_encode([
            'message' => 'msg.view.bound_reset',
            'viewId' => $view->getId(),
            'entityId' => $entity->getId(),
        ]));
    }

    /**
     * 解除绑定视图
     */
    #[Route(
        '/api/admin/platform/view/{id}/unbind-entity',
        name: 'api_platform_view_unbind_entity',
        methods: ['POST']
    )]
    public function unbindEntity(
        string $id,
        EntityManagerInterface $em
    ): ApiResponse {
        $view = $em->getRepository(View::class)->find($id);
        if (!$view) {
            return ApiResponse::error('msg.view.not_found', 404);
        }

        $view->setFormEntity(null);
        $view->setTemplate(null);
        $em->flush();

        return ApiResponse::success(json_encode([
            'message' => 'msg.view.unbound',
            'viewId' => $view->getId(),
        ]));
    }

    /**
     * 移动树状节点（视图/文件夹）到目标文件夹下
     */
    #[Route(
        '/api/admin/platform/view/move',
        name: 'api_platform_view_move',
        methods: ['POST']
    )]
    public function moveView(
        Request $request,
        EntityManagerInterface $em
    ): ApiResponse {
        $payload = $request->toArray();
        $nodeId = $payload['nodeId'] ?? null;
        $parentId = $payload['parentId'] ?? null;
        $siblingId = $payload['siblingId'] ?? null;

        if (!$nodeId) {
            return ApiResponse::error('msg.view.node_id_required', 400);
        }

        $repo = $em->getRepository(View::class);
        $node = $repo->find($nodeId);
        if (!$node) {
            return ApiResponse::error('msg.view.node_not_found', 404);
        }
        if ($node->getType() === 'root') {
            return ApiResponse::error('msg.view.root_not_movable', 400);
        }

        if ($siblingId) {
            $sibling = $repo->find($siblingId);
            if (!$sibling) {
                return ApiResponse::error('msg.view.target_sibling_missing', 404);
            }
            $repo->persistAsPrevSiblingOf($node, $sibling);
        } elseif ($parentId) {
            $parent = $repo->find($parentId);
            if (!$parent) {
                return ApiResponse::error('msg.view.target_folder_missing', 404);
            }
            if (!in_array($parent->getType(), ['root', 'folder'], true)) {
                return ApiResponse::error('只能移动到文件夹或根节点下', 400);
            }
            $repo->persistAsLastChildOf($node, $parent);
        } else {
            $root = $repo->findOneBy(['type' => 'root']);
            if ($root) {
                $repo->persistAsLastChildOf($node, $root);
            }
        }

        $em->flush();

        return ApiResponse::success(json_encode([
            'message' => 'msg.view.node_moved',
            'nodeId' => $nodeId,
            'parentId' => $parentId,
            'siblingId' => $siblingId,
        ]));
    }

    #[Route(
        '/api/admin/platform/view/save-general-config',
        name: 'api_platform_view_save_general_config',
        methods: ['POST']
    )]
    public function saveGeneralConfig(
        Request $request,
        #[Autowire('%kernel.project_dir%')] string $projectDir
    ): ApiResponse {
        $payload = $request->toArray();
        $configDir = $projectDir . '/var/data';
        $configFile = $configDir . '/view_editor_config.json';

        if (!is_dir($configDir)) {
            mkdir($configDir, 0755, true);
        }

        file_put_contents($configFile, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));

        return ApiResponse::success(json_encode(['message' => 'msg.view.config_saved']));
    }

    #[Route(
        '/api/admin/platform/view/get-general-config',
        name: 'api_platform_view_get_general_config',
        methods: ['GET']
    )]
    public function getGeneralConfig(
        #[Autowire('%kernel.project_dir%')] string $projectDir
    ): ApiResponse {
        $configFile = $projectDir . '/var/data/view_editor_config.json';

        if (!file_exists($configFile)) {
            return ApiResponse::success(json_encode([]));
        }

        $content = file_get_contents($configFile);
        $data = json_decode($content, true) ?: [];

        return ApiResponse::success(json_encode($data));
    }

    /**
     * 删除视图/文件夹（递归软删所有子节点）→ 移入回收站，文件保留以便恢复。
     */
    #[Route(
        '/api/admin/platform/view/{id}/delete',
        name: 'api_platform_view_delete',
        methods: ['POST']
    )]
    public function deleteView(
        string $id,
        EntityManagerInterface $em,
        \App\Service\Platform\View\ViewPathResolver $pathResolver
    ): ApiResponse {
        $view = $em->getRepository(View::class)->find($id);
        if (!$view) {
            return ApiResponse::error('msg.view.not_found', 404);
        }

        if ($view->getType() === 'root') {
            return ApiResponse::error('根节点不可删除', 400);
        }

        try {
            $em->getConnection()->beginTransaction();

            $repo = $em->getRepository(View::class);
            // 获取所有后代节点（由浅到深）
            $descendants = $repo->getChildren($view, false, null, 'ASC', true);
            // 按 level 从深到浅排序
            usort($descendants, fn($a, $b) => $b->getLvl() - $a->getLvl());

            // 统计受影响版本与文件（移入回收站前）
            $versionCount = 0;
            $fileCount = 0;
            $viewCount = 0;
            foreach ($descendants as $node) {
                if ($node->getType() !== 'view') {
                    continue;
                }
                $viewCount++;
                $versionCount += count(array_filter($node->getVersions()->toArray(), fn($vv) => !$vv->getDeletedAt()));
                foreach ($node->getVersions() as $vv) {
                    if ($vv->getDeletedAt()) {
                        continue;
                    }
                    $dir = $pathResolver->versionedDir($node, $vv->getVersion());
                    if (is_dir($dir)) {
                        foreach (['design.twig', 'html.twig'] as $ext) {
                            if (file_exists($dir . '/' . $node->getName() . '.' . $ext)) {
                                $fileCount++;
                            }
                        }
                    }
                }
            }

            foreach ($descendants as $node) {
                $node->setFormEntity(null);
                $node->setParent(null);
                $em->remove($node);
            }

            $em->flush();
            $em->getConnection()->commit();

            return ApiResponse::success(json_encode([
                'message' => 'msg.view.trashed',
                'deletedCount' => count($descendants),
                'viewCount' => $viewCount,
                'versionCount' => $versionCount,
                'fileCount' => $fileCount,
            ]));
        } catch (\Exception $e) {
            $em->getConnection()->rollBack();
            return ApiResponse::error($translator->trans('msg.view.delete_failed') . $e->getMessage(), 500);
        }
    }

    /**
     * 回收站列表（软删节点）
     */
    #[Route(
        '/api/admin/platform/view/trash',
        name: 'api_platform_view_trash',
        methods: ['GET']
    )]
    public function trash(EntityManagerInterface $em, \App\Service\Platform\View\ViewPathResolver $pathResolver): ApiResponse
    {
        $em->getFilters()->disable('softdeleteable');
        $repo = $em->getRepository(View::class);

        // 顶层软删节点（父节点未软删或为空），避免重复列出子树
        $qb = $repo->createQueryBuilder('v')
            ->where('v.deletedAt IS NOT NULL')
            ->orderBy('v.deletedAt', 'DESC');
        $nodes = $qb->getQuery()->getResult();

        $items = [];
        foreach ($nodes as $node) {
            if ($node->getType() === 'root') {
                continue;
            }
            // 若父节点也在回收站中，只列顶层（父节点）
            if ($node->getParent() && $node->getParent()->getDeletedAt()) {
                continue;
            }

            $versionCount = 0;
            $fileCount = 0;
            foreach ($node->getVersions() as $vv) {
                if ($vv->getDeletedAt()) {
                    continue;
                }
                $versionCount++;
                $dir = $pathResolver->versionedDir($node, $vv->getVersion());
                if (is_dir($dir)) {
                    foreach (['design.twig', 'html.twig'] as $ext) {
                        if (file_exists($dir . '/' . $node->getName() . '.' . $ext)) {
                            $fileCount++;
                        }
                    }
                }
            }

            $items[] = [
                'id' => (string) $node->getId(),
                'name' => $node->getName(),
                'label' => $node->getLabel() ?: $node->getName(),
                'type' => $node->getType(),
                'versionCount' => $versionCount,
                'fileCount' => $fileCount,
                'deletedAt' => $node->getDeletedAt()?->format('Y-m-d H:i'),
            ];
        }

        return ApiResponse::success(json_encode(['items' => $items]));
    }

    /**
     * 恢复回收站节点（递归恢复后代）
     */
    #[Route(
        '/api/admin/platform/view/trash/{id}/restore',
        name: 'api_platform_view_trash_restore',
        methods: ['POST']
    )]
    public function restore(string $id, EntityManagerInterface $em): ApiResponse
    {
        $em->getFilters()->disable('softdeleteable');
        $repo = $em->getRepository(View::class);
        $node = $repo->find($id);
        if (!$node) {
            return ApiResponse::error('', 404, '记录不存在');
        }

        // 若原父节点仍在回收站中，恢复到根目录（父节点置空）
        if ($node->getParent() && $node->getParent()->getDeletedAt()) {
            $node->setParent(null);
        }

        $this->restoreRecursive($node, $em);
        $em->flush();

        return ApiResponse::success(json_encode(['message' => 'msg.view.restored']));
    }

    private function restoreRecursive(\App\Entity\Platform\View $node, EntityManagerInterface $em): void
    {
        $node->setDeletedAt(null);
        $em->persist($node);
        foreach ($node->getChildren() as $child) {
            $this->restoreRecursive($child, $em);
        }
    }

    /**
     * 彻底删除回收站节点（DB + 磁盘文件目录），不可恢复
     */
    #[Route(
        '/api/admin/platform/view/trash/{id}/purge',
        name: 'api_platform_view_trash_purge',
        methods: ['POST']
    )]
    public function purge(string $id, EntityManagerInterface $em, \App\Service\Platform\View\ViewPathResolver $pathResolver): ApiResponse
    {
        $em->getFilters()->disable('softdeleteable');
        $repo = $em->getRepository(View::class);
        $node = $repo->find($id);
        if (!$node) {
            return ApiResponse::error('', 404, '记录不存在');
        }

        try {
            $em->getConnection()->beginTransaction();

            // 收集所有节点（含后代）
            $nodes = $repo->getChildren($node, false, null, 'ASC', true);
            $allIds = array_map(fn($n) => $n->getId(), $nodes);

            // 删除磁盘视图目录
            $fs = new \Symfony\Component\Filesystem\Filesystem();
            $baseDir = $pathResolver->baseDir();
            foreach ($nodes as $n) {
                $relPath = trim((string) $n->getPath(), '/');
                // 仅当 path 非空且位于 baseDir 内时删除，防止空 path 误删整个目录
                if ($relPath === '') {
                    continue;
                }
                $viewDir = $baseDir . $relPath;
                $resolved = realpath($viewDir);
                if ($resolved !== false && str_starts_with($resolved, realpath($baseDir)) && $fs->exists($viewDir)) {
                    $fs->remove($viewDir);
                }
            }

            // 硬删相关记录（绕过软删监听器）
            $conn = $em->getConnection();
            $idList = implode(',', array_map(fn($id) => $conn->quote((string) $id), $allIds));
            $conn->executeStatement("DELETE FROM platform_view_field WHERE view_id IN ($idList)");
            $conn->executeStatement("DELETE FROM platform_view_version WHERE view_id IN ($idList)");
            $conn->executeStatement("DELETE FROM platform_ai_view_task WHERE view_id IN ($idList)");
            $conn->executeStatement("DELETE FROM platform_view WHERE id IN ($idList)");

            $em->getConnection()->commit();

            return ApiResponse::success(json_encode([
                'message' => 'msg.view.permanently_deleted',
                'purgedCount' => count($allIds),
            ]));
        } catch (\Exception $e) {
            $em->getConnection()->rollBack();
            return ApiResponse::error($translator->trans('msg.view.permanent_delete_failed') . $e->getMessage(), 500);
        }
    }
}
