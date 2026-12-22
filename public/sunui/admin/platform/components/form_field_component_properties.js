(function() {
    'use strict';

    let currentLabel = null;
    let bgPicker = null;
    let regularBgPicker = null;
    let descColorPicker = null;
    let graphicColorPicker = null;
    let graphicTextColorPicker = null;
    let dvColorPicker = null;
    let progressColorPicker = null;
    let progressTrackColorPicker = null;
    let dvColorApply = null;

    // 属性标签旁的问号提示 / help icon next to property labels.
    // 使用组件自带的轻量 tooltip（见文件底部），不依赖 SunTip，也不受面板 overflow 裁剪。
    // Uses the component's own lightweight tooltip (see bottom of file); it does not rely
    // on SunTip and is not clipped by the panel's overflow.
    function helpTip(key) {
        const text = t(key).replace(/"/g, '&quot;');
        return `<span class="property-help" data-tip="${text}" aria-label="${text}"><i class="fa-solid fa-circle-question"></i></span>`;
    }

    // 轻量 HTML 转义（AI 返回内容插入提示区）/ minimal HTML escaping for AI output.
    function escHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function generateHTML() {
        return `
            <div id="form-label-properties" style="display: none;">
                <div class="property-group compact" id="label-field-group">
                    <div class="property-group-title">${t('formFieldComp.m35')}<span id="field-type-badge" class="ef-field-type-badge"></span></div>
                    <div class="property-item p-row">
                        <span class="property-label">${t('formFieldComp.m36')}</span>
                        <div class="property-control">
                            <span id="form-label-field-name" style="color: #999; font-size: 12px; line-height: 20px;"></span>
                        </div>
                    </div>
                    <div class="property-item compact" id="prop-item-field-alias">
                        <div class="property-label">${t('formFieldComp.fieldAlias')} <span style="color: #f5222d;">*</span></div>
                        <div class="property-control">
                            <input type="text" id="form-field-alias" class="ef-input ef-input-size-small" placeholder="${t('formFieldComp.fieldAliasHint')}" style="width: 100%;" maxlength="50" autocomplete="off">
                            <div id="form-field-alias-error" style="display: none; color: #f5222d; font-size: 11px; margin-top: 4px;"></div>
                        </div>
                    </div>
                    <div class="property-item compact" id="prop-item-label-text">
                        <div class="property-label">${t('formFieldComp.m37')}</div>
                        <div class="property-control">
                            <input type="text" id="form-label-text" class="ef-input ef-input-size-small" placeholder="${t('formFieldComponentPropsJs.js1')}" style="width: 100%;">
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="widget-properties-group">
                    <div class="property-group-title">${t('formFieldComp.m38')}</div>
                    <div class="property-item compact" data-property="placeholder">
                        <div class="property-label">${t('formFieldComp.m39')}</div>
                        <div class="property-control">
                            <input type="text" id="form-placeholder" class="ef-input ef-input-size-small" placeholder="${t('formFieldComponentPropsJs.js2')}" style="width: 100%;">
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="use-locale" style="display: none;">
                        <span class="property-label">${t('formFieldComp.useLocale')}${helpTip('formFieldComp.useLocaleTip')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-use-locale-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-use-locale" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="date-format" style="display: none;">
                        <div class="property-label">${t('formFieldComp.dateFormat')}</div>
                        <div class="property-control">
                            <select id="form-date-format" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="week-multiple" style="display: none;">
                        <span class="property-label">${t('formFieldComp.weekMultiple')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-week-multiple-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-week-multiple" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="month-multiple" style="display: none;">
                        <span class="property-label">${t('formFieldComp.monthMultiple')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-month-multiple-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-month-multiple" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="calendar-events" style="display: none;">
                        <span class="property-label">${t('formFieldComp.showCalendarEvents')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-calendar-events-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-calendar-events" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="height">
                        <div class="property-label">${t('formFieldComp.m40')}</div>
                        <div class="property-control slider-with-input">
                            <div class="slider-container">
                                <input type="range" id="form-height" min="1" max="20" value="3" class="property-slider" step="1">
                            </div>
                            <input type="number" id="form-height-value" value="3" min="1" max="20" class="property-input" style="width: 55px;">
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="rounded">
                        <span class="property-label">${t('formFieldComp.m41')}</span>
                        <div class="property-control">
                            <span class="ef-switch-label" id="form-rounded-label" style="margin-right: 6px; font-size: 12px;">${t('formFieldComp.m42')}</span>
                            <div class="ef-switch ef-switch-type-circle" id="form-rounded-wrapper" aria-checked="true">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-rounded" value="1">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="border">
                        <span class="property-label">${t('formFieldComp.borderShow')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-border-wrapper" aria-checked="true">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-border" value="1">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="required">
                        <span class="property-label">${t('formFieldComp.m43')}</span>
                        <div class="property-control" style="display: flex; align-items: center; justify-content: flex-end;">
                            <span class="ef-switch-label" id="form-required-label" style="margin-right: 6px; font-size: 12px;">${t('formFieldComp.m44')}</span>
                            <span id="form-required-bg-group" style="margin-right: 10px; display: none; align-items: center;">
                                <span style="font-size: 12px; color: #666;">${t('formFieldComp.m45')}</span>
                                <span class="ef-input-wrapper ef-input-rounded" style="padding: 2px; width: auto; cursor: pointer; margin-left: 4px;" id="form-required-bg-trigger">
                                    <span id="form-required-bg-preview" style="display: block; width: 32px; height: 20px; background-color: #FFF2E8; border-radius: 2px;"></span>
                                </span>
                            </span>
                            <div class="ef-switch ef-switch-type-circle" id="form-required-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-required" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="regular-bg" style="display: none;">
                        <span class="property-label">${t('formFieldComp.m46')}</span>
                        <div class="property-control">
                            <span class="ef-input-wrapper ef-input-rounded" style="padding: 2px; width: auto; cursor: pointer;" id="form-regular-bg-trigger">
                                <span id="form-regular-bg-preview" style="display: block; width: 32px; height: 20px; background-color: #FFFFFF; border-radius: 2px;"></span>
                            </span>
                        </div>
                    </div>
                    <div id="option-source-group" style="display: none; border-top: 1px dashed #eee; margin-top: 8px; padding-top: 8px;">
                        <div class="property-item compact">
                            <div class="property-label">${t('formFieldComp.optionMode')}</div>
                            <div class="property-control">
                                <select id="form-option-mode" class="ef-input ef-input-size-small" style="width: 100%;">
                                    <option value="inline">${t('optionMgmt.fields.inline')}</option>
                                    <option value="ref">${t('optionMgmt.fields.ref')}</option>
                                </select>
                            </div>
                        </div>
                        <div class="property-item compact" id="prop-item-option-set" style="display: none;">
                            <div class="property-label">${t('formFieldComp.optionSet')}</div>
                            <div class="property-control ef-option-set-row">
                                <button type="button" class="ef-option-set-trigger" id="form-option-set-trigger" aria-haspopup="dialog">
                                    <span class="ef-option-set-trigger-main">
                                        <span class="ef-option-set-trigger-name" id="form-option-set-name">—</span>
                                        <span class="ef-option-set-trigger-code" id="form-option-set-code"></span>
                                    </span>
                                    <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
                                </button>
                                <select id="form-option-set" class="ef-option-set-native" tabindex="-1" aria-hidden="true"></select>
                                <button type="button" class="btn secondary small ef-option-rename-btn" id="form-option-rename" title="${t('formFieldComp.optionRenameTitle')}"><i class="fa-solid fa-pen"></i></button>
                            </div>
                        </div>
                        <div class="property-item compact" id="prop-item-choices" style="display: none; align-items: flex-start;">
                            <div class="property-label">${t('formFieldComp.choices')}${helpTip('formFieldComp.choiceAutoValueTip')}</div>
                            <div class="property-control ef-choice-editor">
                                <button type="button" class="btn secondary small ef-choice-config-trigger" id="form-choice-config-trigger">
                                    <i class="fa-solid fa-list-check"></i>
                                    <span>${t('formFieldComp.choiceConfigButton')}</span>
                                    <em id="form-choice-count"></em>
                                </button>
                                <div id="form-choice-tree-hint" class="ef-choice-tree-hint" style="display: none;"></div>
                            </div>
                        </div>
                        <div class="property-item p-row" data-property="select-multiple" style="display: none;">
                            <span class="property-label">${t('formFieldComp.selectMultiple')}</span>
                            <div class="property-control">
                                <div class="ef-switch ef-switch-type-circle" id="form-select-multiple-wrapper" aria-checked="false">
                                    <div class="ef-switch-handle"></div>
                                    <input type="hidden" id="form-select-multiple" value="0">
                                </div>
                            </div>
                        </div>
                        <div class="property-item p-row" data-property="select-searchable" style="display: none;">
                            <span class="property-label">${t('formFieldComp.selectSearchable')}</span>
                            <div class="property-control">
                                <div class="ef-switch ef-switch-type-circle" id="form-select-searchable-wrapper" aria-checked="false">
                                    <div class="ef-switch-handle"></div>
                                    <input type="hidden" id="form-select-searchable" value="0">
                                </div>
                            </div>
                        </div>
                        <div class="property-item p-row" data-property="select-clearable" style="display: none;">
                            <span class="property-label">${t('formFieldComp.selectClearable')}</span>
                            <div class="property-control">
                                <div class="ef-switch ef-switch-type-circle" id="form-select-clearable-wrapper" aria-checked="false">
                                    <div class="ef-switch-handle"></div>
                                    <input type="hidden" id="form-select-clearable" value="0">
                                </div>
                            </div>
                        </div>
                        <div class="property-item p-row" data-property="select-tree" style="display: none;">
                            <span class="property-label">${t('formFieldComp.selectTree')}</span>
                            <div class="property-control">
                                <div class="ef-switch ef-switch-type-circle" id="form-select-tree-wrapper" aria-checked="false">
                                    <div class="ef-switch-handle"></div>
                                    <input type="hidden" id="form-select-tree" value="0">
                                </div>
                            </div>
                        </div>
                        <div class="property-item p-row" data-property="select-tree-expand" style="display: none;">
                            <span class="property-label">${t('formFieldComp.selectTreeExpand')}</span>
                            <div class="property-control">
                                <div class="ef-switch ef-switch-type-circle" id="form-select-tree-expand-wrapper" aria-checked="false">
                                    <div class="ef-switch-handle"></div>
                                    <input type="hidden" id="form-select-tree-expand" value="0">
                                </div>
                            </div>
                        </div>
                        <div class="property-item p-row ef-option-promote-item">
                            <span class="property-label"></span>
                            <div class="property-control ef-option-promote">
                                <button type="button" class="btn secondary small" id="form-option-promote"><i class="fa-solid fa-arrow-up-right-dots"></i> ${t('optionMgmt.fields.promote')}</button>
                                <div class="ef-option-promote-hint">${t('formFieldComp.optionPromoteHint')}</div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact ef-text-props" id="field-desc-group" style="display: none;">
                    <div class="property-group-title"><i class="fa-regular fa-message"></i>${t('formFieldComp.textBlockTitle')}</div>
                    <div class="property-item compact" data-property="desc-text">
                        <div class="property-label">${t('formFieldComp.descText')}</div>
                        <div class="property-control">
                            <textarea id="form-desc-text" class="ef-text-content-input" rows="3" placeholder="${t('formFieldComp.descTextHint')}"></textarea>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="desc-multiline">
                        <span class="property-label">${t('formFieldComp.textMultiline')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-desc-multiline-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-desc-multiline" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="desc-rows" style="display: none;">
                        <div class="property-label">${t('formFieldComp.textRows')}</div>
                        <div class="property-control">
                            <span class="ef-input-wrapper ef-input-rounded ef-input-h32" style="width: 100%;">
                                <input type="number" id="form-desc-rows" class="ef-input" min="1" max="20" step="1">
                                <span class="ef-input-suffix" style="color: #94a3b8;">${t('formFieldComp.textRowsUnit')}</span>
                            </span>
                        </div>
                    </div>
                    <div class="ef-text-props-row">
                        <div class="property-item compact" data-property="desc-font-size">
                            <div class="property-label">${t('formFieldComp.descFontSize')}</div>
                            <div class="property-control">
                                <span class="ef-input-wrapper ef-input-rounded ef-input-h32" style="width: 100%;">
                                    <input type="number" id="form-desc-font-size" class="ef-input" min="8" max="72" step="1">
                                    <span class="ef-input-suffix" style="color: #94a3b8;">px</span>
                                </span>
                            </div>
                        </div>
                        <div class="property-item compact" data-property="desc-color">
                            <div class="property-label">${t('formFieldComp.descColor')}</div>
                            <div class="property-control">
                                <button type="button" class="ef-text-color-btn" id="form-desc-color-trigger" title="${t('formFieldComp.descColor')}">
                                    <span class="ef-text-color-dot" id="form-desc-color-preview" style="background-color: #334155;"></span>
                                    <span class="ef-text-color-hex" id="form-desc-color-hex">#334155</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="desc-align">
                        <div class="property-label">${t('formFieldComp.descAlign')}</div>
                        <div class="property-control">
                            <div class="ef-text-align-seg" id="form-desc-align-group" role="group" aria-label="${t('formFieldComp.descAlign')}">
                                <button type="button" data-value="left" title="${t('formFieldComp.sectionAlignLeft')}"><i class="fa-solid fa-align-left"></i></button>
                                <button type="button" data-value="center" title="${t('formFieldComp.sectionAlignCenter')}"><i class="fa-solid fa-align-center"></i></button>
                                <button type="button" data-value="right" title="${t('formFieldComp.sectionAlignRight')}"><i class="fa-solid fa-align-right"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="desc-link">
                        <div class="property-label">${t('formFieldComp.textLink')}</div>
                        <div class="property-control" style="width: 100%;">
                            <span class="ef-text-link-box">
                                <i class="fa-solid fa-link"></i>
                                <input type="text" id="form-desc-link" placeholder="https://">
                            </span>
                        </div>
                        <div class="ef-text-props-hint">${t('formFieldComp.textLinkHint')}</div>
                    </div>
                    <div class="property-item compact" data-property="desc-link-target" style="display: none;">
                        <div class="property-label">${t('formFieldComp.textLinkTarget')}</div>
                        <div class="property-control">
                            <div class="ef-text-target-seg" id="form-desc-link-target-group" role="group" aria-label="${t('formFieldComp.textLinkTarget')}">
                                <button type="button" data-value="blank" class="is-active">${t('formFieldComp.textLinkTargetBlank')}</button>
                                <button type="button" data-value="self">${t('formFieldComp.textLinkTargetSelf')}</button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact ef-badge-props" id="field-badge-group" style="display: none;">
                    <div class="property-group-title"><i class="fa-solid fa-certificate"></i>${t('formFieldComp.graphicTitle')}</div>
                    <div class="property-item compact" data-property="graphic-preset">
                        <div class="property-label">${t('formFieldComp.graphicLibrary')}</div>
                        <div class="ef-graphic-library" id="form-graphic-library"></div>
                        <div class="ef-graphic-current" id="form-graphic-current"></div>
                    </div>
                    <div class="property-item compact" data-property="graphic-text">
                        <div class="property-label">${t('formFieldComp.graphicText')}</div>
                        <div class="property-control">
                            <textarea id="form-graphic-text" class="ef-text-content-input" rows="2" style="width: 100%;" placeholder="${t('formFieldComp.graphicTextHint')}"></textarea>
                        </div>
                    </div>
                    <div class="ef-text-props-row">
                        <div class="property-item compact" data-property="graphic-color">
                            <div class="property-label">${t('formFieldComp.graphicColor')}</div>
                            <div class="property-control">
                                <button type="button" class="ef-text-color-btn" id="form-graphic-color-trigger">
                                    <span class="ef-text-color-dot" id="form-graphic-color-preview" style="background-color: #165DFF;"></span>
                                    <span class="ef-text-color-hex" id="form-graphic-color-hex">#165DFF</span>
                                </button>
                            </div>
                        </div>
                        <div class="property-item compact" data-property="graphic-text-color">
                            <div class="property-label">${t('formFieldComp.graphicTextColor')}</div>
                            <div class="property-control">
                                <button type="button" class="ef-text-color-btn" id="form-graphic-text-color-trigger">
                                    <span class="ef-text-color-dot" id="form-graphic-text-color-preview" style="background-color: #ffffff;"></span>
                                    <span class="ef-text-color-hex" id="form-graphic-text-color-hex">#FFFFFF</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="graphic-size">
                        <div class="property-label">${t('formFieldComp.graphicSize')}</div>
                        <div class="property-control">
                            <div class="ef-text-target-seg" id="form-graphic-size-group" role="group" aria-label="${t('formFieldComp.graphicSize')}">
                                <button type="button" data-value="small">${t('formFieldComp.badgeSmall')}</button>
                                <button type="button" data-value="medium" class="is-active">${t('formFieldComp.badgeMedium')}</button>
                                <button type="button" data-value="large">${t('formFieldComp.badgeLarge')}</button>
                            </div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="graphic-width">
                        <div class="property-label">${t('formFieldComp.graphicWidth')}</div>
                        <div class="property-control">
                            <span class="ef-input-wrapper ef-input-rounded ef-input-h32">
                                <input type="number" id="form-graphic-width" class="ef-input ef-input-size-small" min="40" max="1200" step="1" style="width: 100%;">
                                <span class="ef-input-suffix">px</span>
                            </span>
                        </div>
                        <div class="ef-text-props-hint">${t('formFieldComp.graphicWidthHint')}</div>
                    </div>
                    <div class="property-item compact" data-property="graphic-svg" style="display: none;">
                        <div class="property-label">${t('formFieldComp.graphicSvg')}</div>
                        <div class="property-control">
                            <textarea id="form-graphic-svg" class="ef-text-content-input" rows="4" style="width: 100%;" placeholder="&lt;svg ...&gt;&lt;/svg&gt;"></textarea>
                        </div>
                        <div style="display: flex; gap: 8px; margin-top: 8px;">
                            <button type="button" class="btn secondary small" id="form-graphic-svg-apply">${t('formFieldComp.graphicSvgApply')}</button>
                        </div>
                        <div class="ef-text-props-hint">${t('formFieldComp.graphicSvgHint')}</div>
                    </div>
                    <div class="property-item compact" data-property="graphic-ai">
                        <div class="property-label">${t('formFieldComp.graphicAi')}</div>
                        <div class="property-control">
                            <textarea id="form-graphic-ai-prompt" class="ef-text-content-input" rows="2" style="width: 100%;" placeholder="${t('formFieldComp.graphicAiHint')}"></textarea>
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px; margin-top: 8px;">
                            <button type="button" class="btn primary small" id="form-graphic-ai-generate"><i class="fa-solid fa-wand-magic-sparkles" style="margin-right: 4px;"></i>${t('formFieldComp.graphicAiGenerate')}</button>
                            <span id="form-graphic-ai-status" class="ef-text-props-hint" style="margin-top: 0;"></span>
                        </div>
                    </div>
                </div>
                <div class="property-group compact ef-graphic-bind-props" id="field-graphic-bind-group" style="display: none;">
                    <div class="property-group-title"><i class="fa-solid fa-stamp"></i>${t('formFieldComp.graphicBehaviorTitle')}</div>

                    <div class="ef-graphic-block">
                        <div class="ef-graphic-block-title">${t('formFieldComp.graphicPlacementTitle')}</div>
                        <div class="property-item compact" data-property="graphic-position">
                            <div class="property-label">${t('formFieldComp.graphicPosition')}</div>
                            <div class="property-control">
                                <div class="ef-text-target-seg" id="form-graphic-position-group" role="group" aria-label="${t('formFieldComp.graphicPosition')}">
                                    <button type="button" data-value="flow" class="is-active"><i class="fa-solid fa-table-cells-large"></i><span>${t('formFieldComp.graphicPositionFlow')}</span></button>
                                    <button type="button" data-value="free"><i class="fa-solid fa-up-down-left-right"></i><span>${t('formFieldComp.graphicPositionFree')}</span></button>
                                </div>
                            </div>
                            <div class="ef-text-props-hint">${t('formFieldComp.graphicPositionHint')}</div>
                        </div>
                        <div class="ef-text-props-row" data-property="graphic-xy" style="display: none; margin-top: 8px;">
                            <div class="property-item compact">
                                <div class="property-label">${t('formFieldComp.graphicPositionX')}</div>
                                <div class="property-control">
                                    <span class="ef-input-wrapper ef-input-rounded ef-input-h32">
                                        <input type="number" id="form-graphic-x" class="ef-input ef-input-size-small" step="1" style="width: 100%;">
                                        <span class="ef-input-suffix">px</span>
                                    </span>
                                </div>
                            </div>
                            <div class="property-item compact">
                                <div class="property-label">${t('formFieldComp.graphicPositionY')}</div>
                                <div class="property-control">
                                    <span class="ef-input-wrapper ef-input-rounded ef-input-h32">
                                        <input type="number" id="form-graphic-y" class="ef-input ef-input-size-small" step="1" style="width: 100%;">
                                        <span class="ef-input-suffix">px</span>
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="ef-graphic-block">
                        <div class="ef-graphic-block-title">${t('formFieldComp.graphicContentTitle')}</div>
                        <div class="property-item compact" data-property="graphic-bind">
                            <div class="property-label">${t('formFieldComp.graphicBindSource')}</div>
                            <div class="property-control">
                                <div id="form-graphic-bind-host"></div>
                            </div>
                            <div class="ef-text-props-hint">${t('formFieldComp.graphicBindHint')}</div>
                        </div>
                        <div class="property-item compact" data-property="graphic-bind-status" style="display: none;">
                            <div class="property-label">${t('formFieldComp.graphicBindStatusPreview')}</div>
                            <div class="property-control">
                                <div id="form-graphic-status-preview-host"></div>
                            </div>
                            <div class="ef-text-props-hint">${t('formFieldComp.graphicBindStatusHint')}</div>
                        </div>
                        <div class="property-item compact" data-property="graphic-bind-field" style="display: none;">
                            <div class="property-label">${t('formFieldComp.graphicBindFieldLabel')}</div>
                            <div class="property-control">
                                <div id="form-graphic-bind-field-host"></div>
                            </div>
                            <div class="property-label" style="margin-top: 10px;">${t('formFieldComp.graphicBindTemplate')}</div>
                            <div class="property-control">
                                <span class="ef-input-wrapper ef-input-rounded ef-input-h32">
                                    <input type="text" id="form-graphic-bind-template" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="${t('formFieldComp.graphicBindTemplateExample')}">
                                </span>
                            </div>
                            <div class="ef-text-props-hint">${t('formFieldComp.graphicBindTemplateHint')}</div>
                        </div>
                        <div class="property-item compact" data-property="graphic-bind-conditions" style="display: none;">
                            <div class="property-label">${t('formFieldComp.graphicBindConditions')}</div>
                            <div id="form-graphic-branches" class="ef-graphic-branches"></div>
                            <button type="button" class="btn secondary small ef-graphic-add-branch" id="form-graphic-add-branch"><i class="fa-regular fa-plus"></i>${t('formFieldComp.graphicBindAddBranch')}</button>
                            <div class="ef-text-props-hint">${t('formFieldComp.graphicBindConditionsHint')}</div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-color-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.colorTitle')}</div>
                    <div class="property-item p-row" data-property="color-allow-clear">
                        <span class="property-label">${t('formFieldComp.colorAllowClear')}${helpTip('formFieldComp.colorAllowClearTip')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-color-allow-clear-wrapper" aria-checked="true">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-color-allow-clear" value="1">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="color-show-value">
                        <span class="property-label">${t('formFieldComp.colorShowValue')}${helpTip('formFieldComp.colorShowValueTip')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-color-show-value-wrapper" aria-checked="true">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-color-show-value" value="1">
                            </div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-common-group">
                    <div class="property-group-title">${t('formFieldComp.commonTitle')}</div>
                    <div class="property-item compact" data-property="description">
                        <div class="property-label">${t('formFieldComp.description')}${helpTip('formFieldComp.descriptionTip')}</div>
                        <div class="property-control">
                            <input type="text" id="form-description" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="${t('formFieldComp.descriptionHint')}">
                        </div>
                    </div>
                    <div class="property-item compact" data-property="default-value">
                        <div class="property-label">${t('formFieldComp.defaultValue')}${helpTip('formFieldComp.defaultValueTip')}</div>
                        <div class="property-control">
                            <div id="form-default-value-control" style="width: 100%;"></div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="hide-label">
                        <span class="property-label">${t('formFieldComp.hideLabel')}${helpTip('formFieldComp.hideLabelTip')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-hide-label-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-hide-label" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="readonly">
                        <span class="property-label">${t('formFieldComp.readonly')}${helpTip('formFieldComp.readonlyTip')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-readonly-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-readonly" value="0">
                            </div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-condition-group">
                    <div class="property-group-title">${t('formFieldComp.condTitle')}</div>
                    <div class="property-item p-row" data-property="in-condition">
                        <span class="property-label">${t('formFieldComp.inCondition')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-in-condition-wrapper" aria-checked="true">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-in-condition" value="1">
                            </div>
                        </div>
                    </div>
                    <div class="ef-prop-hint">${t('formFieldComp.inConditionHint')}</div>
                    <div class="property-item compact" data-property="show-condition">
                        <div class="property-label">${t('formFieldComp.showCondition')}</div>
                        <div class="property-control">
                            <div class="ef-cond-box">
                                <div id="form-condition-summary" class="ef-cond-summary">${t('formFieldComp.condNone')}</div>
                                <button type="button" class="ef-cond-edit-btn" id="form-condition-edit">
                                    <i class="fa-solid fa-sliders"></i><span>${t('formFieldComp.condEdit')}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-org-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.orgTitle')}</div>
                    <div class="property-item p-row" data-property="org-default-current">
                        <span class="property-label" id="form-default-current-label">${t('formFieldComp.orgDefaultCurrent')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-default-current-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-default-current" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="org-multiple">
                        <span class="property-label">${t('formFieldComp.orgMultiple')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-multiple-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-multiple" value="0">
                            </div>
                        </div>
                    </div>

                    <div class="property-item compact" data-property="org-display-fields" style="display: none;">
                        <div class="property-label" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                            <span>${t('formFieldComp.orgDisplayFields')}</span>
                            <button type="button" class="ef-field-picker-toggle" data-target="#form-display-fields"
                                    style="border:none;background:transparent;color:#155eef;font-size:12px;cursor:pointer;padding:0;">${t('formFieldComp.fieldPickerExpand')}</button>
                        </div>
                        <div class="property-control">
                            <div id="form-display-fields" style="display: none; flex-wrap: wrap; gap: 6px 12px;"></div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="org-entity-link">
                        <span class="property-label">${t('formFieldComp.entityLink')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-entity-link-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-entity-link" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="org-entity-link-fields" style="display: none;">
                        <div class="property-label" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                            <span>${t('formFieldComp.entityLinkFields')}</span>
                            <button type="button" class="ef-field-picker-toggle" data-target="#form-entity-link-fields"
                                    style="border:none;background:transparent;color:#155eef;font-size:12px;cursor:pointer;padding:0;">${t('formFieldComp.fieldPickerExpand')}</button>
                        </div>
                        <div class="property-control">
                            <div id="form-entity-link-fields" style="display: none; flex-wrap: wrap; gap: 6px 12px;"></div>
                        </div>
                        <div class="ef-prop-hint">${t('formFieldComp.entityLinkHint')}</div>
                    </div>
                </div>
                <div class="property-group compact" id="field-scope-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.scopeTitle')}</div>
                    <div data-property="scope-ref">
                        <div class="property-item compact">
                            <div class="property-label">${t('formFieldComp.scopeMode')}</div>
                            <div class="property-control">
                                <div id="form-scope-ref" style="width: 100%;"></div>
                            </div>
                        </div>
                        <div class="ef-prop-hint">${t('formFieldComp.scopeHint')}</div>
                    </div>
                </div>
                <div class="property-group compact" id="field-date-scope-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.scopeTitle')}</div>
                    <div class="property-item compact">
                        <div class="property-label">${t('formFieldComp.dateScopeRange')}</div>
                        <div class="property-control">
                            <input type="text" id="form-date-range" class="ef-input ef-input-size-small daterange-picker" readonly
                                   data-format="YYYY-MM-DD" placeholder="${t('formFieldComp.dateScopePlaceholder')}" style="width: 100%;">
                        </div>
                    </div>
                    <div class="ef-prop-hint">${t('formFieldComp.dateScopeHint')}</div>
                </div>
                <div class="property-group compact" id="field-week-scope-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.scopeTitle')}</div>
                    <div class="property-item compact">
                        <div class="property-label">${t('formFieldComp.weekScopeWeeks')}</div>
                        <div class="property-control">
                            <div class="ef-form-widget" id="week-scope-widget" data-field-type="week" data-multiple="true">
                                <span class="ef-input-wrapper ef-input-size-small ef-input-with-icon" style="height: 32px; min-height: 32px;">
                                    <input type="week" id="week-scope-input" class="ef-input ef-input-size-small week-picker" readonly placeholder="${t('formFieldComp.weekScopePlaceholder')}">
                                    <i class="fa-regular fa-calendar-plus ef-input-icon-btn is-static"></i>
                                </span>
                            </div>
                        </div>
                    </div>
                    <div class="ef-prop-hint">${t('formFieldComp.weekScopeHint')}</div>
                </div>
                <div class="property-group compact" id="field-month-scope-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.scopeTitle')}</div>
                    <div class="property-item compact">
                        <div class="property-label">${t('formFieldComp.monthScopeMonths')}</div>
                        <div class="property-control">
                            <div class="ef-form-widget" id="month-scope-widget" data-field-type="month" data-multiple="true">
                                <span class="ef-input-wrapper ef-input-size-small ef-input-with-icon" style="height: 32px; min-height: 32px;">
                                    <input type="month" id="month-scope-input" class="ef-input ef-input-size-small month-picker" readonly placeholder="${t('formFieldComp.monthScopePlaceholder')}">
                                    <i class="fa-regular fa-calendar-minus ef-input-icon-btn is-static"></i>
                                </span>
                            </div>
                        </div>
                    </div>
                    <div class="ef-prop-hint">${t('formFieldComp.monthScopeHint')}</div>
                </div>
                <div class="property-group compact" id="field-time-scope-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.scopeTitle')}</div>
                    <div class="property-item compact">
                        <div class="property-label">${t('formFieldComp.timeScopeRange')}</div>
                        <div class="property-control" style="display: flex; align-items: center; gap: 6px;">
                            <input type="text" id="form-min-time" class="ef-input ef-input-size-small time-picker" data-format="HH:mm" readonly autocomplete="off" placeholder="HH:mm" style="flex: 1; min-width: 0;">
                            <span style="color: #94a3b8;">~</span>
                            <input type="text" id="form-max-time" class="ef-input ef-input-size-small time-picker" data-format="HH:mm" readonly autocomplete="off" placeholder="HH:mm" style="flex: 1; min-width: 0;">
                        </div>
                    </div>
                    <div class="ef-prop-hint">${t('formFieldComp.timeScopeHint')}</div>
                </div>
                <div class="property-group compact" id="field-datalink-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.dataLinkTitle')}</div>
                    <div class="property-item compact" data-property="link-conflict" style="display: none;">
                        <div class="ef-text-warning" id="form-link-conflict-warning" style="color: #f5222d; font-size: 12px; line-height: 1.5;"></div>
                    </div>
                    <div class="property-item p-row" data-property="link-enabled">
                        <span class="property-label">${t('formFieldComp.dataLinkEnabled')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-link-enabled-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-link-enabled" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="link-source" style="display: none;">
                        <div class="property-label">${t('formFieldComp.dataLinkSource')}</div>
                        <div class="property-control">
                            <select id="form-link-source" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="link-attribute" style="display: none;">
                        <div class="property-label">${t('formFieldComp.dataLinkAttribute')}</div>
                        <div class="property-control">
                            <select id="form-link-attribute" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-number-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.numberTitle')}</div>
                    <div class="property-item compact" data-property="number-mode" style="display: none;">
                        <div class="property-label">${t('formFieldComp.numberMode')}</div>
                        <div class="property-control">
                            <select id="form-number-mode" class="ef-input ef-input-size-small" style="width: 100%;">
                                <option value="number">${t('formControl.number')}</option>
                                <option value="money">${t('formControl.money')}</option>
                            </select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="number-scale">
                        <div class="property-label">${t('formFieldComp.numberScale')}</div>
                        <div class="property-control">
                            <input type="number" id="form-scale" min="0" max="6" class="ef-input ef-input-size-small" style="width: 100%;">
                        </div>
                    </div>
                    <div class="property-item compact" data-property="number-range">
                        <div class="property-label">${t('formFieldComp.numberRange')}</div>
                        <div class="property-control" style="display: flex; gap: 6px;">
                            <input type="number" id="form-min" class="ef-input ef-input-size-small" placeholder="${t('formFieldComp.numberMin')}" style="width: 50%;">
                            <input type="number" id="form-max" class="ef-input ef-input-size-small" placeholder="${t('formFieldComp.numberMax')}" style="width: 50%;">
                        </div>
                    </div>
                    <div class="property-item compact" data-property="number-currency">
                        <div class="property-label">${t('formFieldComp.numberCurrency')}</div>
                        <div class="property-control">
                            <input type="text" id="form-currency" class="ef-input ef-input-size-small" placeholder="CNY" style="width: 100%;">
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="number-grouping">
                        <span class="property-label">${t('formFieldComp.numberGrouping')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-grouping-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-grouping" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="number-uppercase">
                        <span class="property-label">${t('formFieldComp.numberUppercase')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-uppercase-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-uppercase" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="duration-from">
                        <div class="property-label">${t('formFieldComp.durationFrom')}</div>
                        <div class="property-control">
                            <select id="form-duration-from" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="duration-to">
                        <div class="property-label">${t('formFieldComp.durationTo')}</div>
                        <div class="property-control">
                            <select id="form-duration-to" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="duration-unit">
                        <div class="property-label">${t('formFieldComp.durationUnit')}</div>
                        <div class="property-control">
                            <select id="form-duration-unit" class="ef-input ef-input-size-small" style="width: 100%;">
                                <option value="day">${t('formFieldComp.durationDay')}</option>
                                <option value="hour">${t('formFieldComp.durationHour')}</option>
                                <option value="minute">${t('formFieldComp.durationMinute')}</option>
                            </select>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="duration-editable">
                        <span class="property-label">${t('formFieldComp.durationEditable')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-duration-editable-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-duration-editable" value="0">
                            </div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-section-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.sectionTitle')}</div>
                    <div class="property-item compact" data-property="section-title">
                        <div class="property-label">${t('formFieldComp.sectionLabel')}</div>
                        <div class="property-control">
                            <input type="text" id="form-section-title" class="ef-input ef-input-size-small" style="width: 100%;">
                        </div>
                    </div>
                    <div class="property-item compact" data-property="section-align">
                        <div class="property-label">${t('formFieldComp.sectionAlign')}</div>
                        <div class="property-control">
                            <select id="form-section-align" class="ef-input ef-input-size-small" style="width: 100%;">
                                <option value="left">${t('formFieldComp.sectionAlignLeft')}</option>
                                <option value="center">${t('formFieldComp.sectionAlignCenter')}</option>
                                <option value="right">${t('formFieldComp.sectionAlignRight')}</option>
                            </select>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="section-divider">
                        <span class="property-label">${t('formFieldComp.sectionDivider')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-section-divider-wrapper" aria-checked="true">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-section-divider" value="1">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="section-expanded">
                        <span class="property-label">${t('formFieldComp.sectionExpanded')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-section-expanded-wrapper" aria-checked="true">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-section-expanded" value="1">
                            </div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-formula-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.formulaTitle')}</div>
                    <div class="property-item compact" data-property="formula-expr">
                        <div class="ef-formula-box">
                            <span class="ef-formula-fx" aria-hidden="true">fx</span>
                            <div class="ef-formula-summary-wrap">
                                <div class="ef-formula-summary is-empty" id="form-formula-summary"></div>
                                <div class="ef-formula-status" id="form-formula-status" role="status" aria-live="polite"></div>
                            </div>
                            <button type="button" class="ef-formula-edit-btn" id="form-formula-open" aria-haspopup="dialog">
                                <i class="fa-solid fa-calculator"></i><span>${t('formulaEditor.configure')}</span>
                            </button>
                        </div>
                    </div>
                    <div class="ef-formula-hint">${t('formFieldComp.formulaHint')}</div>
                    <textarea id="form-formula" class="ef-formula-value" rows="1" spellcheck="false" tabindex="-1" aria-hidden="true"></textarea>
                </div>
                <div class="property-group compact" id="field-progress-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.progressTitle')}</div>
                    <div class="property-item compact" data-property="progress-source">
                        <div class="property-label">${t('formFieldComp.progressSource')}</div>
                        <div class="property-control">
                            <select id="form-progress-source" class="ef-input ef-input-size-small" style="width: 100%;">
                                <option value="fixed">${t('formFieldComp.progressSourceFixed')}</option>
                                <option value="field">${t('formFieldComp.progressSourceField')}</option>
                                <option value="ratio">${t('formFieldComp.progressSourceRatio')}</option>
                            </select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="progress-value">
                        <div class="property-label">${t('formFieldComp.progressValue')}</div>
                        <div class="property-control">
                            <input type="number" id="form-progress-value" class="ef-input ef-input-size-small" style="width: 100%;" min="0" max="1" step="0.01" value="0.6">
                            <div id="form-progress-value-hint" style="font-size: 12px; color: #94a3b8; margin-top: 4px;"></div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="progress-field">
                        <div class="property-label">${t('formFieldComp.progressField')}</div>
                        <div class="property-control">
                            <select id="form-progress-field" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="progress-current">
                        <div class="property-label">${t('formFieldComp.progressCurrent')}</div>
                        <div class="property-control">
                            <select id="form-progress-current" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="progress-total">
                        <div class="property-label">${t('formFieldComp.progressTotal')}</div>
                        <div class="property-control">
                            <select id="form-progress-total" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="progress-scale">
                        <div class="property-label">${t('formFieldComp.progressScale')}</div>
                        <div class="property-control">
                            <select id="form-progress-scale" class="ef-input ef-input-size-small" style="width: 100%;">
                                <option value="ratio">${t('formFieldComp.progressScaleRatio')}</option>
                                <option value="percent">${t('formFieldComp.progressScalePercent')}</option>
                            </select>
                            <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">${t('formFieldComp.progressScaleHint')}</div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="progress-show-text">
                        <div class="property-label">${t('formFieldComp.progressShowText')}</div>
                        <div class="property-control">
                            <select id="form-progress-show-text" class="ef-input ef-input-size-small" style="width: 100%;">
                                <option value="right">${t('formFieldComp.progressTextRight')}</option>
                                <option value="inside">${t('formFieldComp.progressTextInside')}</option>
                                <option value="above">${t('formFieldComp.progressTextAbove')}</option>
                                <option value="none">${t('formFieldComp.progressTextNone')}</option>
                            </select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="progress-decimals">
                        <div class="property-label">${t('formFieldComp.progressDecimals')}</div>
                        <div class="property-control">
                            <select id="form-progress-decimals" class="ef-input ef-input-size-small" style="width: 100%;">
                                <option value="0">0</option>
                                <option value="1">1</option>
                                <option value="2">2</option>
                            </select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="progress-height">
                        <div class="property-label">${t('formFieldComp.progressHeight')}</div>
                        <div class="property-control">
                            <input type="number" id="form-progress-height" class="ef-input ef-input-size-small" style="width: 100%;" min="4" max="32" step="1" value="8">
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="progress-rounded">
                        <span class="property-label">${t('formFieldComp.progressRounded')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-progress-rounded-wrapper" aria-checked="true">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-progress-rounded" value="1">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="progress-color">
                        <span class="property-label">${t('formFieldComp.progressColor')}</span>
                        <div class="property-control">
                            <span class="ef-input-wrapper ef-input-rounded" style="padding: 2px; width: auto; cursor: pointer;" id="form-progress-color-trigger">
                                <span id="form-progress-color-preview" style="display: block; width: 32px; height: 20px; background-color: #3370ff; border-radius: 2px;"></span>
                            </span>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="progress-track-color">
                        <span class="property-label">${t('formFieldComp.progressTrackColor')}</span>
                        <div class="property-control">
                            <span class="ef-input-wrapper ef-input-rounded" style="padding: 2px; width: auto; cursor: pointer;" id="form-progress-track-color-trigger">
                                <span id="form-progress-track-color-preview" style="display: block; width: 32px; height: 20px; background-color: #e2e8f0; border-radius: 2px;"></span>
                            </span>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="progress-empty-text">
                        <div class="property-label">${t('formFieldComp.progressEmptyText')}</div>
                        <div class="property-control">
                            <input type="text" id="form-progress-empty-text" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="—">
                        </div>
                    </div>
                    <div class="property-item compact">
                        <div style="font-size: 12px; color: #94a3b8;">${t('formFieldComp.progressHint')}</div>
                    </div>
                </div>
                <div class="property-group compact" id="field-link-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.linkTitle')}</div>
                    <div class="property-item compact" data-property="link-url">
                        <div class="property-label">${t('formFieldComp.linkUrl')}</div>
                        <div class="property-control">
                            <input type="text" id="form-link-url" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="https://">
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-entityref-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.entityRefTitle')}</div>
                    <div class="property-item compact" data-property="entity-class">
                        <div class="property-label">${t('formFieldComp.entityClass')}</div>
                        <div class="property-control">
                            <input type="text" id="form-entity-class" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="App\Entity\...">
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-relation-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.relationTitle')}</div>
                    <div class="property-item compact" data-property="relation-source">
                        <div class="property-label">${t('formFieldComp.relationSource')}</div>
                        <div class="property-control">
                            <select id="form-relation-source" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="relation-column">
                        <div class="property-label">${t('formFieldComp.relationColumn')}</div>
                        <div class="property-control">
                            <select id="form-relation-column" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                        </div>
                    </div>
                    <div class="ef-text-props-row" style="margin-top: 4px;">
                        <div class="property-item compact" data-property="relation-agg">
                            <div class="property-label">${t('formFieldComp.relationAggregate')}</div>
                            <div class="property-control">
                                <select id="form-relation-agg" class="ef-input ef-input-size-small" style="width: 100%;">
                                    <option value="sum">${t('formFieldComp.relationAggSum')}</option>
                                    <option value="count">${t('formFieldComp.relationAggCount')}</option>
                                    <option value="avg">${t('formFieldComp.relationAggAvg')}</option>
                                    <option value="min">${t('formFieldComp.relationAggMin')}</option>
                                    <option value="max">${t('formFieldComp.relationAggMax')}</option>
                                </select>
                            </div>
                        </div>
                        <div class="property-item compact" data-property="relation-scale">
                            <div class="property-label">${t('formFieldComp.relationScale')}</div>
                            <div class="property-control">
                                <span class="ef-input-wrapper ef-input-rounded ef-input-h32">
                                    <input type="number" id="form-relation-scale" class="ef-input ef-input-size-small" min="0" max="10" step="1" value="2" style="width: 100%;">
                                </span>
                            </div>
                        </div>
                    </div>
                    <div class="ef-text-props-hint">${t('formFieldComp.relationHint')}</div>
                </div>
                <div class="property-group compact" id="field-phone-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.phoneTitle')}</div>
                    <div class="property-item compact" data-property="phone-rule">
                        <div class="property-label">${t('formFieldComp.phoneRule')}${helpTip('formFieldComp.phoneRuleTip')}</div>
                        <div class="property-control">
                            <select id="form-phone-rule" class="ef-input ef-input-size-small" style="width: 100%;">
                                <option value="mobile">${t('formFieldComp.phoneRuleMobile')}</option>
                                <option value="landline">${t('formFieldComp.phoneRuleLandline')}</option>
                                <option value="both">${t('formFieldComp.phoneRuleBoth')}</option>
                                <option value="international">${t('formFieldComp.phoneRuleInternational')}</option>
                                <option value="custom">${t('formFieldComp.phoneRuleCustom')}</option>
                                <option value="none">${t('formFieldComp.phoneRuleNone')}</option>
                            </select>
                        </div>
                    </div>
                    <div class="property-item compact" id="prop-phone-regex" data-property="phone-regex" style="display: none;">
                        <div class="property-label">${t('formFieldComp.phoneRegex')}</div>
                        <div class="property-control">
                            <input type="text" id="form-phone-regex" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="${t('formFieldComp.phoneRegexHint')}">
                        </div>
                    </div>
                    <div class="property-item compact" data-property="phone-test">
                        <div class="property-label">${t('formFieldComp.phoneTest')}</div>
                        <div class="property-control">
                            <input type="text" id="form-phone-test" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="${t('formFieldComp.phoneTestHint')}">
                            <div id="form-phone-test-result" style="font-size: 12px; margin-top: 4px; line-height: 1.4;"></div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="phone-candidates">
                        <div class="property-label">${t('formFieldComp.phoneCandidates')}</div>
                        <div class="property-control">
                            <div id="form-phone-candidates" style="display: flex; flex-direction: column; gap: 4px;"></div>
                            <div id="form-phone-candidates-empty" style="font-size: 12px; color: #94a3b8;">${t('formFieldComp.phoneCandidatesEmpty')}</div>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="phone-ai">
                        <div class="property-label">${t('formFieldComp.phoneAiTitle')}</div>
                        <div class="property-control" style="display: flex; flex-direction: column; gap: 6px;">
                            <textarea id="form-phone-ai-prompt" class="ef-input ef-input-size-small" rows="2" style="width: 100%;" placeholder="${t('formFieldComp.phoneAiPromptHint')}"></textarea>
                            <button type="button" class="btn secondary small" id="form-phone-ai-generate" style="align-self: flex-start;">${t('formFieldComp.phoneAiGenerate')}</button>
                            <div id="form-phone-ai-result" style="display: none; font-size: 12px; line-height: 1.5; word-break: break-word;"></div>
                        </div>
                    </div>
                    <div class="property-item compact">
                        <div style="font-size: 12px; color: #94a3b8;">${t('formFieldComp.phoneHint')}</div>
                    </div>
                </div>
                <div class="property-group compact" id="field-collection-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.collectionTitle')}</div>
                    <div class="property-item compact">
                        <div class="property-label">${t('formFieldComp.collectionFields')}</div>
                        <div class="property-control">
                            <div id="form-entry-fields" style="display: flex; flex-direction: column; gap: 6px;"></div>
                            <button type="button" class="btn secondary small" id="form-entry-field-add" style="margin-top: 6px;">${t('formFieldComp.collectionAddField')}</button>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="collection-allow-add">
                        <span class="property-label">${t('formFieldComp.collectionAllowAdd')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-collection-allow-add-wrapper" aria-checked="true">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-collection-allow-add" value="1">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="collection-allow-delete">
                        <span class="property-label">${t('formFieldComp.collectionAllowDelete')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-collection-allow-delete-wrapper" aria-checked="true">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-collection-allow-delete" value="1">
                            </div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="label-layout-group">
                    <div class="property-group-title">${t('formFieldComp.m47')}</div>
                    <div class="property-item compact" data-property="col-span">
                        <div class="property-label">${t('formFieldComp.m48')}</div>
                        <div class="property-control slider-with-input">
                            <div class="slider-container">
                                <input type="range" id="form-col-span" min="1" max="4" value="1" class="property-slider">
                            </div>
                            <input type="number" id="form-col-span-value" value="1" min="1" max="4" class="property-input" style="width: 55px;">
                        </div>
                    </div>
                    <div class="property-item compact" data-property="label-col">
                        <div class="property-label">${t('formFieldComp.m49')}</div>
                        <div class="property-control slider-with-input">
                            <div class="slider-container">
                                <input type="range" id="form-label-col" min="1" max="23" value="8" class="property-slider">
                            </div>
                            <input type="number" id="form-label-col-value" value="8" min="1" max="23" class="property-input" style="width: 55px;">
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function setBg(el, bg) {
        if (!el) return;
        if (bg) {
            el.style.setProperty('background-color', bg);
        } else {
            el.style.removeProperty('background-color');
        }
    }

    // 从标签/行/控件本身解析出控件节点（表格布局没有 .editor-field-row）
    // Resolve the widget node from a label/row/the widget itself (table layouts have no field row).
    function widgetOf($el) {
        if (!$el || !$el.length) return $();
        if ($el.hasClass('ef-form-widget')) return $el;
        var $in = $el.find('.ef-form-widget').first();
        if ($in.length) return $in;
        var $row = $el.closest('.editor-field-row');
        return $row.length ? $row.find('.ef-form-widget').first() : $();
    }

    /** 解析字段对应的画布控件（表格内独立控件 / 行式字段都适用） */
    function widgetForField($el) {
        if (!$el || !$el.length) { return $(); }
        var $widget = widgetOf($el);
        if ($widget.length) { return $widget; }
        var name = $el.attr('data-field-name') || $el.closest('.editor-field-row').find('[data-field-name]').first().attr('data-field-name') || '';
        if (!name) { return $(); }
        return $('#canvas .ef-form-widget[data-field-name="' + name + '"]').first();
    }

    /** 按面板显示的字段名解析画布控件（最可靠，避免选中态指向模板/游离节点） */
    function panelWidget() {
        var name = $.trim($('#form-label-field-name').text() || '');
        if (name) {
            var $w = $('#canvas .ef-form-widget[data-field-name="' + name + '"]').first();
            if ($w.length) { return $w; }
        }
        return widgetForField(currentLabel);
    }

    /** 是否「文本」控件（新建的 ef-text-block，或旧的说明文字/文本展示/链接）/ is a text block */
    function isTextBlockWidget($widget) {
        if (!$widget || !$widget.length) { return false; }
        if ($widget.hasClass('ef-text-block')) { return true; }
        var type = $widget.attr('data-field-type') || '';
        return type === 'descriptionText' || type === 'staticText' || type === 'link';
    }

    /** 文本内容元素 / content element of a text block */
    function descTextEl($widget) {
        if (!$widget || !$widget.length) { return $(); }
        var $el = $widget.find('.ef-text-block-content, .ef-description-text, .ef-text-block-link').first();
        if ($el.length) { return $el; }
        $el = $widget.children('span, a, div').not('.ef-input-wrapper').first();
        if ($el.length) { $el.addClass('ef-text-block-content'); }
        return $el;
    }

    /** 颜色统一成 #rrggbb（属性面板色板需要）/ normalize a color to #rrggbb */
    function rgbToHexColor(value) {
        if (!value) { return '#334155'; }
        var raw = String(value);
        if (raw.charAt(0) === '#') { return raw; }
        var parts = raw.match(/\d+/g);
        if (!parts || parts.length < 3) { return '#334155'; }
        return '#' + parts.slice(0, 3).map(function (n) {
            var hex = parseInt(n, 10).toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        }).join('');
    }

    /** 读取文本控件当前状态 / read the current text-block state */
    function readTextState($widget) {
        var $el = descTextEl($widget);
        var text = $widget.attr('data-desc-text');
        if (text === undefined) { text = $el.length ? $el.text() : ''; }
        var size = parseInt($widget.attr('data-desc-font-size') || ($el.length ? $el.css('font-size') : ''), 10);
        if (isNaN(size) || size <= 0) { size = 13; }
        var color = rgbToHexColor($widget.attr('data-desc-color') || ($el.length ? $el.css('color') : ''));
        var align = $widget.attr('data-desc-align') || ($el.length ? $el.css('text-align') : '') || 'left';
        if (['left', 'center', 'right'].indexOf(align) === -1) { align = 'left'; }
        var linkUrl = $widget.attr('data-link-url');
        if (linkUrl === undefined && $el.is('a')) { linkUrl = $el.attr('href') || ''; }
        if (linkUrl === 'javascript:void(0)') { linkUrl = ''; }
        var linkTarget = $widget.attr('data-link-target');
        if (linkTarget === undefined && $el.is('a') && $el.attr('target') === '_self') { linkTarget = 'self'; }
        if (linkTarget !== 'self') { linkTarget = 'blank'; }
        return {
            text: text,
            size: size,
            color: color,
            align: align,
            linkUrl: linkUrl || '',
            linkTarget: linkTarget,
            multiline: $widget.attr('data-multiline') === 'true',
            rows: textRows($widget)
        };
    }

    /** 把文本内容/样式/链接同步到字段行标签（保存管线读取标签节点）/ sync to the label node */
    function syncTextToLabel($widget) {
        if (!currentLabel || !currentLabel.length || currentLabel[0] === $widget[0]) { return; }
        var state = readTextState($widget);
        currentLabel.attr('data-desc-text', state.text)
            .attr('data-desc-font-size', state.size)
            .attr('data-desc-color', state.color)
            .attr('data-desc-align', state.align)
            .attr('data-multiline', state.multiline ? 'true' : 'false')
            .attr('data-rows', state.rows);
        if (state.linkUrl) {
            currentLabel.attr('data-link-url', state.linkUrl).attr('data-link-target', state.linkTarget);
        }
        if (state.text) {
            var $label = currentLabel.find('label');
            if ($label.length) { $label.text(state.text); }
        }
    }

    /** 多行文本默认行数（默认 3 行）/ default rows of a multi-line text block */
    function textRows($widget) {
        var rows = parseInt($widget && $widget.attr('data-rows'), 10);
        return (isNaN(rows) || rows < 1) ? 3 : Math.min(20, rows);
    }

    /** 按行数设置多行文本高度 / apply the row count to the multi-line text height */
    function applyTextRows($widget, rows) {
        if (!$widget || !$widget.length) { return; }
        rows = Math.max(1, Math.min(20, parseInt(rows, 10) || 3));
        $widget.attr('data-rows', rows);
        if (currentLabel && currentLabel.length && currentLabel[0] !== $widget[0]) {
            currentLabel.attr('data-rows', rows);
        }
        var $el = descTextEl($widget);
        if (!$el.length) { return; }
        if ($widget.attr('data-multiline') === 'true') {
            var size = parseInt($el.css('font-size'), 10) || 13;
            var lineHeight = Math.round(size * 1.6 * 100) / 100;
            $el.css({ 'line-height': '1.6', 'min-height': (rows * lineHeight) + 'px' });
        } else {
            $el.css({ 'line-height': '', 'min-height': '' });
        }
    }

    /** 更新对齐按钮选中态 / reflect the alignment on the segmented buttons */
    function updateAlignGroup(value) {
        $('#form-desc-align-group button').removeClass('is-active').filter(function () {
            return $(this).attr('data-value') === value;
        }).addClass('is-active');
    }

    /** 更新超链接打开方式选中态 / reflect the hyperlink target */
    function updateLinkTargetGroup(value) {
        $('#form-desc-link-target-group button').removeClass('is-active').filter(function () {
            return $(this).attr('data-value') === value;
        }).addClass('is-active');
    }

    /** 当前超链接打开方式（默认新标签页）/ current hyperlink target (new tab by default) */
    function currentLinkTarget($widget) {
        return ($widget && $widget.attr('data-link-target') === 'self') ? 'self' : 'blank';
    }

    /** 载入文本控件属性 / load text-block properties */
    function loadDescriptionProperties($widget) {
        var state = readTextState($widget);
        $('#form-desc-text').val(state.text);
        $('#form-desc-font-size').val(state.size);
        $('#form-desc-color-preview').css('background-color', state.color);
        $('#form-desc-color-hex').text(String(state.color).toUpperCase());
        if (descColorPicker) { descColorPicker.setColor(state.color); }
        updateAlignGroup(state.align);
        $('#form-desc-link').val(state.linkUrl);
        updateLinkTargetGroup(state.linkTarget);
        $('[data-property="desc-link-target"]').toggle(!!state.linkUrl);
        if (state.linkUrl) { applyTextLink($widget, state.linkUrl, state.linkTarget); }
        $('#form-desc-rows').val(state.rows);
        $('[data-property="desc-rows"]').toggle(state.multiline);
        setSwitchState($('#form-desc-multiline-wrapper'), state.multiline);
    }

    /** 设置超链接；空值表示普通文本；target=blank 新标签页（默认）/ apply the hyperlink */
    function applyTextLink($widget, url, target) {
        if (!$widget || !$widget.length) { return; }
        var value = String(url || '').trim();
        var mode = (target === 'self') ? 'self' : 'blank';
        $widget.attr('data-link-url', value).attr('data-link-target', mode);
        if (currentLabel && currentLabel.length && currentLabel[0] !== $widget[0]) {
            currentLabel.attr('data-link-url', value).attr('data-link-target', mode);
        }
        var $el = descTextEl($widget);
        if (!$el.length) { return; }

        // 旧说明文字是 span：需要超链接时换成 a / legacy span becomes an anchor when linked
        if (value && !$el.is('a')) {
            var $a = $('<a></a>')
                .attr('class', $el.attr('class') || 'ef-text-block-content')
                .attr('style', $el.attr('style') || '')
                .attr('draggable', 'false')
                .text($el.text());
            $el.replaceWith($a);
            $el = $a;
        }
        if ($el.is('a')) {
            if (value) {
                $el.attr('href', value).css({ 'text-decoration': 'underline', 'cursor': 'pointer' });
                if (mode === 'self') {
                    $el.attr('target', '_self').removeAttr('rel');
                } else {
                    $el.attr('target', '_blank').attr('rel', 'noopener noreferrer');
                }
            } else {
                $el.removeAttr('href target rel').css({ 'text-decoration': 'none', 'cursor': 'default' });
            }
        }
    }

    /** 多行文本开关：保留换行 / multi-line: keep line breaks */
    function applyMultiline($widget, on) {
        if (!$widget || !$widget.length) { return; }
        $widget.attr('data-multiline', on ? 'true' : 'false');
        var $el = descTextEl($widget);
        if ($el.length) { $el.css('white-space', on ? 'pre-wrap' : 'normal'); }
        if (currentLabel && currentLabel.length && currentLabel[0] !== $widget[0]) {
            currentLabel.attr('data-multiline', on ? 'true' : 'false');
        }
        // 多行文本默认 3 行；行数可自定义 / multi-line defaults to 3 rows, rows are configurable
        applyTextRows($widget, textRows($widget));
    }

    // ===== 文字图形库 / text graphic library =====
    function graphicEl($widget) {
        if (!$widget || !$widget.length) { return $(); }
        return $widget.find('.ef-graphic').first();
    }

    function graphicEntry(preset) {
        return window.efGraphicEntry ? window.efGraphicEntry(preset) : null;
    }

    function graphicPreset($g) {
        var preset = $g.attr('data-graphic-preset');
        if (preset) { return preset; }
        var kind = $g.attr('data-graphic-kind');
        var legacy = { badge: 'medal', tag: 'luggage-tag', seal: 'seal', stamp: 'stamp', custom: 'custom' };
        return legacy[kind] || 'medal';
    }

    function graphicSize($g) {
        var size = $g.attr('data-graphic-size');
        if (['small', 'medium', 'large'].indexOf(size) !== -1) { return size; }
        if ($g.hasClass('ef-graphic-size-small')) { return 'small'; }
        if ($g.hasClass('ef-graphic-size-large')) { return 'large'; }
        return 'medium';
    }

    function graphicText($g) {
        var text = $g.attr('data-graphic-text');
        if (text === undefined) { text = $g.find('.ef-graphic-text').text(); }
        return text || '';
    }

    function graphicSvgSource($g) {
        var $svg = $g.children('svg').first();
        return $svg.length ? ($svg[0].outerHTML || '') : '';
    }

    function clearGraphicPresetClasses($g) {
        $g.removeClass(function (i, classes) {
            return (String(classes).match(/ef-graphic-preset-\S+/g) || []).join(' ');
        });
    }

    /** 旧徽章转换为文字图形（奖章样式）/ convert a legacy badge into the medal preset */
    function ensureGraphicEl($widget) {
        var $g = graphicEl($widget);
        if ($g.length) { return $g; }
        var $badge = $widget.find('.ef-badge, .ef-label').first();
        if (!$badge.length || !window.efGraphicMarkup) { return $(); }
        var text = $widget.attr('data-badge-text') || $badge.text() || t('formControl.graphicPlaceholder');
        var color = '#165DFF';
        if ($badge.hasClass('ef-label-success')) { color = '#00b42a'; }
        else if ($badge.hasClass('ef-label-warning')) { color = '#ff7d00'; }
        else if ($badge.hasClass('ef-label-danger')) { color = '#f53f3f'; }
        else if ($badge.hasClass('ef-label-info')) { color = '#0fc6c2'; }
        var size = $widget.attr('data-badge-size') || 'medium';
        $widget.empty().append(window.efGraphicMarkup({ preset: 'medal', size: size, color: color, textColor: '#ffffff', text: text }));
        return $widget.find('.ef-graphic').first();
    }

    /** 渲染图形库缩略图 / render the graphic library thumbnails */
    function renderGraphicLibrary() {
        var $grid = $('#form-graphic-library');
        if (!$grid.length || $grid.data('ef-rendered')) { return; }
        var library = window.efGraphicLibrary || [];
        library.forEach(function (entry) {
            var previewSvg = entry.svg || '';
            // 每个缩略图使用独立 id / unique ids per preview
            if (window.efUniqueSvgIds) { previewSvg = window.efUniqueSvgIds(previewSvg); }
            var preview = entry.custom
                ? '<span class="ef-graphic-tile-custom"><i class="fa-solid fa-code"></i></span>'
                : '<span class="ef-graphic-tile-svg" style="color:' + (entry.defaultColor || '#165DFF') + ';">' + previewSvg + '</span>';
            var labelText = t(entry.nameKey);
            var noText = entry.no ? ('#' + entry.no) : '';
            var $tile = $('<button type="button" class="ef-graphic-tile"></button>')
                .attr('data-preset', entry.id)
                .attr('data-no', entry.no || '')
                .attr('title', (noText ? noText + ' · ' : '') + labelText)
                .append(preview);
            if (noText) { $tile.append($('<span class="ef-graphic-tile-no"></span>').text(entry.no)); }
            $tile.append($('<span class="ef-graphic-tile-name"></span>').text(labelText));
            $grid.append($tile);
        });
        $grid.data('ef-rendered', true);
    }

    function updateGraphicLibraryActive(preset) {
        $('#form-graphic-library .ef-graphic-tile').removeClass('is-active').filter(function () {
            return $(this).attr('data-preset') === preset;
        }).addClass('is-active');

        var entry = graphicEntry(preset);
        var $current = $('#form-graphic-current');
        if (!$current.length) { return; }
        if (!entry) {
            $current.text('');
        } else if (entry.custom) {
            $current.text(t('formFieldComp.graphicLibCustom'));
        } else {
            $current.text('#' + entry.no + ' · ' + t(entry.nameKey));
        }
    }

    function updateGraphicSizeGroup(size) {
        $('#form-graphic-size-group button').removeClass('is-active').filter(function () {
            return $(this).attr('data-value') === size;
        }).addClass('is-active');
    }

    /** 同步宽度输入与尺寸按钮（自定义宽度时不点亮任何预设）/ sync width input and preset buttons */
    function syncGraphicWidthUi($widget) {
        var $g = graphicEl($widget);
        if (!$g.length) { return 0; }
        var rect = $g[0].getBoundingClientRect();
        var width = Math.round(rect.width || parseFloat($g.css('width')) || $g.outerWidth() || 0);
        if (width > 0) { $('#form-graphic-width').val(width); }

        var preset = graphicPreset($g);
        var matched = '';
        ['small', 'medium', 'large'].forEach(function (size) {
            var presetWidth = window.efGraphicWidth ? window.efGraphicWidth(preset, size) : 0;
            if (presetWidth && Math.abs(width - presetWidth) <= 1) { matched = size; }
        });
        updateGraphicSizeGroup(matched);
        return width;
    }

    function updateGraphicColorUi(color, textColor) {
        $('#form-graphic-color-preview').css('background-color', color);
        $('#form-graphic-color-hex').text(String(color).toUpperCase());
        if (graphicColorPicker) { graphicColorPicker.setColor(color); }
        $('#form-graphic-text-color-preview').css('background-color', textColor);
        $('#form-graphic-text-color-hex').text(String(textColor).toUpperCase());
        if (graphicTextColorPicker) { graphicTextColorPicker.setColor(textColor); }
    }

    /** 同步图形文字到字段行标签 / sync the graphic text to the label node */
    function syncGraphicToLabel($widget) {
        if (!currentLabel || !currentLabel.length || currentLabel[0] === $widget[0]) { return; }
        var $g = graphicEl($widget);
        var text = $g.length ? graphicText($g) : '';
        if (text) {
            var $label = currentLabel.find('label');
            if ($label.length) { $label.text(text); }
        }
    }

    function replaceGraphic($widget, opts) {
        var $g = ensureGraphicEl($widget);
        if (!$g.length || !window.efGraphicMarkup) { return $(); }
        $g.replaceWith(window.efGraphicMarkup(opts));
        return $widget.find('.ef-graphic').first();
    }

    function applyGraphicPreset($widget, presetId) {
        var $g = ensureGraphicEl($widget);
        if (!$g.length) { return; }

        if (presetId === 'custom') {
            clearGraphicPresetClasses($g);
            $g.attr('data-graphic-preset', 'custom').addClass('ef-graphic-preset-custom');
            loadGraphicProperties($widget);
            return;
        }

        var entry = graphicEntry(presetId) || graphicEntry('medal');
        presetId = entry.id;
        var size = graphicSize($g);
        // 切换图形时恢复该图形自己的默认色；重复点击同一图形时保留用户已调颜色。
        // Switching presets restores that preset's default color; re-clicking the same one keeps the edited color.
        var currentPreset = graphicPreset($g);
        var color = (presetId !== currentPreset && entry.defaultColor)
            ? entry.defaultColor
            : ($g.attr('data-graphic-color') || entry.defaultColor || '#165DFF');
        var text = graphicText($g);
        // 未自定义文字时，随预设切换默认文案 / follow the new preset's default until the user edits the text
        var prevEntry = graphicEntry(graphicPreset($g));
        var prevDefault = prevEntry && prevEntry.defaultText ? prevEntry.defaultText : '';
        if (!text || text === t('formControl.graphicPlaceholder') || text === prevDefault) {
            text = entry.defaultText || text;
        }
        // 用户手动设置过文字颜色时，切换预设也保留；否则跟随新预设默认色。
        // Keep a manually chosen text color across preset changes; otherwise use the new preset default.
        var oldTextColor = $g.attr('data-graphic-text-color') || '';
        var oldDefaultTextColor = window.efGraphicDefaultTextColor
            ? window.efGraphicDefaultTextColor(currentPreset, $g.attr('data-graphic-color') || color)
            : (entry.textColor === 'auto' ? ($g.attr('data-graphic-color') || color) : '#ffffff');
        var keepTextColor = oldTextColor && oldTextColor.toLowerCase() !== String(oldDefaultTextColor).toLowerCase();
        var textColor = keepTextColor ? oldTextColor : (entry.textColor === 'auto' ? color : '#ffffff');
        replaceGraphic($widget, { preset: presetId, size: size, color: color, textColor: textColor, text: text });
        syncGraphicToLabel($widget);
        loadGraphicProperties($widget);
    }

    function applyGraphicText($widget, text) {
        var $g = ensureGraphicEl($widget);
        if (!$g.length) { return; }
        $g.attr('data-graphic-text', text);
        $g.find('.ef-graphic-text').text(text);
        syncGraphicToLabel($widget);
    }

    function applyGraphicTextColor($widget, color) {
        var $g = ensureGraphicEl($widget);
        if (!$g.length) { return; }
        $g.attr('data-graphic-text-color', color);
        $g.find('.ef-graphic-text').css('color', color);
    }

    function applyGraphicColor($widget, color) {
        var $g = ensureGraphicEl($widget);
        if (!$g.length) { return; }
        var oldColor = $g.attr('data-graphic-color') || '';
        var textColor = $g.attr('data-graphic-text-color') || '';
        $g.attr('data-graphic-color', color).css('color', color);
        // 描边类图形（印章/图章）文字跟随图形颜色 / outline graphics keep text on the same color
        if (!textColor || textColor.toLowerCase() === String(oldColor).toLowerCase()) {
            textColor = window.efGraphicDefaultTextColor
                ? window.efGraphicDefaultTextColor(graphicPreset($g), color)
                : color;
            $g.attr('data-graphic-text-color', textColor);
            $g.find('.ef-graphic-text').css('color', textColor);
        }
        updateGraphicColorUi(color, $g.attr('data-graphic-text-color') || color);
    }

    function applyGraphicSize($widget, size) {
        var $g = ensureGraphicEl($widget);
        if (!$g.length) { return; }
        var preset = graphicPreset($g);
        var width = window.efGraphicWidth ? window.efGraphicWidth(preset, size) : 180;
        $g.attr('data-graphic-size', size)
            .removeClass('ef-graphic-size-small ef-graphic-size-medium ef-graphic-size-large')
            .addClass('ef-graphic-size-' + size)
            .css('width', width + 'px');
        // 恢复预设尺寸时清除缩放写入的字号，让尺寸类重新生效。
        // Clear the resize font so the size class takes over again.
        $g.find('.ef-graphic-text').css('font-size', '');
        updateGraphicSizeGroup(size);
        $('#form-graphic-width').val(width);
        syncGraphicToLabel($widget);
    }

    /** 应用自定义/AI 生成的 SVG / apply a custom or AI-generated SVG */
    function applyGraphicSvg($widget, markup) {
        var clean = window.efSanitizeSvg ? window.efSanitizeSvg(markup) : '';
        if (!clean) { return false; }
        if (window.efUniqueSvgIds) { clean = window.efUniqueSvgIds(clean); }
        var $g = ensureGraphicEl($widget);
        if (!$g.length) { return false; }
        $g.children('svg').remove();
        $g.prepend(clean);
        $widget.data('ef-graphic-svg', clean);
        clearGraphicPresetClasses($g);
        $g.attr('data-graphic-preset', 'custom').addClass('ef-graphic-preset-custom');
        var size = graphicSize($g);
        $g.css('width', (window.efGraphicWidth ? window.efGraphicWidth('custom', size) : 160) + 'px');
        syncGraphicToLabel($widget);
        loadGraphicProperties($widget);
        return true;
    }

    function loadGraphicProperties($widget) {
        renderGraphicLibrary();
        var $g = ensureGraphicEl($widget);
        if (!$g.length) { return; }
        var preset = graphicPreset($g);
        var size = graphicSize($g);
        var color = $g.attr('data-graphic-color') || '#165DFF';
        var textColor = $g.attr('data-graphic-text-color')
            || (window.efGraphicDefaultTextColor ? window.efGraphicDefaultTextColor(preset, color) : color);
        updateGraphicLibraryActive(preset);
        $('#form-graphic-text').val(graphicText($g));
        updateGraphicColorUi(color, textColor);
        syncGraphicWidthUi($widget);
        $('[data-property="graphic-svg"]').toggle(preset === 'custom');
        $('#form-graphic-svg').val(preset === 'custom' ? graphicSvgSource($g) : '');
        $('#form-graphic-ai-status').text('').removeClass('is-error');
        loadGraphicBindProperties($widget);
        if (window.efEnsureGraphicResizeHandles) { window.efEnsureGraphicResizeHandles($widget); }
    }

    // ===== 图形的盖章定位与动态内容 / graphic placement and dynamic content =====

    /** 读取条件分支 / read normalized conditional branches */
    function graphicBranches($g) {
        var raw = $g.attr('data-graphic-branches');
        if (!raw) { return []; }
        var list;
        try { list = JSON.parse(raw); } catch (e) { return []; }
        if (!Array.isArray(list)) { return []; }
        return list.map(function (item) {
            item = item || {};
            return {
                match: (item.match && typeof item.match === 'object') ? item.match : null,
                text: item.text == null ? '' : String(item.text)
            };
        });
    }

    function saveGraphicBranches($g, branches) {
        if (!branches || !branches.length) {
            $g.removeAttr('data-graphic-branches');
            return;
        }
        $g.attr('data-graphic-branches', JSON.stringify(branches));
    }

    function branchHasCondition(branch) {
        return !!(branch && branch.match && Array.isArray(branch.match.rules) && branch.match.rules.length);
    }

    /** 图形可能的字段来源 / fields that can feed a graphic's text */
    function graphicBindableFields() {
        var $current = panelWidget();
        var currentName = $current.length ? ($current.attr('data-field-name') || '') : '';
        return collectConditionFields().filter(function (field) {
            if (field.name === currentName) { return false; }
            return ['graphic', 'badge', 'descriptionText', 'staticText', 'divider', 'section'].indexOf(field.type) === -1;
        });
    }

    /**
     * 用框架自带的下拉组件替换原生 select / mount the framework's own select component.
     *
     * 约定见 components/select.js：隐藏域必须紧邻 .ef-select-view-single，
     * 弹层 id = contentid、parentId = 可视下拉 id；选中后 select.js 会触发隐藏域的 change。
     */
    function mountFrameworkSelect(hostId, inputId, value, options, placeholder) {
        var $host = $('#' + hostId);
        if (!$host.length) { return; }
        var list = (options || []).map(function (op) {
            return { value: String(op.value == null ? '' : op.value), label: String(op.label == null ? '' : op.label) };
        });
        if (window.efFrameworkSelectHtml) {
            $host.html(window.efFrameworkSelectHtml({
                cls: 'ef-graphic-select',
                value: value,
                options: list,
                placeholder: placeholder || ''
            }));
            $host.find("input[component='select']").attr('id', inputId).addClass('ef-graphic-select-input');
            return;
        }
        // 兜底：框架组件未加载时退回原生 select / fallback to a native select
        var $sel = $('<select class="ef-input ef-input-size-small"></select>').attr('id', inputId).css('width', '100%');
        list.forEach(function (op) {
            $sel.append($('<option></option>').attr('value', op.value).text(op.label));
        });
        $sel.val(value == null ? '' : String(value));
        $host.html($sel);
    }

    function graphicBindSourceOptions() {
        return [
            { value: 'static', label: t('formFieldComp.graphicBindStatic') },
            { value: 'status', label: t('formFieldComp.graphicBindStatus') },
            { value: 'field', label: t('formFieldComp.graphicBindField') },
            { value: 'conditions', label: t('formFieldComp.graphicBindConditions') }
        ];
    }

    function graphicStatusPreviewOptions() {
        return [
            { value: 'draft', label: t('formFieldComp.graphicStatusDraft') },
            { value: 'running', label: t('formFieldComp.graphicStatusRunning') },
            { value: 'approved', label: t('formFieldComp.graphicStatusApproved') },
            { value: 'rejected', label: t('formFieldComp.graphicStatusRejected') },
            { value: 'canceled', label: t('formFieldComp.graphicStatusCanceled') }
        ];
    }

    /**
     * 渲染字段下拉；返回实际选中值 / render the field select and return the effective value.
     */
    function fillGraphicFieldSelect(selected) {
        var fields = graphicBindableFields();
        var options = fields.map(function (field) {
            return { value: field.name, label: field.label + ' (' + field.name + ')' };
        });
        if (!options.length) {
            options = [{ value: '', label: t('formFieldComp.graphicBindFieldEmpty') }];
        }
        var current = selected || '';
        var exists = options.some(function (op) { return op.value === current; });
        if (!exists) {
            if (current) {
                options.push({ value: current, label: current });
            } else {
                current = options[0].value;
            }
        }
        mountFrameworkSelect('form-graphic-bind-field-host', 'form-graphic-bind-field', current, options,
            t('formFieldComp.graphicBindFieldLabel'));
        return current;
    }

    /** 统一刷新三个框架下拉 / refresh all three framework selects */
    function renderGraphicBindControls($g) {
        if (!$g || !$g.length) { return; }
        var mode = $g.attr('data-graphic-bind') || 'static';
        mountFrameworkSelect('form-graphic-bind-host', 'form-graphic-bind', mode,
            graphicBindSourceOptions(), t('formFieldComp.graphicBindSource'));
        mountFrameworkSelect('form-graphic-status-preview-host', 'form-graphic-status-preview',
            $g.attr('data-graphic-preview-status') || 'running',
            graphicStatusPreviewOptions(), t('formFieldComp.graphicBindStatusPreview'));
        var field = fillGraphicFieldSelect($g.attr('data-graphic-bind-field') || '');
        if (mode === 'field' && field && !$g.attr('data-graphic-bind-field')) {
            $g.attr('data-graphic-bind-field', field);
        }
    }

    function renderGraphicBranches($g) {
        var $box = $('#form-graphic-branches');
        if (!$box.length) { return; }
        var branches = graphicBranches($g);
        $box.empty();
        if (!branches.length) {
            $box.append($('<div class="ef-text-props-hint"></div>').text(t('formFieldComp.graphicBindEmpty')));
            return;
        }
        branches.forEach(function (branch, index) {
            var $row = $('<div class="ef-graphic-branch"></div>').attr('data-index', index);
            var $head = $('<div class="ef-graphic-branch-head"></div>');
            var $no = $('<span class="ef-graphic-branch-index"></span>').text(index + 1);
            var $cond = $('<button type="button" class="ef-graphic-branch-cond"></button>')
                .attr('title', t('formFieldComp.graphicBindEditBranch'))
                .text(branchHasCondition(branch) ? conditionSummaryText(branch.match) : t('formFieldComp.graphicBindBranchElse'));
            var $del = $('<button type="button" class="ef-graphic-branch-del"></button>')
                .attr('title', t('formFieldComp.graphicBindDeleteBranch'))
                .append('<i class="fa-regular fa-trash-can"></i>');
            $head.append($no, $cond, $del);

            var $textWrap = $('<span class="ef-input-wrapper ef-input-rounded ef-input-h32"></span>');
            var $text = $('<input type="text" class="ef-input ef-input-size-small ef-graphic-branch-text">')
                .attr('placeholder', t('formFieldComp.graphicBindBranchText'))
                .val(branch.text);
            $textWrap.append($text);

            $row.append($head, $textWrap);
            $box.append($row);
        });
    }

    /** 重新按绑定来源计算画布预览文字 / refresh the canvas preview for the binding source */
    function applyGraphicBindingPreview($widget) {
        var $g = graphicEl($widget);
        if (!$g.length) { return; }
        var mode = $g.attr('data-graphic-bind') || 'static';
        if (mode === 'static') {
            $g.find('.ef-graphic-text').text(graphicText($g));
            return;
        }
        var text = window.efResolveGraphicText ? window.efResolveGraphicText($g) : '';
        $g.find('.ef-graphic-text').text(text == null ? '' : text);
    }

    function loadGraphicBindProperties($widget) {
        var $g = graphicEl($widget);
        if (!$g.length) { return; }

        var position = window.efGraphicPosition ? window.efGraphicPosition($widget) : { mode: 'flow', x: 0, y: 0 };
        $('#form-graphic-position-group button').removeClass('is-active').filter(function () {
            return $(this).attr('data-value') === position.mode;
        }).addClass('is-active');
        $('[data-property="graphic-xy"]').toggle(position.mode === 'free');
        $('#form-graphic-x').val(Math.round(position.x || 0));
        $('#form-graphic-y').val(Math.round(position.y || 0));

        var mode = $g.attr('data-graphic-bind') || 'static';
        renderGraphicBindControls($g);
        $('[data-property="graphic-bind-status"]').toggle(mode === 'status');
        $('[data-property="graphic-bind-field"]').toggle(mode === 'field');
        $('[data-property="graphic-bind-conditions"]').toggle(mode === 'conditions');
        $('#form-graphic-bind-template').val($g.attr('data-graphic-bind-template') || '{value}');
        renderGraphicBranches($g);
    }

    /**
     * 添加/删除/编辑条件分支；条件复用显示条件的抽屉编辑器。
     * Add/remove/edit branches; conditions reuse the show-condition drawer editor.
     */
    function openGraphicBranchEditor(index) {
        if (!window.EfConditionEditor) { return; }
        var $widget = panelWidget();
        var $g = graphicEl($widget);
        var branches = graphicBranches($g);
        var branch = branches[index];
        if (!branch) { return; }
        window.EfConditionEditor.open({
            model: branch.match,
            fields: collectConditionFields(),
            onChange: function (model) {
                var list = graphicBranches($g);
                if (!list[index]) { return; }
                list[index].match = (model && Array.isArray(model.rules) && model.rules.length) ? model : null;
                saveGraphicBranches($g, list);
                renderGraphicBranches($g);
                applyGraphicBindingPreview($widget);
            }
        });
    }

    /** 把 SVG 渲染为 PNG（用于视觉评审）/ rasterize the SVG for the vision review. */
    function renderGraphicPng(svgMarkup, color) {
        return new Promise(function (resolve) {
            var doc;
            try {
                doc = new DOMParser().parseFromString(String(svgMarkup || ''), 'image/svg+xml');
            } catch (e) {
                resolve('');
                return;
            }
            if (!doc || doc.getElementsByTagName('parsererror').length || !doc.documentElement) {
                resolve('');
                return;
            }
            var root = doc.documentElement;
            root.setAttribute('style', 'color:' + (color || '#165DFF') + ';');
            var vb = String(root.getAttribute('viewBox') || '').split(/[\s,]+/);
            var w = parseFloat(vb[2]) || 240;
            var h = parseFloat(vb[3]) || 120;
            var scale = Math.min(2, 512 / Math.max(w, h));
            if (!isFinite(scale) || scale <= 0) { scale = 2; }
            var serialized;
            try {
                serialized = new XMLSerializer().serializeToString(root);
            } catch (e) {
                resolve('');
                return;
            }
            var blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
            var url = URL.createObjectURL(blob);
            var img = new Image();
            img.onload = function () {
                try {
                    var canvas = document.createElement('canvas');
                    canvas.width = Math.max(64, Math.round(w * scale));
                    canvas.height = Math.max(32, Math.round(h * scale));
                    var ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    URL.revokeObjectURL(url);
                    resolve(canvas.toDataURL('image/png'));
                } catch (e) {
                    URL.revokeObjectURL(url);
                    resolve('');
                }
            };
            img.onerror = function () {
                URL.revokeObjectURL(url);
                resolve('');
            };
            img.src = url;
        });
    }

    /** 视觉评审 + 必要时自动修复 / vision review and optional automatic repair. */
    function refineGraphic($widget, svg, prompt, $status) {
        var $g = $widget.find('.ef-graphic');
        if (!$g.length) { return; }
        renderGraphicPng(svg, $g.attr('data-graphic-color') || '#165DFF').then(function (image) {
            if (!image) { return; }
            $status.removeClass('is-error').text(t('formGraphic.visionChecking'));
            $.ajax({
                url: '/api/admin/platform/view/graphic/refine',
                method: 'POST',
                contentType: 'application/json',
                timeout: 90000,
                data: JSON.stringify({ prompt: prompt, svg: svg, image: image })
            }).done(function (resp) {
                var data = resp && resp.data;
                if (!data) {
                    $status.text(t('formGraphic.visionPassed'));
                    return;
                }
                if (data.skipped) {
                    $status.text(t('formGraphic.visionSkipped'));
                    return;
                }
                if (data.repaired && data.svg) {
                    // 只在用户没有切换/修改图形时应用 / only apply when the same graphic is still selected
                    var $current = $widget.find('.ef-graphic');
                    var currentSvg = $current.children('svg').first()[0];
                    var currentMarkup = currentSvg && window.efSanitizeSvg ? window.efSanitizeSvg(currentSvg.outerHTML) : '';
                    var sentMarkup = window.efSanitizeSvg ? window.efSanitizeSvg(svg) : svg;
                    if ($current.length && currentMarkup && currentMarkup === sentMarkup) {
                        if (applyGraphicSvg($widget, data.svg)) {
                            $status.text(t('formGraphic.visionImproved'));
                            return;
                        }
                    }
                }
                $status.text(t('formGraphic.visionPassed'));
            }).fail(function () {
                $status.text(t('formGraphic.visionSkipped'));
            });
        });
    }

    /** 把文本样式写到画布控件（内联样式随设计文件保存）/ write the style on the canvas widget */
    function applyDescriptionStyle(key, value) {
        var $widget = panelWidget();
        if (!$widget.length) { return; }
        var $el = descTextEl($widget);
        if (!$el.length) { return; }
        $el.css({ display: 'block', width: '100%', boxSizing: 'border-box' });
        if (key === 'font-size') {
            $el.css('font-size', value + 'px');
            $widget.attr('data-desc-font-size', value);
            if ($widget.attr('data-multiline') === 'true') { applyTextRows($widget, textRows($widget)); }
        } else if (key === 'color') {
            $el.css('color', value);
            $widget.attr('data-desc-color', value);
        } else if (key === 'text-align') {
            $el.css('text-align', value);
            $widget.attr('data-desc-align', value);
        }
        syncTextToLabel($widget);
    }

    function applyWidgetBg($target, regularBg, requiredBg) {
        const $widget = widgetOf($target);
        if (!$widget.length) return;
        const bg = requiredBg || regularBg || '';
        // 通用范围选择器：底色画在输入框上 / scope selectors: paint the input box
        const $scopeInput = $widget.find('.scope-input').first();
        if ($scopeInput.length) {
            $scopeInput.css('background-color', bg);
            return;
        }
        const $el = $widget.children().first();
        if (!$el.length) return;
        // 编辑器无值概念，始终当作"未填写"→ 优先未填底色，降级到常规底色
        // 开关（switch）：仅使用常规底色，生产环境 switch 的未填底色由 toggleSwitchBg 处理
        if ($el.is('button.ef-switch')) {
            setBg($el[0], regularBg);
            return;
        }
        if (bg) {
            $el.css('background-color', bg);
            $el.find('input, textarea').each(function() { setBg(this, bg); });
        } else {
            $el.css('background-color', '');
            $el.find('input, textarea').each(function() { setBg(this, ''); });
        }
    }

    // 控件“未填/必填”底色：统一委托给标准组件 required_bg.js（按“是否有值”显示/去除）。
    // Required/not-filled background: delegated to the shared required_bg.js component.
    function applyWidgetRequiredBg($widget, on, bg) {
        if (!$widget || !$widget.length) return;
        const el = $widget[0];
        if (on) {
            if (typeof window.efApplyRequiredBg === 'function') { window.efApplyRequiredBg(el); return; }
        } else {
            $widget.removeClass('ef-widget-required');
            const $control = $widget.find('.ef-user-view, .ef-input-wrapper, .ef-select-view, .ef-textarea-wrapper, .scope-input').first();
            if ($control.length) { $control.css('background-color', ''); } else { $widget.css('background-color', ''); }
            return;
        }
        // 兜底：组件不可用时按原逻辑处理 / fallback when the shared component is unavailable
        const color = bg || (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.requiredBg) || '#FFF2E8';
        const $control = $widget.find('.ef-user-view, .ef-input-wrapper, .ef-select-view, .ef-textarea-wrapper').first();
        $widget.addClass('ef-widget-required');
        if ($control.length) { $control.css('background-color', color); } else { $widget.css('background-color', color); }
    }

    // ===== 字段别名 / field alias =====
    // 别名在表单内唯一，作为“关联对象”等处展示用的用户可读名称。
    // Aliases are unique within the form and used as the user-facing name in related-field pickers.
    function allFieldNames() {
        const names = [];
        $('#canvas .ef-form-widget[data-field-name]').each(function () {
            const n = $(this).attr('data-field-name');
            if (n && names.indexOf(n) === -1) { names.push(n); }
        });
        return names;
    }

    function getFieldAlias(fieldName) {
        const $w = $('#canvas .ef-form-widget[data-field-name="' + fieldName + '"]').first();
        let a = $w.attr('data-field-alias') || '';
        if (!a) {
            a = $('#canvas .ef-form-label[data-field-name="' + fieldName + '"]').first().attr('data-field-alias') || '';
        }
        return a;
    }

    function setFieldAlias(fieldName, alias) {
        $('#canvas .ef-form-widget[data-field-name="' + fieldName + '"], #canvas .ef-form-label[data-field-name="' + fieldName + '"]').each(function () {
            if (alias) { $(this).attr('data-field-alias', alias); }
            else { $(this).removeAttr('data-field-alias'); }
        });
    }

    function aliasTaken(alias, exceptField) {
        if (!alias) { return false; }
        let taken = false;
        allFieldNames().forEach(function (fn) {
            if (fn === exceptField) { return; }
            if ((getFieldAlias(fn) || '') === alias) { taken = true; }
        });
        return taken;
    }

    function currentFieldName() {
        if (!currentLabel) { return ''; }
        return currentLabel.attr('data-field-name') || '';
    }

    // ===== 数据关联（自动带入）配置 / control data-link (auto-fill) config =====
    // 源控件类型 → 可提供的关联属性（键必须与目标控件类型一致）
    // Source control type -> available linked attributes (key matches the target control type).
    var LINK_ATTRS = {
        user: [
            { key: 'department', labelKey: 'formFieldComp.dataLinkAttrUserDepartment' },
            { key: 'company', labelKey: 'formFieldComp.dataLinkAttrUserCompany' },
            { key: 'positionLevel', labelKey: 'formFieldComp.dataLinkAttrUserPositionLevel' },
            { key: 'position', labelKey: 'formFieldComp.dataLinkAttrUserPosition' }
        ],
        department: [
            { key: 'company', labelKey: 'formFieldComp.dataLinkAttrDeptCompany' }
        ],
        // 岗位 → 职务级别（岗位自身的级别）/ position -> its level
        position: [
            { key: 'positionLevel', labelKey: 'formFieldComp.dataLinkAttrPositionLevel' }
        ]
    };
    // 目标控件类型 → 可选的源控件类型 / target type -> allowed source control types
    var LINK_SOURCE_TYPES = {
        company: ['user', 'department'],
        department: ['user'],
        positionLevel: ['user', 'position'],
        position: ['user']
    };

    /**
     * 控件类型文案（「字段信息」右侧徽标）/ widget type label for the field-info badge.
     */
    function widgetTypeLabel(type) {
        if (!type) { return ''; }
        var key = 'formControl.' + type;
        var label = t(key);
        if (label && label !== key) { return label; }
        return treeTypeLabel(type) || type;
    }

    /**
     * 「可选范围」用框架自己的日期/日期时间选择器（daterangepicker）。
     * 控件类型在 date / datetime 间切换时先销毁旧实例，避免格式错乱。
     * The range inputs reuse the framework's date picker; rebuild when date/datetime changes.
     */
    function initDateScopePicker(type) {
        var isDateTime = (type === 'datetime' || type === 'datetimerange');
        var cls = isDateTime ? 'datetimerange-picker' : 'daterange-picker';
        var fmt = isDateTime ? 'YYYY-MM-DD HH:mm' : 'YYYY-MM-DD';
        var $input = $('#form-date-range');
        if (!$input.length) { return; }
        var drp = $input.data('daterangepicker');
        if (drp) { try { drp.remove(); } catch (e) { /* ignore */ } }
        $input.removeData('daterangepicker')
            .attr('class', 'ef-input ef-input-size-small ' + cls)
            .attr('data-format', fmt)
            .attr('readonly', 'readonly');
        $input.off('.efDateScope').on(
            // 延迟一拍再读值：date.js 的 apply 处理器在本处理器之后才把区间写进输入框
            // Defer: date.js writes the range into the input after this handler runs.
            'change.efDateScope apply.daterangepicker.efDateScope cancel.daterangepicker.efDateScope hide.daterangepicker.efDateScope blur.efDateScope',
            function () {
                var self = this;
                setTimeout(function () { saveDateScope($(self)); }, 0);
            }
        );
        if (typeof window.EFInitDatePickers === 'function') { window.EFInitDatePickers(); }
        // 给本面板的弹层打个标记，便于主题/调试定位（不影响功能）
        // Mark this popup so it can be targeted (styling / debugging).
        var inst = $input.data('daterangepicker');
        if (inst && inst.container) { inst.container.attr('data-ef-date-scope', '1'); }
    }

    /**
     * 保存日期范围到目标控件 / persist the picked date range onto the widget.
     */
    function saveDateScope($input) {
        // 用面板打开时记录的目标控件：弹窗期间 currentLabel 可能已被清空
        // Use the widget captured when the panel opened; currentLabel may be gone meanwhile.
        var $w = $input.data('efScopeWidget') || currentLabel;
        if (!$w || !$w.length) { return; }
        var raw = String($input.val() || '').trim();
        if (raw === '') {
            $w.removeAttr('data-min-date').removeAttr('data-max-date');
        } else if (raw.indexOf(' - ') !== -1) {
            var parts = raw.split(' - ');
            var min = String(parts[0] || '').trim();
            var max = String(parts[1] || '').trim();
            if (min) { $w.attr('data-min-date', min); }
            if (max) { $w.attr('data-max-date', max); }
        } else {
            // 仅显示单边历史值时，保留为最早可选 / a legacy single-sided value stays the lower bound
            $w.attr('data-min-date', raw);
        }
        syncDatePickerRange($w);
    }

    /**
     * 把「可选范围」同步到画布上的日期选择器实例 / apply the date range to the picker instance.
     */
    function syncDatePickerRange($w) {
        if (!$w || !$w.length || typeof moment === 'undefined') { return; }
        var min = String($w.attr('data-min-date') || '').trim();
        var max = String($w.attr('data-max-date') || '').trim();
        $w.find('.date-picker, .datetime-picker, .daterange-picker, .datetimerange-picker').each(function () {
            var picker = $(this).data('daterangepicker');
            if (!picker) { return; }
            picker.minDate = min ? moment(min) : false;
            picker.maxDate = max ? moment(max) : false;
        });
    }

    /**
     * 保存周控件的可选周（来自面板里的多选周控件）/ persist allowed weeks chosen in the panel picker.
     */
    $(document).on('change', '#week-scope-input', function () {
        if (!currentLabel) { return; }
        var val = String($(this).val() || '');
        var $target = panelWidget();
        if (!$target.length) { $target = widgetOf(currentLabel); }
        var $list = $target.length ? $target.add(currentLabel) : currentLabel;
        $list.each(function () {
            if (val) { $(this).attr('data-allowed-weeks', val); }
            else { $(this).removeAttr('data-allowed-weeks'); }
        });
    });

    /**
     * 保存时间控件的可选取起止时间 / persist the allowed time range of a time control.
     * Directly bound to the two inputs (like the date scope) so it survives popup clicks.
     */
    function saveTimeScope($input) {
        var $w = $input.data('efTimeScopeWidget');
        if (!$w || !$w.length || !$.contains(document.documentElement, $w[0])) {
            $w = panelWidget();
        }
        if (!$w || !$w.length) { return; }
        // 从触发输入所在的组里取值，避免重复 id 时读到另一个面板的输入框
        // Read from the triggering group so duplicate ids can't target the wrong inputs.
        var $group = $input.closest('#field-time-scope-group');
        if (!$group.length) { $group = $(document); }
        var $min = $group.find('#form-min-time');
        var $max = $group.find('#form-max-time');
        var min = String($min.val() || '');
        var max = String($max.val() || '');
        $min.add($max).css('border-color', '');
        if (min && max && min > max) {
            $max.css('border-color', '#f5222d');
            return;
        }
        var $widget = widgetForField($w);
        if (min) { $w.attr('data-min-time', min); } else { $w.removeAttr('data-min-time'); }
        if (max) { $w.attr('data-max-time', max); } else { $w.removeAttr('data-max-time'); }
        if ($widget.length) {
            if (min) { $widget.attr('data-min-time', min); } else { $widget.removeAttr('data-min-time'); }
            if (max) { $widget.attr('data-max-time', max); } else { $widget.removeAttr('data-max-time'); }
        }
    }

    /**
     * 从选择器 apply 事件直接保存某一端的时间，避免依赖之后读取输入框的值。
     * Save one side directly from the picker's apply event.
     */
    function saveTimeScopeSide($input, value) {
        var $w = $input.data('efTimeScopeWidget');
        if (!$w || !$w.length || !$.contains(document.documentElement, $w[0])) {
            $w = panelWidget();
        }
        if (!$w || !$w.length) { return; }
        var attr = ($input.attr('id') === 'form-min-time') ? 'data-min-time' : 'data-max-time';
        var $widget = widgetForField($w);
        if (value) { $w.attr(attr, value); } else { $w.removeAttr(attr); }
        if ($widget.length) {
            if (value) { $widget.attr(attr, value); } else { $widget.removeAttr(attr); }
        }
    }

    function treeTypeLabel(type) {
        if (type === 'user') return t('formControl.user');
        if (type === 'department') return t('formControl.department');
        if (type === 'company') return t('formControl.company');
        return type;
    }

    function currentWidgetType() {
        if (!currentLabel) return '';
        const $w = currentLabel.hasClass('ef-form-widget')
            ? currentLabel
            : currentLabel.closest('.editor-field-row').find('.ef-form-widget');
        return $w.attr('data-field-type') || '';
    }

    function collectLinkSources(targetType) {
        const allowed = LINK_SOURCE_TYPES[targetType] || [];
        const out = [];
        $('#canvas .ef-form-widget[data-field-name]').each(function () {
            const $w = $(this);
            const ftype = $w.attr('data-field-type');
            if (allowed.indexOf(ftype) === -1) return;
            if (currentLabel && ($w.is(currentLabel) || $w.closest('.editor-field-row').is(currentLabel))) return;
            const fname = $w.attr('data-field-name');
            let label = getFieldAlias(fname) || '';
            if (!label) {
                $('.ef-form-label[data-field-name="' + fname + '"]').each(function () {
                    if (label) return;
                    const txt = $.trim($(this).find('.ef-form-item-label').first().text() || $(this).text());
                    if (txt) label = txt;
                });
            }
            out.push({ name: fname, type: ftype, label: label || fname });
        });
        return out;
    }

    function populateLinkSources(targetType, selected) {
        const $sel = $('#form-link-source').empty();
        $sel.append($('<option></option>').attr('value', '').text(t('formFieldComp.dataLinkPickSource')));
        collectLinkSources(targetType).forEach(function (s) {
            const $o = $('<option></option>').attr('value', s.name).text(s.label + '（' + treeTypeLabel(s.type) + '）');
            if (s.name === selected) { $o.attr('selected', 'selected'); }
            $sel.append($o);
        });
        if (selected) { $sel.val(selected); }
    }

    function populateLinkAttributes(sourceName, targetType, selected) {
        const $sel = $('#form-link-attribute').empty();
        const $src = $('#canvas .ef-form-widget[data-field-name="' + sourceName + '"]').first();
        const sourceType = $src.attr('data-field-type') || '';
        const attrs = (LINK_ATTRS[sourceType] || []).filter(function (a) { return a.key === targetType; });
        attrs.forEach(function (a) {
            const $o = $('<option></option>').attr('value', a.key).text(t(a.labelKey));
            if (a.key === selected) { $o.attr('selected', 'selected'); }
            $sel.append($o);
        });
        if (!selected && attrs.length) { $sel.val(attrs[0].key); }
    }

    // ===== 日期/时间格式配置 / date-time format config =====
    function dateFormatOptions(type) {
        if (type === 'time') { return ['HH:mm', 'HH:mm:ss']; }
        if (type === 'datetime' || type === 'datetimerange') {
            return ['YYYY-MM-DD HH:mm', 'YYYY-MM-DD HH:mm:ss', 'YYYY/MM/DD HH:mm', 'YYYY年MM月DD日 HH:mm'];
        }
        return ['YYYY-MM-DD', 'YYYY/MM/DD', 'YYYY年MM月DD日', 'MM/DD/YYYY', 'DD/MM/YYYY'];
    }
    function populateDateFormats(type, selected) {
        const opts = dateFormatOptions(type);
        const $sel = $('#form-date-format').empty();
        opts.forEach(function (f) { $sel.append($('<option></option>').attr('value', f).text(f)); });
        $sel.val(selected || opts[0]);
    }

    // ===== 数据关联「多选」冲突检测 / data-link multiple-select conflict detection =====
    // 冲突：公司控件（目标）为单选，但其关联对象是“多选”的部门控件 —— 选中多个部门时会
    // 带入多个公司，而单选公司控件只能显示一个。公司多选为开时无冲突。
    // Conflict: a single-select company target whose source is a multiple-select department.
    function widgetByFieldName(name) {
        if (!name) { return $(); }
        return $('#canvas .ef-form-widget[data-field-name="' + name + '"]').first();
    }

    function collectDataLinkMultipleConflicts() {
        const out = [];
        $('#canvas .ef-form-widget[data-field-type="company"][data-link-enabled="true"]').each(function () {
            const $c = $(this);
            if ($c.attr('data-multiple') === 'true') { return; }
            const src = $c.attr('data-link-source') || '';
            if (!src) { return; }
            const $src = widgetByFieldName(src);
            if ($src.length && $src.attr('data-field-type') === 'department' && $src.attr('data-multiple') === 'true') {
                out.push({ company: $c.attr('data-field-name'), source: src });
            }
        });
        return out;
    }

    function dataLinkMultipleConflictForCurrent() {
        if (!currentLabel) { return null; }
        const type = currentWidgetType();
        const $w = currentLabel.hasClass('ef-form-widget')
            ? currentLabel
            : currentLabel.closest('.editor-field-row').find('.ef-form-widget');
        const fname = $w.attr('data-field-name');
        const all = collectDataLinkMultipleConflicts();
        return all.filter(function (c) { return c.company === fname || c.source === fname; })[0] || null;
    }

    // 「默认值」与「数据关联」同时配置的冲突 / default value + data link configured together
    function collectDefaultValueLinkConflicts() {
        const out = [];
        $('#canvas .ef-form-widget[data-link-enabled="true"][data-link-source]').each(function () {
            const $c = $(this);
            if (!$c.attr('data-default-value')) { return; }
            out.push({ field: $c.attr('data-field-name'), source: $c.attr('data-link-source') });
        });
        return out;
    }

    function defaultValueLinkConflictForCurrent() {
        if (!currentLabel) { return null; }
        const $w = currentLabel.hasClass('ef-form-widget')
            ? currentLabel
            : currentLabel.closest('.editor-field-row').find('.ef-form-widget');
        const fname = $w.attr('data-field-name');
        const all = collectDefaultValueLinkConflicts();
        return all.filter(function (c) { return c.field === fname || c.source === fname; })[0] || null;
    }

    function renderDataLinkConflictWarning() {
        const $warn = $('#form-link-conflict-warning');
        const $wrap = $('[data-property="link-conflict"]');
        if (!$warn.length) { return null; }
        const msgs = [];
        const c = dataLinkMultipleConflictForCurrent();
        if (c) {
            msgs.push(t('formFieldComp.dataLinkMultipleConflict', {
                company: getFieldAlias(c.company) || c.company,
                source: getFieldAlias(c.source) || c.source
            }));
        }
        const dv = defaultValueLinkConflictForCurrent();
        if (dv) {
            msgs.push(t('formFieldComp.defaultValueLinkConflict', {
                field: getFieldAlias(dv.field) || dv.field,
                source: getFieldAlias(dv.source) || dv.source
            }));
        }
        if (!msgs.length) { $wrap.hide(); $warn.text(''); return null; }
        $warn.html(msgs.map(dvEsc).join('<br>'));
        $wrap.show();
        return msgs.length;
    }

    function init() {
        const $panel = $('.component-panel .panel-body');
        if ($panel.length > 0 && $('#form-label-properties').length === 0) {
            $panel.append(generateHTML());
            renderGraphicLibrary();
        }
        if (!bgPicker && window.ColorPicker) {
            bgPicker = new ColorPicker({
                container: document.body,
                defaultColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.requiredBg) || '#FFF2E8',
                themeColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.themeColor) || '#165DFF',
                onChange: function(color) {
                    if (color.toUpperCase() === '#FFFFFF') {
                        if (currentLabel) {
                            currentLabel.removeAttr('data-required-bg');
                            // 清空后回到默认必填底色 / fall back to the default required background
                            applyWidgetBg(currentLabel, currentLabel.attr('data-regular-bg') || '', '');
                            if (typeof window.efApplyRequiredBg === 'function') { window.efApplyRequiredBg(currentLabel[0]); }
                        }
                        $('#form-required-bg-preview').css('background-color', '');
                        return;
                    }
                    $('#form-required-bg-preview').css('background-color', color);
                    if (currentLabel) {
                        currentLabel.attr('data-required-bg', color);
                        applyWidgetBg(currentLabel, currentLabel.attr('data-regular-bg'), color);
                    }
                }
            });
            $(document).on('click', '#form-required-bg-trigger', function(e) {
                e.stopPropagation();
                if (bgPicker) bgPicker.open(this);
            });

            regularBgPicker = new ColorPicker({
                container: document.body,
                defaultColor: '#FFFFFF',
                // 常规底色不提供「框架主题色」快捷色块 / no framework theme shortcut for the regular background
                onChange: function(color) {
                    if (color.toUpperCase() === '#FFFFFF') {
                        if (currentLabel) {
                            currentLabel.removeAttr('data-regular-bg');
                            // 立即刷新画布：必填时回到必填底色，否则清除
                            // Repaint now: back to the required color when required, otherwise clear.
                            var reqOn = currentLabel.attr('data-required') === 'true';
                            var reqBg = reqOn ? (currentLabel.attr('data-required-bg') || '') : '';
                            applyWidgetBg(currentLabel, '', reqBg);
                            if (reqOn && typeof window.efApplyRequiredBg === 'function') { window.efApplyRequiredBg(currentLabel[0]); }
                        }
                        $('#form-regular-bg-preview').css('background-color', '');
                        return;
                    }
                    $('#form-regular-bg-preview').css('background-color', color);
                    if (currentLabel) {
                        currentLabel.attr('data-regular-bg', color);
                        applyWidgetBg(currentLabel, color, currentLabel.attr('data-required-bg'));
                    }
                }
            });
            $(document).on('click', '#form-regular-bg-trigger', function(e) {
                e.stopPropagation();
                if (regularBgPicker) regularBgPicker.open(this);
            });
        }

        // 说明文字颜色 / description text color
        if (!descColorPicker && window.ColorPicker) {
            descColorPicker = new ColorPicker({
                container: document.body,
                defaultColor: '#334155',
                themeColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.themeColor) || '#165DFF',
                onChange: function(color) {
                    $('#form-desc-color-preview').css('background-color', color);
                    $('#form-desc-color-hex').text(String(color).toUpperCase());
                    if (currentLabel) { applyDescriptionStyle('color', color); }
                }
            });
            $(document).on('click', '#form-desc-color-trigger', function(e) {
                e.stopPropagation();
                if (descColorPicker) descColorPicker.open(this);
            });
        }

        // 文字图形：图形颜色 / 文字颜色 / graphic and text colors
        if (!graphicColorPicker && window.ColorPicker) {
            graphicColorPicker = new ColorPicker({
                container: document.body,
                defaultColor: '#165DFF',
                themeColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.themeColor) || '#165DFF',
                onChange: function(color) {
                    $('#form-graphic-color-preview').css('background-color', color);
                    $('#form-graphic-color-hex').text(String(color).toUpperCase());
                    if (currentLabel) { applyGraphicColor(panelWidget(), color); }
                }
            });
            $(document).on('click', '#form-graphic-color-trigger', function(e) {
                e.stopPropagation();
                if (graphicColorPicker) graphicColorPicker.open(this);
            });

            graphicTextColorPicker = new ColorPicker({
                container: document.body,
                defaultColor: '#ffffff',
                themeColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.themeColor) || '#165DFF',
                onChange: function(color) {
                    $('#form-graphic-text-color-preview').css('background-color', color);
                    $('#form-graphic-text-color-hex').text(String(color).toUpperCase());
                    if (currentLabel) { applyGraphicTextColor(panelWidget(), color); }
                }
            });
            $(document).on('click', '#form-graphic-text-color-trigger', function(e) {
                e.stopPropagation();
                if (graphicTextColorPicker) graphicTextColorPicker.open(this);
            });
        }

        // 兜底：图形颜色选择器已存在但文字颜色选择器未创建时，单独初始化。
        // Fallback: initialize the text-color picker even if the graphic-color one already existed.
        if (!graphicTextColorPicker && window.ColorPicker) {
            graphicTextColorPicker = new ColorPicker({
                container: document.body,
                defaultColor: '#ffffff',
                themeColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.themeColor) || '#165DFF',
                onChange: function(color) {
                    $('#form-graphic-text-color-preview').css('background-color', color);
                    $('#form-graphic-text-color-hex').text(String(color).toUpperCase());
                    if (currentLabel) { applyGraphicTextColor(panelWidget(), color); }
                }
            });
            $(document).on('click', '#form-graphic-text-color-trigger', function(e) {
                e.stopPropagation();
                if (graphicTextColorPicker) graphicTextColorPicker.open(this);
            });
        }

        // 进度条填充色/轨道色 / progress bar fill & track colors
        if (!progressColorPicker && window.ColorPicker) {
            progressColorPicker = new ColorPicker({
                container: document.body,
                defaultColor: '#3370ff',
                themeColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.themeColor) || '#165DFF',
                onChange: function(color) {
                    $('#form-progress-color-preview').css('background-color', color);
                    writeProgressAttr('color', color);
                }
            });
            $(document).on('click', '#form-progress-color-trigger', function(e) {
                e.stopPropagation();
                if (progressColorPicker) progressColorPicker.open(this);
            });

            progressTrackColorPicker = new ColorPicker({
                container: document.body,
                defaultColor: '#e2e8f0',
                themeColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.themeColor) || '#165DFF',
                onChange: function(color) {
                    $('#form-progress-track-color-preview').css('background-color', color);
                    writeProgressAttr('track-color', color);
                }
            });
            $(document).on('click', '#form-progress-track-color-trigger', function(e) {
                e.stopPropagation();
                if (progressTrackColorPicker) progressTrackColorPicker.open(this);
            });
        }
    }

    /** 列出画布上的日期/日期时间控件，供计算时长选择 / list date controls for duration from/to */
    function populateDurationFieldOptions($sel, current) {
        if (!$sel.length) { return; }
        var $empty = $('<option>').attr('value', '').text(t('formFieldComp.durationFieldHint'));
        $sel.empty().append($empty);
        var seen = {};
        $('#canvas .ef-form-widget[data-field-name]').each(function () {
            var $w = $(this);
            var type = $w.attr('data-field-type');
            if (['date', 'datetime', 'daterange', 'datetimerange'].indexOf(type) === -1) { return; }
            var name = String($w.attr('data-field-name') || '').trim();
            if (!name || seen[name]) { return; }
            seen[name] = true;
            var alias = String($w.attr('data-field-alias') || $w.find('label').first().text().trim() || name);
            $sel.append($('<option>').attr('value', name).text(alias + '（' + name + '）'));
        });
        if (current && !seen[current]) {
            $sel.append($('<option>').attr('value', current).text(current));
        }
        $sel.val(current || '');
    }

    /** 范围类来源（日期范围/日期时间范围）需要起止使用同一个控件 / range sources drive both ends */
    function durationFieldType(name) {
        if (!name) { return ''; }
        return String($('#canvas .ef-form-widget[data-field-name="' + name + '"]').first().attr('data-field-type') || '');
    }

    function syncDurationRangePair(which, value) {
        if (!value) { return; }
        var type = durationFieldType(value);
        if (type !== 'daterange' && type !== 'datetimerange') { return; }
        var other = which === 'from' ? '#form-duration-to' : '#form-duration-from';
        if ($(other).val() !== value) {
            $(other).val(value).trigger('change');
        }
    }

    function show($el) {
        currentLabel = $el.hasClass('ef-form-label')
            ? $el
            : $el.closest('.editor-field-row').find('.ef-form-label').first();

        // 表格单元格内拖入的独立控件没有 .editor-field-row/.ef-form-label：以控件自身作为字段引用
        // A standalone control dropped into a table cell has no label row: use the control itself.
        if (!currentLabel.length && $el.hasClass('ef-form-widget')) {
            currentLabel = $el;
        }

        if (!currentLabel.length) return;

        const isLabelMode = $el.hasClass('ef-form-label');

        $('.component-panel').show();

        const $tab = $('#property-tabs .tabs li').eq(1);
        if ($tab.length > 0) {
            $('#property-tabs .tabs li').removeClass('tabs-selected');
            $('#property-tabs .panel').hide();
            $tab.addClass('tabs-selected');
            $('.component-panel').show();
        }

        $('#form-label-properties').show();

        const fieldName = currentLabel.attr('data-field-name') || '';
        $('#form-label-field-name').text(fieldName);
        // 字段别名（表单内唯一，拖拽后必填）/ field alias (unique within the form, required after drop)
        $('#form-field-alias').val(getFieldAlias(fieldName) || '');
        $('#form-field-alias-error').hide().text('');
        // 切换控件时清除上一个控件残留的红色必填提示 / clear the red required hint left by the previous widget
        var $aliasInput = $('#form-field-alias');
        var $aliasBox = $aliasInput.closest('.ef-input-wrapper').length ? $aliasInput.closest('.ef-input-wrapper') : $aliasInput;
        $aliasInput.removeClass('ef-input-error');
        $aliasBox.css('border-color', '');

        if (isLabelMode) {
            $('#label-field-group').show();
            $('#prop-item-label-text').show();
            $('#label-layout-group').show();
            $('[data-property="col-span"]').show();
            $('[data-property="label-col"]').show();            $('#widget-properties-group').hide();
            $('#field-org-group').hide();
            $('#field-datalink-group').hide();
            $('#field-number-group').hide();
            $('#field-section-group').hide();
            $('#field-formula-group').hide();
            $('#field-progress-group').hide();
            $('#field-link-group').hide();
            $('#field-entityref-group').hide();
            $('#field-relation-group').hide();
            $('#field-phone-group').hide();
            $('#field-collection-group').hide();
            $('#field-condition-group').hide();
            $('#field-desc-group').hide();
            $('#field-badge-group').hide();
            $('#field-graphic-bind-group').hide();
            $('#field-color-group').hide();
            $('[data-property="default-value"]').hide();

            const $label = currentLabel.find('label');
            $('#form-label-text').val($label.length ? $label.text().trim() : '');

            const cs = readDataAttr(currentLabel, 'col-span', '1');
            $('#form-col-span').val(cs);
            $('#form-col-span-value').val(cs);

            const col = readDataAttr(currentLabel, 'label-col', '8');
            $('#form-label-col').val(col);
            $('#form-label-col-value').val(col);

            // 布局属性只对标准字段行网格生效；表格单元格内的标签隐藏之
            const labelRow = currentLabel.closest('.editor-field-row').length > 0;
            $('#label-layout-group').toggle(labelRow);
            if (!labelRow) {
                $('[data-property="col-span"]').hide();
                $('[data-property="label-col"]').hide();
            }
        } else {
            $('#label-field-group').show();
            $('#prop-item-label-text').hide();
            $('#label-layout-group').show();
            $('[data-property="col-span"]').show();
            $('[data-property="label-col"]').hide();
            $('#widget-properties-group').show();

            const cs = readDataAttr(currentLabel, 'col-span', '1');
            $('#form-col-span').val(cs);
            $('#form-col-span-value').val(cs);

            const $widget = $el.hasClass('ef-form-widget')
                ? $el
                : currentLabel.closest('.editor-field-row').find('.ef-form-widget');
            const type = $widget.attr('data-field-type') || '';
            const isProgress = type === 'progress';
            // 合并后的「文本」：纯文本/链接没有字段语义，网址输入仍按字段控件处理
            // Merged "Text": plain text / link have no field semantics; URL input stays a field control.
            var isTextBlock = isTextBlockWidget($widget);
            var isGraphic = type === 'graphic' || type === 'badge';
            // 字段别名始终存在；文本/图形不需要“标签文本”（显示的就是自身文字）
            // The field alias is always available; text/graphic have no separate label text.
            $('#label-field-group').show();
            $('#prop-item-label-text').toggle(!isTextBlock && !isGraphic);
            $('#widget-properties-group').toggle(!isTextBlock && !isGraphic && !isProgress);
            $('#field-progress-group').toggle(isProgress);
            $('#field-desc-group').toggle(isTextBlock);
            $('#field-badge-group').toggle(isGraphic);
            $('#field-graphic-bind-group').toggle(isGraphic);
            $('#field-color-group').toggle(type === 'color');
            if (type === 'color') {
                setSwitchState($('#form-color-allow-clear-wrapper'), readDataAttr(currentLabel, 'color-allow-clear', 'true') !== 'false');
                setSwitchState($('#form-color-show-value-wrapper'), readDataAttr(currentLabel, 'color-show-value', 'true') !== 'false');
            }
            if (isTextBlock) { loadDescriptionProperties($widget); }
            if (isGraphic) { loadGraphicProperties($widget); }
            // 布局属性（跨列数/标签列宽）只对标准字段行网格生效；表格单元格内的控件隐藏之
            // col-span / label-col only apply to the standard field-row grid; hide them for in-cell controls.
            const inFieldRow = $widget.closest('.editor-field-row').length > 0;
            $('#label-layout-group').toggle(inFieldRow);
            if (!inFieldRow) {
                $('[data-property="col-span"]').hide();
                $('[data-property="label-col"]').hide();
            }
            const _orgTypes = ['company', 'department', 'user', 'positionLevel', 'position'];
            const _isOrgType = _orgTypes.includes(type);
            // 支持“占位文本”的输入类控件 / input-like controls that support a placeholder
            const _placeholderTypes = [
                'string', 'text', 'integer', 'entity',
                'email', 'url', 'tel', 'color', 'tags',
                'number', 'money', 'percent',
                'select', 'cascadeSelect', 'multiLevelSelect', 'treeSelect', 'transfer', 'dataSource',
                'date', 'datetime', 'time', 'week', 'month', 'duration', 'daterange', 'datetimerange',
                'country', 'language', 'locale', 'timezone', 'currency',
                'entityRef', 'relatedForm', 'regionAddress', 'address'
            ];
            const ph = _placeholderTypes.includes(type) || _isOrgType;
            const h = type === 'text';
            // 圆角对所有控件生效 / rounded applies to every control
            const r = true;
            const showReq = type !== 'boolean';

            $('[data-property="placeholder"]').toggle(ph && !isProgress);
            $('[data-property="height"]').toggle(h && !isProgress);
            $('[data-property="rounded"]').toggle(r && !isProgress);
            $('[data-property="required"]').toggle(showReq && !isProgress);
            $('[data-property="regular-bg"]').toggle(!isProgress);
            $('[data-property="border"]').toggle(!isProgress);
            // 语言控件：是否采用区域设置（Locale）/ language control: use locale option
            var isLanguageControl = type === 'language';
            $('[data-property="use-locale"]').toggle(isLanguageControl);
            if (isLanguageControl) {
                var useLocaleState = readDataAttr(currentLabel, 'use-locale', '');
                if (useLocaleState === '' && $widget.length) { useLocaleState = readDataAttr($widget, 'use-locale', 'false'); }
                setSwitchState($('#form-use-locale-wrapper'), useLocaleState === 'true');
            }

            if (ph) {
                var phVal = readDataAttr(currentLabel, 'placeholder', '');
                if (!phVal && $widget.length) {
                    var $phInput = $widget.find('input:not([type="hidden"]), textarea').first();
                    phVal = $phInput.attr('placeholder') || '';
                }
                $('#form-placeholder').val(phVal);
            }
            // 日期/时间格式配置 / date-time format config
            var _fmtTypes = ['date', 'datetime', 'time', 'daterange', 'datetimerange'];
            var isFmt = _fmtTypes.includes(type);
            $('[data-property="date-format"]').toggle(isFmt);
            if (isFmt) {
                populateDateFormats(type, readDataAttr(currentLabel, 'format', ''));
            }
            // 周控件：多选 / week control: multiple selection
            var isWeekControl = (type === 'week');
            $('[data-property="week-multiple"]').toggle(isWeekControl);
            if (isWeekControl) {
                var $weekWidget = panelWidget();
                var weekMultiple = $weekWidget.length ? $weekWidget.attr('data-multiple') : currentLabel.attr('data-multiple');
                setSwitchState($('#form-week-multiple-wrapper'), weekMultiple === 'true');
            }
            // 日期类控件：是否在日期选择器里显示系统日历的法定假日/事件
            // Date controls: mark holidays / events from the system calendar in the picker.
            var _calEventTypes = ['date', 'datetime', 'daterange', 'datetimerange'];
            var supportsCalendarEvents = _calEventTypes.includes(type);
            $('[data-property="calendar-events"]').toggle(supportsCalendarEvents);
            if (supportsCalendarEvents) {
                var $evWidget = widgetOf(currentLabel);
                var evRaw = $evWidget.length ? $evWidget.attr('data-show-calendar-events') : undefined;
                if (evRaw === undefined) { evRaw = currentLabel.attr('data-show-calendar-events'); }
                setSwitchState($('#form-calendar-events-wrapper'), evRaw === 'true');
            }
            if (h) {
                // 优先读画布控件上的行数：表格内控件没有标签节点，标签节点上的值可能过期
                // Prefer the canvas widget's own height; a label node may carry a stale value.
                var $hw = widgetOf(currentLabel);
                var height = ($hw.length && $hw.attr('data-height') !== undefined && $hw.attr('data-height') !== '')
                    ? $hw.attr('data-height')
                    : readDataAttr(currentLabel, 'height', '3');
                $('#form-height').val(height);
                $('#form-height-value').val(height);
                updateWidgetHeight(height);
            }
            if (r) {
                const v = readDataAttr(currentLabel, 'rounded', 'true') !== 'false';
                setSwitchState($('#form-rounded-wrapper'), v);
                $('#form-rounded-label').text(v ? t('formFieldComponentPropsJs.js3') : t('formFieldComponentPropsJs.js4'));
                // 公司（通用范围选择器）圆角 / company scope-selector rounded corners
                if ($widget.length) {
                    $widget.toggleClass('ef-widget-no-rounded', !v);
                    $widget.find('> .ef-tags-input').toggleClass('ef-tags-rounded', v);
                }
            }
            // 显示边框 / show border
            setSwitchState($('#form-border-wrapper'), readDataAttr(currentLabel, 'border', 'true') !== 'false');
            if ($widget.length) {
                $widget.toggleClass('ef-widget-no-border', readDataAttr(currentLabel, 'border', 'true') === 'false');
                $widget.find('.ef-user-view-input, .ef-department-view-input').attr('mode', readDataAttr(currentLabel, 'multiple', 'false') === 'true' ? 'multiple' : 'single');
                // 公司（通用范围选择器）单选/多选 / company scope selector single/multiple
                $widget.find('.ef-org-selector').each(function () {
                    const inst = $(this).data('efScopeInstance');
                    if (inst && typeof inst.setMultiple === 'function') { inst.setMultiple(readDataAttr(currentLabel, 'multiple', 'false') === 'true'); }
                });
                // 必填未填底色 / required (not-filled) background
                applyWidgetRequiredBg($widget, readDataAttr(currentLabel, 'required', 'false') === 'true', readDataAttr(currentLabel, 'required-bg', ''));
            }
            if (showReq) {
                const req = readDataAttr(currentLabel, 'required', 'false') === 'true';
                setSwitchState($('#form-required-wrapper'), req);
                $('#form-required-label').text(req ? t('formFieldComponentPropsJs.js5') : t('formFieldComponentPropsJs.js6'));
                $('#form-required-bg-group').toggle(req).css('display', req ? 'inline-flex' : 'none');
            }

            const regularBg = currentLabel.attr('data-regular-bg') || '';
            const requiredBg = currentLabel.attr('data-required-bg') || '';

            if (regularBg && regularBg.toUpperCase() !== '#FFFFFF' && regularBgPicker) regularBgPicker.setColor(regularBg);
            if (requiredBg && requiredBg.toUpperCase() !== '#FFFFFF' && bgPicker) bgPicker.setColor(requiredBg);

            $('#form-regular-bg-preview').css('background-color', (regularBg && regularBg.toUpperCase() !== '#FFFFFF') ? regularBg : '');
            const reqBg = (requiredBg && requiredBg.toUpperCase() !== '#FFFFFF') ? requiredBg : resolveRequiredBg(currentLabel);
            const reqShow = readDataAttr(currentLabel, 'required', 'false') === 'true';
            $('#form-required-bg-preview').css('background-color', reqShow ? reqBg : '');

            const $bgWidget = widgetOf(currentLabel);
            applyWidgetBg(currentLabel, regularBg, requiredBg);
            // 仅在有自定义占位文本时覆盖；否则保留控件自带的默认占位（公司/职务级别等）
            // Only override when a custom placeholder exists; keep the control's default otherwise.
            var phVal = readDataAttr(currentLabel, 'placeholder', '');
            if (phVal) {
                $bgWidget.find('input:not([type="hidden"]), textarea').attr('placeholder', phVal);
                $bgWidget.find('.ef-select-view-input, .ef-department-view-input, .ef-user-view-input').attr('placeholder', phVal);
            }

            // 选项来源（下拉/级联/多级/树形/穿梭框字段）/ option source
            var isOptionField = ['select', 'radio', 'checkbox', 'cascadeSelect', 'multiLevelSelect', 'treeSelect', 'transfer', 'regionAddress', 'address'].indexOf(type) !== -1;
            $('#option-source-group').toggle(isOptionField);
            if (isOptionField) {
                // 先按内联选项渲染，引用选项集的字段随后由 loadOptionBinding 回填
                // Render inline choices first; ref fields are filled by loadOptionBinding below.
                currentOptionMode = 'inline';
                $('#form-option-mode').val('inline');
                renderChoiceEditor(currentChoiceList());
                applyOptionModeUi('inline');
                refreshChoicePreview();
                // 下拉菜单高级开关（仅 select）/ select-only switches
                var isSelectField = (type === 'select');
                $('[data-property="select-multiple"], [data-property="select-searchable"], [data-property="select-clearable"]').toggle(isSelectField);
                if (isSelectField) {
                    setSwitchState($('#form-select-multiple-wrapper'), readDataAttr(currentLabel, 'multiple', 'false') === 'true');
                    setSwitchState($('#form-select-searchable-wrapper'), readDataAttr(currentLabel, 'searchable', 'true') !== 'false');
                    setSwitchState($('#form-select-clearable-wrapper'), readDataAttr(currentLabel, 'clearable', 'true') !== 'false');
                    setSwitchState($('#form-select-tree-wrapper'), readDataAttr(currentLabel, 'tree-mode', 'false') === 'true');
                    setSwitchState($('#form-select-tree-expand-wrapper'), readDataAttr(currentLabel, 'tree-expand', 'false') === 'true');
                    updateSelectTreeExpandRow();
                }
                loadOptionBinding(currentLabel.attr('data-field-name') || '');
            } else {
                $('#prop-item-choices').hide();
            }

            // 通用配置 / common config（说明文字没有填写提示/只读语义）
            $('#field-common-group').toggle(!isTextBlock && !isGraphic);
            $('#field-condition-group').show();
            $('#form-description').val(readDataAttr(currentLabel, 'description', ''));
            // 默认值：按控件类型给出合适的选择器（组织选择器/日期选择器/选项下拉/开关/数字框/文本框）
            // Default value: render a control that matches the field type.
            // 进度条配置 / progress config
            if (isProgress) {
                var progressSource = readProgressAttr('source', 'fixed');
                $('#form-progress-source').val(progressSource);
                $('#form-progress-value').val(readProgressAttr('value', '0.6'));
                $('#form-progress-scale').val(readProgressAttr('scale', 'ratio'));
                $('#form-progress-scale').data('prev-scale', $('#form-progress-scale').val());
                $('#form-progress-show-text').val(readProgressAttr('show-text', 'right'));
                $('#form-progress-decimals').val(readProgressAttr('decimals', '0'));
                $('#form-progress-height').val(readProgressAttr('height', '8'));
                $('#form-progress-empty-text').val(readProgressAttr('empty-text', '\u2014'));
                setSwitchState($('#form-progress-rounded-wrapper'), readProgressAttr('rounded', 'true') !== 'false');
                populateProgressFieldSelect('#form-progress-field', readProgressAttr('field', ''));
                populateProgressFieldSelect('#form-progress-current', readProgressAttr('current', ''));
                populateProgressFieldSelect('#form-progress-total', readProgressAttr('total', ''));
                var pColor = readProgressAttr('color', '#3370ff');
                var pTrack = readProgressAttr('track-color', '#e2e8f0');
                $('#form-progress-color-preview').css('background-color', pColor);
                $('#form-progress-track-color-preview').css('background-color', pTrack);
                if (progressColorPicker) { progressColorPicker.setColor(pColor); }
                if (progressTrackColorPicker) { progressTrackColorPicker.setColor(pTrack); }
                syncProgressFields();
                updateProgressValueHint();
            }

            var hasDefault = DV_NO_DEFAULT.indexOf(type) === -1;
            $('[data-property="default-value"]').toggle(hasDefault);
            if (hasDefault) {
                dvRender(type, readDataAttr(currentLabel, 'default-value', ''));
            } else {
                dvDestroy();
                $('#form-default-value-control').empty();
            }
            setSwitchState($('#form-hide-label-wrapper'), readDataAttr(currentLabel, 'hide-label', 'false') === 'true');
            setSwitchState($('#form-readonly-wrapper'), readDataAttr(currentLabel, 'readonly', 'false') === 'true');
            setSwitchState($('#form-in-condition-wrapper'), readDataAttr(currentLabel, 'in-condition', 'true') !== 'false');
            // 进度条只读展示：没有只读/条件来源语义 / display-only: no readonly/condition-source
            $('[data-property="readonly"]').toggle(!isProgress);
            $('[data-property="in-condition"]').toggle(!isProgress);

            // 字段信息右侧：控件类型徽标 / widget type badge in the field-info header
            $('#field-type-badge').text(isTextBlock ? t('formFieldComp.textBlockTitle') : widgetTypeLabel(type));

            // 日期/日期范围类控件的「可选范围」= 时间范围（最早/最晚）
            // date & date-range controls: allowed date (time) range
            var isDateScope = (type === 'date' || type === 'datetime' || type === 'daterange' || type === 'datetimerange');
            $('#field-date-scope-group').toggle(isDateScope);
            if (isDateScope) {
                initDateScopePicker(type);
                var minDate = readDataAttr(currentLabel, 'min-date', '');
                var maxDate = readDataAttr(currentLabel, 'max-date', '');
                $('#form-date-range').data('efScopeWidget', currentLabel);
                $('#form-date-range').val((minDate && maxDate) ? (minDate + ' - ' + maxDate) : (minDate || maxDate || ''));
                syncDatePickerRange(currentLabel);
            }

            // 年月控件：多选 + 可选范围 / month control: multiple + allowed months
            var isMonthControl = (type === 'month');
            $('[data-property="month-multiple"]').toggle(isMonthControl);
            if (isMonthControl) {
                var $monthWidget = panelWidget();
                var monthMultiple = $monthWidget.length ? $monthWidget.attr('data-multiple') : currentLabel.attr('data-multiple');
                setSwitchState($('#form-month-multiple-wrapper'), monthMultiple === 'true');
            }
            $('#field-month-scope-group').toggle(isMonthControl);
            if (isMonthControl) {
                if (typeof window.EFInitDatePickers === 'function') { window.EFInitDatePickers(); }
                var $monthScopeWidget = panelWidget();
                var allowedMonths = $monthScopeWidget.length ? $monthScopeWidget.attr('data-allowed-months') : undefined;
                if (allowedMonths === undefined) { allowedMonths = currentLabel.attr('data-allowed-months'); }
                $('#month-scope-input').val(allowedMonths || '').trigger('change');
            }

            // 周控件：可选取的起止周 / week control: allowed week range
            var isWeekScope = (type === 'week');
            $('#field-week-scope-group').toggle(isWeekScope);
            if (isWeekScope) {
                // 初始化面板里的周多选控件（复用周控件的标签/网格）
                if (typeof window.EFInitDatePickers === 'function') { window.EFInitDatePickers(); }
                var $weekScopeWidget = panelWidget();
                var allowedWeeks = $weekScopeWidget.length ? $weekScopeWidget.attr('data-allowed-weeks') : undefined;
                if (allowedWeeks === undefined) { allowedWeeks = currentLabel.attr('data-allowed-weeks'); }
                $('#week-scope-input').val(allowedWeeks || '').trigger('change');
            }

            // 时间控件：可选取的起止时间（每天的时间范围）
            // Time control: allowed time-of-day range.
            var isTimeScope = (type === 'time');
            $('#field-time-scope-group').toggle(isTimeScope);
            if (isTimeScope) {
                var $timeWidget = panelWidget();
                var minTime = ($timeWidget.length ? $timeWidget.attr('data-min-time') : undefined);
                var maxTime = ($timeWidget.length ? $timeWidget.attr('data-max-time') : undefined);
                if (minTime === undefined) { minTime = currentLabel.attr('data-min-time'); }
                if (maxTime === undefined) { maxTime = currentLabel.attr('data-max-time'); }
                $('#form-min-time').val(minTime || '');
                $('#form-max-time').val(maxTime || '');
                $('#form-min-time, #form-max-time').css('border-color', '');
                // 使用框架的时间选择器（非原生 time input）/ use the framework time picker
                if (typeof window.EFInitDatePickers === 'function') { window.EFInitDatePickers(); }
                // 直接绑定到输入框，弹窗操作期间 currentLabel 变化也不影响保存
                // bind directly so popup interactions can't lose the target widget
                var $timeTarget = $timeWidget.length ? $timeWidget : currentLabel;
                $('#form-min-time').data('efTimeScopeWidget', $timeTarget);
                $('#form-max-time').data('efTimeScopeWidget', $timeTarget);
                $('#form-min-time, #form-max-time')
                    .off('.efTimeScope')
                    .on('input.efTimeScope change.efTimeScope', function () {
                        var self = this;
                        setTimeout(function () { saveTimeScope($(self)); }, 0);
                    })
                    .on('apply.daterangepicker.efTimeScope', function (ev, picker) {
                        var val = (picker && picker.startDate) ? picker.startDate.format('HH:mm') : String($(this).val() || '');
                        saveTimeScopeSide($(this), val);
                    })
                    .on('cancel.daterangepicker.efTimeScope', function () {
                        saveTimeScopeSide($(this), '');
                    });
            }

            // 组织类控件配置 / organization control config
            var orgTypes = ['company', 'department', 'user', 'positionLevel', 'position'];
            var isOrg = orgTypes.indexOf(type) !== -1;
            $('#field-org-group').toggle(isOrg);
            if (isOrg) {
                // 默认当前用户 / 当前用户部门 / 当前用户公司
                // Default to the logged-in user / their department / their company.
                var canDefaultCurrent = (type === 'user' || type === 'department' || type === 'company' || type === 'positionLevel');
                $('[data-property="org-default-current"]').toggle(canDefaultCurrent);
                if (canDefaultCurrent) {
                    var dcLabelKey = type === 'department'
                        ? 'formFieldComp.orgDefaultCurrentDept'
                        : (type === 'company'
                            ? 'formFieldComp.orgDefaultCurrentCompany'
                            : (type === 'positionLevel' ? 'formFieldComp.orgDefaultCurrentLevel' : 'formFieldComp.orgDefaultCurrent'));
                    $('#form-default-current-label').text(t(dcLabelKey));
                }
                // 显示信息：人员/部门/公司/职级各自有不同的属性集合
                // Display info: user / department / company / position level have different attribute sets.
                var canDisplayFields = canDefaultCurrent || type === 'positionLevel';
                $('[data-property="org-display-fields"]').toggle(canDisplayFields);
                setSwitchState($('#form-default-current-wrapper'), readDataAttr(currentLabel, 'default-current', 'false') === 'true');
                setSwitchState($('#form-multiple-wrapper'), readDataAttr(currentLabel, 'multiple', 'false') === 'true');
                renderDisplayFields(readDataAttr(currentLabel, 'display-fields', ''), type);
                // 超链接：关闭时已选值为纯文本；开启后可指定抽屉展示的属性
                // Hyperlink: off = plain text; on = clickable with the selected drawer attributes.
                var entityLinkOn = readDataAttr(currentLabel, 'entity-link', 'false') === 'true';
                setSwitchState($('#form-entity-link-wrapper'), entityLinkOn);
                $('[data-property="org-entity-link-fields"]').toggle(entityLinkOn);
                renderEntityLinkFields(readDataAttr(currentLabel, 'entity-link-fields', ''), type);
                // 字段较多：每次切换控件先收起 / collapse on every widget switch
                resetFieldPickers();
                // 元数据异步加载后重绘（实体新增属性自动出现）
                // Repaint once the metadata arrives, so newly added properties appear automatically.
                var _orgType = type;
                ensureEntityFields(type, function () {
                    if (!currentLabel || currentLabel.attr('data-field-type') !== _orgType) { return; }
                    renderDisplayFields(readDataAttr(currentLabel, 'display-fields', ''), _orgType);
                    renderEntityLinkFields(readDataAttr(currentLabel, 'entity-link-fields', ''), _orgType);
                    updateFieldPickerToggle($('#form-display-fields'));
                    updateFieldPickerToggle($('#form-entity-link-fields'));
                });
            }

            // 可选范围（公司/部门/用户）：必须在组织类分组之外切换，否则从组织控件切到日期等控件时
            // 上一个控件的范围面板会残留 / toggle outside the org block, otherwise the panel
            // of the previously selected org control stays visible for date & other controls.
            var canScope = (type === 'company' || type === 'department' || type === 'user' || type === 'positionLevel' || type === 'position');
            $('#field-scope-group').toggle(canScope);
            if (canScope) {
                // 范围说明按控件类型区分 / type-specific scope hint
                var hintKey = type === 'positionLevel' ? 'formFieldComp.scopeHintLevel'
                    : (type === 'position' ? 'formFieldComp.scopeHintPosition' : 'formFieldComp.scopeHint');
                $('#field-scope-group .ef-prop-hint').text(t(hintKey));
                renderScopeSelector(type, readDataAttr(currentLabel, 'scope-ref', ''));
            } else {
                renderScopeSelector('', '');
            }

            // 数据关联（自动带入）配置 / data-link (auto-fill) config — 公司/部门目标控件
            var canLink = (type === 'company' || type === 'department' || type === 'positionLevel' || type === 'position');
            $('#field-datalink-group').toggle(canLink);
            if (canLink) {
                var linkOn = readDataAttr(currentLabel, 'link-enabled', 'false') === 'true';
                setSwitchState($('#form-link-enabled-wrapper'), linkOn);
                $('[data-property="link-source"], [data-property="link-attribute"]').toggle(linkOn);
                var linkSrc = readDataAttr(currentLabel, 'link-source', '');
                var linkAttr = readDataAttr(currentLabel, 'link-attribute', '');
                populateLinkSources(type, linkSrc);
                populateLinkAttributes(linkSrc, type, linkAttr);
            }
            renderDataLinkConflictWarning();

            // 明细表集合配置 / collection config
            var isCollection = type === 'collection';
            $('#field-collection-group').toggle(isCollection);
            if (isCollection) {
                var colFields = [];
                try {
                    var colRaw = readDataAttr(currentLabel, 'entry-fields', '');
                    colFields = colRaw ? JSON.parse(colRaw) : [];
                } catch (e) { colFields = []; }
                renderEntryFields(colFields);
                setSwitchState($('#form-collection-allow-add-wrapper'), readDataAttr(currentLabel, 'collection-allow-add', 'true') !== 'false');
                setSwitchState($('#form-collection-allow-delete-wrapper'), readDataAttr(currentLabel, 'collection-allow-delete', 'true') !== 'false');
            }

            // 数值配置 / numeric config
            var numericTypes = ['number', 'money', 'integer', 'percent', 'duration', 'formula'];
            var rangeTypes = ['number', 'money', 'integer', 'percent', 'formula'];
            var isNumeric = numericTypes.indexOf(type) !== -1;
            $('#field-number-group').toggle(isNumeric);
            if (isNumeric) {
                var isDuration = type === 'duration';
                // 「显示为」只在「数字 / 金额」之间切换 / "display as" toggles between number and amount only
                var canSwitchMode = (type === 'number' || type === 'money');
                $('[data-property="number-mode"]').toggle(canSwitchMode);
                if (canSwitchMode) { $('#form-number-mode').val(type); }
                $('[data-property="number-scale"]').toggle(true);
                $('[data-property="number-range"]').toggle(rangeTypes.indexOf(type) !== -1);
                $('[data-property="number-grouping"]').toggle(type === 'number' || type === 'money');
                // 金额与计算公式都可显示大写 / money and formula can show the RMB uppercase text
                $('[data-property="number-uppercase"]').toggle(type === 'money' || type === 'formula');
                $('[data-property="number-currency"]').toggle(type === 'money');
                $('[data-property="duration-from"]').toggle(isDuration);
                $('[data-property="duration-to"]').toggle(isDuration);
                $('[data-property="duration-unit"]').toggle(isDuration);
                $('[data-property="duration-editable"]').toggle(isDuration);
                // 金额与计算公式默认 2 位小数，与运行期公式结果一致 / money & formula default to 2 decimals
                $('#form-scale').val(readDataAttr(currentLabel, 'scale', (type === 'money' || type === 'formula') ? '2' : '0'));
                $('#form-min').val(readDataAttr(currentLabel, 'min', ''));
                $('#form-max').val(readDataAttr(currentLabel, 'max', ''));
                $('#form-currency').val(readDataAttr(currentLabel, 'currency', 'CNY'));
                setSwitchState($('#form-grouping-wrapper'), readDataAttr(currentLabel, 'grouping', 'false') === 'true');
                setSwitchState($('#form-uppercase-wrapper'), readDataAttr(currentLabel, 'show-uppercase', 'false') === 'true');
                var $durWidget = panelWidget();
                var durAttr = function (attr, def) {
                    if ($durWidget.length && $durWidget.attr(attr) !== undefined) { return $durWidget.attr(attr); }
                    return readDataAttr(currentLabel, attr, def);
                };
                populateDurationFieldOptions($('#form-duration-from'), durAttr('from-field', ''));
                populateDurationFieldOptions($('#form-duration-to'), durAttr('to-field', ''));
                var durFrom = String($('#form-duration-from').val() || '');
                var durFromType = durationFieldType(durFrom);
                if ((durFromType === 'daterange' || durFromType === 'datetimerange') && $('#form-duration-to').val() !== durFrom) {
                    $('#form-duration-to').val(durFrom);
                }
                $('#form-duration-unit').val(durAttr('unit', 'day'));
                setSwitchState($('#form-duration-editable-wrapper'), durAttr('duration-editable', 'false') === 'true');
            }

            // 显示条件（摘要 + 抽屉编辑）/ show condition (summary; edited in the drawer)
            renderConditionSummary();

            // 标题卡片配置 / section config
            var isSection = type === 'section';
            $('#field-section-group').toggle(isSection);
            if (isSection) {
                $('#form-section-title').val(readDataAttr(currentLabel, 'section-title', currentLabel.find('label').text().trim()));
                $('#form-section-align').val(readDataAttr(currentLabel, 'section-align', 'left'));
                setSwitchState($('#form-section-divider-wrapper'), readDataAttr(currentLabel, 'section-divider', 'true') !== 'false');
                setSwitchState($('#form-section-expanded-wrapper'), readDataAttr(currentLabel, 'section-expanded', 'true') !== 'false');
            }

            // 计算公式 / formula
            var isFormula = type === 'formula';
            $('#field-formula-group').toggle(isFormula);
            if (isFormula) {
                // 行式布局把表达式放在标签节点，表格内控件放在控件自身 / label node vs in-cell widget
                var $fw = widgetOf(currentLabel);
                var formulaExpr = ($fw.length && $fw.attr('data-formula-expr') !== undefined)
                    ? $fw.attr('data-formula-expr')
                    : readDataAttr(currentLabel, 'formula-expr', '');
                $('#form-formula').val(formulaExpr || '');
                updateFormulaStatus();
            }

            // 链接 / link（合并后的「文本」用自带的「链接地址」，不显示旧链接分组）
            var isLink = type === 'link' && !isTextBlock;
            $('#field-link-group').toggle(isLink);
            if (isLink) {
                $('#form-link-url').val(readDataAttr(currentLabel, 'link-url', ''));
            }

            // 关联实体 / entity reference
            var isEntityRef = type === 'entityRef';
            $('#field-entityref-group').toggle(isEntityRef);
            if (isEntityRef) {
                $('#form-entity-class').val(readDataAttr(currentLabel, 'entity-class', ''));
            }

            // 关联明细汇总 / related summary
            var isRelation = type === 'relationSummary';
            $('#field-relation-group').toggle(isRelation);
            if (isRelation) {
                var relationSource = readDataAttr(currentLabel, 'relation-source', '');
                var effectiveSource = fillRelationSources(relationSource);
                var relationColumn = readDataAttr(currentLabel, 'relation-column', '');
                var effectiveColumn = fillRelationColumns(effectiveSource, relationColumn);
                // 首次配置时自动选中第一个明细表和第一列，确保控件可用。
                // Auto-pick the first collection/column on first use so the summary works.
                if (effectiveSource && !relationSource) { setFieldDataAttr('data-relation-source', effectiveSource); }
                if (effectiveColumn && !relationColumn) { setFieldDataAttr('data-relation-column', effectiveColumn); }
                $('#form-relation-agg').val(readDataAttr(currentLabel, 'relation-agg', 'sum'));
                $('#form-relation-scale').val(readDataAttr(currentLabel, 'scale', '2'));
            }

            // 电话校验规则 / phone validation rule
            var isTel = type === 'tel';
            $('#field-phone-group').toggle(isTel);
            if (isTel) {
                var phoneRule = readDataAttr(currentLabel, 'phone-rule', 'mobile');
                $('#form-phone-rule').val(phoneRule);
                $('#form-phone-regex').val(readDataAttr(currentLabel, 'phone-regex', ''));
                $('#prop-phone-regex').toggle(phoneRule === 'custom');
                $('#form-phone-ai-prompt').val(readDataAttr(currentLabel, 'phone-ai-prompt', ''));
                $('#form-phone-ai-result').hide().empty();
                $('#form-phone-test').val('');
                $('#form-phone-test-result').empty();
                renderPhoneCandidates();
            }
        }
    }

    // ===== 默认值选择器：按控件类型给出合适的选择器 / type-aware default-value control =====
    // 组织类 → 通用范围选择器（公司/部门/用户=employee/职务级别/岗位）
    var DV_ORG_SCOPE = { company: 'company', department: 'department', user: 'employee', positionLevel: 'positionLevel', position: 'position' };
    // 日期时间类 → 复用画布日期控件与 date.js
    var DV_DATE_CLASS = { date: 'date-picker', datetime: 'datetime-picker', time: 'time-picker', week: 'week-picker', month: 'month-picker', daterange: 'daterange-picker', datetimerange: 'datetimerange-picker' };
    // 数值类 → 数字输入
    var DV_NUMBER_TYPES = ['integer', 'number', 'money', 'percent'];
    // 选择类 → 按已配置选项的下拉
    var DV_SELECT_TYPES = ['select', 'radio', 'checkbox', 'cascadeSelect', 'multiLevelSelect', 'treeSelect', 'transfer'];
    // 纯展示/无输入语义的控件不提供默认值 / display-only controls have no meaningful default
    var DV_NO_DEFAULT = ['section', 'divider', 'staticText', 'descriptionText', 'badge', 'progress', 'signature',
        'image', 'file', 'attachment', 'location', 'autoNumber', 'formula', 'duration', 'collection', 'embed',
        'link', 'relationSummary', 'entityRef', 'relatedForm', 'dataSource', 'regionAddress', 'address',
        'transfer'];

    var dvScopeInstance = null;
    var dvOrgObservers = [];

    // 「显示信息」可选的属性：按控件类型区分 / selectable "display info" attributes per control type
    var DISPLAY_FIELD_KEYS = {
        user: [
            { k: 'employeeNo', label: 'formFieldComp.dfEmployeeNo' },
            { k: 'company', label: 'formFieldComp.dfCompany' },
            { k: 'department', label: 'formFieldComp.dfDepartment' },
            { k: 'position', label: 'formFieldComp.dfPosition' },
            { k: 'positionLevel', label: 'formFieldComp.dfPositionLevel' }
        ],
        department: [
            { k: 'company', label: 'formFieldComp.dfCompany' },
            { k: 'parent', label: 'formFieldComp.dfParent' },
            { k: 'code', label: 'formFieldComp.dfCode' },
            { k: 'manager', label: 'formFieldComp.dfManager' }
        ],
        company: [
            { k: 'parent', label: 'formFieldComp.dfParent' },
            { k: 'code', label: 'formFieldComp.dfCode' },
            { k: 'phone', label: 'formFieldComp.dfPhone' },
            { k: 'email', label: 'formFieldComp.dfEmail' },
            { k: 'address', label: 'formFieldComp.dfAddress' }
        ],
        // 职级：展示职级管理里的编码/序号/薪资范围/描述
        // Position level: expose the fields managed in the position-level admin.
        positionLevel: [
            { k: 'code', label: 'formFieldComp.dfCode' },
            { k: 'levelOrder', label: 'formFieldComp.dfLevelOrder' },
            { k: 'salary', label: 'formFieldComp.dfSalaryRange' },
            { k: 'description', label: 'formFieldComp.dfDescription' }
        ]
    };

    // 「超链接」打开后可展示的属性（右侧详情抽屉）/ attributes shown in the entity drawer.
    // key 与 /api/admin/org/entity-detail 的 labelKey 后缀一致。
    var ENTITY_LINK_FIELD_KEYS = {
        user: [
            { k: 'name', label: 'orgDetail.name' },
            { k: 'employeeNo', label: 'orgDetail.employeeNo' },
            { k: 'englishName', label: 'orgDetail.englishName' },
            { k: 'company', label: 'orgDetail.company' },
            { k: 'department', label: 'orgDetail.department' },
            { k: 'position', label: 'orgDetail.position' },
            { k: 'positionLevel', label: 'orgDetail.positionLevel' },
            { k: 'username', label: 'orgDetail.username' },
            { k: 'mobile', label: 'orgDetail.mobile' },
            { k: 'email', label: 'orgDetail.email' },
            { k: 'hireDate', label: 'orgDetail.hireDate' },
            { k: 'status', label: 'orgDetail.status' }
        ],
        department: [
            { k: 'name', label: 'orgDetail.name' },
            { k: 'alias', label: 'orgDetail.alias' },
            { k: 'company', label: 'orgDetail.company' },
            { k: 'parent', label: 'orgDetail.parent' },
            { k: 'code', label: 'orgDetail.code' },
            { k: 'manager', label: 'orgDetail.manager' }
        ],
        company: [
            { k: 'name', label: 'orgDetail.name' },
            { k: 'alias', label: 'orgDetail.alias' },
            { k: 'parent', label: 'orgDetail.parent' },
            { k: 'code', label: 'orgDetail.code' },
            { k: 'phone', label: 'orgDetail.phone' },
            { k: 'email', label: 'orgDetail.email' },
            { k: 'address', label: 'orgDetail.address' }
        ],
        positionLevel: [
            { k: 'name', label: 'orgDetail.name' },
            { k: 'code', label: 'orgDetail.code' },
            { k: 'levelOrder', label: 'orgDetail.levelOrder' },
            { k: 'salaryRange', label: 'orgDetail.salaryRange' },
            { k: 'description', label: 'orgDetail.description' }
        ],
        position: [
            { k: 'name', label: 'orgDetail.name' },
            { k: 'code', label: 'orgDetail.code' },
            { k: 'department', label: 'orgDetail.department' },
            { k: 'level', label: 'orgDetail.level' },
            { k: 'positionType', label: 'orgDetail.positionType' },
            { k: 'description', label: 'orgDetail.description' }
        ]
    };

    // 可选范围（组织类控件）：按控件类型给出可混合的范围类型，多选。
    // Scope types available per control type (mixed, multi-select).
    //   company    → 公司
    //   department → 公司 / 部门
    //   user       → 公司 / 部门 / 人员
    var scopeInstance = null;

    var SCOPE_TYPES_BY_CONTROL = {
        company: ['company'],
        department: ['company', 'department'],
        user: ['company', 'department', 'employee'],
        // 职务级别/岗位：范围为同类记录 / level & position scope restrict to same-type records
        positionLevel: ['positionLevel'],
        position: ['position']
    };

    // 动态字段：以实体元数据（EntityProperty）为准，实体新增属性后自动出现
    // Dynamic fields come from EntityProperty metadata, so new entity properties appear automatically.
    var entityFieldsCache = {};
    var entityFieldsPending = {};

    function mergeEntityFields(base, type) {
        var list = (base || []).slice();
        var dyn = entityFieldsCache[type];
        if (!dyn || !dyn.length) { return list; }
        var seen = {};
        var seenLabels = {};
        list.forEach(function (f) {
            seen[f.k] = true;
            seenLabels[String(t(f.label || f.k)).trim()] = true;
        });
        dyn.forEach(function (f) {
            var key = f && (f.key || f.k);
            if (!key || seen[key]) { return; }
            var label = f.label || key;
            var labelText = String(t(label)).trim();
            // 同名字段只保留一个（如职级「薪资范围」salary / salaryRange）
            // Keep only one entry per visible label (e.g. position-level salary range).
            if (seenLabels[labelText]) { return; }
            seen[key] = true;
            seenLabels[labelText] = true;
            list.push({ k: key, label: label });
        });
        return list;
    }

    /** 拉取某类组织对象的字段清单（带缓存）/ fetch & cache the field list of a control type */
    function ensureEntityFields(type, cb) {
        if (!type) { return; }
        if (entityFieldsCache[type]) { if (cb) { cb(); } return; }
        var pending = entityFieldsPending[type];
        if (pending) { if (cb) { pending.push(cb); } return; }
        pending = entityFieldsPending[type] = cb ? [cb] : [];
        $.get('/api/admin/org/entity-fields', { type: type })
            .done(function (res) {
                var list = res && res.data ? res.data : [];
                if (typeof list === 'string') {
                    try { list = JSON.parse(list); } catch (e) { list = []; }
                }
                entityFieldsCache[type] = Array.isArray(list) ? list : [];
            })
            .fail(function () { entityFieldsCache[type] = []; })
            .always(function () {
                if (entityFieldsPending[type] === pending) { entityFieldsPending[type] = null; }
                pending.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
            });
    }

    function destroyScopeSelector() {
        if (scopeInstance) {
            try {
                var $e = scopeInstance.$el;
                if ($e && $e.length) { $e.removeData('efScopeInstance'); }
            } catch (e) { /* ignore */ }
            scopeInstance = null;
        }
        $('#form-scope-ref').empty();
    }

    function renderScopeSelector(type, raw) {
        destroyScopeSelector();
        var types = SCOPE_TYPES_BY_CONTROL[type] || [];
        var $c = $('#form-scope-ref');
        if (!types.length || !$c.length || !window.EfScopeSelector) { return; }
        var parsed = [];
        try { parsed = raw ? JSON.parse(raw) : []; } catch (e) { parsed = []; }
        if (!Array.isArray(parsed)) { parsed = []; }
        parsed = parsed.filter(function (v) { return v && types.indexOf(v.type) !== -1; });
        var $wrap = $('<div class="ef-org-selector-wrap" style="width:100%;"></div>');
        var phByType = {
            company: 'formControl.pickCompany',
            department: 'formControl.pickDepartment',
            user: 'formControl.userSearchPlaceholder',
            positionLevel: 'formControl.pickPositionLevel',
            position: 'formControl.pickPosition'
        };
        var $sel = $('<div class="ef-org-selector"></div>').css('width', '100%').attr({
            'data-types': types.join(','),
            'data-multiple': '1',
            'data-value': JSON.stringify(parsed),
            'data-placeholder': t(phByType[type] || 'formFieldComp.scopeRef')
        });
        $wrap.append($sel).appendTo($c);
        scopeInstance = new window.EfScopeSelector($sel[0], {
            types: types,
            value: parsed,
            multiple: true,
            placeholder: t('formFieldComp.scopeRef'),
            onChange: function (v) {
                if (!currentLabel) { return; }
                if (v && v.length) {
                    currentLabel.attr('data-scope-ref', JSON.stringify(v));
                } else {
                    currentLabel.removeAttr('data-scope-ref');
                }
                // 旧设计里的单类型范围标记，换成多选后清掉
                currentLabel.removeAttr('data-scope-mode');
                // 画布立即预览范围限制 / preview the restriction in the designer canvas
                if (typeof window.efApplyDefaultValues === 'function') {
                    try { window.efApplyDefaultValues(); } catch (e) { /* ignore */ }
                }
            }
        });
        $sel.data('efScopeInit', true);
    }

    function renderDisplayFields(selected, type) {
        var list = String(selected || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        var keys = mergeEntityFields(DISPLAY_FIELD_KEYS[type], type);
        $('#form-display-fields').html(keys.map(function (f) {
            var on = list.indexOf(f.k) !== -1;
            return '<label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#334155;cursor:pointer;">'
                + '<input type="checkbox" class="ef-df-check" value="' + f.k + '"' + (on ? ' checked' : '') + '> ' + dvEsc(t(f.label)) + '</label>';
        }).join(''));
    }

    // 「超链接 → 显示属性」：详情抽屉里展示的对象属性 / attributes shown in the entity drawer
    function renderEntityLinkFields(selected, type) {
        var list = String(selected || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        var keys = mergeEntityFields(ENTITY_LINK_FIELD_KEYS[type], type);
        $('#form-entity-link-fields').html(keys.map(function (f) {
            var on = list.indexOf(f.k) !== -1;
            return '<label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#334155;cursor:pointer;">'
                + '<input type="checkbox" class="ef-elf-check" value="' + f.k + '"' + (on ? ' checked' : '') + '> ' + dvEsc(t(f.label)) + '</label>';
        }).join(''));
    }

    /**
     * 「显示信息 / 显示属性」字段较多，默认收起，点击展开再勾选。
     * Field pickers are collapsed by default (many dynamic fields); expand on demand.
     */
    function updateFieldPickerToggle($list) {
        if (!$list || !$list.length) { return; }
        var $btn = $list.closest('.property-item').find('.ef-field-picker-toggle');
        if (!$btn.length) { return; }
        var expanded = $list.css('display') !== 'none';
        var count = $list.find('input:checked').length;
        if (expanded) {
            $btn.text(t('formFieldComp.fieldPickerCollapse'));
        } else if (count > 0) {
            $btn.text(t('formFieldComp.fieldPickerExpandCount', { count: count }));
        } else {
            $btn.text(t('formFieldComp.fieldPickerExpand'));
        }
    }

    function resetFieldPickers() {
        $('#form-display-fields, #form-entity-link-fields').hide();
        $('#form-display-fields, #form-entity-link-fields').each(function () {
            updateFieldPickerToggle($(this));
        });
    }

    function dvEsc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    // 写入/清除 data-default-value / persist or clear the default value
    /**
     * 把「是否多选」同步到默认值控件，并丢弃按旧模式缓存的弹窗。
     * Sync the multiple flag into the default-value control and drop modals cached under the old mode.
     * 默认值控件是独立渲染的一份选择器，切换多选后不重建就会继续多选。
     */
    function dvSyncMultiple(on, $widget) {
        var $dv = $('#form-default-value-control');
        var $targets = $widget ? $widget.add($dv) : $dv;
        $targets.find('.ef-user-view-input, .ef-department-view-input').attr('mode', on ? 'multiple' : 'single');
        // 公司/职务等通用范围选择器 / generic scope selectors
        $targets.find('.ef-org-selector').each(function () {
            var inst = $(this).data('efScopeInstance');
            if (inst && typeof inst.setMultiple === 'function') { inst.setMultiple(on); }
        });
        // 弹窗的 mode 在创建时写死，删掉让下次按新 mode 重建
        // the modal bakes mode in at creation time, so drop the cached ones
        var widgetId = $widget ? String($widget.attr('id') || '') : '';
        $('.ef-modal-container').filter(function () {
            var id = String($(this).attr('inputid') || '');
            return id.indexOf('dv_') === 0 || (widgetId !== '' && id === widgetId);
        }).remove();
        if (!on) {
            // 单选只保留第一个默认值 / keep only the first default value
            $dv.find('.ef-user-selection-span ul, .ef-department-selection-span ul').each(function () {
                $(this).find('li').slice(1).remove();
            });
        }
    }

    function dvSetValue(v) {
        if (!currentLabel) { return; }
        // 同时写入当前选中节点和画布上的真实控件：行式字段/表格内控件都要能保存
        // Write both the selected node and the actual canvas widget, so row / table-cell fields persist.
        var $target = panelWidget();
        var empty = (v === '' || v === null || v === undefined);
        var $list = $target.length ? $target.add(currentLabel) : currentLabel;
        $list.each(function () {
            if (empty) { $(this).removeAttr('data-default-value'); }
            else { $(this).attr('data-default-value', String(v)); }
        });
        // 默认值变化可能触发「默认值 / 数据关联」冲突提示 / refresh the conflict hint
        try { renderDataLinkConflictWarning(); } catch (e) { /* ignore */ }
    }

    function dvDestroy() {
        if (dvScopeInstance) {
            try {
                var $el = dvScopeInstance.$el;
                if ($el && $el.length) { $el.removeData('efScopeInstance'); }
            } catch (e) { /* ignore */ }
        }
        dvScopeInstance = null;
        dvOrgObservers.forEach(function (o) { try { o.disconnect(); } catch (e) { /* ignore */ } });
        dvOrgObservers = [];
        if (dvColorPicker) { dvColorPicker.close(); }
        if (window.EfCountryRegion && typeof window.EfCountryRegion.close === 'function') {
            try { window.EfCountryRegion.close(); } catch (e) { /* ignore */ }
        }
        // 移除本面板创建的弹窗 / drop modals created for this panel's controls
        $(".ef-modal-container[inputid^='dv_']").remove();
    }

    // 用户/部门选择器：读取已选值（单选取第一项）/ read the picked user/department
    function dvOrgValue($box, type) {
        var aSel = type === 'user'
            ? '.ef-user-selection-span ul a.ef-link'
            : '.ef-department-selection-span ul a.ef-link';
        var $a = $box.find(aSel).first();
        if (!$a.length) { return ''; }
        var id = String($a.attr('id') || '');
        var name = String($a.attr('data-name') || $a.text() || '').trim();
        if (!id && !name) { return ''; }
        return JSON.stringify([{ type: type === 'user' ? 'employee' : 'department', id: id, name: name }]);
    }

    // 已选值回显 / paint the stored value back onto the picker
    function dvRestoreOrgSelection($box, type, value) {
        var list = [];
        try { list = value ? JSON.parse(value) : []; } catch (e) { list = []; }
        if (!Array.isArray(list) || !list.length) { return; }
        var $ul = type === 'user'
            ? $box.find('.ef-user-selection-span ul').first()
            : $box.find('.ef-department-selection-span ul').first();
        if (!$ul.length) { return; }
        var html = '';
        list.forEach(function (it) {
            var id = dvEsc(it.id || '');
            var name = dvEsc(it.name || '');
            if (type === 'user') {
                html += '<li class="ef-user-selection-li"><div class="ef-user-selection-li-content">'
                    + '<a href="link" class="ef-link" id="' + id + '">' + name + '</a>'
                    + '<i class="fa-solid fa-xmark close-chose-user"></i></div></li>';
            } else {
                html += '<li class="ef-department-selection-li"><div class="ef-department-selection-li-content">'
                    + '<a href="link" class="ef-link" id="' + id + '" data-name="' + name + '" data-path="' + name + '">' + name + '</a>'
                    + '<i class="fa-solid fa-xmark close-chose-department"></i></div></li>';
            }
        });
        $ul.html(html);
        $box.find('.ef-user-view-input, .ef-department-view-input').attr('chose', 'true').val('').hide();
    }

    // 监听选择变化（弹窗确认/移除）/ sync the default value when the modal confirms or the tag is removed
    function dvWatchOrgSelection($box, type) {
        var el = $box.find(type === 'user' ? '.ef-user-selection-span' : '.ef-department-selection-span')[0];
        if (!el || !window.MutationObserver) { return; }
        var obs = new MutationObserver(function () { dvSetValue(dvOrgValue($box, type)); });
        obs.observe(el, { childList: true, subtree: true });
        dvOrgObservers.push(obs);
    }

    // 解析字段的可选值（选项集 / 内联选项）/ resolve the field's selectable values
    function dvFetchOptions(cb) {
        // 内联选项以画布为准（未保存也能用于默认值选择器）/ inline choices come from the canvas
        if ($('#form-option-mode').val() !== 'ref') {
            var local = currentChoiceList();
            if (local.length) { cb(local); return; }
        }
        fetchServerOptions(cb);
    }

    /** 相对日期规则：JSON 或旧版枚举 token / relative date rule (JSON or legacy token) */
    function parseRelRule(raw) {
        if (!raw) { return null; }
        if (raw.charAt(0) === '{') {
            try {
                var obj = JSON.parse(raw);
                return obj && typeof obj === 'object' ? obj : null;
            } catch (e) { return null; }
        }
        var legacy = {
            today: { base: 'today', dir: 'before', count: 0, unit: 'day' },
            yesterday: { base: 'today', dir: 'before', count: 1, unit: 'day' },
            now: { base: 'now' },
            monthStart: { base: 'month', day: 1, last: false },
            monthEnd: { base: 'month', last: true },
            yearStart: { base: 'year', month: 1, day: 1, last: false },
            yearEnd: { base: 'year', last: true }
        };
        if (legacy[raw]) { return legacy[raw]; }
        var m = /^week([1-7])$/.exec(raw);
        return m ? { base: 'week', day: parseInt(m[1], 10) } : null;
    }

    function defaultRelRule(type) {
        var rule = { base: 'today', dir: 'before', count: 0, unit: 'day' };
        if (type === 'datetime') { rule.time = 'now'; }
        return rule;
    }

    /**
     * 属性面板动态生成的输入框统一套上框架输入框外壳 / wrap a dynamically created property
     * input in the framework shell. The static panel inputs are auto-wrapped once at panel init
     * (`efWrapPanelInputs`), so controls rendered later by `dvRender()` must wrap themselves.
     */
    function dvPanelInput($input) {
        return $('<span class="ef-input-wrapper ef-input-rounded ef-input-h32"></span>').append($input);
    }

    /** 颜色默认值：规范成 #RGB/#RRGGBB / normalize a color default value */
    /** rgb()/rgba() → hex（忽略 alpha）/ convert rgb/rgba to hex, ignoring alpha */
    function dvColorAny(raw) {
        var s = String(raw == null ? '' : raw).trim();
        var m = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
        if (m) {
            var h = function (n) { return ('0' + Math.max(0, Math.min(255, parseInt(n, 10))).toString(16)).slice(-2); };
            return ('#' + h(m[1]) + h(m[2]) + h(m[3])).toUpperCase();
        }
        return dvColorHex(s);
    }

    function dvColorHex(raw) {
        var s = String(raw == null ? '' : raw).trim();
        if (!s) { return ''; }
        if (s.charAt(0) !== '#') { s = '#' + s; }
        if (/^#[0-9a-f]{3}$/i.test(s)) {
            return ('#' + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2) + s.charAt(3) + s.charAt(3)).toUpperCase();
        }
        if (/^#[0-9a-f]{6}$/i.test(s)) { return s.toUpperCase(); }
        return '';
    }

    var DV_SELECT_CHEVRON = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-select-caret" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>';

    /**
     * 下拉菜单的默认值直接复用下拉菜单控件（树形时显示层级），
     * 不再使用原生 select / 复选清单。
     * The select default value reuses the real select widget (tree hierarchy when enabled)
     * instead of a native select or checkbox list.
     */
    function dvRenderSelectDefault(value) {
        var $c = $('#form-default-value-control');
        if (!$c.length) { return; }
        var labelAtRender = currentLabel;
        var ph = t('formFieldComp.defaultValueSelect');
        var multiple = readDataAttr(currentLabel, 'multiple', 'false') === 'true';
        var treeMode = readDataAttr(currentLabel, 'tree-mode', 'false') === 'true';
        var expandAll = readDataAttr(currentLabel, 'tree-expand', 'false') === 'true';
        var rounded = readDataAttr(currentLabel, 'rounded', 'true') !== 'false';
        var chosen = [];
        try {
            chosen = value && String(value).charAt(0) === '[' ? JSON.parse(value) : (value ? [value] : []);
        } catch (e) {
            chosen = value ? [value] : [];
        }
        chosen = (chosen || []).map(function (v) { return String(v); });

        var uid = 'dvsel_' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
        var $wrap = $('<div class="ef-dv-select"></div>').css({ width: '100%', position: 'relative' });
        $c.empty().append($wrap);

        dvFetchOptions(function (values) {
            if (currentLabel !== labelAtRender) { return; }
            if (!values.length) {
                var $dvText = $('<input type="text" class="ef-input ef-input-size-small" style="width:100%;">')
                    .attr('placeholder', ph).val(value || '')
                    .on('input change', function () { dvSetValue($(this).val()); });
                $c.empty().append(dvPanelInput($dvText));
                return;
            }

            var labelMap = {};
            values.forEach(function (v) {
                labelMap[String(v.value == null ? '' : v.value)] = String(v.label == null ? v.value : v.label);
            });
            var selectedMap = {};
            chosen.forEach(function (v) { selectedMap[v] = true; });

            var optionHtml = '';
            var counter = 0;
            var makeOption = function (node, depth) {
                counter += 1;
                var val = String(node.value == null ? '' : node.value);
                var label = String(node.label == null ? val : node.label);
                var active = selectedMap[val] ? ' ef-select-option-active' : '';
                if (!treeMode) {
                    return '<li class="ef-select-option' + active + '" value="' + dvEsc(val) + '" id="' + uid + '_o' + counter + '">'
                        + '<span class="ef-select-option-content">' + dvEsc(label) + '</span></li>';
                }
                var children = node.children || [];
                var html = '<li class="ef-select-tree-node" data-depth="' + depth + '">'
                    + '<div class="ef-select-option' + active + '" value="' + dvEsc(val) + '" id="' + uid + '_o' + counter + '" style="padding-left:' + (10 + depth * 16) + 'px;">';
                if (children.length) {
                    html += '<button type="button" class="ef-select-tree-toggle" aria-expanded="false" tabindex="-1"><i class="fa-solid fa-caret-right"></i></button>';
                } else {
                    html += '<span class="ef-select-tree-spacer" aria-hidden="true"></span>';
                }
                html += '<span class="ef-select-option-content">' + dvEsc(label) + '</span></div>';
                if (children.length) {
                    html += '<ul class="ef-select-tree-children">';
                    children.forEach(function (child) { html += makeOption(child, depth + 1); });
                    html += '</ul>';
                }
                return html + '</li>';
            };

            if (treeMode) {
                var roots = choiceTreeFromList(values);
                roots.forEach(function (node) { optionHtml += makeOption(node, 0); });
            } else {
                values.forEach(function (v) { optionHtml += makeOption(v, 0); });
            }

            var hiddenHtml = '';
            if (multiple) {
                chosen.forEach(function (v) {
                    hiddenHtml += '<input type="hidden" component="select" name="dv_default" value="' + dvEsc(v) + '">';
                });
            } else {
                hiddenHtml = '<input type="hidden" component="select" name="dv_default" value="' + dvEsc(chosen[0] || '') + '">';
            }

            var chipsHtml = '';
            if (multiple) {
                chosen.forEach(function (v) {
                    var label = labelMap[v] !== undefined ? labelMap[v] : v;
                    chipsHtml += '<span class="ef-select-chip" data-value="' + dvEsc(v) + '">'
                        + '<span class="ef-select-chip-text">' + dvEsc(label) + '</span>'
                        + '<i class="fa-solid fa-xmark ef-select-chip-close"></i></span>';
                });
            }
            var singleLabel = (!multiple && chosen.length)
                ? (labelMap[chosen[0]] !== undefined ? labelMap[chosen[0]] : chosen[0])
                : '';
            var hasValue = multiple ? chosen.length > 0 : singleLabel !== '';
            var valueHtml = multiple ? chipsHtml : dvEsc(singleLabel);
            var suffixHtml = hasValue
                ? '<i class="fa-regular fa-circle-xmark"></i>'
                : DV_SELECT_CHEVRON;

            var viewHtml = '<span class="ef-select-view ef-select-view-single ef-select ef-select-view ef-select-view-size-medium ef-select-view-search'
                + (rounded ? ' ef-input-rounded' : '')
                + (multiple ? ' ef-select-view-multiple' : '') + '"'
                + ' id="' + uid + '" contentid="' + uid + '_c"'
                + ' data-multiple="' + (multiple ? 'true' : 'false') + '" data-searchable="true" data-clearable="true"'
                + ' data-name="dv_default" data-placeholder="' + dvEsc(ph) + '"'
                + (treeMode ? ' data-tree-mode="true"' : '')
                + (expandAll ? ' data-tree-expand="true"' : '')
                + ' chosen="' + (hasValue ? 'true' : 'false') + '" style="width:100%;">'
                + '<input class="ef-select-view-input' + (!multiple && hasValue ? ' ef-select-view-input-hidden' : '') + '" placeholder="' + dvEsc(multiple && hasValue ? '' : ph) + '">'
                + '<span class="ef-select-view-value' + (hasValue ? '' : ' ef-select-view-value-hidden') + '">' + valueHtml + '</span>'
                + '<span class="ef-select-view-suffix"><span class="ef-select-view-icon">' + suffixHtml + '</span></span>'
                + '</span>';

            var panelHtml = '<div class="ef-trigger-popup ef-trigger-position-bl" trigger-placement="bl"'
                + ' style="z-index: 1600; pointer-events: auto;" id="' + uid + '_c" parentId="' + uid + '">'
                + '<div class="ef-trigger-popup-wrapper" style="transform-origin: 0 0;"><div class="ef-trigger-content">'
                + '<div class="ef-select-dropdown"><div class="ef-scrollbar ef-scrollbar-type-embed"><div class="ef-scrollbar-container ef-select-dropdown-list-wrapper">'
                + '<ul class="ef-select-dropdown-list">' + optionHtml + '</ul>'
                + '</div></div></div></div></div></div>';

            $wrap.append(hiddenHtml + viewHtml + panelHtml);

            // 初始展开：默认展开全部，或只展开已选值路径 / initial tree open state
            $wrap.find('.ef-select-tree-node').each(function () {
                var $node = $(this);
                var directSelected = selectedMap[String($node.children('.ef-select-option').first().attr('value'))] === true;
                var descendantSelected = false;
                $node.children('.ef-select-tree-children').find('.ef-select-option').each(function () {
                    if (selectedMap[String($(this).attr('value'))] === true) { descendantSelected = true; }
                });
                var open = expandAll || directSelected || descendantSelected;
                $node.toggleClass('is-open', open);
                $node.children('.ef-select-option').find('.ef-select-tree-toggle').attr('aria-expanded', open ? 'true' : 'false');
            });

            // 控件内部写值后同步 data-default-value / sync the hidden value back to data-default-value
            var syncValues = function () {
                if (currentLabel !== labelAtRender) { return; }
                var vals = [];
                $wrap.children('input[component="select"]').each(function () {
                    var v = String($(this).val() == null ? '' : $(this).val());
                    if (v !== '') { vals.push(v); }
                });
                if (multiple) { dvSetValue(vals.length ? JSON.stringify(vals) : ''); }
                else { dvSetValue(vals.length ? vals[0] : ''); }
            };
            $wrap.on('change', 'input[component="select"]', syncValues);
            // 多选清空/移除最后一个标签时不会触发 change，点击后补一次同步
            // Removing the last chip/clearing all does not fire change, so sync after the click.
            $wrap.on('click', '.ef-select-chip-close, .ef-select-view-icon .fa-regular.fa-circle-xmark, .ef-select-view-icon .ef-select-clear-btn', function () {
                setTimeout(syncValues, 0);
            });
        });
    }

    /** 穿梭框默认值：复用同一套选择器 + 模态穿梭窗 / transfer default reuses the selector + modal */
    function dvRenderTransferDefault(value) {
        var $c = $('#form-default-value-control');
        if (!$c.length) { return; }
        var labelAtRender = currentLabel;
        var ph = t('formFieldComp.defaultValueSelect');
        var chosen = [];
        try {
            chosen = value ? JSON.parse(value) : [];
        } catch (e) {
            chosen = value ? String(value).split(',').filter(function (v) { return v !== ''; }) : [];
        }
        if (!$.isArray(chosen)) { chosen = chosen ? [String(chosen)] : []; }
        chosen = chosen.map(function (v) { return String(v); });

        dvFetchOptions(function (values) {
            if (currentLabel !== labelAtRender) { return; }
            if (!values.length || !window.EfTransfer || typeof window.EfTransfer.mount !== 'function') {
                var $dvText = $('<input type="text" class="ef-input ef-input-size-small" style="width:100%;">')
                    .attr('placeholder', ph).val(value || '')
                    .on('input change', function () { dvSetValue($(this).val()); });
                $c.empty().append(dvPanelInput($dvText));
                return;
            }
            var uid = 'dvtransfer_' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
            var $wrap = $('<div></div>');
            $c.empty().append($wrap);
            window.EfTransfer.mount($wrap, {
                id: uid,
                choices: values,
                value: JSON.stringify(chosen),
                placeholder: ph,
                label: currentLabel.attr('data-field-alias') || '',
                rounded: readDataAttr(currentLabel, 'rounded', 'true') !== 'false'
            });
            $wrap.find('input[type="hidden"]').on('change', function () {
                if (currentLabel !== labelAtRender) { return; }
                var arr = [];
                try { arr = JSON.parse($(this).val() || '[]'); } catch (e) { arr = []; }
                if (!$.isArray(arr)) { arr = []; }
                dvSetValue(arr.length ? JSON.stringify(arr.map(String)) : '');
            });
        });
    }

    var dvI18nOptionsCache = {};
    var dvI18nOptionsPending = {};

    /** 拉取国际化选项（当前界面语言，按类型缓存）/ fetch i18n options in the current locale, cached per type. */
    function dvFetchI18nOptions(type, cb) {
        if (Object.prototype.hasOwnProperty.call(dvI18nOptionsCache, type)) {
            cb(dvI18nOptionsCache[type]);
            return;
        }
        if (dvI18nOptionsPending[type]) {
            dvI18nOptionsPending[type].push(cb);
            return;
        }
        dvI18nOptionsPending[type] = [cb];
        $.get('/api/admin/i18n/options', { type: type })
            .done(function (res) {
                var list = res && res.data ? res.data : [];
                if (typeof list === 'string') {
                    try { list = JSON.parse(list); } catch (e) { list = []; }
                }
                dvI18nOptionsCache[type] = $.isArray(list) ? list.map(function (it) {
                    return {
                        value: String(it && it.value != null ? it.value : ''),
                        label: String(it && it.label != null ? it.label : (it && it.value != null ? it.value : ''))
                    };
                }).filter(function (it) { return it.value !== ''; }) : [];
            })
            .fail(function () { dvI18nOptionsCache[type] = []; })
            .always(function () {
                var options = dvI18nOptionsCache[type] || [];
                var pending = dvI18nOptionsPending[type] || [];
                dvI18nOptionsPending[type] = null;
                pending.forEach(function (fn) { try { fn(options); } catch (e) { /* ignore */ } });
            });
    }

    /**
     * 国际化单选默认值（国家/语言等）：复用框架下拉选择器（可搜索、可清空）。
     * I18n single-select default (country / language etc.) reusing the searchable select widget.
     */
    function dvRenderI18nSelectDefault(type, value, opts) {
        opts = opts || {};
        var $c = $('#form-default-value-control');
        if (!$c.length) { return; }
        var labelAtRender = currentLabel;
        var ph = opts.placeholder || t('formFieldComp.defaultValueSelect');
        var uidPrefix = opts.uidPrefix || 'dvsel';
        var normalize = opts.normalize || function (v) { return String(v == null ? '' : v).trim(); };
        // 默认值选择器固定圆角（不跟控件「圆角」开关）/ default picker always rounded, independent of widget toggle
        var rounded = true;
        var initial = normalize(value);

        dvFetchI18nOptions(type, function (options) {
            if (currentLabel !== labelAtRender) { return; }
            if (!options.length) {
                var $fallback = $('<input type="text" class="ef-input ef-input-size-small" style="width:100%;">')
                    .attr('placeholder', ph).val(initial)
                    .on('input change', function () { dvSetValue(normalize($(this).val())); });
                $c.empty().append(dvPanelInput($fallback));
                return;
            }
            var uid = uidPrefix + '_' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
            var $wrap = $('<div class="ef-dv-select"></div>').css({ width: '100%', position: 'relative' });
            var found = false;
            var selectedLabel = '';
            var optionHtml = '';
            options.forEach(function (it, idx) {
                var val = String(it.value);
                var text = String(it.label);
                if (val === initial) { found = true; selectedLabel = text; }
                optionHtml += '<li class="ef-select-option" value="' + dvEsc(val) + '" id="' + uid + '_o' + idx + '">'
                    + '<span class="ef-select-option-content">' + dvEsc(text) + '</span></li>';
            });
            var code = found ? initial : '';
            if (initial !== '' && !found) {
                // 模式切换后旧默认值不在新选项中：清理无效默认值 / clear a default invalidated by mode switch
                dvSetValue('');
            }
            var hasValue = code !== '';
            var suffix = hasValue ? '<i class="fa-regular fa-circle-xmark"></i>' : DV_SELECT_CHEVRON;
            var hiddenHtml = '<input type="hidden" component="select" name="dv_default" value="' + dvEsc(code) + '">';
            var viewHtml = '<span class="ef-select-view ef-select-view-single ef-select ef-select-view ef-select-view-size-medium ef-select-view-search'
                + (rounded ? ' ef-input-rounded' : '') + '"'
                + ' id="' + uid + '" contentid="' + uid + '_c"'
                + ' data-multiple="false" data-searchable="true" data-clearable="true"'
                + ' data-name="dv_default" data-placeholder="' + dvEsc(ph) + '"'
                + ' chosen="' + (hasValue ? 'true' : 'false') + '" style="width:100%;">'
                + '<input class="ef-select-view-input' + (hasValue ? ' ef-select-view-input-hidden' : '') + '" placeholder="' + dvEsc(ph) + '">'
                + '<span class="ef-select-view-value' + (hasValue ? '' : ' ef-select-view-value-hidden') + '">' + dvEsc(selectedLabel) + '</span>'
                + '<span class="ef-select-view-suffix"><span class="ef-select-view-icon">' + suffix + '</span></span>'
                + '</span>';
            var panelHtml = '<div class="ef-trigger-popup ef-trigger-position-bl" trigger-placement="bl"'
                + ' style="z-index: 1600; pointer-events: auto;" id="' + uid + '_c" parentId="' + uid + '">'
                + '<div class="ef-trigger-popup-wrapper" style="transform-origin: 0 0;"><div class="ef-trigger-content">'
                + '<div class="ef-select-dropdown"><div class="ef-scrollbar ef-scrollbar-type-embed"><div class="ef-scrollbar-container ef-select-dropdown-list-wrapper">'
                + '<ul class="ef-select-dropdown-list">' + optionHtml + '</ul>'
                + '</div></div></div></div></div></div>';
            $c.empty().append($wrap);
            $wrap.append(hiddenHtml + viewHtml + panelHtml);
            $wrap.on('change', 'input[component="select"]', function () {
                if (currentLabel !== labelAtRender) { return; }
                dvSetValue(String($(this).val() || ''));
            });
        });
    }

    /** 国家/地区默认值 / country default picker */
    function dvRenderCountryDefault(value) {
        dvRenderI18nSelectDefault('country', value, {
            placeholder: t('formControl.pickCountry'),
            uidPrefix: 'dvc',
            normalize: function (v) { return String(v == null ? '' : v).trim().toUpperCase(); }
        });
    }

    /** 语言 / 语言（采用 Locale）默认值 / language or locale-mode default picker */
    function dvRenderLanguageDefault(value) {
        var useLocale = readDataAttr(currentLabel, 'use-locale', 'false') === 'true';
        if (readDataAttr(currentLabel, 'use-locale', '') === '') {
            var $localeWidget = panelWidget();
            if ($localeWidget.length) { useLocale = readDataAttr($localeWidget, 'use-locale', 'false') === 'true'; }
        }
        dvRenderI18nSelectDefault(useLocale ? 'locale' : 'language', value, {
            placeholder: t(useLocale ? 'formControl.pickLocale' : 'formControl.pickLanguage'),
            uidPrefix: useLocale ? 'dvlc' : 'dvl',
            normalize: function (v) { return String(v == null ? '' : v).trim(); }
        });
    }

    /** 旧「区域设置（Locale）」控件的默认值 / legacy locale default picker */
    function dvRenderLocaleDefault(value) {
        dvRenderI18nSelectDefault('locale', value, {
            placeholder: t('formControl.pickLocale'),
            uidPrefix: 'dvlc',
            normalize: function (v) { return String(v == null ? '' : v).trim(); }
        });
    }

    /** 解析「国家地区（多级）」默认值 JSON / parse the country-region default JSON. */
    function dvParseCountryRegionDefault(raw) {
        var s = String(raw == null ? '' : raw).trim();
        if (!s) { return null; }
        var obj = null;
        if (s.charAt(0) === '{' || s.charAt(0) === '[') {
            try { obj = JSON.parse(s); } catch (e) { obj = null; }
        } else if (/^[A-Za-z]{2}$/.test(s)) {
            obj = { country: s.toUpperCase(), region: '', city: '' };
        }
        if (!obj || typeof obj !== 'object') { return null; }
        if ($.isArray(obj)) { obj = { country: obj[0] || '', region: obj[1] || '', city: obj[2] || '' }; }
        var country = String(obj.country || '').trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(country)) { return null; }
        return {
            country: country,
            region: String(obj.region || '').trim().toUpperCase(),
            city: String(obj.city == null ? '' : obj.city).trim()
        };
    }

    /**
     * 国家地区（多级）默认值：复用真实三级联动控件（弹窗内选择 国家 → 地区/州省 → 城市/区县）。
     * Country-region (multi-level) default reuses the real 3-level control.
     */
    function dvRenderCountryRegionDefault(value) {
        var $c = $('#form-default-value-control');
        if (!$c.length) { return; }
        var labelAtRender = currentLabel;
        var initial = dvParseCountryRegionDefault(value);
        // 默认值选择器固定圆角（不跟控件「圆角」开关）/ default picker always rounded, independent of widget toggle
        var rounded = true;
        var alias = String(currentLabel.attr('data-field-alias') || '').trim() || t('formControl.countryRegionTitle');
        var phCountry = t('formControl.countryRegionCountry');
        var phRegion = t('formControl.countryRegionRegion');
        var phCity = t('formControl.countryRegionCity');
        var phView = t('formControl.countryRegionPlaceholder');

        if (window.EfCountryRegion && typeof window.EfCountryRegion.close === 'function') {
            try { window.EfCountryRegion.close(); } catch (e) { /* ignore */ }
        }

        dvFetchI18nOptions('country', function (countries) {
            if (currentLabel !== labelAtRender) { return; }
            if (!countries.length) {
                var $fallback = $('<input type="text" class="ef-input ef-input-size-small" style="width:100%;">')
                    .attr('placeholder', t('formFieldComp.defaultValueSelect')).val(initial ? JSON.stringify(initial) : '')
                    .on('input change', function () { dvSetValue($(this).val().trim()); });
                $c.empty().append(dvPanelInput($fallback));
                return;
            }
            var uid = 'dvcr_' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
            var hiddenId = uid + '_hidden';
            var initialRaw = initial ? JSON.stringify(initial) : '';
            var countryOptions = '<option value="">' + dvEsc(phCountry) + '</option>';
            countries.forEach(function (it) {
                countryOptions += '<option value="' + dvEsc(it.value) + '">' + dvEsc(it.label) + '</option>';
            });
            var viewSuffix = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-select-caret" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>';
            var widgetHtml = '<div class="ef-country-region"'
                + ' data-target="' + hiddenId + '"'
                + ' data-label="' + dvEsc(alias) + '"'
                + ' data-regions-url="/api/i18n/regions"'
                + ' data-cities-url="/api/i18n/cities"'
                + ' data-placeholder-country="' + dvEsc(phCountry) + '"'
                + ' data-placeholder-region="' + dvEsc(phRegion) + '"'
                + ' data-placeholder-city="' + dvEsc(phCity) + '"'
                + ' data-empty-region="' + dvEsc(t('formControl.countryRegionEmpty')) + '"'
                + ' data-empty-city="' + dvEsc(t('formControl.countryRegionNoCity')) + '"'
                + ' data-loading-region="' + dvEsc(t('formControl.countryRegionLoading')) + '"'
                + ' data-profiles="{}"'
                + ' data-default-country="">'
                + '<input type="hidden" id="' + hiddenId + '" name="dv_default" value="' + dvEsc(initialRaw) + '">'
                + '<span class="ef-country-region-view ef-select-view ef-select-view-single ef-select-view-size-medium ef-select-view-search'
                + (rounded ? ' ef-input-rounded' : '') + '"'
                + ' tabindex="0" role="button" aria-haspopup="dialog" aria-expanded="false" chosen="false" data-searchable="false">'
                + '<span class="ef-select-view-value ef-select-view-value-hidden"></span>'
                + '<input class="ef-select-view-input" placeholder="' + dvEsc(phView) + '" readonly tabindex="-1">'
                + '<span class="ef-select-view-suffix"><span class="ef-select-view-icon">' + viewSuffix + '</span></span>'
                + '</span>'
                + '<div class="ef-country-region-fields' + (rounded ? ' ef-country-region-rounded' : '') + '">'
                + '<span class="ef-country-region-label">' + dvEsc(phCountry) + '</span>'
                + '<span class="ef-country-region-field">'
                + '<select class="ef-input ef-input-size-small ef-country-region-country">' + countryOptions + '</select>'
                + '</span>'
                + '<span class="ef-country-region-label">' + dvEsc(phRegion) + '</span>'
                + '<span class="ef-country-region-field">'
                + '<select class="ef-input ef-input-size-small ef-country-region-region" disabled="disabled"><option value="">' + dvEsc(phRegion) + '</option></select>'
                + '</span>'
                + '<span class="ef-country-region-label ef-country-region-city-label" style="display: none;">' + dvEsc(phCity) + '</span>'
                + '<span class="ef-country-region-field ef-country-region-city-field" style="display: none;">'
                + '<select class="ef-input ef-input-size-small ef-country-region-city" disabled="disabled"><option value="">' + dvEsc(phCity) + '</option></select>'
                + '</span>'
                + '</div>'
                + '</div>';
            var $box = $('<div class="ef-dv-country-region"></div>');
            var $clear = $('<button type="button" class="ef-dv-multi-clear ef-dv-country-region-clear"></button>')
                .text(t('formFieldComp.defaultClear')).toggleClass('is-hidden', !initial);
            $box.append(widgetHtml, $clear);
            $c.empty().append($box);
            var $widget = $box.find('.ef-country-region').first();
            var $hidden = $widget.find('input[type="hidden"]').first();

            function syncFromHidden() {
                if (currentLabel !== labelAtRender) { return; }
                var parsed = dvParseCountryRegionDefault($hidden.val());
                dvSetValue(parsed ? JSON.stringify(parsed) : '');
                $clear.toggleClass('is-hidden', !parsed);
            }
            $hidden.on('change', syncFromHidden);
            $clear.on('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                $widget.find('.ef-country-region-country').val('').trigger('change');
                var parsed = dvParseCountryRegionDefault($hidden.val());
                if (!parsed) {
                    $hidden.val('').trigger('change');
                }
            });
            if (window.EfCountryRegion && typeof window.EfCountryRegion.initOne === 'function') {
                window.EfCountryRegion.initOne($widget[0]);
            } else if (window.EfCountryRegion && typeof window.EfCountryRegion.init === 'function') {
                window.EfCountryRegion.init();
            }
        });
    }

    function dvRender(type, value) {
        var $c = $('#form-default-value-control');
        if (!$c.length) { return; }
        dvDestroy();
        $c.empty();

        // 颜色默认值：色块 + 可编辑色值 + 清空 / color default: swatch + hex + clear
        if (type === 'color') {
            var initialHex = dvColorHex(value);
            var $colorRow = $('<div class="ef-color-field" style="width:100%;"></div>');
            var $colorSwatch = $('<button type="button" class="ef-color-swatch"></button>');
            var $colorHex = $('<input type="text" class="ef-color-value ef-input ef-input-size-small" placeholder="#RRGGBB" autocomplete="off" spellcheck="false">').val(value || '');
            var $colorNative = $('<input type="color" class="ef-color-native">').val(initialHex || '#3370FF');
            var $colorClear = $('<button type="button" class="ef-color-clear" aria-label="' + t('formControl.clearColor') + '"><i class="fa-solid fa-xmark"></i></button>');
            var paintColor = function (hex) {
                $colorSwatch.toggleClass('is-empty', !hex).css('--ef-color', hex || 'transparent');
                // 同步画布预览的色块与色值 / sync the canvas preview swatch and hex
                var $preview = panelWidget().find('.ef-color-field').first();
                if ($preview.length) {
                    $preview.find('.ef-color-value').val(hex || '');
                    $preview.find('.ef-color-swatch').toggleClass('is-empty', !hex).css('--ef-color', hex || 'transparent');
                }
            };
            paintColor(initialHex);
            $colorRow.append($colorSwatch, $colorHex, $colorClear, $colorNative);
            $c.append($colorRow);
            var openDefaultColorPicker = function (trigger) {
                if (!window.ColorPicker) { return false; }
                if (!dvColorPicker) {
                    dvColorPicker = new ColorPicker({
                        container: document.body,
                        defaultColor: initialHex || '#3370FF',
                        themeColor: '#165DFF',
                        onChange: function (color) {
                            var hex = dvColorAny(color);
                            if (hex && dvColorApply) { dvColorApply(hex); }
                        }
                    });
                    try {
                        var opacityRow = dvColorPicker.element.querySelector('.opacity-row');
                        if (opacityRow) { opacityRow.style.display = 'none'; }
                    } catch (err) { /* ignore */ }
                }
                dvColorApply = function (hex) {
                    $colorHex.val(hex);
                    $colorNative.val(hex || '#000000');
                    paintColor(hex);
                    dvSetValue(hex);
                };
                dvColorPicker.setColor(dvColorHex($colorHex.val()) || initialHex || '#3370FF');
                dvColorPicker.open(trigger);
                return true;
            };
            $colorSwatch.on('click', function (e) {
                e.preventDefault(); e.stopPropagation();
                if (!openDefaultColorPicker(this) && $colorNative[0] && $colorNative[0].click) {
                    $colorNative[0].click();
                }
            });
            $colorRow.on('click', function (e) {
                if ($(e.target).is('input, .ef-color-clear, .ef-color-native')) { return; }
                if ($(e.target).closest('.ef-color-clear').length) { return; }
                if (openDefaultColorPicker(this)) { e.preventDefault(); e.stopPropagation(); }
            });
            $colorNative.on('input change', function () {
                var hex = dvColorHex($(this).val());
                if (!hex) { return; }
                $colorHex.val(hex);
                paintColor(hex);
                dvSetValue(hex);
            });
            $colorHex.on('input change', function () {
                var raw = $(this).val();
                if (String(raw || '').trim() === '') {
                    paintColor('');
                    $colorNative.val('#000000');
                    dvSetValue('');
                    return;
                }
                var hex = dvColorHex(raw);
                if (!hex) { return; }
                paintColor(hex);
                $colorNative.val(hex);
                dvSetValue(hex);
            });
            $colorClear.on('click', function (e) {
                e.preventDefault(); e.stopPropagation();
                $colorHex.val('');
                $colorNative.val('#000000');
                paintColor('');
                dvSetValue('');
                $colorHex.trigger('focus');
            });
            return;
        }

        // 国家 / 国家地区（多级）默认值 / country & country-region defaults
        if (type === 'country') {
            dvRenderCountryDefault(value);
            return;
        }
        if (type === 'language') {
            dvRenderLanguageDefault(value);
            return;
        }
        if (type === 'locale') {
            dvRenderLocaleDefault(value);
            return;
        }
        if (type === 'countryRegion') {
            dvRenderCountryRegionDefault(value);
            return;
        }

        var labelAtRender = currentLabel;
        var ph = t('formFieldComp.defaultValueSelect');

        // ① 组织类 / organization types
        if (DV_ORG_SCOPE[type]) {
            var multiple = readDataAttr(currentLabel, 'multiple', 'false') === 'true';

            // 用户 / 部门：复用画布真实选择器 —— 放大镜打开选择弹窗，确认后写回控件
            // user & department: reuse the canvas pickers; the magnifier opens the selection modal.
            if (type === 'user' || type === 'department') {
                var orgHtml = window.efFormWidgetHtml ? window.efFormWidgetHtml(type) : '';
                if (orgHtml) {
                    var fname = String(currentLabel.attr('data-field-name') || 'tmp').replace(/[^A-Za-z0-9_-]/g, '');
                    var $box = $('<div></div>').css('width', '100%').html(orgHtml);
                    var $ctrl = type === 'user'
                        ? $box.find('.ef-user-view-single').first()
                        : $box.find('.ef-department-view-single').first();
                    // 选择弹窗以控件 id 作为回写目标；用字段名做稳定 id，弹窗可复用、可随面板清理
                    // the picker's modal writes back by the control's id; keep it stable per field
                    if ($ctrl.length) {
                        var cid = 'dv_' + type + '_' + fname;
                        $ctrl.attr('id', cid).attr('contentid', cid + '_c');
                        // 结果下拉面板 id 必须与 contentid 对应，否则输入关键字时找不到结果容器
                        // the result dropdown panel id must match contentid, otherwise autocomplete finds no target
                        $box.find('.ef-trigger-popup').attr('id', cid + '_c').attr('parentid', cid);
                    }
                    if ($ctrl.length) {
                        $ctrl.find('.ef-user-view-input, .ef-department-view-input').attr('mode', multiple ? 'multiple' : 'single');
                    }
                    $c.empty().append($box);
                    dvRestoreOrgSelection($box, type, value);
                    dvWatchOrgSelection($box, type);
                    return;
                }
            }

            var parsed = [];
            try { parsed = value ? JSON.parse(value) : []; } catch (e) { parsed = []; }
            if (!Array.isArray(parsed)) { parsed = []; }
            var $wrap = $('<div class="ef-org-selector-wrap" style="width:100%;"></div>');
            var $sel = $('<div class="ef-org-selector"></div>').css('width', '100%').attr({
                'data-types': DV_ORG_SCOPE[type],
                'data-multiple': multiple ? '1' : '0',
                'data-value': '',
                'data-placeholder': ph
            });
            $wrap.append($sel);
            $c.append($wrap);
            if (window.EfScopeSelector) {
                dvScopeInstance = new window.EfScopeSelector($sel[0], {
                    types: [DV_ORG_SCOPE[type]],
                    value: parsed,
                    multiple: multiple,
                    placeholder: ph,
                    onChange: function (v) { dvSetValue(v && v.length ? JSON.stringify(v) : ''); }
                });
                $sel.data('efScopeInit', true);
            }
            return;
        }

        // ② 日期时间类 → 固定日期 / 相对日期 / date-time pickers
        if (DV_DATE_CLASS[type]) {
            var supportsRelative = (type === 'date' || type === 'datetime');
            var relative = supportsRelative ? String(currentLabel.attr('data-default-relative') || '') : '';
            var $wrap = $('<div></div>').css({ display: 'flex', flexDirection: 'column', gap: '6px' });

            var $mode = null;
            if (supportsRelative) {
                $mode = $('<select id="form-date-default-mode" class="ef-input ef-input-size-small"></select>')
                    .append($('<option value="fixed"></option>').text(t('formFieldComp.defaultValueFixed')))
                    .append($('<option value="relative"></option>').text(t('formFieldComp.defaultValueRelative')))
                    .val(relative ? 'relative' : 'fixed');
                $wrap.append($mode);
            }

            var $fixed = $('<div></div>');
            var html = window.efFormWidgetHtml ? window.efFormWidgetHtml(type) : '';
            if (!html) { html = '<input type="text" class="ef-input ef-input-size-small" style="width:100%;">'; }
            // 周/年月多选：默认值也使用多选控件（标签 + 弹层），不能只允许单值
            // Multi week/month: the default value editor must support multiple values too.
            var $dwWidget = widgetOf(currentLabel);
            var dwMultiple = String(($dwWidget.length ? $dwWidget.attr('data-multiple') : currentLabel.attr('data-multiple')) || '') === 'true';
            if (dwMultiple && (type === 'week' || type === 'month')) {
                html = '<div class="ef-form-widget" data-field-type="' + type + '" data-multiple="true">' + html + '</div>';
            }
            $fixed.html(html);
            $wrap.append($fixed);

            var $rel = null;
            var relRule = supportsRelative ? (parseRelRule(relative) || defaultRelRule(type)) : null;
            if (supportsRelative) {
                $rel = $('<div class="ef-rel-rule"></div>').css({
                    display: relative ? 'flex' : 'none',
                    flexDirection: 'column',
                    gap: '6px'
                });

                var baseOpts = '<option value="today">' + t('formFieldComp.relBaseToday') + '</option>'
                    + '<option value="week">' + t('formFieldComp.relBaseWeek') + '</option>'
                    + '<option value="month">' + t('formFieldComp.relBaseMonth') + '</option>'
                    + '<option value="year">' + t('formFieldComp.relBaseYear') + '</option>';
                if (type === 'datetime') {
                    baseOpts += '<option value="now">' + t('formFieldComp.relBaseNow') + '</option>';
                }

                var nowUnitOpts = '<option value="minute">' + t('formFieldComp.relUnitMinute') + '</option>'
                    + '<option value="hour">' + t('formFieldComp.relUnitHour') + '</option>'
                    + '<option value="day">' + t('formFieldComp.relUnitDay') + '</option>'
                    + '<option value="week">' + t('formFieldComp.relUnitWeek') + '</option>'
                    + '<option value="month">' + t('formFieldComp.relUnitMonth') + '</option>'
                    + '<option value="year">' + t('formFieldComp.relUnitYear') + '</option>';
                $rel.html(
                    '<select id="form-rel-base" class="ef-input ef-input-size-small ef-rel-base">' + baseOpts + '</select>'
                    + '<div data-rel-block="today" class="ef-rel-row">'
                    +   '<select id="form-rel-dir" class="ef-rel-dir">'
                    +     '<option value="before">' + t('formFieldComp.relBefore') + '</option>'
                    +     '<option value="after">' + t('formFieldComp.relAfter') + '</option>'
                    +   '</select>'
                    +   '<span class="ef-rel-sep"></span>'
                    +   '<input id="form-rel-count" type="number" min="0" step="1" class="ef-rel-count">'
                    +   '<select id="form-rel-unit" class="ef-rel-unit">'
                    +     '<option value="day">' + t('formFieldComp.relUnitDay') + '</option>'
                    +     '<option value="week">' + t('formFieldComp.relUnitWeek') + '</option>'
                    +     '<option value="month">' + t('formFieldComp.relUnitMonth') + '</option>'
                    +     '<option value="year">' + t('formFieldComp.relUnitYear') + '</option>'
                    +   '</select>'
                    + '</div>'
                    + '<div data-rel-block="now" class="ef-rel-row">'
                    +   '<select id="form-rel-now-dir" class="ef-rel-dir">'
                    +     '<option value="before">' + t('formFieldComp.relBefore') + '</option>'
                    +     '<option value="after">' + t('formFieldComp.relAfter') + '</option>'
                    +   '</select>'
                    +   '<span class="ef-rel-sep"></span>'
                    +   '<input id="form-rel-now-count" type="number" min="0" step="1" class="ef-rel-count">'
                    +   '<select id="form-rel-now-unit" class="ef-rel-unit ef-rel-unit-wide">' + nowUnitOpts + '</select>'
                    + '</div>'
                    + '<div data-rel-block="week" class="ef-rel-row">'
                    +   '<span class="ef-rel-label">' + t('formFieldComp.relWeekPrefix') + '</span>'
                    +   '<input id="form-rel-week" type="number" min="1" max="7" step="1" class="ef-rel-count">'
                    +   '<span class="ef-rel-label">' + t('formFieldComp.relWeekSuffix') + '</span>'
                    + '</div>'
                    + '<div data-rel-block="month" class="ef-rel-row">'
                    +   '<span class="ef-rel-label">' + t('formFieldComp.relWeekPrefix') + '</span>'
                    +   '<input id="form-rel-month-day" type="number" min="1" max="31" step="1" class="ef-rel-count">'
                    +   '<span class="ef-rel-label">' + t('formFieldComp.relMonthSuffix') + '</span>'
                    +   '<span class="ef-rel-sep ef-rel-sep-end"></span>'
                    +   '<label class="ef-rel-check">'
                    +     '<input type="checkbox" id="form-rel-month-last">'
                    +     '<span class="ef-rel-check-box"><i class="fa-solid fa-check"></i></span>'
                    +     '<span class="ef-rel-check-text">' + t('formFieldComp.relLastDay') + '</span>'
                    +   '</label>'
                    + '</div>'
                    + '<div data-rel-block="year" class="ef-rel-row">'
                    +   '<input id="form-rel-year-month" type="number" min="1" max="12" step="1" class="ef-rel-count">'
                    +   '<span class="ef-rel-label">' + t('formFieldComp.relYearMonthSuffix') + '</span>'
                    +   '<input id="form-rel-year-day" type="number" min="1" max="31" step="1" class="ef-rel-count">'
                    +   '<span class="ef-rel-label">' + t('formFieldComp.relYearDaySuffix') + '</span>'
                    +   '<span class="ef-rel-sep ef-rel-sep-end"></span>'
                    +   '<label class="ef-rel-check">'
                    +     '<input type="checkbox" id="form-rel-year-last">'
                    +     '<span class="ef-rel-check-box"><i class="fa-solid fa-check"></i></span>'
                    +     '<span class="ef-rel-check-text">' + t('formFieldComp.relLastDay') + '</span>'
                    +   '</label>'
                    + '</div>'
                    + (type === 'datetime'
                        ? '<div class="ef-rel-row" id="form-rel-time-row">'
                        +   '<span class="ef-rel-label">' + t('formFieldComp.relTimeLabel') + '</span>'
                        +   '<span class="ef-rel-sep"></span>'
                        +   '<input id="form-rel-time-hh" type="number" min="0" max="23" step="1" class="ef-rel-count ef-rel-time-part" placeholder="HH">'
                        +   '<span class="ef-rel-time-colon">:</span>'
                        +   '<input id="form-rel-time-mm" type="number" min="0" max="59" step="1" class="ef-rel-count ef-rel-time-part" placeholder="MM">'
                        +   '<span class="ef-rel-sep ef-rel-sep-end"></span>'
                        +   '<label class="ef-rel-check">'
                        +     '<input type="checkbox" id="form-rel-time-now">'
                        +     '<span class="ef-rel-check-box"><i class="fa-solid fa-check"></i></span>'
                        +     '<span class="ef-rel-check-text">' + t('formFieldComp.relTimeNow') + '</span>'
                        +   '</label>'
                        + '</div>'
                        : '')
                    + '<div class="ef-prop-hint">' + t('formFieldComp.relHint') + '</div>'
                );
                $wrap.append($rel);

                var clampInt = function (v, min, max, def) {
                    var n = parseInt(v, 10);
                    if (isNaN(n)) { n = def; }
                    return Math.max(min, Math.min(max, n));
                };
                var updateRelBlocks = function () {
                    var base = $rel.find('#form-rel-base').val();
                    $rel.find('[data-rel-block]').each(function () {
                        $(this).toggle($(this).attr('data-rel-block') === base);
                    });
                    $rel.find('#form-rel-month-day').prop('disabled', $rel.find('#form-rel-month-last').is(':checked'));
                    $rel.find('#form-rel-year-month, #form-rel-year-day').prop('disabled', $rel.find('#form-rel-year-last').is(':checked'));
                    // 「当前时间」基准已自带时间，不再显示时刻行 / base "now" carries its own time
                    var $timeRow = $rel.find('#form-rel-time-row');
                    if ($timeRow.length) {
                        $timeRow.toggle(base !== 'now');
                        $rel.find('#form-rel-time-hh, #form-rel-time-mm')
                            .prop('disabled', $rel.find('#form-rel-time-now').is(':checked'));
                    }
                };
                var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
                var withTime = function (rule) {
                    if (type !== 'datetime') { return rule; }
                    if ($rel.find('#form-rel-time-now').is(':checked')) {
                        rule.time = 'now';
                    } else {
                        rule.time = pad2(clampInt($rel.find('#form-rel-time-hh').val(), 0, 23, 0))
                            + ':' + pad2(clampInt($rel.find('#form-rel-time-mm').val(), 0, 59, 0));
                    }
                    return rule;
                };
                var relRuleFromInputs = function () {
                    var base = $rel.find('#form-rel-base').val();
                    if (base === 'now') {
                        return {
                            base: 'now',
                            dir: $rel.find('#form-rel-now-dir').val() === 'after' ? 'after' : 'before',
                            count: clampInt($rel.find('#form-rel-now-count').val(), 0, 9999, 0),
                            unit: $rel.find('#form-rel-now-unit').val() || 'minute'
                        };
                    }
                    if (base === 'week') {
                        return withTime({ base: 'week', day: clampInt($rel.find('#form-rel-week').val(), 1, 7, 1) });
                    }
                    if (base === 'month') {
                        return withTime({
                            base: 'month',
                            day: clampInt($rel.find('#form-rel-month-day').val(), 1, 31, 1),
                            last: $rel.find('#form-rel-month-last').is(':checked')
                        });
                    }
                    if (base === 'year') {
                        return withTime({
                            base: 'year',
                            month: clampInt($rel.find('#form-rel-year-month').val(), 1, 12, 1),
                            day: clampInt($rel.find('#form-rel-year-day').val(), 1, 31, 1),
                            last: $rel.find('#form-rel-year-last').is(':checked')
                        });
                    }
                    return withTime({
                        base: 'today',
                        dir: $rel.find('#form-rel-dir').val() === 'after' ? 'after' : 'before',
                        count: clampInt($rel.find('#form-rel-count').val(), 0, 9999, 0),
                        unit: $rel.find('#form-rel-unit').val() || 'day'
                    });
                };
                var syncRelRule = function () {
                    if (!currentLabel) { return; }
                    currentLabel.attr('data-default-relative', JSON.stringify(relRuleFromInputs()));
                    currentLabel.removeAttr('data-default-value');
                    $input.val('');
                };

                $rel.find('#form-rel-base').val(relRule.base || 'today');
                $rel.find('#form-rel-dir').val(relRule.dir || 'before');
                $rel.find('#form-rel-count').val(relRule.count == null ? 0 : relRule.count);
                $rel.find('#form-rel-unit').val(relRule.unit || 'day');
                var relRuleIsNow = relRule.base === 'now';
                $rel.find('#form-rel-now-dir').val(relRule.dir || 'before');
                $rel.find('#form-rel-now-count').val(relRuleIsNow && relRule.count != null ? relRule.count : 0);
                $rel.find('#form-rel-now-unit').val(relRuleIsNow ? (relRule.unit || 'minute') : 'minute');
                if (type === 'datetime') {
                    var timeNow = relRule.time === 'now';
                    var timeParts = /^(\d{1,2}):(\d{2})$/.exec(String(relRule.time || '')) || [null, 0, 0];
                    var clock = new Date();
                    $rel.find('#form-rel-time-now').prop('checked', timeNow);
                    $rel.find('#form-rel-time-hh').val(timeNow ? clock.getHours() : parseInt(timeParts[1], 10) || 0);
                    $rel.find('#form-rel-time-mm').val(timeNow ? clock.getMinutes() : parseInt(timeParts[2], 10) || 0);
                }
                $rel.find('#form-rel-week').val(relRule.base === 'week' ? (relRule.day || 1) : 1);
                $rel.find('#form-rel-month-day').val(relRule.base === 'month' ? (relRule.day || 1) : 1);
                $rel.find('#form-rel-month-last').prop('checked', relRule.base === 'month' && !!relRule.last);
                $rel.find('#form-rel-year-month').val(relRule.base === 'year' ? (relRule.month || 1) : 1);
                $rel.find('#form-rel-year-day').val(relRule.base === 'year' ? (relRule.day || 1) : 1);
                $rel.find('#form-rel-year-last').prop('checked', relRule.base === 'year' && !!relRule.last);
                updateRelBlocks();

                // 勾选「当前时间」时用当前时刻回显（规则仍存 time:"now"）
                $rel.find('#form-rel-time-now').on('change', function () {
                    if ($(this).is(':checked')) {
                        var clockNow = new Date();
                        $rel.find('#form-rel-time-hh').val(clockNow.getHours());
                        $rel.find('#form-rel-time-mm').val(clockNow.getMinutes());
                    }
                });
                $rel.on('change input', 'select, input', function () {
                    updateRelBlocks();
                    syncRelRule();
                });
            }

            $c.empty().append($wrap);
            // 相对日期模式只显示规则构建器：首次载入时也要隐藏固定日期选择器，
            // 否则「具体日期」和「相对日期」两块同时出现，又挤又乱。
            // Relative mode shows only the rule builder; hide the fixed picker on first render too.
            if (relative) { $fixed.hide(); }
            // 面板里的日期控件统一 32px 高，和相邻属性输入框对齐 / align with the panel's 32px rows
            $fixed.find('.ef-input-wrapper').css('height', '32px').removeClass('ef-input-h36').addClass('ef-input-h32');
            var $input = $fixed.find('input').not('[type="hidden"]').first();
            if (value && !relative) { $input.val(value); }

            $input.on('change', function () {
                // 手动选具体日期 → 回到固定模式 / picking a date switches back to fixed mode
                if (!currentLabel) { return; }
                currentLabel.removeAttr('data-default-relative');
                if ($mode && $mode.val() === 'relative') {
                    $mode.val('fixed');
                    if ($rel) { $rel.hide(); }
                    $fixed.show();
                }
                dvSetValue($(this).val());
            });

            if ($mode) {
                $mode.on('change', function () {
                    var relMode = $(this).val() === 'relative';
                    $fixed.toggle(!relMode);
                    if ($rel) { $rel.toggle(relMode); }
                    if (!currentLabel) { return; }
                    if (relMode) {
                        currentLabel.removeAttr('data-default-value');
                        $input.val('');
                        if (!currentLabel.attr('data-default-relative')) {
                            currentLabel.attr('data-default-relative', JSON.stringify(defaultRelRule(type)));
                        }
                    } else {
                        currentLabel.removeAttr('data-default-relative');
                    }
                });
            }

            if (window.EFInitDatePickers) { window.EFInitDatePickers(); }
            return;
        }

        // ③ 开关类 → 开关 / boolean switch
        if (type === 'boolean' || type === 'switch') {
            var on = String(value) === 'true';
            var $sw = $('<div class="ef-switch ef-switch-type-circle"></div>')
                .attr('aria-checked', on ? 'true' : 'false')
                .append($('<div class="ef-switch-handle"></div>'))
                .append($('<input type="hidden">').val(on ? '1' : '0'));
            $c.append($sw);
            $sw.on('click', function () {
                setTimeout(function () {
                    dvSetValue($sw.attr('aria-checked') === 'true' ? 'true' : 'false');
                }, 0);
            });
            return;
        }

        // ④ 数值类 → 数字输入 / numeric input
        if (DV_NUMBER_TYPES.indexOf(type) !== -1) {
            var step = '1';
            var scale = parseInt(readDataAttr(currentLabel, 'scale', '0'), 10);
            if (!isNaN(scale) && scale > 0) { step = '0.' + new Array(scale).join('0') + '1'; }
            var $num = $('<input type="number" class="ef-input ef-input-size-small" style="width:100%;">')
                .attr('step', step).val(value || '');
            $c.append(dvPanelInput($num));
            $num.on('input change', function () { dvSetValue($(this).val()); });
            return;
        }

        // ⑤ 选择类 → 下拉菜单用下拉控件，穿梭框用选择器 + 模态，其余多选用勾选列表、单选用下拉
        // Choice types: select uses the select widget, transfer uses the selector + modal, others keep the list/native select.
        if (type === 'select') {
            dvRenderSelectDefault(value);
            return;
        }
        if (type === 'transfer') {
            dvRenderTransferDefault(value);
            return;
        }
        if (DV_SELECT_TYPES.indexOf(type) !== -1) {
            var multiple = (type === 'checkbox' || type === 'transfer') || readDataAttr(currentLabel, 'multiple', 'false') === 'true';
            var chosen = [];
            try { chosen = value && value.charAt(0) === '[' ? JSON.parse(value) : (value ? [value] : []); } catch (e) { chosen = value ? [value] : []; }
            chosen = (chosen || []).map(function (v) { return String(v); });

            if (multiple) {
                var $multi = $('<div class="ef-dv-multi"></div>');
                var $head = $('<div class="ef-dv-multi-head"></div>').appendTo($multi);
                $('<span class="ef-dv-multi-hint"></span>').text(t('formFieldComp.defaultMultiHint')).appendTo($head);
                var $clear = $('<button type="button" class="ef-dv-multi-clear"></button>')
                    .text(t('formFieldComp.defaultClear')).appendTo($head);
                var $list = $('<div class="ef-dv-multi-list"></div>').appendTo($multi);
                $c.append($multi);
                var commitMulti = function () {
                    var arr = [];
                    $list.find('input[type="checkbox"]:checked').each(function () { arr.push(String($(this).val())); });
                    dvSetValue(arr.length ? JSON.stringify(arr) : '');
                    $clear.toggleClass('is-hidden', !arr.length);
                };
                $clear.on('click', function () {
                    $list.find('input[type="checkbox"]').prop('checked', false);
                    commitMulti();
                });
                $list.on('change', 'input[type="checkbox"]', commitMulti);
                dvFetchOptions(function (values) {
                    if (currentLabel !== labelAtRender) { return; }
                    if (!values.length) {
                        var $dvText = $('<input type="text" class="ef-input ef-input-size-small" style="width:100%;">')
                            .attr('placeholder', ph).val(value || '')
                            .on('input change', function () { dvSetValue($(this).val()); });
                        $c.empty().append(dvPanelInput($dvText));
                        return;
                    }
                    values.forEach(function (v) {
                        var val = String(v.value == null ? '' : v.value);
                        var label = String(v.label == null ? val : v.label);
                        var $item = $('<label class="ef-dv-multi-item"></label>');
                        $('<input type="checkbox">').val(val).prop('checked', chosen.indexOf(val) !== -1).appendTo($item);
                        $item.append($('<span class="ef-dv-multi-box"><i class="fa-solid fa-check"></i></span>'));
                        $item.append($('<span class="ef-dv-multi-text"></span>').text(label));
                        $list.append($item);
                    });
                    $clear.toggleClass('is-hidden', !$list.find('input[type="checkbox"]:checked').length);
                });
                return;
            }

            var $sel2 = $('<select class="ef-input ef-input-size-small"></select>').css('width', '100%');
            $c.append($sel2);
            dvFetchOptions(function (values) {
                if (currentLabel !== labelAtRender) { return; }
                if (!values.length) {
                    var $dvText = $('<input type="text" class="ef-input ef-input-size-small" style="width:100%;">')
                        .attr('placeholder', ph).val(value || '')
                        .on('input change', function () { dvSetValue($(this).val()); });
                    $c.empty().append(dvPanelInput($dvText));
                    return;
                }
                var opHtml = '<option value=""></option>';
                values.forEach(function (v) {
                    var val = String(v.value == null ? '' : v.value);
                    var label = String(v.label == null ? val : v.label);
                    opHtml += '<option value="' + dvEsc(val) + '"' + (chosen.indexOf(val) !== -1 ? ' selected' : '') + '>' + dvEsc(label) + '</option>';
                });
                $sel2.html(opHtml);
            });
            $sel2.on('change', function () { dvSetValue($sel2.val()); });
            return;
        }

        // ⑥ 标签 → 使用标签控件本身编辑默认值 / tags default uses the tags widget
        if (type === 'tags') {
            var $tags = $('<div class="ef-tags-input" data-tags-widget="1" style="width:100%;"></div>')
                .attr('data-tags-remove-label', t('formControl.tagsRemove'));
            $tags.append('<span class="ef-tags-list"></span>');
            $tags.append($('<input type="text" class="ef-tags-entry" autocomplete="off">')
                .attr('placeholder', t('formControl.tagsPlaceholder')));
            $tags.append('<input type="hidden" value="">');
            $c.append($tags);
            if (window.efInitTags) { window.efInitTags($c); }
            if (value && window.efTagsSetValue) { window.efTagsSetValue($tags, value); }
            $tags.find('input[type="hidden"]').first().on('change', function () {
                dvSetValue($(this).val());
            });
            return;
        }

        // ⑦ 多行文本 → 多行输入框，和控件本身保持一致；单行控件仍用单行输入
        // Multi-line text gets a textarea so the default editor matches the control itself.
        if (type === 'text') {
            var $ta = $('<textarea class="ef-default-textarea" rows="2"></textarea>')
                .attr('placeholder', ph).val(value || '');
            $c.append($ta);
            $ta.on('input change', function () { dvSetValue($(this).val()); });
            return;
        }

        // ⑧ 其它 → 文本输入 / fallback: plain text
        var $text = $('<input type="text" class="ef-input ef-input-size-small" style="width:100%;">')
            .attr('placeholder', ph)
            .val(value || '');
        $c.append(dvPanelInput($text));
        $text.on('input change', function () { dvSetValue($(this).val()); });
    }

    function setSwitchState($w, on) {
        $w.attr('aria-checked', on ? 'true' : 'false');
        $w.toggleClass('ef-switch-checked', on);
        $w.find('input[type="hidden"]').val(on ? '1' : '0');
    }

    // 明细表集合：子字段编辑 / collection: entry field editor
    var ENTRY_TYPES = [
        { type: 'string', key: 'formControl.string' },
        { type: 'text', key: 'formControl.text' },
        { type: 'number', key: 'formControl.number' },
        { type: 'integer', key: 'formControl.integer' },
        { type: 'percent', key: 'formControl.percent' },
        { type: 'money', key: 'formControl.money' },
        { type: 'date', key: 'formControl.date' },
        { type: 'datetime', key: 'formControl.datetime' },
        { type: 'time', key: 'formControl.time' },
        { type: 'switch', key: 'formControl.switch' },
        { type: 'select', key: 'formControl.select' },
        { type: 'email', key: 'formControl.email' },
        { type: 'url', key: 'formControl.url' },
        { type: 'tel', key: 'formControl.tel' },
        { type: 'tags', key: 'formControl.tags' }
    ];

    function entryTypeOptions(selected) {
        return ENTRY_TYPES.map(function (e) {
            return '<option value="' + e.type + '"' + (e.type === selected ? ' selected' : '') + '>' + t(e.key) + '</option>';
        }).join('');
    }

    function entryFieldRow(f) {
        f = f || {};
        var $row = $('<div class="ef-entry-field-row" style="display:flex;gap:4px;align-items:center;"></div>');
        $('<input type="text" class="ef-input ef-input-size-small ef-entry-label" style="flex:2;min-width:0;">')
            .attr('placeholder', t('formFieldComp.collectionFieldLabel')).val(f.label || '').appendTo($row);
        $('<select class="ef-input ef-input-size-small ef-entry-type" style="flex:2;min-width:0;">')
            .html(entryTypeOptions(f.type || 'string')).appendTo($row);
        $('<input type="text" class="ef-input ef-input-size-small ef-entry-name" style="flex:1;min-width:0;">')
            .attr('placeholder', t('formFieldComp.collectionFieldName')).val(f.name || '').appendTo($row);
        $('<button type="button" class="ef-entry-remove" style="border:none;background:transparent;color:#94a3b8;cursor:pointer;padding:0 4px;">&times;</button>').appendTo($row);
        return $row;
    }

    function slugName(label) {
        return String(label || '').trim().toLowerCase().replace(/[^a-z0-9_\u4e00-\u9fa5]+/g, '_').replace(/^_+|_+$/g, '') || 'field';
    }

    function renderEntryFields(list) {
        var $c = $('#form-entry-fields').empty();
        (list || []).forEach(function (f) {
            $c.append(entryFieldRow(f));
        });
    }

    function syncEntryFields() {
        if (!currentLabel) return;
        var list = [];
        $('#form-entry-fields .ef-entry-field-row').each(function () {
            var label = $(this).find('.ef-entry-label').val() || '';
            var type = $(this).find('.ef-entry-type').val() || 'string';
            var name = $(this).find('.ef-entry-name').val() || '';
            if (!label && !name) return;
            if (!name) { name = slugName(label); }
            list.push({ label: label || name, name: name, type: type });
        });
        currentLabel.attr('data-entry-fields', JSON.stringify(list));
    }

    // 显示条件：条件编辑在右侧抽屉（condition_editor.js）里进行，面板只显示摘要。
    // Show-condition: editing happens in the right drawer; the panel shows a summary.

    /**
     * 可作为条件判断源的字段：画布全部字段（含表格单元格内的控件），
     * 并尊重「加入条件判断」开关（显式为 false 的字段不列出）。
     */
    // ===== 关联明细汇总选择器 / related-summary selectors =====

    /** 画布上的明细表（集合）控件 / collection controls on the canvas */
    function collectionFieldOptions() {
        var list = [];
        var seen = {};
        $('#canvas .ef-form-widget[data-field-type="collection"]').each(function () {
            var name = $(this).attr('data-field-name') || '';
            if (!name || seen[name]) { return; }
            seen[name] = true;
            var alias = $(this).attr('data-field-alias')
                || $('#canvas .ef-form-label[data-field-name="' + name + '"]').first().attr('data-field-alias')
                || name;
            list.push({ name: name, label: alias });
        });
        return list;
    }

    /** 集合子字段配置 / entry field config of a collection */
    function collectionEntryFields(name) {
        if (!name) { return []; }
        var $widget = $('#canvas .ef-form-widget[data-field-name="' + name + '"]').first();
        var raw = $widget.attr('data-entry-fields')
            || $('#canvas .ef-form-label[data-field-name="' + name + '"]').first().attr('data-entry-fields')
            || '';
        try {
            var list = JSON.parse(raw);
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    }

    function fillRelationSources(selected) {
        var $select = $('#form-relation-source');
        if (!$select.length) { return selected || ''; }
        var list = collectionFieldOptions();
        $select.empty();
        if (!list.length) {
            $select.append($('<option value=""></option>').text(t('formFieldComp.relationSourceEmpty')));
            return '';
        }
        var found = false;
        list.forEach(function (item) {
            $select.append($('<option></option>').attr('value', item.name).text(item.label + ' (' + item.name + ')'));
            if (item.name === selected) { found = true; }
        });
        if (selected && !found) {
            $select.append($('<option></option>').attr('value', selected).text(selected));
        }
        $select.val(selected || list[0].name);
        return $select.val() || '';
    }

    function fillRelationColumns(source, selected) {
        var $select = $('#form-relation-column');
        if (!$select.length) { return selected || ''; }
        var list = collectionEntryFields(source);
        $select.empty();
        if (!list.length) {
            $select.append($('<option value=""></option>').text(t('formFieldComp.relationColumnEmpty')));
            if (selected) { $select.append($('<option></option>').attr('value', selected).text(selected)); $select.val(selected); }
            return $select.val() || '';
        }
        var found = false;
        list.forEach(function (field) {
            var name = String(field.name || '');
            if (!name) { return; }
            var label = String(field.label || name);
            $select.append($('<option></option>').attr('value', name).text(label + ' (' + name + ')'));
            if (name === selected) { found = true; }
        });
        if (selected && !found) {
            $select.append($('<option></option>').attr('value', selected).text(selected));
        }
        $select.val(selected || (list[0] && list[0].name) || '');
        return $select.val() || '';
    }

    /** 把汇总配置写到当前控件、同名字段行与标签上 / persist summary config on all matching nodes */
    function setFieldDataAttr(name, value) {
        var targets = [];
        var push = function (el) {
            if (el && targets.indexOf(el) === -1) { targets.push(el); }
        };
        if (currentLabel && currentLabel.length) { push(currentLabel[0]); }
        var $widget = panelWidget();
        if ($widget.length) { push($widget[0]); }
        var fieldName = currentFieldName();
        if (fieldName) {
            $('#canvas [data-field-name="' + fieldName + '"]').each(function () { push(this); });
        }
        targets.forEach(function (el) {
            if (value === null || value === undefined || value === '') { $(el).removeAttr(name); }
            else { $(el).attr(name, value); }
        });
    }

    function collectConditionFields() {
        var list = [];
        var seen = {};
        $('#canvas [data-field-name]').each(function () {
            var $el = $(this);
            var name = $el.attr('data-field-name');
            if (!name || seen[name]) { return; }
            var $w = $el.hasClass('ef-form-widget') ? $el : $el.closest('.editor-field-row').find('.ef-form-widget');
            if (!$w.length && $el.hasClass('ef-form-label')) { $w = $el.parent().find('.ef-form-widget'); }
            var $label = $el.hasClass('ef-form-label') ? $el : $el.closest('.editor-field-row').find('.ef-form-label');
            if ($w.attr('data-in-condition') === 'false' || $label.attr('data-in-condition') === 'false') { return; }
            var alias = $w.attr('data-field-alias') || $label.attr('data-field-alias') || $label.find('label').text().trim() || name;
            seen[name] = true;
            list.push({ name: name, label: alias, type: $w.attr('data-field-type') || '' });
        });
        return list;
    }

    /** 条件摘要（一行文字）/ one-line summary of the configured condition */
    function conditionSummaryText(model) {
        if (!model || !model.rules || !model.rules.length) { return ''; }
        var aliasOf = function (name) {
            var hit = collectConditionFields().filter(function (f) { return f.name === name; })[0];
            return hit ? hit.label : name;
        };
        var labelOf = function (op) {
            var map = {
                eq: 'formFieldComp.condEq', ne: 'formFieldComp.condNe', contains: 'formFieldComp.condContains',
                notContains: 'formFieldComp.condNotContains', gt: 'formFieldComp.condGt', ge: 'formFieldComp.condGe',
                lt: 'formFieldComp.condLt', le: 'formFieldComp.condLe', between: 'formFieldComp.condBetween',
                in: 'formFieldComp.condIn', notIn: 'formFieldComp.condNotIn', empty: 'formFieldComp.condEmpty',
                notEmpty: 'formFieldComp.condNotEmpty', 'true': 'formFieldComp.condTrue', 'false': 'formFieldComp.condFalse',
                // 组织范围/文本前后缀：此前漏配会回退成「等于」，摘要与条件不一致
                // within/notWithin and text prefix/suffix used to fall back to "equals".
                within: 'formFieldComp.condWithin', notWithin: 'formFieldComp.condNotWithin',
                beginsWith: 'formFieldComp.condBeginsWith', endsWith: 'formFieldComp.condEndsWith'
            };
            return t(map[op] || 'formFieldComp.condEq');
        };
        var valueOf = function (r) {
            if (r.op === 'empty' || r.op === 'notEmpty' || r.op === 'true' || r.op === 'false') { return ''; }
            if (r.valueType === 'field') { return aliasOf(r.value); }
            // 组织类值存 JSON 字符串（[{type,id,name}]）→ 显示名称 / show org names
            var rawVal = r.value;
            if (typeof rawVal === 'string' && rawVal.charAt(0) === '[') {
                try {
                    var parsedVal = JSON.parse(rawVal);
                    if (Array.isArray(parsedVal)) { rawVal = parsedVal; }
                } catch (e) { /* keep the raw value */ }
            }
            if (Array.isArray(rawVal)) {
                return rawVal.map(function (it) {
                    return (it && typeof it === 'object') ? String(it.name || it.id || '') : String(it);
                }).filter(function (x) { return x !== ''; }).join('、');
            }
            return String(rawVal == null ? '' : rawVal);
        };
        var listText = function (rules) {
            var out = [];
            (rules || []).forEach(function (r, i) {
                if (!r) { return; }
                if (i > 0) { out.push(r.connector === 'or' ? t('formFieldComp.condConnOr') : t('formFieldComp.condConnAnd')); }
                out.push(elementText(r));
            });
            return out.join(' ');
        };
        var elementText = function (r) {
            var txt;
            if (r.kind === 'group') {
                txt = '（' + listText(r.rules) + '）';
            } else {
                txt = aliasOf(r.field) + ' ' + labelOf(r.op);
                var v = valueOf(r);
                if (v) { txt += ' ' + v; }
            }
            return r.negate ? t('formFieldComp.condNot') + ' ' + txt : txt;
        };
        if (!model || !model.rules || !model.rules.length) { return ''; }
        return listText(model.rules);
    }

    function renderConditionSummary() {
        if (!currentLabel) { return; }
        var raw = readDataAttr(currentLabel, 'show-condition', '');
        var model = null;
        try { model = raw ? JSON.parse(raw) : null; } catch (e) { model = null; }
        var txt = conditionSummaryText(model);
        $('#form-condition-summary').text(txt || t('formFieldComp.condNone')).toggleClass('is-empty', !txt);
    }

    function openConditionEditor() {
        if (!currentLabel) { return; }
        if (!window.EfConditionEditor) { return; }
        var raw = readDataAttr(currentLabel, 'show-condition', '');
        var model = null;
        try { model = raw ? JSON.parse(raw) : null; } catch (e) { model = null; }
        window.EfConditionEditor.open({
            model: model,
            fields: collectConditionFields(),
            onChange: function (m) {
                if (!currentLabel) { return; }
                if (m && m.rules && m.rules.length) {
                    currentLabel.attr('data-show-condition', JSON.stringify(m));
                } else {
                    currentLabel.removeAttr('data-show-condition');
                }
                renderConditionSummary();
            }
        });
    }

    function hide() {
        if (bgPicker) bgPicker.close();
        if (regularBgPicker) regularBgPicker.close();
        if (descColorPicker) descColorPicker.close();
        if (graphicColorPicker) graphicColorPicker.close();
        if (graphicTextColorPicker) graphicTextColorPicker.close();
        if (dvColorPicker) dvColorPicker.close();
        if (progressColorPicker) progressColorPicker.close();
        if (progressTrackColorPicker) progressTrackColorPicker.close();
        closeChoiceConfigModal();
        $('#form-label-properties').hide();
        currentLabel = null;
    }

    function resolveRequiredBg($el) {
        const OLD_DEFAULT = '#FFF2E8';
        const cur = ($el.attr('data-required-bg') || '').toUpperCase();
        if (cur && cur !== OLD_DEFAULT && cur !== '#FFFFFF') return $el.attr('data-required-bg');
        const gc = window.__GENERAL_CONFIG__ || {};
        return gc.requiredBg || OLD_DEFAULT;
    }

    function readDataAttr($el, attr, def) {
        const v = $el.attr('data-' + attr);
        if (v !== undefined && v !== '') return v;
        return def;
    }

    function saveToDataAttr(attr) {
        if (!currentLabel) return;
        currentLabel.attr('data-' + attr, $('#form-' + attr + (attr === 'height' ? '-value' : '')).val());
    }

    $(document).on('input', '#form-label-text', function() {
        if (!currentLabel) return;
        const $l = currentLabel.find('label');
        if ($l.length) $l.text($(this).val().trim());
    });

    $(document).on('input', '#form-placeholder', function() {
        saveToDataAttr('placeholder');
        if (!currentLabel) return;
        var val = $(this).val();
        var $widget = widgetOf(currentLabel);
        if (!$widget.length) return;
        $widget.find('input:not([type="hidden"]), textarea').attr('placeholder', val);
        $widget.find('.ef-select-view-input, .ef-department-view-input, .ef-user-view-input').attr('placeholder', val || t('formFieldComponentPropsJs.js2'));
        // 周控件：同步灰色占位层 / 多选标签占位 / sync the week placeholder overlay & tag placeholder
        $widget.find('.ef-week-placeholder').text(val || t('formControl.pickWeek'));
        $widget.find('.ef-week-tags').attr('data-placeholder', val || t('formControl.pickWeek'));
        $widget.find('.ef-month-placeholder').text(val || t('formControl.pickMonth'));
    });

    /**
     * 把行数写到控件的 textarea 上，并同步 min-height。
     * 表格单元格内的控件没有 .editor-field-row，必须直接按控件定位；
     * `.ef-textarea` 自带 82px min-height，只改 rows 不会变矮，所以高度一并重算。
     * Apply the row count to the widget's textarea and its min-height. In-cell controls
     * have no .editor-field-row, so the widget itself is the anchor; the component's
     * default 82px min-height means rows alone cannot shrink it.
     */
    function applyTextareaRows($widget, height) {
        if (!$widget || !$widget.length) { return; }
        var rows = Math.max(1, Math.min(20, parseInt(height, 10) || 3));
        var $textarea = $widget.find('textarea').first();
        if (!$textarea.length) { return; }
        $textarea.attr('rows', rows).attr('min-rows', rows).attr('max-rows', rows);
        var lineHeight = parseFloat($textarea.css('line-height'));
        if (!lineHeight || isNaN(lineHeight)) {
            lineHeight = Math.round((parseFloat($textarea.css('font-size')) || 14) * 1.5);
        }
        var box = (parseFloat($textarea.css('padding-top')) || 0)
            + (parseFloat($textarea.css('padding-bottom')) || 0)
            + (parseFloat($textarea.css('border-top-width')) || 0)
            + (parseFloat($textarea.css('border-bottom-width')) || 0);
        $textarea.css('min-height', Math.round(lineHeight * rows + box) + 'px');
    }

    function updateWidgetHeight(height) {
        if (!currentLabel) return;
        var $widget = widgetOf(currentLabel);
        if (!$widget.length) return;
        var rows = Math.max(1, Math.min(20, parseInt(height, 10) || 3));
        // 表格内控件没有标签节点，data-height 必须落在控件上才能保存 / in-cell widgets carry it themselves
        $widget.attr('data-height', rows);
        if (currentLabel[0] !== $widget[0]) { currentLabel.attr('data-height', rows); }
        applyTextareaRows($widget, rows);
    }

    /** 打开设计时按 data-height 还原多行文本高度（旧设计的 rows 可能还是 3）/ restore heights on load */
    function applyAllTextHeights() {
        $('#canvas .ef-form-widget[data-field-type="text"]').each(function () {
            var $w = $(this);
            var h = $w.attr('data-height');
            // 行式布局的 data-height 在标签节点上 / row layouts keep it on the label node
            if (h === undefined || h === '') {
                var $label = $w.closest('.editor-field-row').find('.ef-form-label').first();
                h = $label.length ? $label.attr('data-height') : undefined;
                if (h !== undefined && h !== '') { $w.attr('data-height', h); }
            }
            if (h === undefined || h === '') { return; }
            applyTextareaRows($w, h);
        });
    }

    $(document).on('input', '#form-height', function() {
        const v = $(this).val();
        $('#form-height-value').val(v);
        saveToDataAttr('height');
        updateWidgetHeight(v);
    });
    $(document).on('input', '#form-height-value', function() {
        let v = parseInt($(this).val()) || 3;
        v = Math.max(1, Math.min(20, v));
        $(this).val(v);
        $('#form-height').val(v);
        saveToDataAttr('height');
        updateWidgetHeight(v);
    });

    $(document).on('click', '#form-rounded-wrapper', function() {
        const on = $(this).attr('aria-checked') === 'true';
        $('#form-rounded-label').text(on ? t('formFieldComponentPropsJs.js3') : t('formFieldComponentPropsJs.js4'));
        if (!currentLabel) return;
        currentLabel.attr('data-rounded', on ? 'true' : 'false');
        const $widget = currentLabel.hasClass('ef-form-widget')
            ? currentLabel
            : currentLabel.closest('.editor-field-row').find('.ef-form-widget');
        $widget.find('> .ef-input-wrapper, > .ef-select-view-single, > .ef-user-view, > .ef-textarea-wrapper, > .ef-tags-input').each(function () {
            const $c = $(this);
            if ($c.is('.ef-textarea-wrapper')) { $c.toggleClass('ef-textarea-rounded', on); }
            else if ($c.is('.ef-tags-input')) { $c.toggleClass('ef-tags-rounded', on); }
            else { $c.toggleClass('ef-input-rounded', on); }
        });
        // 国家地区级联：输入框外面还有一层 .ef-country-region-field / country-region wrappers
        $widget.find('.ef-country-region .ef-input-wrapper, .ef-country-region .ef-input, .ef-country-region .ef-select-view-single').toggleClass('ef-input-rounded', on);
        // 部门控件的根节点被 .ef-deparment-element 包裹 / department root is wrapped by .ef-deparment-element
        $widget.find('.ef-department-view-single').toggleClass('ef-input-rounded', on);
        // 公司（通用范围选择器）圆角 / company scope-selector rounded corners
        $widget.toggleClass('ef-widget-no-rounded', !on);
    });
    $(document).on('click', '#form-border-wrapper', function() {
        const on = $(this).attr('aria-checked') === 'true';
        if (!currentLabel) return;
        currentLabel.attr('data-border', on ? 'true' : 'false');
        const $widget = currentLabel.hasClass('ef-form-widget')
            ? currentLabel
            : currentLabel.closest('.editor-field-row').find('.ef-form-widget');
        $widget.toggleClass('ef-widget-no-border', !on);
    });
    // 语言控件：开启/关闭「采用区域设置（Locale）」/ language: toggle use locale mode
    $(document).on('click', '#form-use-locale-wrapper', function () {
        var $wrap = $(this);
        setTimeout(function () {
            var on = $wrap.attr('aria-checked') === 'true';
            if (!currentLabel) { return; }
            var $widget = currentLabel.hasClass('ef-form-widget')
                ? currentLabel
                : currentLabel.closest('.editor-field-row').find('.ef-form-widget').first();
            if (!$widget.length) { $widget = panelWidget(); }
            currentLabel.attr('data-use-locale', on ? 'true' : 'false');
            if ($widget.length && $widget[0] !== currentLabel[0]) {
                $widget.attr('data-use-locale', on ? 'true' : 'false');
            }
            if (typeof window.efHydrateLanguageWidgets === 'function') {
                try { window.efHydrateLanguageWidgets(); } catch (e) { /* ignore */ }
            }
            var $panelW = panelWidget();
            var val = $panelW.length ? $panelW.attr('data-default-value') : currentLabel.attr('data-default-value');
            try { dvRender('language', val === undefined ? '' : String(val)); } catch (e) { /* ignore */ }
        }, 0);
    });
    /** 切换多选后重建默认值控件；关闭多选时把默认值收敛为单值 */
    function refreshDefaultValueControl() {
        if (!currentLabel) { return; }
        var type = currentWidgetType();
        var $w = panelWidget();
        var val = $w.length ? $w.attr('data-default-value') : currentLabel.attr('data-default-value');
        val = val === undefined ? '' : String(val);
        if (val.indexOf(',') !== -1) {
            val = val.split(',')[0].trim();
            [currentLabel, $w].forEach(function ($el) {
                if ($el && $el.length) {
                    if (val) { $el.attr('data-default-value', val); }
                    else { $el.removeAttr('data-default-value'); }
                }
            });
        }
        try { dvRender(type, val); } catch (e) { /* ignore */ }
    }

    // 年月控件：多选开关 / toggle multiple months
    $(document).on('click', '#form-month-multiple-wrapper', function() {
        const on = $(this).attr('aria-checked') === 'true';
        if (!currentLabel) return;
        var $widget = panelWidget();
        if (!$widget.length) { $widget = widgetOf(currentLabel); }
        if (on) {
            currentLabel.attr('data-multiple', 'true');
            if ($widget.length) { $widget.attr('data-multiple', 'true'); }
        } else {
            currentLabel.removeAttr('data-multiple');
            if ($widget.length) { $widget.removeAttr('data-multiple'); }
        }
        refreshDefaultValueControl();
    });
    // 年月控件：可选年月保存 / persist allowed months
    $(document).on('change', '#month-scope-input', function() {
        if (!currentLabel) return;
        var val = String($(this).val() || '');
        var $target = panelWidget();
        if (!$target.length) { $target = widgetOf(currentLabel); }
        var $list = $target.length ? $target.add(currentLabel) : currentLabel;
        $list.each(function () {
            if (val) { $(this).attr('data-allowed-months', val); } else { $(this).removeAttr('data-allowed-months'); }
        });
    });
    // 周控件：多选开关 / toggle multiple weeks
    $(document).on('click', '#form-week-multiple-wrapper', function() {
        const on = $(this).attr('aria-checked') === 'true';
        if (!currentLabel) return;
        var $widget = panelWidget();
        if (!$widget.length) { $widget = widgetOf(currentLabel); }
        if (on) {
            currentLabel.attr('data-multiple', 'true');
            if ($widget.length) { $widget.attr('data-multiple', 'true'); }
        } else {
            currentLabel.removeAttr('data-multiple');
            if ($widget.length) { $widget.removeAttr('data-multiple'); }
        }
        refreshDefaultValueControl();
    });
    // 日期控件：显示系统日历事件开关 / toggle system-calendar marks in the date picker
    $(document).on('click', '#form-calendar-events-wrapper', function() {
        const on = $(this).attr('aria-checked') === 'true';
        if (!currentLabel) return;
        const $widget = widgetOf(currentLabel);
        if (on) {
            currentLabel.attr('data-show-calendar-events', 'true');
            if ($widget.length) { $widget.attr('data-show-calendar-events', 'true'); }
        } else {
            currentLabel.removeAttr('data-show-calendar-events');
            if ($widget.length) { $widget.removeAttr('data-show-calendar-events'); }
        }
    });
    // 数据关联：启用/关闭；选择关联对象与属性
    // Data link: toggle, pick source object and attribute.
    $(document).on('click', '#form-link-enabled-wrapper', function() {
        const on = $(this).attr('aria-checked') === 'true';
        if (!currentLabel) return;
        currentLabel.attr('data-link-enabled', on ? 'true' : 'false');
        $('[data-property="link-source"], [data-property="link-attribute"]').toggle(on);
        renderDataLinkConflictWarning();
    });
    $(document).on('change', '#form-link-source', function() {
        if (!currentLabel) return;
        const src = $(this).val() || '';
        currentLabel.attr('data-link-source', src);
        populateLinkAttributes(src, currentWidgetType(), '');
        currentLabel.attr('data-link-attribute', $('#form-link-attribute').val() || '');
        renderDataLinkConflictWarning();
    });
    $(document).on('change', '#form-link-attribute', function() {
        if (!currentLabel) return;
        currentLabel.attr('data-link-attribute', $(this).val() || '');
    });
    // 时间控件的范围保存绑在输入框上（见 show()）/ time scope saving is bound directly in show()
    // 日期/时间格式：写入控件并重新初始化选择器 / date-time format: persist then re-init the picker
    $(document).on('change', '#form-date-format', function() {
        if (!currentLabel) return;
        const val = $(this).val() || '';
        const $w = currentLabel.hasClass('ef-form-widget')
            ? currentLabel
            : currentLabel.closest('.editor-field-row').find('.ef-form-widget');
        if (!$w.length) { return; }
        $w.attr('data-format', val);
        const $input = $w.find('.date-picker, .datetime-picker, .time-picker, .daterange-picker, .datetimerange-picker');
        $input.each(function () {
            const drp = $(this).data('daterangepicker');
            if (drp) { try { drp.remove(); } catch (e) { /* ignore */ } }
            $(this).attr('data-format', val).val('');
        });
        if (typeof window.EFInitDatePickers === 'function') { window.EFInitDatePickers(); }
    });
    // 日期类「可选范围」：最早/最晚可选日期 / date range: earliest & latest selectable date
    // 日期范围保存由 initDateScopePicker() 直接绑在输入框上 / bound directly in initDateScopePicker()

    // 字段别名：写入并在表单内校验唯一性 / field alias: persist and enforce uniqueness
    $(document).on('input', '#form-field-alias', function() {
        const val = $.trim($(this).val() || '');
        const fieldName = currentFieldName();
        if (!fieldName) return;
        const $err = $('#form-field-alias-error');
        const $box = $(this).closest('.ef-input-wrapper').length ? $(this).closest('.ef-input-wrapper') : $(this);
        if (val && aliasTaken(val, fieldName)) {
            $box.css('border-color', '#f5222d');
            $err.text(t('formFieldComp.fieldAliasDup')).show();
            return;
        }
        $box.css('border-color', '');
        $err.hide().text('');
        setFieldAlias(fieldName, val);
    });
    // 拖拽/创建控件后提示填写“字段别名” / prompt for the required field alias after a control is added
    window.efPromptFieldAlias = function () {
        // 记录触发时的控件，避免延迟期间用户切到别的控件还给它加红边
        // remember the field at call time so a late timeout cannot mark a different widget
        const promptFieldName = currentFieldName();
        setTimeout(function () {
            if (promptFieldName && currentFieldName() !== promptFieldName) { return; }
            const $in = $('#form-field-alias');
            if (!$in.length || !$in.is(':visible')) { return; }
            if (String($in.val() || '').trim()) { return; }
            $in.trigger('focus');
            const $box = $in.closest('.ef-input-wrapper').length ? $in.closest('.ef-input-wrapper') : $in;
            $box.css('border-color', '#f5222d');
        }, 350);
    };
    $(document).on('click', '#form-multiple-wrapper', function() {
        const $w = $(this);
        setTimeout(function () {
            const on = $w.attr('aria-checked') === 'true';
            if (!currentLabel) return;
            currentLabel.attr('data-multiple', on ? 'true' : 'false');
            const $widget = currentLabel.hasClass('ef-form-widget')
                ? currentLabel
                : currentLabel.closest('.editor-field-row').find('.ef-form-widget');
            $widget.attr('data-multiple', on ? 'true' : 'false');
            // 画布控件 + 属性面板「默认值」一起切单选/多选
            // switch both the canvas widget and the default-value control
            dvSyncMultiple(on, $widget);
            // 多选开关可能造成/解除“部门多选→公司单选”冲突 / re-check the data-link conflict
            renderDataLinkConflictWarning();
        }, 0);
    });
    $(document).on('click', '#form-required-wrapper', function() {
        const on = $(this).attr('aria-checked') === 'true';
        $('#form-required-label').text(on ? t('formFieldComponentPropsJs.js5') : t('formFieldComponentPropsJs.js6'));
        $('#form-required-bg-group').toggle(on).css('display', on ? 'inline-flex' : 'none');
        if (!currentLabel) return;
        currentLabel.attr('data-required', on ? 'true' : 'false');
        const regularBg = currentLabel.attr('data-regular-bg') || '';
        if (on) {
            const useRequiredBg = resolveRequiredBg(currentLabel);
            currentLabel.attr('data-required-bg', useRequiredBg);
            if (bgPicker) bgPicker.setColor(useRequiredBg);
            $('#form-required-bg-preview').css('background-color', useRequiredBg);
        } else {
            currentLabel.removeAttr('data-required-bg');
            $('#form-required-bg-preview').css('background-color', '');
        }
        const $row = currentLabel.closest('.editor-field-row');
        applyWidgetBg(currentLabel, regularBg, on ? resolveRequiredBg(currentLabel) : '');
        const $w = currentLabel.hasClass('ef-form-widget') ? currentLabel : currentLabel.closest('.editor-field-row').find('.ef-form-widget');
        applyWidgetRequiredBg($w, on, on ? resolveRequiredBg(currentLabel) : '');
    });

    function updateLabelCol(val) {
        if (!currentLabel) return;
        saveToDataAttr('label-col');
        const $row = currentLabel.closest('.editor-field-row');
        if (!$row.length) return;
        const c = parseInt(val) || 8;
        const w = 24 - c;
        $row.find('.ef-form-item-label-col').removeClass(function(i, cls) {
            return cls.split(' ').filter(x => x.startsWith('ef-col-')).join(' ');
        }).addClass('ef-col-' + c);
        $row.find('.ef-form-item-wrapper-col').removeClass(function(i, cls) {
            return cls.split(' ').filter(x => x.startsWith('ef-col-')).join(' ');
        }).addClass('ef-col-' + w);
    }
    $(document).on('input', '#form-label-col', function() {
        const v = $(this).val();
        $('#form-label-col-value').val(v);
        updateLabelCol(v);
    });
    $(document).on('input', '#form-label-col-value', function() {
        let v = parseInt($(this).val()) || 8;
        v = Math.max(1, Math.min(23, v));
        $(this).val(v);
        $('#form-label-col').val(v);
        updateLabelCol(v);
    });

    function updateColSpan(val) {
        if (!currentLabel) return;
        currentLabel.attr('data-col-span', val);
        const $row = currentLabel.closest('.editor-field-row');
        if ($row.length) {
            if (parseInt(val) > 1) {
                $row.css('grid-column', 'span ' + val);
            } else {
                $row.css('grid-column', '');
            }
        }
    }
    $(document).on('input', '#form-col-span', function() {
        const v = $(this).val();
        $('#form-col-span-value').val(v);
        updateColSpan(v);
    });
    $(document).on('input', '#form-col-span-value', function() {
        let v = parseInt($(this).val()) || 1;
        v = Math.max(1, Math.min(4, v));
        $(this).val(v);
        $('#form-col-span').val(v);
        updateColSpan(v);
    });

    function applyWidgetBackgrounds() {
        // 同时覆盖字段行与表格布局（表格里控件直接放在单元格中）/ cover field rows and table layouts
        $('.ef-form-widget').each(function () {
            const $w = $(this);
            const $label = $w.closest('.editor-field-row').find('.ef-form-label').first();
            const regularBg = $w.attr('data-regular-bg') || ($label.length ? $label.attr('data-regular-bg') : '') || '';
            const requiredBg = $w.attr('data-required-bg') || ($label.length ? $label.attr('data-required-bg') : '') || '';
            const isRequired = $w.attr('data-required') === 'true';
            if (!regularBg && !requiredBg && !isRequired) { return; }
            applyWidgetBg($w, regularBg, isRequired ? resolveRequiredBg($w) : '');
        });
    }

    window.FormFieldComponentProperties = { show, hide, applyWidgetBackgrounds, applyTextHeights: applyAllTextHeights };

    // 属性标签问号提示：轻量 tooltip，fixed 定位，避免被面板 overflow 裁剪或 z-index 覆盖。
    // Lightweight tooltip for property help icons: fixed positioning so it is never clipped
    // by the properties panel's overflow or hidden under its stacking context.
    $(document)
        .on('mouseenter', '.property-help[data-tip]', function () {
            var text = this.getAttribute('data-tip') || '';
            if (!text) return;
            var $tip = $('#ef-property-help-tip');
            if (!$tip.length) {
                $tip = $('<div id="ef-property-help-tip" class="ef-property-help-tip" role="tooltip"></div>').appendTo(document.body);
            }
            $tip.text(text).show();
            var rect = this.getBoundingClientRect();
            var width = Math.min(320, $tip.outerWidth() || 320);
            var left = rect.left + rect.width / 2 - width / 2;
            left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
            var top = rect.bottom + 8;
            if (top + $tip.outerHeight() > window.innerHeight - 8) {
                top = rect.top - $tip.outerHeight() - 8;
            }
            $tip.css({ top: top + 'px', left: left + 'px' });
        })
        .on('mouseleave', '.property-help[data-tip]', function () {
            $('#ef-property-help-tip').hide();
        });

    // 选项编辑（单选/复选/下拉的内联选项）/ inline choices for radio, checkbox and select
    var CHOICE_EDITOR_TYPES = ['radio', 'checkbox', 'select', 'transfer'];
    // 选项来源：内联 / 引用选项集；引用时在表单设计器里也可编辑并同步回选项集
    // option source state; a referenced set is editable here and synced back to the set.
    var currentOptionMode = 'inline';
    var refChoicesSaveTimer = null;

    function parseChoiceList(raw) {
        if (!raw) { return []; }
        var list = [];
        try { list = JSON.parse(raw); } catch (e) { list = []; }
        if (!Array.isArray(list)) { return []; }
        var out = [];
        list.forEach(function (c) {
            if (!c || typeof c !== 'object') { return; }
            var label = String(c.label == null ? '' : c.label).trim();
            var value = String(c.value == null ? '' : c.value).trim();
            if (value === '' && label === '') { return; }
            if (value === '') { value = label; }
            if (label === '') { label = value; }
            var parent = String(c.parent == null ? '' : c.parent).trim();
            out.push({ value: value, label: label, parent: parent });
        });
        return out;
    }

    function currentChoiceList() {
        if (!currentLabel) { return []; }
        if (currentOptionMode === 'ref') {
            var cachedRef = currentLabel.data('efRefChoices');
            if (Array.isArray(cachedRef)) { return cachedRef.slice(); }
        }
        var raw = currentLabel.attr('data-choices');
        if (!raw) {
            var $w = panelWidget();
            raw = $w.length ? $w.attr('data-choices') : '';
        }
        return parseChoiceList(raw);
    }

    /** 内部值：用户不需要填写，新增选项时自动生成并保持稳定 / auto-generated, stable internal value */
    function nextChoiceValue(list) {
        var used = {};
        (list || []).forEach(function (c) {
            var v = String(c && c.value != null ? c.value : '');
            if (v !== '') { used[v] = true; }
        });
        var i = 1;
        var value = 'opt_' + i;
        while (used[value]) {
            i += 1;
            value = 'opt_' + i;
        }
        return value;
    }

    function ensureChoiceConfigModal() {
        if ($('#ef-choice-config-modal').length) { return; }
        var html = ''
            + '<div class="ef-modal-container" id="ef-choice-config-modal" style="z-index: 3000;">'
            +   '<div class="ef-modal-mask" data-choice-config-close></div>'
            +   '<div class="ef-modal-wrapper ef-modal-wrapper-align-center">'
            +     '<div class="ef-modal" style="width: 760px;">'
            +       '<div class="ef-modal-header">'
            +         '<div class="ef-modal-title ef-modal-title-align-left">' + t('formFieldComp.choiceConfigTitle') + '</div>'
            +         '<div tabindex="-1" role="button" aria-label="' + t('formFieldComp.choiceCancel') + '" class="ef-modal-close-btn" data-choice-config-close><span class="ef-icon-hover"><i class="fa-solid fa-xmark"></i></span></div>'
            +       '</div>'
            +       '<div class="ef-modal-body">'
            +         '<div class="ef-choice-editor ef-choice-editor-modal">'
            +           '<div id="form-choice-tree-hint-modal" class="ef-choice-tree-hint" style="display: none;"></div>'
            +           '<ul id="form-choice-items" class="ef-choice-list"></ul>'
            +           '<div class="ef-choice-toolbar">'
            +             '<button type="button" class="ef-choice-add" id="form-choice-add"><i class="fa-solid fa-plus"></i><span>' + t('formFieldComp.choiceAdd') + '</span></button>'
            +             '<button type="button" class="ef-choice-batch" id="form-choice-batch-toggle"><i class="fa-regular fa-clone"></i><span>' + t('formFieldComp.choiceBatch') + '</span></button>'
            +           '</div>'
            +         '</div>'
            +       '</div>'
            +       '<div class="ef-modal-footer">'
            +         '<button type="button" class="btn primary small" id="ef-choice-config-done">' + t('formFieldComp.choiceConfigDone') + '</button>'
            +       '</div>'
            +     '</div>'
            +   '</div>'
            + '</div>';
        $('body').append(html);
        // 关闭按钮在可拖动标题栏里：阻止 mousedown 触发拖动，并直接处理 click
        // The close button sits in the draggable header: stop mousedown from starting a drag.
        $('#ef-choice-config-modal').on('mousedown', '[data-choice-config-close]', function (event) {
            event.stopPropagation();
        });
        $('#ef-choice-config-modal').on('click', '[data-choice-config-close]', function (event) {
            event.preventDefault();
            event.stopPropagation();
            closeChoiceConfigModal();
        });
        $('#ef-choice-config-done').on('click', closeChoiceConfigModal);
    }

    function openChoiceConfigModal() {
        ensureChoiceConfigModal();
        renderChoiceEditor(currentChoiceList());
        if (typeof window.openModal === 'function') { window.openModal('ef-choice-config-modal'); }
        else { $('#ef-choice-config-modal').show(); }
    }

    function closeChoiceConfigModal() {
        if (typeof window.closeModal === 'function') { window.closeModal('ef-choice-config-modal'); }
        else { $('#ef-choice-config-modal').hide(); }
    }

    var choiceSortables = [];

    function isTreeChoiceMode() {
        return currentWidgetType() === 'select' && currentLabel && currentLabel.attr('data-tree-mode') === 'true';
    }

    /** 树形下拉的「默认展开」只在树形模式开启时显示 / show default-expand only in tree mode */
    function updateSelectTreeExpandRow() {
        $('[data-property="select-tree-expand"]').toggle(isTreeChoiceMode());
    }

    /** 扁平选项（带 parent）→ 嵌套树 / flat choices with parent -> nested tree */
    function choiceTreeFromList(list) {
        var flat = [];
        var seenValues = {};
        var seen = [];
        (list || []).forEach(function (c) {
            var value = String(c && c.value != null ? c.value : '');
            if (value === '') { value = nextChoiceValue(seen); }
            seen.push({ value: value });
            var parent = String(c && c.parent != null ? c.parent : '').trim();
            if (parent && !seenValues[parent]) { parent = ''; }
            flat.push({ value: value, label: String(c && c.label != null ? c.label : ''), parent: parent });
            seenValues[value] = true;
        });
        var byParent = {};
        flat.forEach(function (c) { (byParent[c.parent] = byParent[c.parent] || []).push(c); });
        var build = function (parent) {
            return (byParent[parent] || []).map(function (c) {
                return { value: c.value, label: c.label, children: build(c.value) };
            });
        };
        return build('');
    }

    /** 重建弹窗内的树形选项列表 / rebuild the tree option list in the modal */
    function renderChoiceEditor(list) {
        ensureChoiceConfigModal();
        var $box = $('#form-choice-items');
        if (!$box.length) { return; }
        var isSelect = currentWidgetType() === 'select';
        var isTreeEditor = isTreeChoiceMode();
        var hintText = isSelect
            ? t(isTreeEditor ? 'formFieldComp.choiceTreeHintOn' : 'formFieldComp.choiceTreeHintOff')
            : '';
        $('#form-choice-tree-hint, #form-choice-tree-hint-modal')
            .toggle(isSelect)
            .text(hintText);
        $('#form-choice-count').text(list && list.length ? '（' + list.length + '）' : '');

        if (typeof Sortable !== 'undefined') {
            choiceSortables.forEach(function (s) { try { s.destroy(); } catch (e) { /* ignore */ } });
        }
        choiceSortables = [];
        var prevScrollTop = $box.scrollTop();
        $box.empty();

        if (!list.length) {
            $('<li class="ef-choice-empty"></li>')
                .text(t('formFieldComp.choiceEmpty'))
                .appendTo($box);
            return;
        }

        var roots;
        if (isTreeEditor) {
            roots = choiceTreeFromList(list);
        } else {
            roots = [];
            var seen = [];
            list.forEach(function (c) {
                var value = String(c && c.value != null ? c.value : '');
                if (value === '') { value = nextChoiceValue(seen); }
                seen.push({ value: value });
                roots.push({ value: value, label: String(c && c.label != null ? c.label : ''), children: [] });
            });
        }

        var counter = 0;
        var renderNodes = function (nodes, $parentUl) {
            (nodes || []).forEach(function (node) {
                counter += 1;
                var $li = $('<li class="ef-choice-node"></li>').attr('data-value', node.value);
                var $row = $('<div class="ef-choice-row"></div>').appendTo($li);

                $('<span class="ef-choice-handle"></span>')
                    .attr('title', t('formFieldComp.choiceDragHint'))
                    .html('<i class="fa-solid fa-grip-vertical"></i>')
                    .appendTo($row);
                $('<span class="ef-choice-index"></span>')
                    .text(counter)
                    .attr('title', t('formFieldComp.choiceValueTip', { value: node.value }))
                    .appendTo($row);

                var $label = $('<input type="text" class="ef-input ef-input-size-small ef-choice-label">')
                    .attr('placeholder', t('formFieldComp.choicePlaceholder'))
                    .val(node.label || '');
                dvPanelInput($label).addClass('ef-choice-label-wrap').appendTo($row);

                var $actions = $('<span class="ef-choice-actions"></span>').appendTo($row);
                if (isTreeEditor) {
                    $('<button type="button" class="ef-choice-act ef-choice-child"></button>')
                        .attr('title', t('formFieldComp.choiceAddChild'))
                        .html('<i class="fa-solid fa-plus"></i>')
                        .appendTo($actions);
                }
                $('<button type="button" class="ef-choice-act ef-choice-remove is-danger"></button>')
                    .attr('title', t('formFieldComp.choiceRemove'))
                    .html('<i class="fa-regular fa-trash-can"></i>')
                    .appendTo($actions);

                if (isTreeEditor) {
                    var $children = $('<ul class="ef-choice-children"></ul>').appendTo($li);
                    renderNodes(node.children || [], $children);
                }
                $parentUl.append($li);
            });
        };
        renderNodes(roots, $box);

        if (typeof Sortable !== 'undefined') {
            var initSortable = function (el) {
                if (!el) { return; }
                choiceSortables.push(new Sortable(el, {
                    group: { name: 'ef-choice-tree', pull: true, put: true },
                    handle: '.ef-choice-handle',
                    animation: 150,
                    fallbackOnBody: true,
                    emptyInsertThreshold: 8,
                    ghostClass: 'ef-choice-drag-ghost',
                    chosenClass: 'ef-choice-drag-chosen',
                    onMove: function (evt) {
                        // 不允许把节点拖进自己的子级 / never drop a node into its own descendants
                        return !(evt.dragged && evt.to && evt.dragged.contains(evt.to));
                    },
                    onEnd: function () {
                        setTimeout(function () {
                            var next = collectChoiceRows(true);
                            renderChoiceEditor(next);
                            persistChoices(collectChoiceRows(false));
                            refreshDefaultChoices();
                        }, 0);
                    }
                }));
            };
            initSortable($box[0]);
            if (isTreeEditor) {
                $box.find('.ef-choice-children').each(function () { initSortable(this); });
            }
        }
        // 重绘后保持滚动位置 / keep the scroll position across re-renders
        $box.scrollTop(prevScrollTop);
    }

    function collectChoiceRows(includeEmpty) {
        var list = [];
        var walk = function ($ul, parentValue) {
            $ul.children('li.ef-choice-node').each(function () {
                var $li = $(this);
                var $row = $li.children('.ef-choice-row').first();
                var value = String($li.attr('data-value') || '').trim();
                var label = String($row.find('.ef-choice-label').val() || '').trim();
                if (value === '') { value = nextChoiceValue(list); }
                var keep = label !== '' || includeEmpty;
                if (keep) {
                    var item = { value: value, label: label };
                    if (parentValue) { item.parent = parentValue; }
                    list.push(item);
                }
                var $children = $li.children('.ef-choice-children').first();
                if ($children.length) {
                    // 空标签行被丢弃时，子项上移到它的父级 / promote children when an empty parent is dropped
                    walk($children, keep ? value : parentValue);
                }
            });
        };
        walk($('#form-choice-items'), '');
        return list;
    }

    /** 选项预览签名：内容没变就不重绘，避免选中描边随 DOM 一起被替换 */
    function choicePreviewSignature(list) { return JSON.stringify(list || []); }

    /**
     * 预览重绘后记录签名并恢复选中描边 / record the signature and restore the selection outline.
     * 属性面板刷新预览会替换控件内部节点，原来挂 outline 的元素随之消失。
     */
    function afterChoicePreview($w, list) {
        if (!$w || !$w.length) { return; }
        $w.data('efChoicePreview', choicePreviewSignature(list));
        if ($w.hasClass('selected')) {
            if (typeof window.efApplySelectedChrome === 'function') {
                window.efApplySelectedChrome($w);
            } else if (typeof window.efApplySelectedVisual === 'function') {
                window.efApplySelectedVisual($w);
            }
        }
    }

    /** 画布预览：用真实选项替换单/复选控件的占位项 / render the canvas preview with real options */
    function renderChoicePreview(list) {
        renderChoicePreviewFor(panelWidget(), currentWidgetType(), list);
    }

    /** 指定控件重绘预览（同源选项集联动也会用到）/ render one widget's choice preview */
    function renderChoicePreviewFor($w, type, list) {
        if (!$w || !$w.length) { return; }
        if (type === 'select') {
            // 下拉：画布回显首个选项（多选显示前两个标签）/ show the first option (two chips when multiple)
            if (!$w.find('.ef-select-view').length && window.efFormWidgetHtml) {
                $w.empty().append(window.efFormWidgetHtml(type));
            }
            if (!list || !list.length) { return; }
            var $view = $w.find('.ef-select-view').first();
            if (!$view.length) { afterChoicePreview($w, list); return; }
            var $value = $view.find('.ef-select-view-value').first();
            var $meta = $w.closest('.editor-field-row').find('.ef-form-label').first();
            if (readDataAttr($meta.length ? $meta : $w, 'multiple', 'false') === 'true') {
                $view.addClass('ef-select-view-multiple');
                $value.empty().removeClass('ef-select-view-value-hidden');
                list.slice(0, 2).forEach(function (c) {
                    $('<span class="ef-select-chip"></span>').attr('data-value', c.value)
                        .append($('<span class="ef-select-chip-text"></span>').text(c.label || c.value))
                        .append($('<i class="fa-solid fa-xmark ef-select-chip-close"></i>'))
                        .appendTo($value);
                });
            } else {
                $view.removeClass('ef-select-view-multiple');
                $view.find('.ef-select-view-input').addClass('ef-select-view-input-hidden');
                $value.text(list[0].label || list[0].value).removeClass('ef-select-view-value-hidden');
                $view.find('.ef-select-view-suffix .ef-select-view-icon').html('<i class="fa-regular fa-circle-xmark"></i>');
            }
            afterChoicePreview($w, list);
            return;
        }
        if (type !== 'radio' && type !== 'checkbox') { return; }
        if (!list || !list.length) {
            if (window.efFormWidgetHtml) { $w.empty().append(window.efFormWidgetHtml(type)); }
            afterChoicePreview($w, list);
            return;
        }
        var groupClass = 'ef-' + type + '-group';
        var $group = $('<span></span>').addClass(groupClass + ' ' + groupClass + '-direction-horizontal');
        list.forEach(function (c, idx) {
            // 与运行期同构：整行可点的 label（图标 + 文字）/ runtime-like label, whole option clickable
            var checked = (type === 'radio' && idx === 0);
            var $label = $('<label></label>').addClass('ef-' + type + (checked ? ' ef-' + type + '-checked' : ''));
            $('<input>').attr({ type: type, disabled: 'disabled', value: String(c.value == null ? '' : c.value) }).prop('checked', checked)
                .addClass('ef-' + type + '-target').appendTo($label);
            var $hover = $('<span></span>').addClass('ef-icon-hover ef-' + type + '-icon-hover')
                .toggleClass('ef-icon-hover-disabled', checked).appendTo($label);
            $('<span></span>').addClass('ef-' + type + '-icon').appendTo($hover);
            $('<span></span>').addClass('ef-' + type + '-label').text(c.label || c.value).appendTo($label);
            $group.append($label);
        });
        $w.empty().append($group);
        afterChoicePreview($w, list);
    }

    function refreshChoicePreview() {
        var type = currentWidgetType();
        if (type !== 'radio' && type !== 'checkbox' && type !== 'select') { return; }
        var list = currentChoiceList();
        var $w = panelWidget();
        // 选项没变且预览已存在：不重绘，保留选中描边 / unchanged choices keep the selection outline
        if ($w.length && $w.data('efChoicePreview') === choicePreviewSignature(list)
            && $w.find('.ef-radio-group, .ef-checkbox-group, .ef-select-view').length) {
            return;
        }
        if (list.length || type === 'select') { renderChoicePreview(list); }
    }

    /** 按字段名找画布控件 / find a canvas widget by field name */
    function findCanvasWidget(fieldName) {
        var $found = $();
        if (!fieldName) { return $found; }
        $('#canvas .ef-form-widget[data-field-name]').each(function () {
            if (String($(this).attr('data-field-name') || '') === String(fieldName)) {
                $found = $(this);
                return false;
            }
        });
        return $found;
    }

    /**
     * 同源联动：所有引用同一选项集且为 latest 的字段一起刷新预览。
     * Same-source refresh: update every latest-bound field that references the same option set.
     */
    function refreshWidgetsForOptionSet(setCode, values) {
        if (!setCode || !values || !values.length) { return; }
        var vid = optionViewId();
        if (!vid) { return; }
        $.get('/api/admin/option/views/' + vid + '/fields', { _t: Date.now() }).done(function (res) {
            var fields = res && res.data ? res.data : [];
            if (typeof fields === 'string') {
                try { fields = JSON.parse(fields); } catch (e) { fields = []; }
            }
            if (!Array.isArray(fields)) { return; }
            fields.forEach(function (f) {
                if (!f || f.optionMode !== 'ref' || String(f.optionSetCode || '') !== String(setCode)) { return; }
                var binding = f.optionBinding || {};
                // 固定版本的字段保持冻结，不跟随新版本 / pinned fields stay frozen
                if (binding.mode === 'pinned') { return; }
                var $w = findCanvasWidget(f.fieldName);
                if (!$w.length) { return; }
                var type = String($w.attr('data-field-type') || f.fieldType || '');
                if (type !== 'radio' && type !== 'checkbox' && type !== 'select') { return; }
                $w.data('efRefChoices', values);
                var $meta = $w.closest('.editor-field-row').find('.ef-form-label').first();
                if ($meta.length) { $meta.data('efRefChoices', values); }
                renderChoicePreviewFor($w, type, values);
            });
        });
    }

    /** 服务端已保存的选项 / options already persisted for the field */
    function fetchServerOptions(cb) {
        var vid = optionViewId();
        var fieldName = currentLabel ? (currentLabel.attr('data-field-name') || '') : '';
        if (!vid || !fieldName) { cb([]); return; }
        $.get('/api/admin/option/field-options', { viewId: vid, fieldName: fieldName })
            .done(function (res) {
                var parsed = null;
                try {
                    // 接口可能返回对象或 JSON 字符串 / the API may return an object or a JSON string
                    if (res && res.data) {
                        parsed = (typeof res.data === 'string') ? JSON.parse(res.data) : res.data;
                    }
                } catch (e) { parsed = null; }
                var values = (parsed && parsed.values) || [];
                cb(values.map(function (v) {
                    return {
                        value: String(v.value == null ? '' : v.value),
                        label: String(v.label == null ? v.value : v.label),
                        parent: String(v.parent == null ? '' : v.parent),
                        level: Number(v.level == null ? 0 : v.level)
                    };
                }));
            })
            .fail(function () { cb([]); });
    }

    function persistChoices(list) {
        if (currentOptionMode === 'ref') {
            // 引用模式：只刷新画布预览，改动提交到选项集 / ref mode: preview locally, persist to the set
            if (currentLabel) { currentLabel.data('efRefChoices', list); }
            renderChoicePreview(list);
            scheduleRefChoicesSave(list);
            return;
        }
        // 始终写 JSON（空数组也写），保存接口据此清空已删除的选项
        // Always write JSON (even an empty array) so the save API can clear removed choices.
        var json = JSON.stringify(list);
        if (currentLabel) { currentLabel.attr('data-choices', json); }
        var $w = panelWidget();
        if ($w.length) { $w.attr('data-choices', json); }
        renderChoicePreview(list);
    }

    /**
     * 引用模式：把设计器里的选项写回选项集并发布新版本（防抖）。
     * Ref mode: write the designer's options back to the set and publish a new version (debounced).
     */
    function scheduleRefChoicesSave(list) {
        if (currentOptionMode !== 'ref' || !currentLabel) { return; }
        var fieldName = currentLabel.attr('data-field-name') || '';
        var vid = optionViewId();
        var setCode = String($('#form-option-set').val() || '');
        if (!vid || !fieldName) { return; }
        var labelAtSave = currentLabel;
        var choices = (Array.isArray(list) ? list : collectChoiceRows()).slice();
        if (!choices.length) { return; }
        if (refChoicesSaveTimer) { clearTimeout(refChoicesSaveTimer); }
        refChoicesSaveTimer = setTimeout(function () {
            refChoicesSaveTimer = null;
            $.ajax({
                url: '/api/admin/option/views/' + vid + '/field-options',
                method: 'POST',
                contentType: 'application/json',
                data: JSON.stringify({ fieldName: fieldName, choices: choices })
            }).done(function (res) {
                optionSetsCache = null;
                var data = res && res.data ? res.data : null;
                try {
                    if (typeof data === 'string') { data = JSON.parse(data); }
                } catch (e) { data = null; }
                var values = (data && data.values) ? data.values : [];
                if (!values.length) { return; }
                // 服务端规范后的值 / canonical values from the server
                var canonical = values.map(function (v) {
                    return {
                        value: String(v.value == null ? '' : v.value),
                        label: String(v.label == null ? v.value : v.label),
                        parent: String(v.parent == null ? '' : v.parent),
                        level: Number(v.level == null ? 0 : v.level)
                    };
                });
                // 同源联动：更新所有绑定该选项集的控件 / refresh every field bound to the same set
                refreshWidgetsForOptionSet(setCode, canonical);
                if (currentLabel !== labelAtSave) { return; }
                currentLabel.data('efRefChoices', canonical);
                renderChoicePreview(canonical);
                refreshDefaultChoices();
            }).fail(function (xhr) { notifyOptionError(xhr); });
        }, 700);
    }

    function refreshDefaultChoices() {
        var type = currentWidgetType();
        if (DV_SELECT_TYPES.indexOf(type) !== -1 && $('[data-property="default-value"]').is(':visible')) {
            dvRender(type, readDataAttr(currentLabel, 'default-value', ''));
        }
    }

    function applyOptionModeUi(mode) {
        currentOptionMode = mode === 'ref' ? 'ref' : 'inline';
        var isChoiceEditor = CHOICE_EDITOR_TYPES.indexOf(currentWidgetType()) !== -1;
        if (mode === 'ref') {
            // 引用模式不再保存内联选项，避免设计保存时写回过期副本
            // Ref mode drops inline choices so saving the design cannot write a stale copy.
            if (currentLabel) { currentLabel.removeAttr('data-choices'); }
            var $refWidget = panelWidget();
            if ($refWidget.length) { $refWidget.removeAttr('data-choices'); }
        }
        $('#prop-item-option-set').toggle(mode === 'ref');
        // 树形展示只对「下拉菜单」有意义；内联/引用都可用 / tree view applies to selects, inline or ref
        $('[data-property="select-tree"]').toggle(currentWidgetType() === 'select');
        // 引用选项集时也保留选项列表：可直接编辑并同步回选项集
        // Keep the option list in ref mode too: it is editable and synced back to the set.
        $('#prop-item-choices').toggle(isChoiceEditor);
        $('.ef-option-promote-item').toggle(isChoiceEditor && mode !== 'ref');
    }

    function choiceBatchDemoText() {
        return t(isTreeChoiceMode() ? 'formFieldComp.choiceBatchDemoTree' : 'formFieldComp.choiceBatchDemo');
    }

    // 批量添加弹窗（框架模态窗）/ bulk-add dialog built on the framework modal
    function ensureChoiceBatchModal() {
        if ($('#ef-choice-batch-modal').length) { return; }
        var closeIcon = '<span class="ef-icon-hover">'
            + '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-icon-close" stroke-width="4" stroke-linecap="butt" stroke-linejoin="miter">'
            + '<path d="M9.857 9.858 24 24m0 0 14.142 14.142M24 24 38.142 9.858M24 24 9.857 38.142"></path>'
            + '</svg></span>';
        var html = ''
            + '<div class="ef-modal-container" id="ef-choice-batch-modal" style="z-index: 3100;">'
            +   '<div class="ef-modal-mask" data-choice-modal-close></div>'
            +   '<div class="ef-modal-wrapper ef-modal-wrapper-align-center">'
            +     '<div class="ef-modal" style="width: 520px;">'
            +       '<div class="ef-modal-header">'
            +         '<div class="ef-modal-title ef-modal-title-align-left">' + t('formFieldComp.choiceBatchTitle') + '</div>'
            +         '<div tabindex="-1" role="button" aria-label="' + t('formFieldComp.choiceCancel') + '" class="ef-modal-close-btn" data-choice-modal-close>' + closeIcon + '</div>'
            +       '</div>'
            +       '<div class="ef-modal-body">'
            +         '<div class="ef-choice-batch-form">'
            +           '<p class="ef-choice-batch-hint" id="form-choice-batch-hint">' + t('formFieldComp.choiceBatchHint') + '</p>'
            +           '<div class="ef-choice-batch-example">'
            +             '<div class="ef-choice-batch-example-head"><span>' + t('formFieldComp.choiceExample') + '</span><button type="button" id="form-choice-example-fill">' + t('formFieldComp.choiceExampleFill') + '</button></div>'
            +             '<pre id="form-choice-example-text"></pre>'
            +           '</div>'
            +           '<textarea id="form-choice-batch-text" class="ef-textarea" rows="6" placeholder="' + t('formFieldComp.choiceBatchPlaceholder') + '"></textarea>'
            +         '</div>'
            +       '</div>'
            +       '<div class="ef-modal-footer">'
            +         '<button type="button" class="btn secondary small" data-choice-modal-close>' + t('formFieldComp.choiceCancel') + '</button>'
            +         '<button type="button" class="btn primary small" id="form-choice-batch-apply">' + t('formFieldComp.choiceBatchApply') + '</button>'
            +       '</div>'
            +     '</div>'
            +   '</div>'
            + '</div>';
        $('body').append(html);
        $('#form-choice-example-text').text(choiceBatchDemoText());
        // 直接绑定关闭元素：模态头部在可拖动区域内，冒泡到 document 会被阻断
        // Bind the close elements directly: the draggable modal header can stop the bubble.
        $('#ef-choice-batch-modal').find('[data-choice-modal-close]').on('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            closeChoiceBatchModal();
        });
    }

    function openChoiceBatchModal() {
        ensureChoiceBatchModal();
        $('#form-choice-example-text').text(choiceBatchDemoText());
        $('#form-choice-batch-hint').text(t(isTreeChoiceMode() ? 'formFieldComp.choiceBatchHintTree' : 'formFieldComp.choiceBatchHint'));
        if (typeof window.openModal === 'function') {
            window.openModal('ef-choice-batch-modal');
        } else {
            $('#ef-choice-batch-modal').show();
        }
        setTimeout(function () { $('#form-choice-batch-text').trigger('focus'); }, 0);
    }

    function closeChoiceBatchModal() {
        if (typeof window.closeModal === 'function') {
            window.closeModal('ef-choice-batch-modal');
        } else {
            $('#ef-choice-batch-modal').hide();
        }
    }

    // 选项编辑事件 / choice editor events
    $(document).on('click', '#form-choice-config-trigger', openChoiceConfigModal);
    function focusChoiceValue(value) {
        $('#form-choice-items li.ef-choice-node').filter(function () {
            return String($(this).attr('data-value')) === String(value);
        }).first().children('.ef-choice-row').find('.ef-choice-label').trigger('focus');
    }

    $(document).on('click', '#form-choice-add', function () {
        var list = collectChoiceRows(true);
        var value = nextChoiceValue(list);
        list.push({ label: '', value: value });
        renderChoiceEditor(list);
        persistChoices(collectChoiceRows(false));
        refreshDefaultChoices();
        focusChoiceValue(value);
    });
    $(document).on('click', '.ef-choice-child', function () {
        var $li = $(this).closest('li.ef-choice-node');
        var parent = String($li.attr('data-value') || '');
        var list = collectChoiceRows(true);
        var value = nextChoiceValue(list);
        list.push({ label: '', value: value, parent: parent });
        renderChoiceEditor(list);
        persistChoices(collectChoiceRows(false));
        refreshDefaultChoices();
        focusChoiceValue(value);
    });
    $(document).on('click', '.ef-choice-remove', function () {
        var $li = $(this).closest('li.ef-choice-node');
        var value = String($li.attr('data-value') || '');
        var list = collectChoiceRows(true);
        var removed = null;
        list.forEach(function (item) { if (String(item.value) === value) { removed = item; } });
        var parent = removed ? String(removed.parent || '') : '';
        list = list.filter(function (item) { return String(item.value) !== value; });
        list.forEach(function (item) {
            if (String(item.parent || '') === value) {
                if (parent) { item.parent = parent; } else { delete item.parent; }
            }
        });
        renderChoiceEditor(list);
        persistChoices(collectChoiceRows(false));
        refreshDefaultChoices();
    });
    $(document).on('input', '#form-choice-items .ef-choice-label', function () {
        persistChoices(collectChoiceRows());
    });
    $(document).on('change', '#form-choice-items .ef-choice-label', function () {
        refreshDefaultChoices();
    });
    $(document).on('click', '#form-choice-batch-toggle', openChoiceBatchModal);
    $(document).on('click', '#form-choice-example-fill', function () {
        $('#form-choice-batch-text').val(choiceBatchDemoText()).trigger('focus');
    });
    $(document).on('keydown', function (event) {
        if (event.key === 'Escape' && $('#ef-choice-batch-modal').is(':visible')) {
            closeChoiceBatchModal();
        }
    });
    function parseChoiceBatch(text, treeMode) {
        var out = [];
        var stack = [];
        String(text || '').split(/\r?\n/).forEach(function (raw) {
            var line = String(raw || '').replace(/\s+$/, '');
            var label = line.trim();
            if (label === '') { return; }
            var leading = (line.match(/^[\t ]*/) || [''])[0];
            var indent = leading.replace(/\t/g, '  ').length;
            var parent = '';
            if (treeMode) {
                while (stack.length && stack[stack.length - 1].indent >= indent) {
                    stack.pop();
                }
                if (stack.length) { parent = stack[stack.length - 1].value; }
            } else {
                indent = 0;
            }
            var value = nextChoiceValue(out);
            var item = { label: label, value: value };
            if (parent) { item.parent = parent; }
            out.push(item);
            if (treeMode) { stack.push({ indent: indent, value: value }); }
        });
        return out;
    }

    $(document).on('click', '#form-choice-batch-apply', function () {
        var treeMode = isTreeChoiceMode();
        var list = collectChoiceRows();
        var existing = {};
        list.forEach(function (c) { existing[(c.parent || '') + '|' + c.label] = c.value; });
        var parsed = parseChoiceBatch($('#form-choice-batch-text').val(), treeMode);
        var valueMap = {};
        parsed.forEach(function (item) {
            var parent = item.parent ? String(valueMap[item.parent] || item.parent) : '';
            var key = parent + '|' + item.label;
            if (existing[key]) {
                valueMap[item.value] = existing[key];
                return;
            }
            var value = nextChoiceValue(list);
            var copy = { label: item.label, value: value };
            if (parent) { copy.parent = parent; }
            list.push(copy);
            existing[key] = value;
            valueMap[item.value] = value;
        });
        closeChoiceBatchModal();
        renderChoiceEditor(list);
        persistChoices(list);
        refreshDefaultChoices();
    });

    // 选项来源绑定 / option-source binding (embedded in the field properties panel)
    var optionSetsCache = null;
    var optionFoldersCache = null;
    function optionViewId() { return window.__VIEW_ID__ ? String(window.__VIEW_ID__) : ''; }
    function loadOptionSets(cb, force) {
        if (!force && optionSetsCache && optionFoldersCache) { if (cb) { cb(); } return; }
        var setsReq = $.get('/api/admin/option/sets').done(function (res) { optionSetsCache = res.data || []; });
        var foldersReq = $.get('/api/admin/option/folders').done(function (res) { optionFoldersCache = res.data || []; });
        $.when(setsReq, foldersReq).always(function () {
            if (optionSetsCache === null) { optionSetsCache = []; }
            if (optionFoldersCache === null) { optionFoldersCache = []; }
            if (cb) { cb(); }
        });
    }
    function optionSetNsLabel(ns) {
        var key = 'optionMgmt.ns.' + ns;
        var label = t(key);
        return label === key ? ns : label;
    }

    function updateOptionSetTrigger() {
        var $option = $('#form-option-set').find('option:selected');
        var code = String($option.val() || '');
        var name = String($option.attr('data-set-name') || '');
        $('#form-option-set-name').text(code ? (name || code) : t('formFieldComp.optionSetChoose'));
        $('#form-option-set-code').text(code || '');
        $('#form-option-set-trigger').toggleClass('is-empty', !code);
    }

    function fillOptionSetSelect(selected) {
        var html = '<option value="">—</option>';
        (optionSetsCache || []).forEach(function (s) {
            html += '<option value="' + s.code + '" data-set-id="' + (s.id || '') + '" data-set-name="' + String(s.name || '').replace(/"/g, '&quot;') + '"'
                + (s.code === selected ? ' selected' : '') + '>' + s.name + ' (' + s.code + ')</option>';
        });
        $('#form-option-set').html(html);
        updateOptionSetTrigger();
    }
    function afterOptionBinding(d, labelAtLoad) {
        if (labelAtLoad && currentLabel !== labelAtLoad) { return; }
        var mode = d.optionMode || 'inline';
        $('#form-option-mode').val(mode);
        fillOptionSetSelect(d.optionSetCode || '');
        applyOptionModeUi(mode);
        var treeOn = !!d.tree;
        if (currentLabel) { currentLabel.attr('data-tree-mode', treeOn ? 'true' : 'false'); }
        var $treeWidget = panelWidget();
        if ($treeWidget.length) { $treeWidget.attr('data-tree-mode', treeOn ? 'true' : 'false'); }
        setSwitchState($('#form-select-tree-wrapper'), treeOn);
        var treeExpand = !!d.treeExpand;
        if (currentLabel) { currentLabel.attr('data-tree-expand', treeExpand ? 'true' : 'false'); }
        if ($treeWidget.length) { $treeWidget.attr('data-tree-expand', treeExpand ? 'true' : 'false'); }
        setSwitchState($('#form-select-tree-expand-wrapper'), treeExpand);
        updateSelectTreeExpandRow();
        refreshDefaultChoices();
        var type = currentWidgetType();

        if (mode !== 'ref') {
            var local = currentChoiceList();
            if (!local.length && (d.choiceCount || 0) > 0) {
                // 旧设计的选项只存在 config 里：回填到画布并同步编辑器
                fetchServerOptions(function (list) {
                    if (labelAtLoad && currentLabel !== labelAtLoad) { return; }
                    if (!list.length) { return; }
                    var json = JSON.stringify(list);
                    if (currentLabel) { currentLabel.attr('data-choices', json); }
                    var $w = panelWidget();
                    if ($w.length) { $w.attr('data-choices', json); }
                    renderChoiceEditor(list);
                    renderChoicePreview(list);
                });
            } else {
                renderChoiceEditor(local);
                if (local.length) { renderChoicePreview(local); }
            }
        } else {
            fetchServerOptions(function (list) {
                if (labelAtLoad && currentLabel !== labelAtLoad) { return; }
                if (currentLabel) { currentLabel.data('efRefChoices', list); }
                renderChoiceEditor(list);
                if (list.length) { renderChoicePreview(list); }
            });
        }
    }

    function loadOptionBinding(fieldName) {
        var vid = optionViewId();
        if (!vid || !fieldName) { return; }
        var labelAtLoad = currentLabel;
        loadOptionSets(function () {
            $.get('/api/admin/option/views/' + vid + '/field-binding', { fieldName: fieldName }).done(function (res) {
                afterOptionBinding(res.data || {}, labelAtLoad);
            });
        });
    }
    /** 选项绑定失败提示：用框架 Alert，不调用被覆盖的 window.alert / use the framework alert, not the shadowed global */
    function notifyOptionError(xhr) {
        var message = window.apiMsg ? window.apiMsg(xhr) : t('optionMgmt.err.save');
        var api = window.alert;
        if (api && typeof api.error === 'function') {
            api.error(message, { percent: '40%', closable: true });
            return;
        }
        if (window.$ && window.$.alert && typeof window.$.alert.error === 'function') {
            window.$.alert.error(message);
            return;
        }
        if (window.console && typeof window.console.error === 'function') { window.console.error(message); }
    }

    function saveOptionBinding() {
        if (!currentLabel) { return; }
        var fieldName = currentLabel.attr('data-field-name') || '';
        var vid = optionViewId();
        if (!vid || !fieldName) { return; }
        var labelAtSave = currentLabel;
        $.ajax({
            url: '/api/admin/option/views/' + vid + '/field-binding',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({
                fieldName: fieldName,
                fieldLabel: currentLabel.attr('data-field-alias') || currentLabel.attr('data-field-label') || fieldName,
                fieldType: currentWidgetType(),
                optionMode: $('#form-option-mode').val(),
                optionSetCode: $('#form-option-set').val() || null
            })
        }).done(function (res) {
            afterOptionBinding(res.data || {}, labelAtSave);
        }).fail(function (xhr) { notifyOptionError(xhr); });
    }
    $(document).on('change', '#form-option-mode', function () {
        var mode = $(this).val();
        var prev = currentOptionMode;
        applyOptionModeUi(mode);
        if (prev === 'ref' && mode !== 'ref') {
            // 切回内联：把选项集里的选项写入画布 / back to inline: copy the set's options to the canvas
            var cached = currentLabel ? (currentLabel.data('efRefChoices') || []) : [];
            renderChoiceEditor(cached);
            persistChoices(cached);
        } else if (mode === 'ref') {
            renderChoiceEditor([]);
        }
        saveOptionBinding();
    });
    $(document).on('change', '#form-option-set', saveOptionBinding);
    // 选项集名称弹窗（提升 / 重命名）/ option-set name dialog (promote / rename)
    var nameDialogMode = 'promote';
    var nameDialogFieldName = '';
    var nameDialogSetId = '';
    function ensureNameModal() {
        if ($('#ef-option-name-modal').length) { return; }
        var html = ''
            + '<div class="ef-modal-container" id="ef-option-name-modal" style="z-index: 3000;">'
            +   '<div class="ef-modal-mask" data-name-close></div>'
            +   '<div class="ef-modal-wrapper ef-modal-wrapper-align-center">'
            +     '<div class="ef-modal" style="width: 460px;">'
            +       '<div class="ef-modal-header">'
            +         '<div class="ef-modal-title ef-modal-title-align-left" id="form-option-name-title"></div>'
            +         '<div tabindex="-1" role="button" aria-label="' + t('formFieldComp.choiceCancel') + '" class="ef-modal-close-btn" data-name-close><span class="ef-icon-hover"><i class="fa-solid fa-xmark"></i></span></div>'
            +       '</div>'
            +       '<div class="ef-modal-body">'
            +         '<div class="ef-option-promote-form">'
            +           '<label class="ef-option-promote-field"><span>' + t('formFieldComp.optionPromoteName') + '</span>'
            +             '<span class="ef-input-wrapper ef-input-rounded ef-input-h32"><input type="text" id="form-option-name-input" class="ef-input ef-input-size-small" autocomplete="off"></span>'
            +           '</label>'
            +           '<p class="ef-option-promote-note" id="form-option-name-note"></p>'
            +         '</div>'
            +       '</div>'
            +       '<div class="ef-modal-footer">'
            +         '<button type="button" class="btn secondary small" data-name-close>' + t('formFieldComp.choiceCancel') + '</button>'
            +         '<button type="button" class="btn primary small" id="form-option-name-apply"></button>'
            +       '</div>'
            +     '</div>'
            +   '</div>'
            + '</div>';
        $('body').append(html);
        $('#ef-option-name-modal').find('[data-name-close]').on('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            closeNameModal();
        });
    }

    function openNameModal(mode, retried) {
        if (!currentLabel) { return; }
        var renameSet = mode === 'rename' ? currentOptionSet() : null;
        if (mode === 'rename' && (!renameSet || !renameSet.id)) {
            // 选项集缓存尚未加载时先加载再打开 / load the set list before opening when the cache is cold
            if (!retried) {
                loadOptionSets(function () { openNameModal(mode, true); });
            } else {
                notifyOptionError({ responseJSON: { code: 'option.err.not_found' } });
            }
            return;
        }
        ensureNameModal();
        nameDialogMode = mode;
        nameDialogFieldName = currentLabel.attr('data-field-name') || '';
        var setName = '';
        if (mode === 'promote') {
            if (!optionViewId() || !nameDialogFieldName) { return; }
            var alias = getFieldAlias(nameDialogFieldName) || currentLabel.attr('data-field-alias') || nameDialogFieldName;
            setName = alias + ' ' + t('formFieldComp.optionPromoteSuffix');
            $('#form-option-name-title').text(t('formFieldComp.optionPromoteTitle'));
            $('#form-option-name-note').text(t('formFieldComp.optionPromoteNote'));
            $('#form-option-name-apply').text(t('formFieldComp.optionPromoteConfirm'));
        } else {
            var set = currentOptionSet();
            if (!set) { return; }
            nameDialogSetId = String(set.id || '');
            setName = String(set.name || '');
            $('#form-option-name-title').text(t('formFieldComp.optionRenameTitle'));
            $('#form-option-name-note').text(t('formFieldComp.optionRenameNote'));
            $('#form-option-name-apply').text(t('formFieldComp.optionRenameConfirm'));
        }
        $('#form-option-name-input').val(setName);
        if (typeof window.openModal === 'function') { window.openModal('ef-option-name-modal'); }
        else { $('#ef-option-name-modal').show(); }
        setTimeout(function () { $('#form-option-name-input').trigger('focus').trigger('select'); }, 0);
    }

    function closeNameModal() {
        if (typeof window.closeModal === 'function') { window.closeModal('ef-option-name-modal'); }
        else { $('#ef-option-name-modal').hide(); }
    }

    // 选项集选择弹窗 / option-set picker dialog
    var optionSetPickerQuery = '';
    function ensureOptionSetPicker() {
        if ($('#ef-option-set-picker').length) { return; }
        var html = ''
            + '<div class="ef-modal-container" id="ef-option-set-picker" style="z-index: 3000;">'
            +   '<div class="ef-modal-mask" data-option-picker-close></div>'
            +   '<div class="ef-modal-wrapper ef-modal-wrapper-align-center">'
            +     '<div class="ef-modal" style="width: 560px;">'
            +       '<div class="ef-modal-header">'
            +         '<div class="ef-modal-title ef-modal-title-align-left">' + t('formFieldComp.optionSetChoose') + '</div>'
            +         '<div tabindex="-1" role="button" aria-label="' + t('formFieldComp.choiceCancel') + '" class="ef-modal-close-btn" data-option-picker-close><span class="ef-icon-hover"><i class="fa-solid fa-xmark"></i></span></div>'
            +       '</div>'
            +       '<div class="ef-modal-body">'
            +         '<div class="ef-option-set-picker">'
            +           '<span class="ef-input-wrapper ef-input-rounded ef-input-h32 ef-input-with-icon">'
            +             '<input type="search" id="ef-option-set-search" class="ef-input ef-input-size-small" autocomplete="off" placeholder="' + t('formFieldComp.optionSetSearch') + '">'
            +             '<i class="fa-solid fa-magnifying-glass ef-input-icon-btn is-static"></i>'
            +           '</span>'
            +           '<div class="ef-option-set-picker-list" id="ef-option-set-list"></div>'
            +           '<div class="ef-option-set-picker-foot">'
            +             '<span id="ef-option-set-count" class="ef-option-set-picker-count"></span>'
            +             '<button type="button" class="btn secondary small" id="ef-option-set-clear">' + t('formFieldComp.optionSetClear') + '</button>'
            +           '</div>'
            +         '</div>'
            +       '</div>'
            +       '<div class="ef-modal-footer">'
            +         '<button type="button" class="btn secondary small" data-option-picker-close>' + t('formFieldComp.choiceCancel') + '</button>'
            +       '</div>'
            +     '</div>'
            +   '</div>'
            + '</div>';
        $('body').append(html);
        $('#ef-option-set-picker').find('[data-option-picker-close]').on('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            closeOptionSetPicker();
        });
        $('#ef-option-set-search').on('input', function () {
            optionSetPickerQuery = String($(this).val() || '');
            renderOptionSetPickerList();
        });
        $('#ef-option-set-list').on('click', '.ef-option-set-item', function () {
            chooseOptionSet(String($(this).attr('data-code') || ''));
        });
        $('#ef-option-set-list').on('click', '.ef-option-set-folder-toggle', function (event) {
            event.stopPropagation();
            var id = String($(this).attr('data-folder-id') || '');
            optionSetPickerExpanded[id] = !optionSetPickerExpanded[id];
            renderOptionSetPickerList();
        });
        // 点击目录行也可展开/折叠 / clicking the folder row toggles it too
        $('#ef-option-set-list').on('click', '.ef-option-set-folder', function (event) {
            if ($(event.target).closest('button').length) { return; }
            var id = String($(this).attr('data-folder-id') || '');
            optionSetPickerExpanded[id] = !optionSetPickerExpanded[id];
            renderOptionSetPickerList();
        });
        $('#ef-option-set-clear').on('click', function () { chooseOptionSet(''); });
    }

    var optionSetPickerExpanded = {};

    function pickerFolderPath(id) {
        var map = {};
        (optionFoldersCache || []).forEach(function (f) { map[String(f.id)] = f; });
        var parts = [];
        var cur = map[String(id || '')];
        var guard = 0;
        while (cur && guard < 50) {
            parts.unshift(cur.name);
            cur = cur.parentId ? map[String(cur.parentId)] : null;
            guard += 1;
        }
        return parts.join(' / ');
    }

    function renderOptionSetPickerList() {
        var current = String($('#form-option-set').val() || '');
        var query = optionSetPickerQuery.trim().toLowerCase();
        var folders = optionFoldersCache || [];
        var sets = optionSetsCache || [];
        var folderById = {};
        folders.forEach(function (f) { folderById[String(f.id)] = f; });

        var foldersByParent = {};
        folders.forEach(function (f) {
            var key = f.namespace + '|' + String(f.parentId || '');
            (foldersByParent[key] = foldersByParent[key] || []).push(f);
        });
        var setsByFolder = {};
        sets.forEach(function (s) {
            var key = s.namespace + '|' + String(s.folderId || '');
            (setsByFolder[key] = setsByFolder[key] || []).push(s);
        });

        var visibleFolders = null;
        var visibleSets = null;
        var visibleSetCodes = null;
        var count = sets.length;
        if (query) {
            visibleFolders = {};
            visibleSets = [];
            visibleSetCodes = {};
            var matchedFolders = {};
            var addAncestors = function (fid) {
                var cur = folderById[String(fid || '')];
                var guard = 0;
                while (cur && guard < 50) {
                    visibleFolders[String(cur.id)] = true;
                    cur = cur.parentId ? folderById[String(cur.parentId)] : null;
                    guard += 1;
                }
            };
            folders.forEach(function (f) {
                if (String(f.name || '').toLowerCase().indexOf(query) !== -1) {
                    addAncestors(f.id);
                    var walk = function (fid) {
                        visibleFolders[String(fid)] = true;
                        matchedFolders[String(fid)] = true;
                        (foldersByParent[f.namespace + '|' + String(fid)] || []).forEach(function (child) { walk(child.id); });
                    };
                    walk(f.id);
                }
            });
            sets.forEach(function (s) {
                var hay = [s.name, s.code, s.folderId ? pickerFolderPath(s.folderId) : ''].join(' ').toLowerCase();
                if (hay.indexOf(query) !== -1) {
                    visibleSets.push(s);
                    visibleSetCodes[String(s.code)] = true;
                    addAncestors(s.folderId);
                }
            });
            // 命中目录（含子目录）下的选项集也显示 / include sets inside matched folders
            sets.forEach(function (s) {
                if (s.folderId && matchedFolders[String(s.folderId)] && !visibleSetCodes[String(s.code)]) {
                    visibleSets.push(s);
                    visibleSetCodes[String(s.code)] = true;
                }
            });
            count = visibleSets.length;
        }

        var order = ['sys', 'org', 'app', 'form'];
        var html = '';
        order.forEach(function (ns) {
            var nsSets = (visibleSets || sets).filter(function (s) { return s.namespace === ns; });
            var nsFolders = foldersByParent[ns + '|'] || [];
            var hasVisibleFolder = !visibleFolders || nsFolders.some(function (f) { return visibleFolders[String(f.id)]; });
            if (!nsSets.length && !hasVisibleFolder) { return; }
            html += '<div class="ef-option-set-picker-group">'
                + '<div class="ef-option-set-group-head">' + escHtml(optionSetNsLabel(ns)) + '</div>';

            var renderSet = function (s, depth) {
                var isCurrent = String(s.code) === current;
                html += '<button type="button" class="ef-option-set-item' + (isCurrent ? ' is-current' : '') + '" data-code="' + escHtml(s.code) + '" style="padding-left:' + (10 + depth * 14) + 'px">'
                    + '<span class="ef-option-set-item-main">'
                    +   '<span class="ef-option-set-item-name">' + escHtml(s.name) + '</span>'
                    +   '<span class="ef-option-set-item-code">' + escHtml(s.code) + '</span>'
                    + '</span>'
                    + '<span class="ef-option-set-check">' + (isCurrent ? '<i class="fa-solid fa-check"></i>' : '') + '</span>'
                    + '</button>';
            };
            var renderFolder = function (f, depth) {
                if (visibleFolders && !visibleFolders[String(f.id)]) { return; }
                var children = foldersByParent[ns + '|' + String(f.id)] || [];
                var childSets = setsByFolder[ns + '|' + String(f.id)] || [];
                if (visibleSetCodes) {
                    childSets = childSets.filter(function (s) { return visibleSetCodes[String(s.code)]; });
                }
                var expanded = query ? true : !!optionSetPickerExpanded[String(f.id)];
                html += '<div class="ef-option-set-folder" style="padding-left:' + (4 + depth * 14) + 'px" data-folder-id="' + escHtml(f.id) + '">'
                    + '<button type="button" class="ef-option-set-folder-toggle" data-folder-id="' + escHtml(f.id) + '" aria-label="toggle"><i class="fa-solid ' + (expanded ? 'fa-caret-down' : 'fa-caret-right') + '"></i></button>'
                    + '<i class="fa-regular fa-folder"></i>'
                    + '<span class="ef-option-set-folder-name">' + escHtml(f.name) + '</span>'
                    + '<em>' + childSets.length + '</em>'
                    + '</div>';
                if (expanded) {
                    childSets.forEach(function (s) { renderSet(s, depth + 1); });
                    children.forEach(function (child) { renderFolder(child, depth + 1); });
                }
            };

            // 命名空间根下的选项集
            (setsByFolder[ns + '|'] || []).forEach(function (s) {
                if (visibleSetCodes && !visibleSetCodes[String(s.code)]) { return; }
                renderSet(s, 0);
            });
            nsFolders.forEach(function (f) { renderFolder(f, 0); });
            html += '</div>';
        });

        if (!html) {
            html = '<div class="ef-option-set-picker-empty">' + t('formFieldComp.optionSetEmpty') + '</div>';
        }
        var $list = $('#ef-option-set-list');
        $list.html(html);
        $('#ef-option-set-count').text(t('formFieldComp.optionSetCount', { n: count }));
        var $current = $list.find('.ef-option-set-item.is-current');
        if ($current.length) {
            var listTop = $list.offset().top;
            var listScroll = $list.scrollTop();
            var itemTop = $current.offset().top - listTop + listScroll;
            var itemBottom = itemTop + $current.outerHeight();
            if (itemTop < listScroll) { $list.scrollTop(itemTop - 4); }
            else if (itemBottom > listScroll + $list.innerHeight()) {
                $list.scrollTop(itemBottom - $list.innerHeight() + 4);
            }
        }
    }

    function openOptionSetPicker() {
        ensureOptionSetPicker();
        var open = function () {
            optionSetPickerQuery = '';
            optionSetPickerExpanded = {};
            var currentCode = String($('#form-option-set').val() || '');
            var currentSet = null;
            (optionSetsCache || []).forEach(function (s) { if (String(s.code) === currentCode) { currentSet = s; } });
            if (currentSet && currentSet.folderId) {
                var map = {};
                (optionFoldersCache || []).forEach(function (f) { map[String(f.id)] = f; });
                var cur = map[String(currentSet.folderId)];
                var guard = 0;
                while (cur && guard < 50) {
                    optionSetPickerExpanded[String(cur.id)] = true;
                    cur = cur.parentId ? map[String(cur.parentId)] : null;
                    guard += 1;
                }
            }
            var $search = $('#ef-option-set-search');
            $search.val('');
            if (typeof window.openModal === 'function') { window.openModal('ef-option-set-picker'); }
            else { $('#ef-option-set-picker').show(); }
            // 该弹窗不支持拖动，避免标题栏显示“可移动”光标 / the dialog is not draggable; do not hint otherwise
            $('#ef-option-set-picker .ef-modal-header').css('cursor', 'default');
            renderOptionSetPickerList();
            setTimeout(function () { $search.trigger('focus'); }, 0);
        };
        if (!optionSetsCache || !optionFoldersCache) {
            loadOptionSets(open, true);
            return;
        }
        open();
        // 打开后后台刷新目录/选项集，新建目录无需刷新页面即可看到
        // Refresh folders/sets in the background so newly created folders show up without a reload.
        loadOptionSets(function () {
            if ($('#ef-option-set-picker').is(':visible')) { renderOptionSetPickerList(); }
        }, true);
    }

    function closeOptionSetPicker() {
        if (typeof window.closeModal === 'function') { window.closeModal('ef-option-set-picker'); }
        else { $('#ef-option-set-picker').hide(); }
    }

    function chooseOptionSet(code) {
        if (!code) {
            // 取消绑定：把当前选项集选项保留为内联选项，避免留下“引用但未选择”的空状态
            // Unbind: keep the set's options as inline choices instead of an empty ref state.
            var cached = currentLabel ? (currentLabel.data('efRefChoices') || []) : [];
            $('#form-option-set').val('');
            updateOptionSetTrigger();
            closeOptionSetPicker();
            $('#form-option-mode').val('inline');
            applyOptionModeUi('inline');
            renderChoiceEditor(cached);
            persistChoices(cached);
            saveOptionBinding();
            return;
        }
        $('#form-option-set').val(code);
        updateOptionSetTrigger();
        closeOptionSetPicker();
        $('#form-option-set').trigger('change');
    }

    $(document).on('click', '#form-option-set-trigger', function (event) {
        event.preventDefault();
        openOptionSetPicker();
    });
    $(document).on('keydown', function (event) {
        if (event.key === 'Escape' && $('#ef-option-set-picker').is(':visible')) {
            closeOptionSetPicker();
        }
    });

    function currentOptionSet() {
        var $option = $('#form-option-set').find('option:selected');
        var code = $option.val();
        if (!code) { return null; }
        var id = $option.attr('data-set-id') || '';
        var name = $option.attr('data-set-name') || '';
        if (id) { return { id: id, code: code, name: name }; }
        var found = null;
        (optionSetsCache || []).forEach(function (s) { if (s.code === code) { found = s; } });
        return found;
    }

    $(document).on('click', '#form-option-promote', function () { openNameModal('promote'); });
    $(document).on('click', '#form-option-rename', function () { openNameModal('rename'); });
    $(document).on('click', '#form-option-name-apply', function () {
        var vid = optionViewId();
        var name = String($('#form-option-name-input').val() || '').trim();
        var labelAtSave = currentLabel;
        if (nameDialogMode === 'rename') {
            if (!nameDialogSetId) { return; }
            $.ajax({
                url: '/api/admin/option/sets/' + nameDialogSetId,
                method: 'PUT',
                contentType: 'application/json',
                data: JSON.stringify({ name: name })
            }).done(function () {
                closeNameModal();
                optionSetsCache = null;
                if (labelAtSave && currentLabel === labelAtSave) { loadOptionBinding(nameDialogFieldName); }
                if (window.alert && typeof window.alert.success === 'function') {
                    window.alert.success(t('option.msg.updated'));
                }
            }).fail(function (xhr) { notifyOptionError(xhr); });
            return;
        }
        if (!vid || !nameDialogFieldName) { return; }
        $.ajax({
            url: '/api/admin/option/views/' + vid + '/field-promote',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({
                fieldName: nameDialogFieldName,
                name: name,
                fieldLabel: currentLabel ? (currentLabel.attr('data-field-alias') || currentLabel.attr('data-field-label') || nameDialogFieldName) : nameDialogFieldName,
                fieldType: currentWidgetType(),
                choices: currentChoiceList()
            })
        }).done(function () {
            closeNameModal();
            optionSetsCache = null;
            if (labelAtSave && currentLabel === labelAtSave) { loadOptionBinding(nameDialogFieldName); }
            if (window.alert && typeof window.alert.success === 'function') {
                window.alert.success(t('option.msg.promoted'));
            }
        }).fail(function (xhr) { notifyOptionError(xhr); });
    });

    // 下拉菜单开关：多选 / 可搜索 / 可清空 / select switches
    $(document).on('click', '#form-select-multiple-wrapper', function () {
        var $w = $(this);
        setTimeout(function () {
            var on = $w.attr('aria-checked') === 'true';
            if (!currentLabel) { return; }
            currentLabel.attr('data-multiple', on ? 'true' : 'false');
            var $widget = panelWidget();
            if ($widget.length) { $widget.attr('data-multiple', on ? 'true' : 'false'); }
            // 多选切换后重绘画布预览与默认值选择器 / re-render preview + default-value control
            renderChoicePreview(currentChoiceList());
            if (typeof dvRender === 'function') {
                dvRender(currentWidgetType(), readDataAttr(currentLabel, 'default-value', ''));
            }
        }, 0);
    });
    bindOrgSwitch('#form-select-searchable-wrapper', 'searchable');
    bindOrgSwitch('#form-select-clearable-wrapper', 'clearable');
    $(document).on('click', '#form-select-tree-wrapper', function () {
        var $w = $(this);
        setTimeout(function () {
            var on = $w.attr('aria-checked') === 'true';
            if (!currentLabel) { return; }
            currentLabel.attr('data-tree-mode', on ? 'true' : 'false');
            var $widget = panelWidget();
            if ($widget.length) { $widget.attr('data-tree-mode', on ? 'true' : 'false'); }
            // 树形开关切换后刷新「默认展开」与选项编辑器 / refresh expand row and choice editor
            updateSelectTreeExpandRow();
            renderChoiceEditor(currentChoiceList());
            refreshDefaultChoices();
        }, 0);
    });
    $(document).on('click', '#form-select-tree-expand-wrapper', function () {
        var $w = $(this);
        setTimeout(function () {
            var on = $w.attr('aria-checked') === 'true';
            if (currentLabel) { currentLabel.attr('data-tree-expand', on ? 'true' : 'false'); }
            var $widget = panelWidget();
            if ($widget.length) { $widget.attr('data-tree-expand', on ? 'true' : 'false'); }
            refreshDefaultChoices();
        }, 0);
    });

    // 通用配置变更 / common config change handlers
    $(document).on('input', '#form-description', function () {
        if (currentLabel) { currentLabel.attr('data-description', $(this).val()); }
    });
    // 默认值不再用固定文本框：由 dvRender() 按控件类型渲染对应选择器并自行写入 data-default-value。
    // The default value is no longer a fixed text input; dvRender() renders a type-aware control.
    $(document).on('click', '#form-hide-label-wrapper', function () {
        var $w = $(this);
        setTimeout(function () {
            var on = $w.attr('aria-checked') === 'true';
            if (currentLabel) { currentLabel.attr('data-hide-label', on ? 'true' : 'false'); }
        }, 0);
    });
    $(document).on('click', '#form-readonly-wrapper', function () {
        var $w = $(this);
        setTimeout(function () {
            var on = $w.attr('aria-checked') === 'true';
            if (currentLabel) {
                currentLabel.attr('data-readonly', on ? 'true' : 'false');
                currentLabel.closest('.editor-field-row').toggleClass('is-readonly', on);
            }
        }, 0);
    });
    // 颜色控件：允许清空 / 显示色值 / color allow-clear & show-value
    $(document).on('click', '#form-color-allow-clear-wrapper', function () {
        var $sw = $(this);
        setTimeout(function () {
            if (!currentLabel) { return; }
            var on = $sw.attr('aria-checked') === 'true';
            setFieldDataAttr('data-color-allow-clear', on ? 'true' : 'false');
            var $field = panelWidget().find('.ef-color-field').first();
            if ($field.length) { $field.toggleClass('ef-color-no-clear', !on); }
        }, 0);
    });
    $(document).on('click', '#form-color-show-value-wrapper', function () {
        var $sw = $(this);
        setTimeout(function () {
            if (!currentLabel) { return; }
            var on = $sw.attr('aria-checked') === 'true';
            setFieldDataAttr('data-color-show-value', on ? 'true' : 'false');
            var $field = panelWidget().find('.ef-color-field').first();
            if ($field.length) { $field.toggleClass('ef-color-no-value', !on); }
        }, 0);
    });

    $(document).on('click', '#form-in-condition-wrapper', function () {
        var $w = $(this);
        setTimeout(function () {
            var on = $w.attr('aria-checked') === 'true';
            if (currentLabel) { currentLabel.attr('data-in-condition', on ? 'true' : 'false'); }
        }, 0);
    });

    // 组织类控件配置变更 / organization control config change handlers
    function bindOrgSwitch(selector, dataKey) {
        $(document).on('click', selector, function () {
            var $w = $(this);
            setTimeout(function () {
                var on = $w.attr('aria-checked') === 'true';
                if (currentLabel) { currentLabel.attr('data-' + dataKey, on ? 'true' : 'false'); }
            }, 0);
        });
    }
    bindOrgSwitch('#form-default-current-wrapper', 'default-current');
    // 显示信息：勾选的人员对象属性，逗号分隔写入 data-display-fields / display fields, comma-separated
    $(document).on('change', '#form-display-fields .ef-df-check', function () {
        if (!currentLabel) { return; }
        var keys = $('#form-display-fields .ef-df-check:checked').map(function () { return this.value; }).get();
        currentLabel.attr('data-display-fields', keys.join(','));
        updateFieldPickerToggle($('#form-display-fields'));
    });

    // 展开/收起字段选择器 / expand or collapse the field pickers
    $(document).on('click', '.ef-field-picker-toggle', function () {
        var $btn = $(this);
        var $list = $($btn.attr('data-target'));
        if (!$list.length) { return; }
        if ($list.css('display') !== 'none') { $list.hide(); }
        else { $list.css('display', 'flex'); }
        updateFieldPickerToggle($list);
    });
    // 超链接：开启/关闭 + 抽屉展示的属性 / entity link switch + drawer attribute list
    $(document).on('click', '#form-entity-link-wrapper', function () {
        var $sw = $(this);
        setTimeout(function () {
            if (!currentLabel) { return; }
            var on = $sw.attr('aria-checked') === 'true';
            currentLabel.attr('data-entity-link', on ? 'true' : 'false');
            $('[data-property="org-entity-link-fields"]').toggle(on);
            if (typeof window.efRefreshEntityLink === 'function') { window.efRefreshEntityLink(currentLabel); }
        }, 0);
    });
    $(document).on('change', '#form-entity-link-fields .ef-elf-check', function () {
        if (!currentLabel) { return; }
        var keys = $('#form-entity-link-fields .ef-elf-check:checked').map(function () { return this.value; }).get();
        if (keys.length) { currentLabel.attr('data-entity-link-fields', keys.join(',')); }
        else { currentLabel.removeAttr('data-entity-link-fields'); }
        updateFieldPickerToggle($('#form-entity-link-fields'));
        if (typeof window.efRefreshEntityLink === 'function') { window.efRefreshEntityLink(currentLabel); }
    });
    // #form-multiple-wrapper 由专用处理器维护（同时更新控件 mode）/ handled by a dedicated handler


    // 明细表集合：子字段编辑事件 / collection entry field editor events
    $(document).on('click', '#form-entry-field-add', function () {
        $('#form-entry-fields').append(entryFieldRow({ type: 'string' }));
        syncEntryFields();
    });
    $(document).on('click', '.ef-entry-remove', function () {
        $(this).closest('.ef-entry-field-row').remove();
        syncEntryFields();
    });
    $(document).on('input change', '#form-entry-fields .ef-entry-label, #form-entry-fields .ef-entry-name, #form-entry-fields .ef-entry-type', function () {
        syncEntryFields();
    });
    $(document).on('click', '#form-collection-allow-add-wrapper', function () {
        var $w = $(this);
        setTimeout(function () {
            if (currentLabel) { currentLabel.attr('data-collection-allow-add', $w.attr('aria-checked') === 'true' ? 'true' : 'false'); }
        }, 0);
    });
    $(document).on('click', '#form-collection-allow-delete-wrapper', function () {
        var $w = $(this);
        setTimeout(function () {
            if (currentLabel) { currentLabel.attr('data-collection-allow-delete', $w.attr('aria-checked') === 'true' ? 'true' : 'false'); }
        }, 0);
    });

    // 数值配置变更 / numeric config change handlers
    $(document).on('input', '#form-scale', function () {
        if (!currentLabel) return;
        var v = $(this).val();
        currentLabel.attr('data-scale', v);
        var $w = panelWidget(); if ($w.length) { $w.attr('data-scale', v); }
    });
    $(document).on('input', '#form-min', function () {
        if (!currentLabel) return;
        var v = $(this).val();
        var $w = widgetOf(currentLabel);
        if (v === '' || v === null) {
            currentLabel.removeAttr('data-min');
            if ($w.length) { $w.removeAttr('data-min').find('input:not([type="hidden"]), textarea').removeAttr('min'); }
            return;
        }
        currentLabel.attr('data-min', v);
        if ($w.length) {
            $w.attr('data-min', v).find('input:not([type="hidden"]), textarea').attr('min', v);
        }
    });
    $(document).on('input', '#form-max', function () {
        if (!currentLabel) return;
        var v = $(this).val();
        var $w = widgetOf(currentLabel);
        if (v === '' || v === null) {
            currentLabel.removeAttr('data-max');
            if ($w.length) { $w.removeAttr('data-max').find('input:not([type="hidden"]), textarea').removeAttr('max'); }
            return;
        }
        currentLabel.attr('data-max', v);
        if ($w.length) {
            $w.attr('data-max', v).find('input:not([type="hidden"]), textarea').attr('max', v);
        }
    });
    $(document).on('input', '#form-currency', function () { if (currentLabel) { currentLabel.attr('data-currency', $(this).val()); } });
    // 「显示为」：数字 ↔ 金额。金额沿用 money 类型（币种符号 + 大写金额），仅切换画布控件类型
    // "Display as": number ↔ amount. Amount keeps fieldType=money (currency symbol + uppercase).
    $(document).on('change', '#form-number-mode', function () {
        if (!currentLabel) { return; }
        var next = $(this).val() === 'money' ? 'money' : 'number';
        var $widget = panelWidget();
        if (!$widget.length) { return; }
        if (($widget.attr('data-field-type') || '') === next) { return; }

        $widget.attr('data-field-type', next);
        if (next === 'money') {
            if (!currentLabel.attr('data-currency')) {
                currentLabel.attr('data-currency', 'CNY');
                $widget.attr('data-currency', 'CNY');
            }
            if (!currentLabel.attr('data-scale')) {
                currentLabel.attr('data-scale', '2');
                $widget.attr('data-scale', '2');
            }
        }

        // 重绘画布预览，并回填占位 / re-render the canvas preview and restore the placeholder
        if (window.efFormWidgetHtml) {
            $widget.empty().append(window.efFormWidgetHtml(next));
        }
        var ph = readDataAttr(currentLabel, 'placeholder', '');
        if (ph) { $widget.find('input:not([type="hidden"]), textarea').attr('placeholder', ph); }

        show($widget);
        // 重绘会丢掉底色内联样式，按 data-* 重新上色 / re-apply backgrounds after re-rendering
        if (window.FormFieldComponentProperties && window.FormFieldComponentProperties.applyWidgetBackgrounds) {
            window.FormFieldComponentProperties.applyWidgetBackgrounds();
        }
    });
    $(document).on('change', '#form-duration-from', function () {
        if (!currentLabel) return;
        var v = $(this).val();
        currentLabel.attr('data-from-field', v);
        var $w = panelWidget(); if ($w.length) { $w.attr('data-from-field', v); }
        syncDurationRangePair('from', v);
    });
    $(document).on('change', '#form-duration-to', function () {
        if (!currentLabel) return;
        var v = $(this).val();
        currentLabel.attr('data-to-field', v);
        var $w = panelWidget(); if ($w.length) { $w.attr('data-to-field', v); }
        syncDurationRangePair('to', v);
    });
    $(document).on('change', '#form-duration-unit', function () {
        if (!currentLabel) return;
        var v = $(this).val();
        currentLabel.attr('data-unit', v);
        var $w = panelWidget(); if ($w.length) { $w.attr('data-unit', v); }
    });
    bindOrgSwitch('#form-grouping-wrapper', 'grouping');
    bindOrgSwitch('#form-uppercase-wrapper', 'show-uppercase');
    // 显示大写切换后立刻重算，画布马上出现/移除大写行 / refresh the uppercase line right away
    $(document).on('click', '#form-uppercase-wrapper', function () {
        setTimeout(function () {
            if (window.efRecalcFormulas) { window.efRecalcFormulas(document); }
        }, 0);
    });
    bindOrgSwitch('#form-duration-editable-wrapper', 'duration-editable');
    // 持续时间可编辑开关也同步到画布控件 / sync the editable switch to the canvas widget
    $(document).on('click', '#form-duration-editable-wrapper', function () {
        var self = this;
        setTimeout(function () {
            if (!currentLabel) return;
            var on = $(self).attr('aria-checked') === 'true';
            var $w = panelWidget();
            if ($w.length) { $w.attr('data-duration-editable', on ? 'true' : 'false'); }
        }, 0);
    });

    // 显示条件：打开右侧抽屉编辑 / show-condition: open the right drawer
    $(document).on('click', '#form-condition-edit', function () {
        openConditionEditor();
    });

    // 文本：内容 / 多行 / 字号 / 颜色 / 对齐 / 超链接
    // text block: content / multiline / font size / color / alignment / hyperlink
    $(document).on('input', '#form-desc-text', function () {
        if (!currentLabel) return;
        var value = $(this).val();
        var $widget = panelWidget();
        var $el = descTextEl($widget);
        if ($el.length) { $el.text(value); }
        if ($widget.length) { $widget.attr('data-desc-text', value); }
        syncTextToLabel($widget);
    });
    $(document).on('click', '#form-desc-multiline-wrapper', function () {
        var self = this;
        setTimeout(function () {
            if (!currentLabel) return;
            var on = $(self).attr('aria-checked') === 'true';
            applyMultiline(panelWidget(), on);
            $('[data-property="desc-rows"]').toggle(on);
        }, 0);
    });
    $(document).on('input change', '#form-desc-rows', function () {
        if (!currentLabel) return;
        var rows = parseInt($(this).val(), 10);
        if (isNaN(rows) || rows < 1) { return; }
        applyTextRows(panelWidget(), rows);
    });
    $(document).on('input change', '#form-desc-font-size', function () {
        if (!currentLabel) return;
        var size = parseInt($(this).val(), 10);
        if (isNaN(size) || size <= 0) { return; }
        applyDescriptionStyle('font-size', size);
    });
    $(document).on('click', '#form-desc-align-group button', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!currentLabel) return;
        var value = $(this).attr('data-value');
        updateAlignGroup(value);
        applyDescriptionStyle('text-align', value);
    });
    $(document).on('input change', '#form-desc-link', function () {
        if (!currentLabel) return;
        var $widget = panelWidget();
        var value = $(this).val();
        applyTextLink($widget, value, currentLinkTarget($widget));
        $('[data-property="desc-link-target"]').toggle(String(value || '').trim() !== '');
    });
    $(document).on('click', '#form-desc-link-target-group button', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!currentLabel) return;
        var $widget = panelWidget();
        var mode = $(this).attr('data-value');
        updateLinkTargetGroup(mode);
        applyTextLink($widget, $widget.attr('data-link-url') || '', mode);
    });

    // 文字图形：类型 / 文字 / 颜色 / 尺寸 / 自定义 SVG / AI
    // text graphic: kind, text, colors, size, custom SVG and AI
    $(document).on('click', '#form-graphic-library .ef-graphic-tile', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!currentLabel) return;
        applyGraphicPreset(panelWidget(), $(this).attr('data-preset'));
    });
    $(document).on('input', '#form-graphic-text', function () {
        if (!currentLabel) return;
        applyGraphicText(panelWidget(), $(this).val());
    });
    $(document).on('click', '#form-graphic-size-group button', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!currentLabel) return;
        applyGraphicSize(panelWidget(), $(this).attr('data-value'));
    });
    // 文字图形：输入宽度 / set width directly
    $(document).on('change', '#form-graphic-width', function () {
        if (!currentLabel) return;
        var width = parseFloat($(this).val());
        if (!isFinite(width) || width <= 0) { return; }
        var $widget = panelWidget();
        if (window.efSetGraphicWidth) {
            window.efSetGraphicWidth($widget, width);
        } else {
            var $g = graphicEl($widget);
            if ($g.length) { $g.css('width', Math.round(width) + 'px'); }
        }
        syncGraphicWidthUi($widget);
    });
    // 鼠标缩放后同步宽度输入与尺寸高亮 / sync the panel after a mouse resize
    $(document).on('graphicResized', function (e, $widget) {
        var $current = panelWidget();
        if (!$current.length || !$widget || $widget[0] !== $current[0]) { return; }
        syncGraphicWidthUi($current);
    });
    // 文字图形：自由定位与动态内容 / free positioning and dynamic content
    $(document).on('click', '#form-graphic-position-group button', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!currentLabel) return;
        var $widget = panelWidget();
        if (!$widget.length) return;
        var free = $(this).attr('data-value') === 'free';
        if (window.efGraphicSetFree) {
            window.efGraphicSetFree($widget, free);
        } else {
            $widget.attr('data-graphic-position', free ? 'free' : 'flow');
        }
        $('#form-graphic-position-group button').removeClass('is-active');
        $(this).addClass('is-active');
        $('[data-property="graphic-xy"]').toggle(free);
        var position = window.efGraphicPosition ? window.efGraphicPosition(panelWidget()) : { x: 0, y: 0 };
        $('#form-graphic-x').val(Math.round(position.x || 0));
        $('#form-graphic-y').val(Math.round(position.y || 0));
        applyGraphicBindingPreview(panelWidget());
    });
    $(document).on('change', '#form-graphic-x, #form-graphic-y', function () {
        if (!currentLabel) return;
        var $widget = panelWidget();
        if (!$widget.length) return;
        var x = parseFloat($('#form-graphic-x').val());
        var y = parseFloat($('#form-graphic-y').val());
        if (!isFinite(x)) { x = 0; }
        if (!isFinite(y)) { y = 0; }
        if (window.efGraphicSetFree) {
            window.efGraphicSetFree($widget, true, { x: x, y: y });
        }
    });
    $(document).on('change', '#form-graphic-bind', function () {
        if (!currentLabel) return;
        var $widget = panelWidget();
        var $g = graphicEl($widget);
        if (!$g.length) return;
        var mode = $(this).val() || 'static';
        $g.attr('data-graphic-bind', mode);
        $('[data-property="graphic-bind-status"]').toggle(mode === 'status');
        $('[data-property="graphic-bind-field"]').toggle(mode === 'field');
        $('[data-property="graphic-bind-conditions"]').toggle(mode === 'conditions');

        if (mode === 'status' && !$g.attr('data-graphic-preview-status')) {
            $g.attr('data-graphic-preview-status', 'running');
        }
        if (mode === 'field') {
            if (!$g.attr('data-graphic-bind-template')) {
                $g.attr('data-graphic-bind-template', '{value}');
            }
            var chosen = fillGraphicFieldSelect($g.attr('data-graphic-bind-field') || '');
            if (chosen) { $g.attr('data-graphic-bind-field', chosen); }
            $('#form-graphic-bind-template').val($g.attr('data-graphic-bind-template'));
        }
        if (mode === 'conditions' && !graphicBranches($g).length) {
            saveGraphicBranches($g, [{ match: null, text: graphicText($g) }]);
        }
        renderGraphicBindControls($g);
        renderGraphicBranches($g);
        applyGraphicBindingPreview($widget);
    });
    $(document).on('change', '#form-graphic-status-preview', function () {
        if (!currentLabel) return;
        var $widget = panelWidget();
        var $g = graphicEl($widget);
        if (!$g.length) return;
        $g.attr('data-graphic-preview-status', $(this).val());
        applyGraphicBindingPreview($widget);
    });
    $(document).on('change', '#form-graphic-bind-field', function () {
        if (!currentLabel) return;
        var $widget = panelWidget();
        var $g = graphicEl($widget);
        if (!$g.length) return;
        $g.attr('data-graphic-bind-field', $(this).val() || '');
        applyGraphicBindingPreview($widget);
    });
    $(document).on('input change', '#form-graphic-bind-template', function () {
        if (!currentLabel) return;
        var $widget = panelWidget();
        var $g = graphicEl($widget);
        if (!$g.length) return;
        var value = $(this).val();
        $g.attr('data-graphic-bind-template', value || '{value}');
        applyGraphicBindingPreview($widget);
    });
    $(document).on('click', '#form-graphic-add-branch', function (e) {
        e.preventDefault();
        if (!currentLabel) return;
        var $widget = panelWidget();
        var $g = graphicEl($widget);
        if (!$g.length) return;
        var branches = graphicBranches($g);
        branches.push({ match: null, text: '' });
        saveGraphicBranches($g, branches);
        renderGraphicBranches($g);
        applyGraphicBindingPreview($widget);
    });
    $(document).on('input', '.ef-graphic-branch-text', function () {
        if (!currentLabel) return;
        var $widget = panelWidget();
        var $g = graphicEl($widget);
        var index = $(this).closest('.ef-graphic-branch').data('index');
        var branches = graphicBranches($g);
        if (!branches[index]) return;
        branches[index].text = $(this).val();
        saveGraphicBranches($g, branches);
        applyGraphicBindingPreview($widget);
    });
    $(document).on('click', '.ef-graphic-branch-cond', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!currentLabel) return;
        openGraphicBranchEditor($(this).closest('.ef-graphic-branch').data('index'));
    });
    $(document).on('click', '.ef-graphic-branch-del', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!currentLabel) return;
        var $widget = panelWidget();
        var $g = graphicEl($widget);
        var index = $(this).closest('.ef-graphic-branch').data('index');
        var branches = graphicBranches($g);
        branches.splice(index, 1);
        saveGraphicBranches($g, branches);
        renderGraphicBranches($g);
        applyGraphicBindingPreview($widget);
    });

    $(document).on('click', '#form-graphic-svg-apply', function (e) {
        e.preventDefault();
        if (!currentLabel) return;
        var ok = applyGraphicSvg(panelWidget(), $('#form-graphic-svg').val());
        var $status = $('#form-graphic-ai-status');
        if (!ok) {
            $status.addClass('is-error').text(t('formGraphic.svgInvalid'));
        } else {
            $status.removeClass('is-error').text(t('formGraphic.svgApplied'));
        }
    });
    $(document).on('click', '#form-graphic-ai-generate', function (e) {
        e.preventDefault();
        if (!currentLabel) return;

        var prompt = $.trim($('#form-graphic-ai-prompt').val() || '');
        var $status = $('#form-graphic-ai-status');
        if (!prompt) {
            $status.addClass('is-error').text(t('formGraphic.aiPromptRequired'));
            return;
        }

        var $widget = panelWidget();
        var $g = ensureGraphicEl($widget);
        var $btn = $(this);
        var original = $btn.html();
        $btn.prop('disabled', true).html('<i class="fa-solid fa-spinner fa-spin" style="margin-right:4px;"></i>' + t('formGraphic.aiRunning'));
        $status.removeClass('is-error').text(t('formGraphic.aiRunning'));

        $.ajax({
            url: '/api/admin/platform/view/graphic/ai',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({
                prompt: prompt,
                kind: $g.length ? graphicPreset($g) : 'custom',
                text: $g.length ? graphicText($g) : '',
                svg: $g.length ? graphicSvgSource($g) : ''
            })
        }).done(function (resp) {
            var svg = resp && resp.data && resp.data.svg;
            if (!svg) {
                $status.addClass('is-error').text(t('formGraphic.aiInvalid'));
                return;
            }
            if (applyGraphicSvg($widget, svg)) {
                $status.removeClass('is-error').text(t('formGraphic.aiApplied'));
                refineGraphic($widget, $widget.data('ef-graphic-svg') || svg, prompt, $status);
            } else {
                $status.addClass('is-error').text(t('formGraphic.aiInvalid'));
            }
        }).fail(function (xhr) {
            $status.addClass('is-error').text(window.apiMsg ? window.apiMsg(xhr) : t('formGraphic.aiFailed'));
        }).always(function () {
            $btn.prop('disabled', false).html(original);
        });
    });

    // 标题卡片配置变更 / section config change handlers    // 标题卡片配置变更 / section config change handlers
    $(document).on('input', '#form-section-title', function () {
        if (currentLabel) {
            currentLabel.attr('data-section-title', $(this).val());
            currentLabel.find('label').text($(this).val());
        }
    });
    $(document).on('change', '#form-section-align', function () {
        if (currentLabel) { currentLabel.attr('data-section-align', $(this).val()); }
    });
    bindOrgSwitch('#form-section-divider-wrapper', 'section-divider');
    bindOrgSwitch('#form-section-expanded-wrapper', 'section-expanded');
    // ===== 计算公式编辑器 / formula editor =====
    // 可参与公式计算的字段类型 / field types that can be referenced in a formula
    var FORMULA_FIELD_TYPES = ['number', 'money', 'integer', 'percent', 'duration', 'formula', 'relationSummary', 'autoNumber'];

    /** 可引用的数字字段 / numeric fields available to the current formula */
    function formulaReferenceFields() {
        var list = [];
        var seen = {};
        var selfName = currentLabel ? String(currentLabel.attr('data-field-name') || '') : '';
        $('#canvas .ef-form-widget[data-field-name]').each(function () {
            var $w = $(this);
            var name = String($w.attr('data-field-name') || '');
            var type = String($w.attr('data-field-type') || '');
            if (!name || seen[name] || name === selfName) { return; }
            if (FORMULA_FIELD_TYPES.indexOf(type) === -1) { return; }
            seen[name] = true;
            var alias = String($w.attr('data-field-alias') || $w.find('label').first().text().trim() || name);
            list.push({ name: name, label: alias, type: type });
        });

        // 明细表列：f_items.amount（SUM/AVG/MIN/MAX/COUNT）/ collection columns
        $('#canvas .ef-form-widget[data-field-type="collection"][data-field-name]').each(function () {
            var $c = $(this);
            var collectionName = String($c.attr('data-field-name') || '');
            if (!collectionName) { return; }
            var collectionAlias = String($c.attr('data-field-alias') || $c.find('label').first().text().trim() || collectionName);
            // 行式布局把子字段配置放在标签节点上 / row layouts keep entry fields on the label node
            var entriesRaw = $c.attr('data-entry-fields');
            if (!entriesRaw) {
                var $collectionRow = $c.closest('.editor-field-row');
                var $collectionLabel = $collectionRow.length ? $collectionRow.find('.ef-form-label[data-entry-fields]').first() : $();
                if ($collectionLabel.length) { entriesRaw = $collectionLabel.attr('data-entry-fields'); }
            }
            var entries = [];
            try { entries = JSON.parse(entriesRaw || '[]'); } catch (e) { entries = []; }
            (entries || []).forEach(function (entry) {
                var entryName = String(entry && entry.name || '');
                var entryType = String(entry && entry.type || 'string');
                if (!entryName) { return; }
                if (['number', 'money', 'integer', 'percent'].indexOf(entryType) === -1) { return; }
                var fullName = collectionName + '.' + entryName;
                if (seen[fullName]) { return; }
                seen[fullName] = true;
                list.push({
                    name: fullName,
                    label: collectionAlias + ' · ' + String(entry.label || entryName),
                    type: 'collectionColumn'
                });
            });
        });
        return list;
    }

    /** 校验表达式：返回 {ok, message}，面板与弹窗共用 / validate; shared by panel and dialog */
    function validateFormulaExpression(expr) {
        var value = String(expr == null ? '' : expr).trim();
        if (value === '') { return { ok: true, message: '', empty: true }; }
        var res = window.efFormulaCheck ? window.efFormulaCheck(value) : { ok: true };
        if (!res.ok) {
            return {
                ok: false,
                code: res.code,
                message: t('formFieldComp.formulaInvalid', { error: formulaErrorText(res) })
            };
        }
        var selfName = currentLabel ? String(currentLabel.attr('data-field-name') || '') : '';
        if (selfName && res.fields && res.fields.indexOf(selfName) !== -1) {
            return { ok: false, code: 'self', message: t('formFieldComp.formulaSelfRef') };
        }
        return { ok: true, message: '' };
    }

    /** 打开计算器弹窗 / open the calculator dialog */
    function openFormulaEditor() {
        if (!currentLabel) { return; }
        if (!window.EfFormulaEditor) {
            if (window.console) { window.console.warn('EfFormulaEditor is not loaded'); }
            return;
        }
        // 行式布局把表达式放在标签节点，表格内控件放在控件自身 / label node vs in-cell widget
        var $fw = widgetOf(currentLabel);
        var expr = ($fw.length && $fw.attr('data-formula-expr') !== undefined)
            ? $fw.attr('data-formula-expr')
            : readDataAttr(currentLabel, 'formula-expr', '');
        window.EfFormulaEditor.open({
            expression: expr || '',
            fields: formulaReferenceFields(),
            validate: validateFormulaExpression,
            onApply: function (value) {
                // 写回隐藏字段并触发 input，沿用 applyFormulaExpression 的保存路径
                // Write through the hidden field so the existing input handler persists it.
                $('#form-formula').val(value).trigger('input');
            }
        });
    }

    /** 把表达式写回控件（标签节点与画布控件同时写）/ write the expression to the field and widget */
    function applyFormulaExpression(expr) {
        if (!currentLabel) { return; }
        var value = String(expr == null ? '' : expr);
        currentLabel.attr('data-formula-expr', value);
        var $w = widgetOf(currentLabel);
        if ($w.length && $w[0] !== currentLabel[0]) { $w.attr('data-formula-expr', value); }
        // 清空公式时同时清掉画布上的旧结果 / clear the stale canvas result when the expression is removed
        if (value.trim() === '' && $w.length) {
            $w.find('input:not([type="hidden"])').first().val('');
        }
        if (window.efRecalcFormulas) { window.efRecalcFormulas(document); }
    }

    /** 把解析错误码翻译成面板文案 / localize a parser error for the panel */
    function formulaErrorText(res) {
        var token = (res && res.token) ? res.token : '';
        switch (res && res.code) {
            case 'incomplete': return t('formFieldComp.formulaErrIncomplete');
            case 'paren': return t('formFieldComp.formulaErrParen');
            case 'char': return t('formFieldComp.formulaErrChar', { token: token });
            case 'function': return t('formFieldComp.formulaErrFunction', { token: token });
            default: return t('formFieldComp.formulaErrUnexpected');
        }
    }

    /** 面板摘要：表达式 + 校验状态 + 画布预览 / panel summary: expression, validity and preview */
    function updateFormulaStatus() {
        var $summary = $('#form-formula-summary');
        var $status = $('#form-formula-status');
        if (!$summary.length && !$status.length) { return; }
        var expr = String($('#form-formula').val() || '').trim();
        $summary.text(expr || t('formFieldComp.formulaNotSet'))
            .toggleClass('is-empty', !expr)
            .attr('title', expr || '');
        $status.removeClass('is-error is-ok').text('').removeAttr('title');
        if (expr === '') { return; }

        var res = validateFormulaExpression(expr);
        if (res.ok === false) {
            $status.addClass('is-error').text(res.message).attr('title', res.message);
            return;
        }
        var preview = '';
        var $w = panelWidget();
        if (!$w.length) { $w = widgetOf(currentLabel); }
        var $input = $w.find('input:not([type="hidden"])').first();
        if ($input.length && String($input.val() || '') !== '') { preview = ' = ' + $input.val(); }
        var text = t('formFieldComp.formulaValid') + preview;
        $status.addClass('is-ok').text(text).attr('title', text);
    }

    $(document).on('click', '#form-formula-open', function (e) {
        e.preventDefault();
        openFormulaEditor();
    });

    $(document).on('input', '#form-formula', function () {
        if (!currentLabel) { return; }
        applyFormulaExpression($(this).val());
        updateFormulaStatus();
    });
    // ===== 进度条：属性面板 / progress property panel =====
    function collectProgressSourceFields() {
        // 只有可能产生数字的字段才适合做进度来源 / only numeric-capable fields make sense
        var numericTypes = [
            'percent', 'number', 'integer', 'money', 'formula',
            'duration', 'relationSummary', 'string', 'text', 'switch', 'boolean'
        ];
        return collectConditionFields().filter(function (f) {
            return f.type !== 'progress' && numericTypes.indexOf(f.type) !== -1;
        });
    }

    function fieldWidgetOf($label) {
        if (!$label || !$label.length) { return $(); }
        if ($label.hasClass('ef-form-widget')) { return $label; }
        var $w = $label.closest('.editor-field-row').find('.ef-form-widget').first();
        if (!$w.length) { $w = $label.parent().find('.ef-form-widget').first(); }
        return $w;
    }

    function readProgressAttr(attr, def) {
        if (!currentLabel) { return def; }
        var $w = fieldWidgetOf(currentLabel);
        var v = $w.length ? $w.attr('data-progress-' + attr) : undefined;
        if (v === undefined) { v = currentLabel.attr('data-progress-' + attr); }
        return (v === undefined || v === '') ? def : v;
    }

    function populateProgressFieldSelect(selector, selected) {
        var $sel = $(selector);
        if (!$sel.length) { return; }
        var html = '<option value="">' + dvEsc(t('formFieldComp.progressSelectField')) + '</option>';
        collectProgressSourceFields().forEach(function (f) {
            html += '<option value="' + dvEsc(f.name) + '">' + dvEsc(f.label) + '</option>';
        });
        $sel.html(html).val(selected || '');
        if (selected && $sel.val() !== selected) {
            $sel.append('<option value="' + dvEsc(selected) + '">' + dvEsc(selected) + '</option>').val(selected);
        }
    }

    function syncProgressFields() {
        var source = $('#form-progress-source').val() || 'fixed';
        var scale = $('#form-progress-scale').val() || 'ratio';
        $('[data-property="progress-value"]').toggle(source === 'fixed');
        $('[data-property="progress-field"]').toggle(source === 'field');
        $('[data-property="progress-current"], [data-property="progress-total"]').toggle(source === 'ratio');
        // 比值模式与刻度无关 / the scale is irrelevant for a ratio of two fields
        $('[data-property="progress-scale"]').toggle(source !== 'ratio');
        $('#form-progress-value').attr({
            min: 0,
            max: scale === 'ratio' ? 1 : 100,
            step: scale === 'ratio' ? 0.01 : 1
        });
    }

    function updateProgressValueHint() {
        var source = $('#form-progress-source').val() || 'fixed';
        var scale = $('#form-progress-scale').val() || 'ratio';
        var value = parseFloat($('#form-progress-value').val());
        var $hint = $('#form-progress-value-hint');
        if (source !== 'fixed' || isNaN(value)) { $hint.text(''); return; }
        var pct = scale === 'ratio' ? value * 100 : value;
        $hint.text(value + ' \u2192 ' + pct.toFixed(2).replace(/\.?0+$/, '') + '%');
    }

    function progressPanelPercent() {
        var source = $('#form-progress-source').val() || 'fixed';
        if (source !== 'fixed') { return 60; }
        var value = parseFloat($('#form-progress-value').val());
        if (isNaN(value)) { return null; }
        var scale = $('#form-progress-scale').val() || 'ratio';
        return scale === 'ratio' ? value * 100 : value;
    }

    function paintProgressPreview() {
        if (!currentLabel || !window.efPaintProgress) { return; }
        var $w = fieldWidgetOf(currentLabel);
        if ($w.length) { window.efPaintProgress($w, progressPanelPercent()); }
    }

    function writeProgressAttr(attr, value) {
        if (!currentLabel) { return; }
        var targets = [currentLabel];
        var $w = fieldWidgetOf(currentLabel);
        if ($w.length && $w[0] !== currentLabel[0]) { targets.push($w); }
        targets.forEach(function ($target) {
            if (value === undefined || value === null || value === '') {
                $target.removeAttr('data-progress-' + attr);
            } else {
                $target.attr('data-progress-' + attr, String(value));
            }
        });
        paintProgressPreview();
    }

    // 进度条属性变更 / progress config change handlers
    $(document).on('change', '#form-progress-source', function () {
        writeProgressAttr('source', $(this).val());
        syncProgressFields();
        updateProgressValueHint();
        paintProgressPreview();
    });
    $(document).on('input', '#form-progress-value', function () {
        writeProgressAttr('value', $(this).val());
        updateProgressValueHint();
    });
    $(document).on('change', '#form-progress-field', function () {
        writeProgressAttr('field', $(this).val());
    });
    $(document).on('change', '#form-progress-current', function () {
        writeProgressAttr('current', $(this).val());
    });
    $(document).on('change', '#form-progress-total', function () {
        writeProgressAttr('total', $(this).val());
    });
    $(document).on('change', '#form-progress-scale', function () {
        var prev = $(this).data('prev-scale') || 'ratio';
        var next = $(this).val() || 'ratio';
        if (prev !== next) {
            var current = parseFloat($('#form-progress-value').val());
            if (!isNaN(current) && ($('#form-progress-source').val() || 'fixed') === 'fixed') {
                var converted = next === 'ratio' ? current / 100 : current * 100;
                $('#form-progress-value').val(String(Number(converted.toFixed(4))));
                writeProgressAttr('value', $('#form-progress-value').val());
            }
        }
        $(this).data('prev-scale', next);
        writeProgressAttr('scale', next);
        syncProgressFields();
        updateProgressValueHint();
    });
    $(document).on('change', '#form-progress-show-text', function () {
        writeProgressAttr('show-text', $(this).val());
    });
    $(document).on('change', '#form-progress-decimals', function () {
        writeProgressAttr('decimals', $(this).val());
    });
    $(document).on('input', '#form-progress-height', function () {
        writeProgressAttr('height', $(this).val());
    });
    $(document).on('input', '#form-progress-empty-text', function () {
        writeProgressAttr('empty-text', $(this).val());
    });
    $(document).on('click', '#form-progress-rounded-wrapper', function () {
        var $w = $(this);
        setTimeout(function () {
            if (!currentLabel) { return; }
            writeProgressAttr('rounded', $w.attr('aria-checked') === 'true' ? 'true' : 'false');
        }, 0);
    });

    $(document).on('input', '#form-link-url', function () {
        if (currentLabel) { currentLabel.attr('data-link-url', $(this).val()); }
    });
    $(document).on('input', '#form-entity-class', function () {
        if (currentLabel) { currentLabel.attr('data-entity-class', $(this).val()); }
    });
    $(document).on('change', '#form-relation-source', function () {
        if (!currentLabel) { return; }
        var source = $(this).val() || '';
        setFieldDataAttr('data-relation-source', source);
        var column = fillRelationColumns(source, '');
        if (column) { setFieldDataAttr('data-relation-column', column); }
    });
    $(document).on('change', '#form-relation-column', function () {
        if (currentLabel) { setFieldDataAttr('data-relation-column', $(this).val() || ''); }
    });
    $(document).on('change', '#form-relation-agg', function () {
        if (currentLabel) { setFieldDataAttr('data-relation-agg', $(this).val() || 'sum'); }
    });
    $(document).on('input change', '#form-relation-scale', function () {
        if (!currentLabel) { return; }
        var scale = parseInt($(this).val(), 10);
        if (isNaN(scale) || scale < 0) { scale = 0; }
        if (scale > 10) { scale = 10; }
        setFieldDataAttr('data-scale', String(scale));
    });
    // ===== 电话校验：预设、试算与候选规则 / phone presets, live test and candidates =====
    var PHONE_PATTERNS = {
        mobile: '1[3-9]\\d{9}',
        landline: '(?:0\\d{2,3}-?)?\\d{7,8}(?:-\\d{1,6})?',
        both: '(?:1[3-9]\\d{9}|(?:0\\d{2,3}-?)?\\d{7,8}(?:-\\d{1,6})?)',
        international: '\\+?[1-9]\\d{6,14}'
    };

    function currentPhonePattern() {
        var rule = $('#form-phone-rule').val() || 'mobile';
        if (rule === 'none') { return null; }
        if (rule === 'custom') { return String($('#form-phone-regex').val() || ''); }
        return PHONE_PATTERNS[rule] || PHONE_PATTERNS.mobile;
    }

    function evaluatePhoneTest() {
        var $result = $('#form-phone-test-result');
        if (!$result.length) { return; }

        var value = String($('#form-phone-test').val() || '');
        if (!value) { $result.empty(); return; }

        var pattern = currentPhonePattern();
        if (pattern === null) {
            $result.html('<span style="color:#94a3b8;">' + escHtml(t('formFieldComp.phoneTestNoRule')) + '</span>');
            return;
        }
        if (!pattern) {
            $result.html('<span style="color:#f53f3f;">' + escHtml(t('formFieldComp.phoneTestInvalidRegex')) + '</span>');
            return;
        }

        var re;
        try {
            re = new RegExp('^(?:' + pattern + ')?$');
        } catch (e) {
            $result.html('<span style="color:#f53f3f;">' + escHtml(t('formFieldComp.phoneTestInvalidRegex')) + '</span>');
            return;
        }

        var ok = re.test(value);
        $result.html('<span style="color:' + (ok ? '#00b42a' : '#f53f3f') + ';">'
            + (ok ? '&#10003; ' + escHtml(t('formFieldComp.phoneTestValid')) : '&#10005; ' + escHtml(t('formFieldComp.phoneTestInvalid')))
            + '</span>');
    }

    function readPhoneCandidates() {
        if (!currentLabel) { return []; }
        try {
            var list = JSON.parse(currentLabel.attr('data-phone-candidates') || '[]');
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    }

    function writePhoneCandidates(list) {
        if (!currentLabel) { return; }
        var capped = (list || []).slice(0, 5);
        if (capped.length) {
            currentLabel.attr('data-phone-candidates', JSON.stringify(capped));
        } else {
            currentLabel.removeAttr('data-phone-candidates');
        }
        renderPhoneCandidates();
    }

    function applyPhoneRule(regex, explanation) {
        $('#form-phone-rule').val('custom').trigger('change');
        $('#form-phone-regex').val(regex);
        $('#form-phone-ai-result').show().html(
            (explanation ? '<div style="color:#1d2129;">' + escHtml(explanation) + '</div>' : '')
            + '<div style="color:#4e5969; font-family: monospace; word-break: break-all;">' + escHtml(regex) + '</div>'
        );
        evaluatePhoneTest();
    }

    function addPhoneCandidate(candidate) {
        var list = readPhoneCandidates().filter(function (item) {
            return item && item.regex !== candidate.regex;
        });
        list.unshift(candidate);
        writePhoneCandidates(list);
    }

    function renderPhoneCandidates() {
        var $list = $('#form-phone-candidates');
        if (!$list.length) { return; }

        var list = readPhoneCandidates();
        $list.empty();
        $('#form-phone-candidates-empty').toggle(list.length === 0);

        list.forEach(function (item, index) {
            if (!item || !item.regex) { return; }
            var $row = $('<div style="display:flex; align-items:flex-start; gap:6px; border:1px solid #e5e6eb; border-radius:6px; padding:6px;"></div>');
            var $text = $('<div style="flex:1; min-width:0;"></div>');
            $text.append($('<div style="font-family:monospace; font-size:11px; color:#1d2129; word-break:break-all;"></div>').text(String(item.regex)));
            if (item.explanation) {
                $text.append($('<div style="font-size:11px; color:#4e5969; line-height:1.4; margin-top:2px;"></div>').text(String(item.explanation)));
            }

            var $apply = $('<button type="button" class="btn secondary small" style="padding:0 6px; height:22px;"></button>')
                .text(t('formFieldComp.phoneCandidateApply'));
            $apply.on('click', function () {
                applyPhoneRule(String(item.regex), String(item.explanation || ''));
                if (currentLabel) {
                    currentLabel.attr('data-phone-rule', 'custom');
                    currentLabel.attr('data-phone-regex', String(item.regex));
                    if (item.prompt) { currentLabel.attr('data-phone-ai-prompt', String(item.prompt)); }
                }
            });

            var $remove = $('<button type="button" class="btn secondary small" style="padding:0 6px; height:22px;"></button>')
                .text(t('formFieldComp.phoneCandidateRemove'));
            $remove.on('click', function () {
                var next = readPhoneCandidates();
                next.splice(index, 1);
                writePhoneCandidates(next);
            });

            $row.append($text, $apply, $remove);
            $list.append($row);
        });
    }

    $(document).on('change', '#form-phone-rule', function () {
        if (!currentLabel) { return; }
        var rule = $(this).val() || 'mobile';
        currentLabel.attr('data-phone-rule', rule);
        $('#prop-phone-regex').toggle(rule === 'custom');
        evaluatePhoneTest();
    });
    $(document).on('input', '#form-phone-test', evaluatePhoneTest);
    $(document).on('input', '#form-phone-regex', function () {
        if (currentLabel) { currentLabel.attr('data-phone-regex', $(this).val()); }
        evaluatePhoneTest();
    });

    // AI 生成电话规则（设计期一次，结果保存为正则）/ AI-generate a phone rule (design time)
    $(document).on('click', '#form-phone-ai-generate', function () {
        var $btn = $(this);
        if ($btn.prop('disabled')) { return; }

        var prompt = String($('#form-phone-ai-prompt').val() || '').trim();
        if (!prompt) {
            if (window.alert) {
                window.alert.warning(t('formFieldComp.phoneAiPromptRequired'), { percent: '40%', closable: true });
            }
            return;
        }

        var original = $btn.html();
        var $result = $('#form-phone-ai-result').show().html(t('formFieldComp.phoneAiRunning'));
        $btn.prop('disabled', true).html('<i class="fa-solid fa-spinner fa-spin" style="margin-right:4px;"></i>' + t('formFieldComp.phoneAiRunning'));

        $.ajax({
            url: '/api/admin/platform/form/phone-rule',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({
                instruction: prompt,
                locale: (document.documentElement.lang || '')
            })
        }).done(function (resp) {
            var data = resp && resp.data ? resp.data : null;
            if (!data || !data.regex) {
                $result.html('<span style="color:#f53f3f;">' + escHtml(t('phoneAi.failed')) + '</span>');
                return;
            }

            if (currentLabel) {
                currentLabel.attr('data-phone-rule', 'custom');
                currentLabel.attr('data-phone-regex', data.regex);
                currentLabel.attr('data-phone-ai-prompt', prompt);
            }

            applyPhoneRule(data.regex, data.explanation || '');
            addPhoneCandidate({
                regex: data.regex,
                explanation: data.explanation || '',
                prompt: prompt,
                createdAt: new Date().toISOString()
            });

            var html = '<div style="color:#1d2129;">' + escHtml(data.explanation || '') + '</div>'
                + '<div style="color:#4e5969; font-family: monospace; word-break: break-all;">' + escHtml(data.regex) + '</div>';
            (data.examples || []).forEach(function (example) {
                html += '<div style="color:' + (example.valid ? '#00b42a' : '#f53f3f') + ';">'
                    + (example.valid ? '&#10003; ' : '&#10005; ') + escHtml(example.value) + '</div>';
            });
            $result.html(html);
            evaluatePhoneTest();
        }).fail(function (xhr) {
            var message = (window.apiMsg ? window.apiMsg(xhr) : t('phoneAi.failed'));
            $result.html('<span style="color:#f53f3f;">' + escHtml(message) + '</span>');
        }).always(function () {
            $btn.prop('disabled', false).html(original);
        });
    });

    function applyColSpanStyles() {
        $('.editor-field-row').each(function() {
            const $label = $(this).find('.ef-form-label').first();
            if (!$label.length) return;
            const cs = $label.attr('data-col-span');
            if (cs && parseInt(cs) > 1) {
                $(this).css('grid-column', 'span ' + cs);
            }
        });
    }

    // 画布重绘（撤销/重做、切换设计）后也按 data-height 还原多行文本高度
    // Re-apply text heights whenever the canvas is re-rendered (undo/redo, design switch).
    $(document).on('componentSelected', applyAllTextHeights);

    $(document).ready(function() {
        init();
        applyWidgetBackgrounds();
        applyColSpanStyles();
        applyAllTextHeights();
    });
})();
