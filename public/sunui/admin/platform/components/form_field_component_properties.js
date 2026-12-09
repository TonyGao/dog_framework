(function() {
    'use strict';

    let currentLabel = null;
    let bgPicker = null;
    let regularBgPicker = null;
    let progressColorPicker = null;
    let progressTrackColorPicker = null;

    function generateHTML() {
        return `
            <div id="form-label-properties" style="display: none;">
                <div class="property-group compact" id="label-field-group">
                    <div class="property-group-title">${t('formFieldComp.m35')}</div>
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
                    <div class="property-item compact" data-property="date-format" style="display: none;">
                        <div class="property-label">${t('formFieldComp.dateFormat')}</div>
                        <div class="property-control">
                            <select id="form-date-format" class="ef-input ef-input-size-small" style="width: 100%;"></select>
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
                            <div class="property-control">
                                <select id="form-option-set" class="ef-input ef-input-size-small" style="width: 100%;"></select>
                            </div>
                        </div>
                        <div class="property-item p-row">
                            <span class="property-label"></span>
                            <div class="property-control">
                                <button type="button" class="btn secondary small" id="form-option-promote">${t('optionMgmt.fields.promote')}</button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-common-group">
                    <div class="property-group-title">${t('formFieldComp.commonTitle')}</div>
                    <div class="property-item compact" data-property="description">
                        <div class="property-label">${t('formFieldComp.description')}</div>
                        <div class="property-control">
                            <input type="text" id="form-description" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="${t('formFieldComp.descriptionHint')}">
                        </div>
                    </div>
                    <div class="property-item compact" data-property="default-value">
                        <div class="property-label">${t('formFieldComp.defaultValue')}</div>
                        <div class="property-control">
                            <div id="form-default-value-control" style="width: 100%;"></div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="hide-label">
                        <span class="property-label">${t('formFieldComp.hideLabel')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-hide-label-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-hide-label" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="readonly">
                        <span class="property-label">${t('formFieldComp.readonly')}</span>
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
                        <span class="property-label">${t('formFieldComp.orgDefaultCurrent')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-default-current-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-default-current" value="0">
                            </div>
                        </div>
                    </div>
                    <div class="property-item p-row" data-property="org-no-add">
                        <span class="property-label">${t('formFieldComp.orgNoAdd')}</span>
                        <div class="property-control">
                            <div class="ef-switch ef-switch-type-circle" id="form-no-add-wrapper" aria-checked="false">
                                <div class="ef-switch-handle"></div>
                                <input type="hidden" id="form-no-add" value="0">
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
                    <div class="property-item compact" data-property="org-related-company" style="display: none;">
                        <div class="property-label">${t('formFieldComp.orgRelatedCompany')}</div>
                        <div class="property-control">
                            <input type="text" id="form-related-company" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="${t('formFieldComp.orgRelatedCompanyHint')}">
                        </div>
                    </div>
                    <div class="property-item compact" data-property="org-display-fields" style="display: none;">
                        <div class="property-label">${t('formFieldComp.orgDisplayFields')}</div>
                        <div class="property-control">
                            <div id="form-display-fields" style="display: flex; flex-wrap: wrap; gap: 6px 12px;"></div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-scope-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.scopeTitle')}</div>
                    <div class="property-item compact" data-property="scope-mode">
                        <div class="property-label">${t('formFieldComp.scopeMode')}</div>
                        <div class="property-control">
                            <select id="form-scope-mode" class="ef-input ef-input-size-small" style="width: 100%;">
                                <option value="">${t('formFieldComp.scopeAll')}</option>
                                <option value="myCompany">${t('formFieldComp.scopeMyCompany')}</option>
                                <option value="myDepartment">${t('formFieldComp.scopeMyDepartment')}</option>
                                <option value="company">${t('formFieldComp.scopeCompany')}</option>
                                <option value="department">${t('formFieldComp.scopeDepartment')}</option>
                            </select>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="scope-ref" style="display: none;">
                        <div class="property-label">${t('formFieldComp.scopeRef')}</div>
                        <div class="property-control">
                            <div id="form-scope-ref" style="width: 100%;"></div>
                        </div>
                    </div>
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
                            <input type="text" id="form-duration-from" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="${t('formFieldComp.durationFieldHint')}">
                        </div>
                    </div>
                    <div class="property-item compact" data-property="duration-to">
                        <div class="property-label">${t('formFieldComp.durationTo')}</div>
                        <div class="property-control">
                            <input type="text" id="form-duration-to" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="${t('formFieldComp.durationFieldHint')}">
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
                <div class="property-group compact" id="field-choices-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.choiceOptionsTitle')}</div>
                    <div class="property-item compact">
                        <div class="property-label">${t('formFieldComp.choiceOptionsLabel')}</div>
                        <div class="property-control">
                            <textarea id="form-choices" class="ef-textarea" rows="5" style="width: 100%; font-family: ui-monospace, Menlo, monospace;" placeholder="${t('formFieldComp.choiceOptionsPlaceholder')}"></textarea>
                            <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">${t('formFieldComp.choiceOptionsHint')}</div>
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-formula-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.formulaTitle')}</div>
                    <div class="property-item compact" data-property="formula-expr">
                        <div class="property-label">${t('formFieldComp.formulaExpr')}</div>
                        <div class="property-control">
                            <input type="text" id="form-formula" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="amount * 0.1">
                        </div>
                    </div>
                    <div class="property-item compact">
                        <div style="font-size: 12px; color: #94a3b8;">${t('formFieldComp.formulaHint')}</div>
                    </div>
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
                            <input type="text" id="form-relation-source" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="${t('formFieldComp.relationFieldHint')}">
                        </div>
                    </div>
                    <div class="property-item compact" data-property="relation-column">
                        <div class="property-label">${t('formFieldComp.relationColumn')}</div>
                        <div class="property-control">
                            <input type="text" id="form-relation-column" class="ef-input ef-input-size-small" style="width: 100%;" placeholder="${t('formFieldComp.relationColumnHint')}">
                        </div>
                    </div>
                </div>
                <div class="property-group compact" id="field-ai-group" style="display: none;">
                    <div class="property-group-title">${t('formFieldComp.aiTitle')}</div>
                    <div class="property-item compact" data-property="ai-prompt">
                        <div class="property-label">${t('formFieldComp.aiPrompt')}</div>
                        <div class="property-control">
                            <textarea id="form-ai-prompt" class="ef-input ef-input-size-small" rows="3" style="width: 100%;" placeholder="${t('formFieldComp.aiPromptHint')}"></textarea>
                        </div>
                    </div>
                    <div class="property-item compact" data-property="ai-role">
                        <div class="property-label">${t('formFieldComp.aiRole')}</div>
                        <div class="property-control">
                            <input type="text" id="form-ai-role" class="ef-input ef-input-size-small" style="width: 100%;" value="lightweight">
                        </div>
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

    function applyWidgetBg($row, regularBg, requiredBg) {
        if (!$row || !$row.length) return;
        const $el = $row.find('.ef-form-widget').children().first();
        if (!$el.length) return;
        // 编辑器无值概念，始终当作"未填写"→ 优先未填底色，降级到常规底色
        const bg = requiredBg || regularBg || '';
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
            const $control = $widget.find('.ef-user-view, .ef-input-wrapper, .ef-select-view, .ef-textarea-wrapper').first();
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
            { key: 'company', labelKey: 'formFieldComp.dataLinkAttrUserCompany' }
        ],
        department: [
            { key: 'company', labelKey: 'formFieldComp.dataLinkAttrDeptCompany' }
        ]
    };
    // 目标控件类型 → 可选的源控件类型 / target type -> allowed source control types
    var LINK_SOURCE_TYPES = {
        company: ['user', 'department'],
        department: ['user']
    };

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
        }
        if (!bgPicker && window.ColorPicker) {
            bgPicker = new ColorPicker({
                container: document.body,
                defaultColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.requiredBg) || '#FFF2E8',
                themeColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.themeColor) || '#165DFF',
                onChange: function(color) {
                    if (color.toUpperCase() === '#FFFFFF') {
                        if (currentLabel) currentLabel.removeAttr('data-required-bg');
                        $('#form-required-bg-preview').css('background-color', '');
                        return;
                    }
                    $('#form-required-bg-preview').css('background-color', color);
                    if (currentLabel) {
                        currentLabel.attr('data-required-bg', color);
                        applyWidgetBg(currentLabel.closest('.editor-field-row'), currentLabel.attr('data-regular-bg'), color);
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
                themeColor: (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.themeColor) || '#165DFF',
                onChange: function(color) {
                    if (color.toUpperCase() === '#FFFFFF') {
                        if (currentLabel) currentLabel.removeAttr('data-regular-bg');
                        $('#form-regular-bg-preview').css('background-color', '');
                        return;
                    }
                    $('#form-regular-bg-preview').css('background-color', color);
                    if (currentLabel) {
                        currentLabel.attr('data-regular-bg', color);
                        applyWidgetBg(currentLabel.closest('.editor-field-row'), color, currentLabel.attr('data-required-bg'));
                    }
                }
            });
            $(document).on('click', '#form-regular-bg-trigger', function(e) {
                e.stopPropagation();
                if (regularBgPicker) regularBgPicker.open(this);
            });

            // 进度条填充色/轨道色 / progress bar fill & track colors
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
        $('#form-field-alias').removeClass('ef-input-error');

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
            $('#field-choices-group').hide();
            $('#field-link-group').hide();
            $('#field-entityref-group').hide();
            $('#field-relation-group').hide();
            $('#field-ai-group').hide();
            $('#field-collection-group').hide();
            $('#field-condition-group').hide();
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
            const isCheckbox = type === 'checkbox';
            // 进度条使用专属属性组，通用「控件属性」对它无意义 / progress has its own property group
            $('#widget-properties-group').toggle(!isProgress);
            $('#field-progress-group').toggle(isProgress);
            $('#field-choices-group').toggle(isCheckbox);
            if (isCheckbox) { populateChoicesEditor(); }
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
                'password', 'passwordConfirm', 'email', 'url', 'tel', 'tags',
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
            const showReq = type !== 'boolean' && type !== 'color';

            $('[data-property="placeholder"]').toggle(ph);
            $('[data-property="height"]').toggle(h);
            $('[data-property="rounded"]').toggle(r);
            $('[data-property="required"]').toggle(showReq);
            $('[data-property="regular-bg"]').show();
            $('[data-property="border"]').show();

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
            if (h) {
                const height = readDataAttr(currentLabel, 'height', '3');
                $('#form-height').val(height);
                $('#form-height-value').val(height);
                updateWidgetHeight(height);
            }
            if (r) {
                const v = readDataAttr(currentLabel, 'rounded', 'true') !== 'false';
                setSwitchState($('#form-rounded-wrapper'), v);
                $('#form-rounded-label').text(v ? t('formFieldComponentPropsJs.js3') : t('formFieldComponentPropsJs.js4'));
                // 公司（通用范围选择器）圆角 / company scope-selector rounded corners
                if ($widget.length) { $widget.toggleClass('ef-widget-no-rounded', !v); }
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

            const $row = currentLabel.closest('.editor-field-row');
            applyWidgetBg($row, regularBg, requiredBg);
            var phVal = readDataAttr(currentLabel, 'placeholder', '');
            $row.find('.ef-form-widget input:not([type="hidden"]), .ef-form-widget textarea').attr('placeholder', phVal);
            $row.find('.ef-form-widget .ef-select-view-input, .ef-form-widget .ef-department-view-input, .ef-form-widget .ef-user-view-input').attr('placeholder', phVal || t('formFieldComponentPropsJs.js2'));

            // 选项来源（下拉/级联/多级/树形/穿梭框/单选/复选字段）/ option source
            var isOptionField = ['select', 'cascadeSelect', 'multiLevelSelect', 'treeSelect', 'transfer', 'regionAddress', 'address', 'radio', 'checkbox'].indexOf(type) !== -1;
            // 表格单元格内的独立控件没有 ViewField 绑定，选项改由「选项配置」内联维护
            // Standalone in-cell controls have no ViewField; use the inline choices editor instead.
            if ((type === 'checkbox' || type === 'radio') && !inFieldRow) { isOptionField = false; }
            $('#option-source-group').toggle(isOptionField);
            if (isOptionField) {
                loadOptionBinding(currentLabel.attr('data-field-name') || '');
            }

            // 通用配置 / common config
            $('#field-common-group').show();
            $('#field-condition-group').show();
            $('#form-description').val(readDataAttr(currentLabel, 'description', ''));
            // 默认值：按控件类型给出合适的选择器（组织选择器/日期选择器/选项下拉/开关/数字框/文本框）
            // Default value: render a control that matches the field type.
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
            // 进度条只读展示：没有只读/必填/条件来源语义 / display-only: no readonly/required/condition-source
            $('[data-property="readonly"]').toggle(!isProgress);
            $('[data-property="in-condition"]').toggle(!isProgress);

            // 组织类控件配置 / organization control config
            var orgTypes = ['company', 'department', 'user', 'positionLevel', 'position'];
            var isOrg = orgTypes.indexOf(type) !== -1;
            $('#field-org-group').toggle(isOrg);
            if (isOrg) {
                $('[data-property="org-related-company"]').toggle(type === 'department');
                $('[data-property="org-display-fields"]').toggle(type === 'user');
                setSwitchState($('#form-default-current-wrapper'), readDataAttr(currentLabel, 'default-current', 'false') === 'true');
                setSwitchState($('#form-no-add-wrapper'), readDataAttr(currentLabel, 'no-add', 'false') === 'true');
                setSwitchState($('#form-multiple-wrapper'), readDataAttr(currentLabel, 'multiple', 'false') === 'true');
                $('#form-related-company').val(readDataAttr(currentLabel, 'related-company', ''));
                renderDisplayFields(readDataAttr(currentLabel, 'display-fields', ''));
                // 可选范围（公司/部门/用户）/ optional selection scope
                var canScope = (type === 'company' || type === 'department' || type === 'user');
                $('#field-scope-group').toggle(canScope);
                if (canScope) {
                    var scopeMode = readDataAttr(currentLabel, 'scope-mode', '');
                    $('#form-scope-mode').val(scopeMode);
                    renderScopeRef(scopeMode, readDataAttr(currentLabel, 'scope-ref', ''));
                } else {
                    renderScopeRef('', '');
                }
            }

            // 数据关联（自动带入）配置 / data-link (auto-fill) config — 公司/部门目标控件
            var canLink = (type === 'company' || type === 'department');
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
                $('[data-property="number-scale"]').toggle(true);
                $('[data-property="number-range"]').toggle(rangeTypes.indexOf(type) !== -1);
                $('[data-property="number-grouping"]').toggle(type === 'number' || type === 'money');
                $('[data-property="number-uppercase"]').toggle(type === 'money');
                $('[data-property="number-currency"]').toggle(type === 'money');
                $('[data-property="duration-from"]').toggle(isDuration);
                $('[data-property="duration-to"]').toggle(isDuration);
                $('[data-property="duration-unit"]').toggle(isDuration);
                $('[data-property="duration-editable"]').toggle(isDuration);
                $('#form-scale').val(readDataAttr(currentLabel, 'scale', type === 'money' ? '2' : '0'));
                $('#form-min').val(readDataAttr(currentLabel, 'min', ''));
                $('#form-max').val(readDataAttr(currentLabel, 'max', ''));
                $('#form-currency').val(readDataAttr(currentLabel, 'currency', 'CNY'));
                setSwitchState($('#form-grouping-wrapper'), readDataAttr(currentLabel, 'grouping', 'false') === 'true');
                setSwitchState($('#form-uppercase-wrapper'), readDataAttr(currentLabel, 'show-uppercase', 'false') === 'true');
                $('#form-duration-from').val(readDataAttr(currentLabel, 'from-field', ''));
                $('#form-duration-to').val(readDataAttr(currentLabel, 'to-field', ''));
                $('#form-duration-unit').val(readDataAttr(currentLabel, 'unit', 'day'));
                setSwitchState($('#form-duration-editable-wrapper'), readDataAttr(currentLabel, 'duration-editable', 'false') === 'true');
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
                $('#form-formula').val(readDataAttr(currentLabel, 'formula-expr', ''));
            }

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

            // 链接 / link
            var isLink = type === 'link';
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
                $('#form-relation-source').val(readDataAttr(currentLabel, 'relation-source', ''));
                $('#form-relation-column').val(readDataAttr(currentLabel, 'relation-column', ''));
            }

            // AI 智能填充 / AI fill
            var isAiFill = type === 'aiFill';
            $('#field-ai-group').toggle(isAiFill);
            if (isAiFill) {
                $('#form-ai-prompt').val(readDataAttr(currentLabel, 'ai-prompt', ''));
                $('#form-ai-role').val(readDataAttr(currentLabel, 'ai-role', 'lightweight'));
            }
        }
    }

    // ===== 默认值选择器：按控件类型给出合适的选择器 / type-aware default-value control =====
    // 组织类 → 通用范围选择器（公司/部门/用户=employee/职务级别/岗位）
    var DV_ORG_SCOPE = { company: 'company', department: 'department', user: 'employee', positionLevel: 'positionLevel', position: 'position' };
    // 日期时间类 → 复用画布日期控件与 date.js
    var DV_DATE_CLASS = { date: 'date-picker', datetime: 'datetime-picker', time: 'time-picker', daterange: 'daterange-picker', datetimerange: 'datetimerange-picker' };
    // 数值类 → 数字输入
    var DV_NUMBER_TYPES = ['integer', 'number', 'money', 'percent'];
    // 选择类 → 按已配置选项的下拉
    var DV_SELECT_TYPES = ['select', 'radio', 'checkbox', 'cascadeSelect', 'multiLevelSelect', 'treeSelect', 'transfer'];
    // 纯展示/无输入语义的控件不提供默认值 / display-only controls have no meaningful default
    var DV_NO_DEFAULT = ['section', 'divider', 'staticText', 'descriptionText', 'badge', 'progress', 'signature',
        'image', 'file', 'attachment', 'location', 'aiFill', 'autoNumber', 'formula', 'collection', 'embed',
        'link', 'relationSummary', 'entityRef', 'relatedForm', 'dataSource', 'regionAddress', 'address',
        'passwordConfirm', 'transfer'];

    var dvScopeInstance = null;
    var dvOrgObservers = [];

    // 「显示信息」可选的人员对象属性 / selectable user attributes for the "display info" feature
    var DISPLAY_FIELD_KEYS = [
        { k: 'employeeNo', label: 'formFieldComp.dfEmployeeNo' },
        { k: 'company', label: 'formFieldComp.dfCompany' },
        { k: 'department', label: 'formFieldComp.dfDepartment' },
        { k: 'position', label: 'formFieldComp.dfPosition' },
        { k: 'positionLevel', label: 'formFieldComp.dfPositionLevel' }
    ];

    // 可选范围（组织类控件）：company/department 需要指定参照，其余为内置范围
    // Optional selection scope for organization controls.
    var scopeInstance = null;

    function renderScopeRef(mode, raw) {
        if (scopeInstance) {
            try {
                var $e = scopeInstance.$el;
                if ($e && $e.length) { $e.removeData('efScopeInstance'); }
            } catch (e) { /* ignore */ }
            scopeInstance = null;
        }
        var $c = $('#form-scope-ref');
        if (!$c.length) { return; }
        $c.empty();
        var refType = mode === 'company' ? 'company' : (mode === 'department' ? 'department' : '');
        $('[data-property="scope-ref"]').toggle(!!refType);
        if (!refType || !window.EfScopeSelector) { return; }
        var parsed = [];
        try { parsed = raw ? JSON.parse(raw) : []; } catch (e) { parsed = []; }
        if (!Array.isArray(parsed)) { parsed = []; }
        var $wrap = $('<div class="ef-org-selector-wrap" style="width:100%;"></div>');
        var $sel = $('<div class="ef-org-selector"></div>').css('width', '100%').attr({
            'data-types': refType,
            'data-multiple': '0',
            'data-value': '',
            'data-placeholder': t('formFieldComp.scopeRef')
        });
        $wrap.append($sel);
        $c.append($wrap);
        scopeInstance = new window.EfScopeSelector($sel[0], {
            types: [refType],
            value: parsed,
            multiple: false,
            placeholder: t('formFieldComp.scopeRef'),
            onChange: function (v) {
                if (!currentLabel) { return; }
                if (v && v.length) { currentLabel.attr('data-scope-ref', JSON.stringify(v.slice(0, 1))); }
                else { currentLabel.removeAttr('data-scope-ref'); }
            }
        });
        $sel.data('efScopeInit', true);
    }

    function renderDisplayFields(selected) {
        var list = String(selected || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        $('#form-display-fields').html(DISPLAY_FIELD_KEYS.map(function (f) {
            var on = list.indexOf(f.k) !== -1;
            return '<label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#334155;cursor:pointer;">'
                + '<input type="checkbox" class="ef-df-check" value="' + f.k + '"' + (on ? ' checked' : '') + '> ' + dvEsc(t(f.label)) + '</label>';
        }).join(''));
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
        if (v === '' || v === null || v === undefined) {
            currentLabel.removeAttr('data-default-value');
        } else {
            currentLabel.attr('data-default-value', String(v));
        }
        // 默认值变化可能触发「默认值 / 数据关联」冲突提示 / refresh the conflict hint
        try { renderDataLinkConflictWarning(); } catch (e) { /* ignore */ }
    }

    // 复选框默认值：写入标签（保存映射）与控件（自定义设计运行期）
    // Checkbox default: write to the label (save mapping) and the widget (custom design runtime).
    function dvSetCheckboxValue(v) {
        if (!currentLabel) { return; }
        dvSetValue(v);
        var $w = fieldWidgetOf(currentLabel);
        if ($w.length) {
            if (v === '' || v === null || v === undefined) { $w.removeAttr('data-default-value'); }
            else { $w.attr('data-default-value', String(v)); }
            if (window.efSetCheckboxValues) { window.efSetCheckboxValues($w, v); }
        }
    }

    function dvNormalizeColor(value) {        if (value === null || value === undefined) { return null; }
        var v = String(value).trim();
        if (v === '') { return null; }
        if (v.charAt(0) !== '#') { v = '#' + v; }
        if (/^#[0-9a-f]{3}$/i.test(v)) {
            v = '#' + v.charAt(1) + v.charAt(1) + v.charAt(2) + v.charAt(2) + v.charAt(3) + v.charAt(3);
        }
        return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null;
    }

    // 颜色默认值：同时写入标签（保存映射）与控件（设计文件运行期）
    // Color default: write to the label (save mapping) and the widget (design runtime).
    function dvSetColorValue(v) {
        if (!currentLabel) { return; }
        dvSetValue(v);
        var $w = fieldWidgetOf(currentLabel);
        if ($w.length) {
            $w.attr('data-default-value', String(v));
            if (window.efSetColorValue) { window.efSetColorValue($w, v); }
        }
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
        var vid = optionViewId();
        var fieldName = currentLabel ? (currentLabel.attr('data-field-name') || '') : '';
        if (!vid || !fieldName) { cb([]); return; }
        $.get('/api/admin/option/field-options', { viewId: vid, fieldName: fieldName })
            .done(function (res) {
                var parsed = null;
                try { parsed = res && res.data ? JSON.parse(res.data) : null; } catch (e) { parsed = null; }
                cb((parsed && parsed.values) || []);
            })
            .fail(function () { cb([]); });
    }

    function dvRender(type, value) {
        var $c = $('#form-default-value-control');
        if (!$c.length) { return; }
        dvDestroy();
        $c.empty();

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

        // ② 日期时间类 → 日期选择器 / date-time pickers
        if (DV_DATE_CLASS[type]) {
            var html = window.efFormWidgetHtml ? window.efFormWidgetHtml(type) : '';
            if (!html) { html = '<input type="text" class="ef-input ef-input-size-small" style="width:100%;">'; }
            $c.html(html);
            var $input = $c.find('input').not('[type="hidden"]').first();
            if (value) { $input.val(value); }
            $input.on('change', function () { dvSetValue($(this).val()); });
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

        // ④ 颜色类 → 色块 + 十六进制文本 / color: swatch + hex text
        if (type === 'color') {
            var hex = dvNormalizeColor(value) || '#3370ff';
            var $box = $('<span class="ef-color-control" style="height: 32px;"></span>');
            var $color = $('<input type="color" class="ef-color-input">').val(hex);
            var $text = $('<input type="text" class="ef-color-text" maxlength="7" spellcheck="false" autocomplete="off">')
                .val(hex.toUpperCase());
            $box.append($color).append($text);
            $c.append($box);
            $color.on('input change', function () {
                var v = dvNormalizeColor($(this).val()) || '#3370ff';
                $text.val(v.toUpperCase());
                dvSetColorValue(v);
            });
            $text.on('input', function () {
                var v = dvNormalizeColor($(this).val());
                if (!v) { return; }
                $color.val(v);
                dvSetColorValue(v);
            }).on('blur', function () {
                var v = dvNormalizeColor($(this).val());
                if (!v) {
                    $(this).val((dvNormalizeColor($color.val()) || '#3370ff').toUpperCase());
                } else {
                    $(this).val(v.toUpperCase());
                }
            });
            return;
        }

        // ⑤ 复选框组 → 勾选列表 / checkbox group: checked list
        if (type === 'checkbox') {
            var choices = readChoiceList(currentLabel);
            if (!choices.length) {
                $c.append($('<div style="font-size:12px;color:#94a3b8;"></div>').text(t('formFieldComp.choiceOptionsEmpty')));
                return;
            }
            var chosen = [];
            if (Array.isArray(value)) {
                chosen = value.map(String);
            } else if (value !== null && value !== undefined && String(value).trim() !== '') {
                var rawValue = String(value).trim();
                if (rawValue.charAt(0) === '[') {
                    try {
                        var parsedValue = JSON.parse(rawValue);
                        if (Array.isArray(parsedValue)) { chosen = parsedValue.map(String); }
                    } catch (e) { chosen = []; }
                }
                if (!chosen.length) {
                    chosen = rawValue.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
                }
            }
            var $box = $('<div style="display:flex;flex-wrap:wrap;gap:8px 16px;"></div>');
            choices.forEach(function (c) {
                var $label = $('<label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#334155;cursor:pointer;"></label>');
                $('<input type="checkbox">').val(c.value).prop('checked', chosen.indexOf(String(c.value)) !== -1).appendTo($label);
                $label.append(document.createTextNode(c.label));
                $box.append($label);
            });
            $box.on('change', 'input[type="checkbox"]', function () {
                var vals = $box.find('input[type="checkbox"]:checked').map(function () { return String($(this).val()); }).get();
                dvSetCheckboxValue(vals.length ? JSON.stringify(vals) : '');
            });
            $c.append($box);
            return;
        }

        // ⑥ 数值类 → 数字输入 / numeric input
        if (DV_NUMBER_TYPES.indexOf(type) !== -1) {
            var step = '1';
            var scale = parseInt(readDataAttr(currentLabel, 'scale', '0'), 10);
            if (!isNaN(scale) && scale > 0) { step = '0.' + new Array(scale).join('0') + '1'; }
            var $num = $('<input type="number" class="ef-input ef-input-size-small" style="width:100%;">')
                .attr('step', step).val(value || '');
            if (type === 'percent') {
                var pMin = readDataAttr(currentLabel, 'min', '');
                var pMax = readDataAttr(currentLabel, 'max', '');
                $num.attr({
                    min: pMin === '' ? 0 : pMin,
                    max: pMax === '' ? 100 : pMax
                });
            }
            $c.append($num);
            $num.on('input change', function () { dvSetValue($(this).val()); });
            return;
        }

        // ⑦ 选择类 → 按已配置选项的下拉（无选项时退化为文本框）
        if (DV_SELECT_TYPES.indexOf(type) !== -1) {
            var multiple = (type === 'checkbox' || type === 'transfer') || readDataAttr(currentLabel, 'multiple', 'false') === 'true';
            var chosen = [];
            try { chosen = value && value.charAt(0) === '[' ? JSON.parse(value) : (value ? [value] : []); } catch (e) { chosen = value ? [value] : []; }
            var $sel2 = $('<select class="ef-input ef-input-size-small"></select>').css('width', '100%');
            if (multiple) { $sel2.attr('multiple', 'multiple').css({ height: 'auto', minHeight: '32px' }); }
            $c.append($sel2);
            dvFetchOptions(function (values) {
                if (currentLabel !== labelAtRender) { return; }
                if (!values.length) {
                    $c.empty().append(
                        $('<input type="text" class="ef-input ef-input-size-small" style="width:100%;">')
                            .attr('placeholder', ph).val(value || '')
                            .on('input change', function () { dvSetValue($(this).val()); })
                    );
                    return;
                }
                var opHtml = multiple ? '' : '<option value=""></option>';
                values.forEach(function (v) {
                    var val = String(v.value == null ? '' : v.value);
                    var label = String(v.label == null ? val : v.label);
                    opHtml += '<option value="' + dvEsc(val) + '"' + (chosen.indexOf(val) !== -1 ? ' selected' : '') + '>' + dvEsc(label) + '</option>';
                });
                $sel2.html(opHtml);
            });
            $sel2.on('change', function () {
                if ($sel2.attr('multiple')) {
                    var arr = $sel2.val() || [];
                    dvSetValue(arr.length ? JSON.stringify(arr) : '');
                } else {
                    dvSetValue($sel2.val());
                }
            });
            return;
        }

        // ⑧ 其它 → 文本输入 / fallback: plain text
        var $text = $('<input type="text" class="ef-input ef-input-size-small" style="width:100%;">')
            .attr('placeholder', ph).val(value || '');
        $c.append($text);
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
        { type: 'tel', key: 'formControl.tel' }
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
    function collectConditionFields() {
        // 没有值的展示型控件不能作为条件来源 / display-only controls cannot be a condition source
        var NON_VALUE_TYPES = [
            'progress', 'badge', 'staticText', 'descriptionText', 'divider', 'section',
            'link', 'image', 'file', 'attachment', 'embed', 'signature', 'aiFill',
            'autoNumber', 'collection'
        ];
        var list = [];
        var seen = {};
        $('#canvas [data-field-name]').each(function () {
            var $el = $(this);
            var name = $el.attr('data-field-name');
            if (!name || seen[name]) { return; }
            var $w = $el.hasClass('ef-form-widget') ? $el : $el.closest('.editor-field-row').find('.ef-form-widget');
            if (!$w.length && $el.hasClass('ef-form-label')) { $w = $el.parent().find('.ef-form-widget'); }
            if (NON_VALUE_TYPES.indexOf($w.attr('data-field-type') || '') !== -1) { return; }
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
                notEmpty: 'formFieldComp.condNotEmpty', 'true': 'formFieldComp.condTrue', 'false': 'formFieldComp.condFalse'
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
        if (progressColorPicker) progressColorPicker.close();
        if (progressTrackColorPicker) progressTrackColorPicker.close();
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

    // ===== 复选框：选项编辑 / checkbox: inline choices editor =====
    function readChoiceList($label) {
        var $w = fieldWidgetOf($label);
        var raw = ($w.length ? $w.attr('data-choices') : '') || ($label ? $label.attr('data-choices') : '');
        if (raw) {
            try {
                var parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    return parsed.map(function (c) {
                        var value = String(c && c.value != null ? c.value : (c && c.label != null ? c.label : ''));
                        var label2 = String(c && c.label != null ? c.label : value);
                        return { value: value || label2, label: label2 || value };
                    }).filter(function (c) { return c.value !== '' || c.label !== ''; });
                }
            } catch (e) { /* ignore */ }
        }
        var list = [];
        $w.find('label').each(function () {
            var $l = $(this);
            var $input = $l.find('input[type="checkbox"]').first();
            var text = $l.find('.ef-checkbox-label').first().text().trim();
            if (!text) { text = $l.text().trim(); }
            var value = $input.length ? String($input.attr('value') || '') : '';
            if (!value) { value = text; }
            if (text || value) { list.push({ value: value || text, label: text || value }); }
        });
        return list;
    }

    function choicesToText(list) {
        return (list || []).map(function (c) {
            return String(c.label) === String(c.value) ? c.label : (c.label + '=' + c.value);
        }).join('\n');
    }

    function parseChoicesText(text) {
        var list = [];
        String(text || '').split(/\r?\n/).forEach(function (line) {
            var s = String(line || '').trim();
            if (!s || s.charAt(0) === '#') { return; }
            var label = s;
            var value = s;
            var idx = s.indexOf('=');
            if (idx === -1) { idx = s.indexOf('|'); }
            if (idx !== -1) {
                label = s.slice(0, idx).trim();
                value = s.slice(idx + 1).trim();
            }
            if (!value) { value = label; }
            if (!label && !value) { return; }
            list.push({ value: value || label, label: label || value });
        });
        return list;
    }

    function writeChoiceNodes(list) {
        if (!currentLabel) { return; }
        var json = JSON.stringify(list || []);
        var $w = fieldWidgetOf(currentLabel);
        currentLabel.attr('data-choices', json);
        if ($w.length && $w[0] !== currentLabel[0]) { $w.attr('data-choices', json); }
    }

    function applyChoicesToCanvas(list) {
        var $w = fieldWidgetOf(currentLabel);
        if (!$w.length || $w.attr('data-field-type') !== 'checkbox') { return; }
        if (list && list.length && window.efRenderCheckboxGroup) {
            window.efRenderCheckboxGroup($w, list);
            if (window.efSetCheckboxValues) {
                window.efSetCheckboxValues($w, readDataAttr(currentLabel, 'default-value', ''));
            }
        } else {
            $w.empty().append('<span class="ef-checkbox-group"></span>');
            $w.attr('data-choices', '[]');
        }
        try { dvRender('checkbox', readDataAttr(currentLabel, 'default-value', '')); } catch (e) { /* ignore */ }
    }

    function populateChoicesEditor() {
        if (!currentLabel) { return; }
        var list = readChoiceList(currentLabel);
        $('#form-choices').val(choicesToText(list));
    }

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

    $(document).on('input', '#form-label-text', function() {
        if (!currentLabel) return;
        const $l = currentLabel.find('label');
        if ($l.length) $l.text($(this).val().trim());
    });

    $(document).on('input', '#form-placeholder', function() {
        saveToDataAttr('placeholder');
        if (!currentLabel) return;
        var val = $(this).val();
        var $row = currentLabel.closest('.editor-field-row');
        if (!$row.length) return;
        var $widget = $row.find('.ef-form-widget');
        $widget.find('input:not([type="hidden"]), textarea').attr('placeholder', val);
        $widget.find('.ef-select-view-input, .ef-department-view-input, .ef-user-view-input').attr('placeholder', val || t('formFieldComponentPropsJs.js2'));
    });

    function updateWidgetHeight(height) {
        if (!currentLabel) return;
        var $row = currentLabel.closest('.editor-field-row');
        if (!$row.length) return;
        var $textarea = $row.find('.ef-form-widget').find('textarea');
        if ($textarea.length) {
            $textarea.attr('min-rows', height);
            $textarea.attr('max-rows', height);
            $textarea.attr('rows', height);
        }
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
        $widget.find('> .ef-input-wrapper, > .ef-select-view-single, > .ef-user-view, > .ef-textarea-wrapper').each(function () {
            const $c = $(this);
            if ($c.is('.ef-textarea-wrapper')) { $c.toggleClass('ef-textarea-rounded', on); }
            else { $c.toggleClass('ef-input-rounded', on); }
        });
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
        setTimeout(function () {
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
        applyWidgetBg($row, regularBg, on ? resolveRequiredBg(currentLabel) : '');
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
        $('.editor-field-row').each(function() {
            const $label = $(this).find('.ef-form-label').first();
            if (!$label.length) return;
            const regularBg = $label.attr('data-regular-bg') || '';
            const requiredBg = $label.attr('data-required-bg') || '';
            applyWidgetBg($(this), regularBg, requiredBg);
        });
    }

    window.FormFieldComponentProperties = { show, hide, applyWidgetBackgrounds };

    // 选项来源绑定 / option-source binding (embedded in the field properties panel)
    var optionSetsCache = null;
    function optionViewId() { return window.__VIEW_ID__ ? String(window.__VIEW_ID__) : ''; }
    function loadOptionSets(cb) {
        if (optionSetsCache) { if (cb) { cb(); } return; }
        $.get('/api/admin/option/sets').done(function (res) { optionSetsCache = res.data || []; if (cb) { cb(); } });
    }
    function fillOptionSetSelect(selected) {
        var html = '<option value="">—</option>';
        (optionSetsCache || []).forEach(function (s) {
            html += '<option value="' + s.code + '"' + (s.code === selected ? ' selected' : '') + '>' + s.name + ' (' + s.code + ')</option>';
        });
        $('#form-option-set').html(html);
    }
    function loadOptionBinding(fieldName) {
        var vid = optionViewId();
        if (!vid || !fieldName) { return; }
        var targetLabel = currentLabel;
        loadOptionSets(function () {
            $.get('/api/admin/option/views/' + vid + '/field-binding', { fieldName: fieldName }).done(function (res) {
                if (!currentLabel || !targetLabel || currentLabel[0] !== targetLabel[0]) { return; }
                var d = res.data || {};
                $('#form-option-mode').val(d.optionMode || 'inline');
                fillOptionSetSelect(d.optionSetCode || '');
                $('#prop-item-option-set').toggle(d.optionMode === 'ref');
                writeOptionBindingAttrs(d.optionMode || 'inline', d.optionSetCode || '');
                loadFieldOptionsToCanvas(fieldName);
            });
        });
    }

    function writeOptionBindingAttrs(mode, code) {
        if (!currentLabel) { return; }
        var targets = [currentLabel];
        var $w = fieldWidgetOf(currentLabel);
        if ($w.length && $w[0] !== currentLabel[0]) { targets.push($w); }
        targets.forEach(function ($target) {
            $target.attr('data-option-mode', mode || 'inline');
            if (code) { $target.attr('data-option-set-code', code); }
            else { $target.removeAttr('data-option-set-code'); }
        });
    }

    function loadFieldOptionsToCanvas(fieldName) {
        var vid = optionViewId();
        if (!vid || !fieldName) { return; }
        var targetLabel = currentLabel;
        var $target = fieldWidgetOf(targetLabel);
        if (!$target.length || $target.attr('data-field-type') !== 'checkbox') { return; }
        $.get('/api/admin/option/field-options', { viewId: vid, fieldName: fieldName }).done(function (res) {
            if (!currentLabel || !targetLabel || currentLabel[0] !== targetLabel[0]) { return; }
            var payload = res && res.data ? res.data : [];
            if (typeof payload === 'string') {
                try { payload = JSON.parse(payload); } catch (e) { payload = []; }
            }
            var values = (payload && payload.values) ? payload.values : [];
            if (!values.length) { return; }
            var list = values.map(function (v) {
                var value = String(v && v.value != null ? v.value : '');
                var label = String(v && v.label != null ? v.label : value);
                return { value: value || label, label: label || value };
            });
            writeChoiceNodes(list);
            $('#form-choices').val(choicesToText(list));
            applyChoicesToCanvas(list);
        });
    }
    function saveOptionBinding() {
        if (!currentLabel) { return; }
        var fieldName = currentLabel.attr('data-field-name') || '';
        var vid = optionViewId();
        if (!vid || !fieldName) { return; }
        var targetLabel = currentLabel;
        $.ajax({
            url: '/api/admin/option/views/' + vid + '/field-binding',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({ fieldName: fieldName, optionMode: $('#form-option-mode').val(), optionSetCode: $('#form-option-set').val() || null })
        }).done(function (res) {
            if (!currentLabel || !targetLabel || currentLabel[0] !== targetLabel[0]) { return; }
            var d = res.data || {};
            $('#form-option-mode').val(d.optionMode || 'inline');
            fillOptionSetSelect(d.optionSetCode || '');
            $('#prop-item-option-set').toggle(d.optionMode === 'ref');
            writeOptionBindingAttrs(d.optionMode || 'inline', d.optionSetCode || '');
            loadFieldOptionsToCanvas(fieldName);
        }).fail(function (xhr) { alert(window.apiMsg ? window.apiMsg(xhr) : t('optionMgmt.err.save')); });
    }
    $(document).on('change', '#form-option-mode', function () {
        $('#prop-item-option-set').toggle($(this).val() === 'ref');
        saveOptionBinding();
    });
    $(document).on('change', '#form-option-set', saveOptionBinding);
    $(document).on('click', '#form-option-promote', function () {
        if (!currentLabel) { return; }
        var fieldName = currentLabel.attr('data-field-name') || '';
        var vid = optionViewId();
        if (!vid || !fieldName) { return; }
        $.ajax({ url: '/api/admin/option/views/' + vid + '/field-promote', method: 'POST', contentType: 'application/json', data: JSON.stringify({ fieldName: fieldName }) })
            .done(function () { optionSetsCache = null; loadOptionBinding(fieldName); })
            .fail(function (xhr) { alert(window.apiMsg ? window.apiMsg(xhr) : t('optionMgmt.err.save')); });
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
    bindOrgSwitch('#form-no-add-wrapper', 'no-add');
    // 显示信息：勾选的人员对象属性，逗号分隔写入 data-display-fields / display fields, comma-separated
    $(document).on('change', '#form-display-fields .ef-df-check', function () {
        if (!currentLabel) { return; }
        var keys = $('#form-display-fields .ef-df-check:checked').map(function () { return this.value; }).get();
        currentLabel.attr('data-display-fields', keys.join(','));
    });
    // 可选范围：模式与参照对象 / selection scope: mode and reference
    $(document).on('change', '#form-scope-mode', function () {
        if (!currentLabel) { return; }
        var mode = $(this).val() || '';
        if (mode) {
            currentLabel.attr('data-scope-mode', mode);
        } else {
            currentLabel.removeAttr('data-scope-mode').removeAttr('data-scope-ref');
        }
        renderScopeRef(mode, readDataAttr(currentLabel, 'scope-ref', ''));
    });
    // #form-multiple-wrapper 由专用处理器维护（同时更新控件 mode）/ handled by a dedicated handler
    $(document).on('input', '#form-related-company', function () {
        if (currentLabel) { currentLabel.attr('data-related-company', $(this).val()); }
    });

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
    $(document).on('input', '#form-scale', function () { if (currentLabel) { currentLabel.attr('data-scale', $(this).val()); } });
    $(document).on('input', '#form-min', function () { if (currentLabel) { currentLabel.attr('data-min', $(this).val()); } });
    $(document).on('input', '#form-max', function () { if (currentLabel) { currentLabel.attr('data-max', $(this).val()); } });
    $(document).on('input', '#form-currency', function () { if (currentLabel) { currentLabel.attr('data-currency', $(this).val()); } });
    $(document).on('input', '#form-duration-from', function () { if (currentLabel) { currentLabel.attr('data-from-field', $(this).val()); } });
    $(document).on('input', '#form-duration-to', function () { if (currentLabel) { currentLabel.attr('data-to-field', $(this).val()); } });
    $(document).on('change', '#form-duration-unit', function () { if (currentLabel) { currentLabel.attr('data-unit', $(this).val()); } });
    bindOrgSwitch('#form-grouping-wrapper', 'grouping');
    bindOrgSwitch('#form-uppercase-wrapper', 'show-uppercase');
    bindOrgSwitch('#form-duration-editable-wrapper', 'duration-editable');

    // 显示条件：打开右侧抽屉编辑 / show-condition: open the right drawer
    $(document).on('click', '#form-condition-edit', function () {
        openConditionEditor();
    });

    // 标题卡片配置变更 / section config change handlers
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
    $(document).on('input', '#form-formula', function () {
        if (currentLabel) { currentLabel.attr('data-formula-expr', $(this).val()); }
    });

    // 复选框选项编辑：即时写回 data-choices 并重绘画布 / checkbox choices: persist and repaint
    $(document).on('input', '#form-choices', function () {
        if (!currentLabel) { return; }
        var list = parseChoicesText($(this).val());
        writeChoiceNodes(list);
        applyChoicesToCanvas(list);
    });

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
    $(document).on('input', '#form-relation-source', function () {
        if (currentLabel) { currentLabel.attr('data-relation-source', $(this).val()); }
    });
    $(document).on('input', '#form-relation-column', function () {
        if (currentLabel) { currentLabel.attr('data-relation-column', $(this).val()); }
    });
    $(document).on('input', '#form-ai-prompt', function () {
        if (currentLabel) { currentLabel.attr('data-ai-prompt', $(this).val()); }
    });
    $(document).on('input', '#form-ai-role', function () {
        if (currentLabel) { currentLabel.attr('data-ai-role', $(this).val()); }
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

    $(document).ready(function() {
        init();
        applyWidgetBackgrounds();
        applyColSpanStyles();
    });
})();
