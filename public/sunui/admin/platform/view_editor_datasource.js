(function() {
  'use strict';

  var activeComponent = null;

  $(document).on('componentSelected', function(e, component) {
    activeComponent = component;
  });

  $(document).on('componentDeselected', function() {
    activeComponent = null;
  });

  // 控件预览 HTML（设计画布中展示的占位控件）/ widget preview HTML shown on the design canvas.
  function getWidgetHtml(fieldType) {
    switch (fieldType) {
      case 'text':
        return '<div class="ef-textarea-wrapper ef-textarea-rounded"><textarea class="ef-textarea" rows="3" style="min-height: 82px;"></textarea></div>';
      case 'boolean':
      case 'switch':
        return '<button type="button" role="switch" aria-checked="false" class="ef-switch ef-switch-type-circle"><span class="ef-switch-handle"><span class="ef-switch-handle-icon"></span></span></button>';
      case 'date':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium date-picker" readonly placeholder="' + esc(t('formControl.pickDate')) + '"><i class="fa-regular fa-calendar ef-input-icon-btn is-static"></i></span>';
      case 'datetime':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium datetime-picker" readonly placeholder="' + esc(t('formControl.pickDateTime')) + '"><i class="fa-regular fa-calendar-days ef-input-icon-btn is-static"></i></span>';
      case 'time':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium time-picker" readonly placeholder="' + esc(t('formControl.pickTime')) + '"><i class="fa-regular fa-clock ef-input-icon-btn is-static"></i></span>';
      case 'week':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickWeek')) + '"><i class="fa-regular fa-calendar-plus ef-input-icon-btn is-static"></i></span>';
      case 'month':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickMonth')) + '"><i class="fa-regular fa-calendar-minus ef-input-icon-btn is-static"></i></span>';
      case 'daterange':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium daterange-picker" readonly placeholder="' + esc(t('formControl.pickDateRange')) + '"><i class="fa-regular fa-calendar ef-input-icon-btn is-static"></i></span>';
      case 'datetimerange':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium datetimerange-picker" readonly placeholder="' + esc(t('formControl.pickDateTimeRange')) + '"><i class="fa-regular fa-calendar-days ef-input-icon-btn is-static"></i></span>';
      case 'country':
        return selectPreview(t('formControl.pickCountry'));
      case 'language':
        return selectPreview(t('formControl.pickLanguage'));
      case 'locale':
        return selectPreview(t('formControl.pickLocale'));
      case 'timezone':
        return selectPreview(t('formControl.pickTimezone'));
      case 'currency':
        return selectPreview(t('formControl.pickCurrency'));
      case 'integer':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.intPlaceholder')) + '"></span>';
      case 'percent':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px; display: flex; align-items: center;"><input type="text" class="ef-input ef-input-size-medium" inputmode="decimal" data-percent="1" data-scale="0" min="0" max="100" placeholder="' + esc(t('formControl.intPlaceholder')) + '" style="padding-right: 22px;"><span style="margin-left: -22px; color: #94a3b8; pointer-events: none;">%</span></span>';
      case 'email':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.emailPlaceholder')) + '"></span>';
      case 'url':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.urlPlaceholder')) + '"></span>';
      case 'tel':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.telPlaceholder')) + '"></span>';
      case 'password':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="password" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.passwordPlaceholder')) + '"></span>';
      case 'passwordConfirm':
        return '<span style="display:flex;flex-direction:column;gap:6px;">' +
          '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="password" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.passwordPlaceholder')) + '"></span>' +
          '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="password" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.passwordConfirmPlaceholder')) + '"></span></span>';
      case 'color':
        return '<span class="ef-color-control">' +
          '<input type="color" class="ef-color-input" value="#3370ff">' +
          '<input type="text" class="ef-color-text" value="#3370FF" maxlength="7" spellcheck="false" autocomplete="off">' +
          '</span>';
      case 'file':
        return uploadPreview(t('formControl.uploadFile'), 'fa-solid fa-file-arrow-up');
      case 'entityRef':
        return selectPreview(t('formControl.pickEntity'));
      case 'treeSelect':
        return '<div style="border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;font-size:12px;color:#64748b;"><div><i class="fa-solid fa-caret-right" style="margin-right:4px;"></i>' + esc(t('formControl.treePlaceholder')) + '</div></div>';
      case 'transfer':
        return '<div style="display:flex;gap:6px;align-items:center;"><div style="flex:1;height:48px;border:1px solid #e2e8f0;border-radius:4px;"></div><i class="fa-solid fa-right-left" style="color:#94a3b8;"></i><div style="flex:1;height:48px;border:1px solid #e2e8f0;border-radius:4px;"></div></div>';
      case 'relationSummary':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.summaryPlaceholder')) + '"></span>';
      case 'tags':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.tagsPlaceholder')) + '"></span>';
      case 'staticText':
        return '<span style="color:#334155;font-size:13px;">' + esc(t('formControl.descriptionPlaceholder')) + '</span>';
      case 'badge':
        return '<span class="ef-label ef-label-primary">' + esc(t('formControl.badgePlaceholder')) + '</span>';
      case 'progress':
        return '<div class="ef-progress" data-show-text="right" data-state="ok">' +
          '<div class="ef-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="60">' +
          '<div class="ef-progress-fill" style="width:60%;background:#3370ff;"></div></div>' +
          '<span class="ef-progress-text">60%</span></div>';
      case 'autoNumber':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly value="NO-20260101-0001"></span>';
      case 'signature':
        return '<div style="border:1px dashed #cbd5e1;border-radius:6px;height:72px;background:#fff;color:#cbd5e1;display:flex;align-items:center;justify-content:center;font-size:12px;"><i class="fa-solid fa-signature" style="margin-right:6px;"></i>' + esc(t('formControl.signaturePlaceholder')) + '</div>';
      case 'aiFill':
        return '<button type="button" class="btn primary small" style="pointer-events:none;"><i class="fa-solid fa-wand-magic-sparkles" style="margin-right:4px;"></i>' + esc(t('formControl.aiFill')) + '</button>';
      case 'regionAddress':
        return '<div style="display:flex;gap:6px;"><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"><span class="ef-select-view-value" style="color:#94a3b8;">' + esc(t('formControl.regionProvince')) + '</span></span><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"><span class="ef-select-view-value" style="color:#94a3b8;">' + esc(t('formControl.regionCity')) + '</span></span><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"><span class="ef-select-view-value" style="color:#94a3b8;">' + esc(t('formControl.regionDistrict')) + '</span></span></div>';
      case 'address':
        return '<div style="display:flex;flex-direction:column;gap:6px;"><div style="display:flex;gap:6px;"><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"></span><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"></span><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"></span></div><span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:32px;display:block;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.addressDetailPlaceholder')) + '"></span></div>';
      case 'collection':
        return '<div style="border:1px dashed #cbd5e1;border-radius:6px;padding:8px;font-size:12px;color:#94a3b8;">' +
          '<div style="display:flex;gap:8px;padding:4px 6px;border-bottom:1px solid #eef2f7;">' +
          '<span style="flex:1">' + esc(t('formControl.colColumn')) + ' 1</span>' +
          '<span style="flex:1">' + esc(t('formControl.colColumn')) + ' 2</span></div>' +
          '<div style="display:flex;gap:8px;padding:6px 6px 2px;"><span style="flex:1">—</span><span style="flex:1">—</span></div>' +
          '<div style="margin-top:4px;color:#3370ff;"><i class="fa-solid fa-plus"></i> ' + esc(t('formControl.colAddRow')) + '</div></div>';
      case 'section':
        return '<div style="width:100%;font-weight:600;color:#1e293b;font-size:15px;">' + esc(t('formControl.sectionTitlePlaceholder')) + '<div style="height:1px;background:#e2e8f0;margin:6px 0;"></div></div>';
      case 'duration':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.autoCalc')) + '"></span>';
      case 'company':
        return companyPreview(t('formControl.pickCompany'));
      case 'department':
        return departmentPreview(t('formControl.pickDepartment'));
      case 'user':
        return userPreview(t('formControl.userSearchPlaceholder'));
      case 'positionLevel':
        return orgPreview(t('formControl.pickPositionLevel'), 'fa-solid fa-layer-group');
      case 'position':
        return orgPreview(t('formControl.pickPosition'), 'fa-solid fa-id-badge');
      case 'radio':
        return '<span class="ef-radio-group">' + optionPreview('radio') + '</span>';
      case 'checkbox':
        return '<span class="ef-checkbox-group">' + choicePreview('checkbox', [
          { value: 'option_1', label: t('formControl.optionLabel') + '1' },
          { value: 'option_2', label: t('formControl.optionLabel') + '2' }
        ]) + '</span>';
      case 'select':
        return '<span class="ef-select-view ef-select-view-single ef-select-view-size-medium"><span class="ef-select-view-value" style="color:#94a3b8;">' + esc(t('formControl.pickPlaceholder')) + '</span><i class="fa-solid fa-caret-down" style="margin-left:6px;color:#94a3b8;"></i></span>';
      case 'cascadeSelect':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickCascade')) + '"></span>';
      case 'multiLevelSelect':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickMultiLevel')) + '"></span>';
      case 'dataSource':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickDataSource')) + '"></span>';
      case 'relatedForm':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickRelatedForm')) + '"></span>';
      case 'formula':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.autoFormula')) + '"></span>';
      case 'image':
        return uploadPreview(t('formControl.uploadImage'), 'fa-regular fa-image');
      case 'attachment':
        return uploadPreview(t('formControl.uploadAttachment'), 'fa-solid fa-paperclip');
      case 'location':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px; display:flex; align-items:center;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickLocation')) + '"><i class="fa-solid fa-location-dot" style="margin-left:-24px;color:#94a3b8;pointer-events:none;"></i></span>';
      case 'embed':
        return '<span class="ef-form-widget-embed-note" style="color:#94a3b8;font-size:12px;">' + esc(t('formControl.embedHidden')) + '</span>';
      case 'descriptionText':
        return '<span style="color:#334155;font-size:13px;">' + esc(t('formControl.descriptionPlaceholder')) + '</span>';
      case 'link':
        return '<a href="javascript:void(0)" class="ef-link">' + esc(t('formControl.linkPlaceholder')) + '</a>';
      case 'divider':
        return '<hr style="border:none;border-top:1px dashed #cbd5e1;margin:8px 0;">';
      default:
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" clearable="true"></span>';
    }
  }

  function selectPreview(placeholder) {
    return '<span class="ef-select-view ef-select-view-single ef-select-view-size-medium" style="display:inline-flex;align-items:center;min-height:36px;">' +
      '<span class="ef-select-view-value" style="color:#94a3b8;">' + esc(placeholder) + '</span>' +
      '<i class="fa-solid fa-caret-down" style="margin-left:6px;color:#94a3b8;"></i></span>';
  }

  function orgPreview(placeholder, icon) {
    return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px; display:flex; align-items:center;">' +
      '<input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(placeholder) + '">' +
      '<i class="' + icon + '" style="margin-left:-22px;color:#94a3b8;pointer-events:none;"></i></span>';
  }

  var _svgSearch = '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-icon-search" stroke-width="4" stroke-linecap="butt" stroke-linejoin="miter"><path d="M33.072 33.071c6.248-6.248 6.248-16.379 0-22.627-6.249-6.249-16.38-6.249-22.628 0-6.248 6.248-6.248 16.379 0 22.627 6.248 6.248 16.38 6.248 22.628 0Zm0 0 8.485 8.485"></path></svg>';

  // 部门选择器预览：与框架部门选择器结构一致 / department selector preview (matches the framework control)
  function departmentPreview(placeholder) {
    var id = 'dept_' + Math.random().toString(36).slice(2, 9);
    var cid = id + '_c';
    return '<div class="ef-deparment-element">'
      + '<span class="ef-department-view-single ef-department ef-department-view ef-department-view-size-medium ef-department-view-search ef-input-rounded" style="width:100%;text-align:left;" chosen="false" id="' + id + '" contentid="' + cid + '" data-search-url="/api/admin/org/department/searchByKey" data-modal-url="/admin/org/department/singleSelect">'
      + '<div class="ef-department-selection-container">'
      + '<div class="ef-department-selection"><span class="ef-department-selection-span"><ul></ul></span></div>'
      + '<input class="ef-department-view-input" placeholder="' + esc(placeholder) + '" mode="single" chose="false">'
      + '<input type="hidden" value="">'
      + '</div>'
      + '<span class="ef-department-view-value ef-department-view-value-hidden"></span>'
      + '<span class="ef-department-view-suffix show-department-modal"><span class="ef-department-view-icon">' + _svgSearch + '</span></span>'
      + '</span></div>'
      + '<div class="ef-trigger-popup ef-trigger-position-bl" trigger-placement="bl" style="z-index:1001;pointer-events:auto;min-width:260px;width:fit-content;" id="' + cid + '" parentid="' + id + '"><div class="ef-trigger-popup-wrapper"><div class="ef-trigger-content"><div class="ef-department-dropdown"><div class="ef-scrollbar ef-scrollbar-type-embed"><div class="ef-scrollbar-container ef-department-dropdown-list-wrapper"><ul class="ef-department-dropdown-list"></ul></div></div></div></div></div></div>';
  }

  // 公司选择器预览：框架已实现的公司选择器（通用范围选择器，types=company）
  // Company selector preview: the framework's dedicated company selector (scope selector, types=company).
  function companyPreview(placeholder) {
    var id = 'comp_' + Math.random().toString(36).slice(2, 9);
    return '<div class="ef-org-selector-wrap">'
      + '<div class="ef-org-selector" data-types="company" data-multiple="0" data-value="" data-target="' + id + '" data-placeholder="' + esc(placeholder) + '"></div>'
      + '<input type="hidden" id="' + id + '" name="" value="">'
      + '</div>';
  }

  // 用户选择器预览：结构与真实用户选择器一致（含搜索结果下拉面板，输入关键字自动补齐）
  // User-selector preview matching the real control, including its search-result dropdown panel.
  function userPreview(placeholder) {
    var id = 'user_' + Math.random().toString(36).slice(2, 9);
    var cid = id + '_c';
    return '<span class="ef-user-view-single ef-user ef-user-view ef-user-view-size-medium ef-user-view-search ef-input-rounded" style="width:100%;" chosen="false" id="' + id + '" contentid="' + cid + '" data-search-url="/api/admin/org/user/searchByKey" data-modal-url="/admin/org/user/singleSelect">'
      + '<div class="ef-user-selection-container">'
      + '<div class="ef-user-selection"><span class="ef-user-selection-span"><ul></ul></span></div>'
      + '<input class="ef-user-view-input" placeholder="' + esc(placeholder) + '" mode="single" chose="false">'
      + '<input type="hidden" value="">'
      + '</div>'
      + '<span class="ef-user-view-value ef-user-view-value-hidden"></span>'
      + '<span class="ef-user-view-suffix show-user-modal"><span class="ef-user-view-icon">' + _svgSearch + '</span></span>'
      + '</span>'
      + '<div class="ef-trigger-popup ef-trigger-position-bl" trigger-placement="bl" style="z-index:1001;pointer-events:auto;min-width:300px;width:100%;display:none;" id="' + cid + '" parentid="' + id + '">'
      + '<div class="ef-trigger-popup-wrapper"><div class="ef-trigger-content"><div class="ef-user-dropdown">'
      + '<div class="ef-scrollbar ef-scrollbar-type-embed"><div class="ef-scrollbar-container ef-user-dropdown-list-wrapper">'
      + '<ul class="ef-user-dropdown-list"></ul>'
      + '</div></div></div></div></div></div>';
  }

  function uploadPreview(text, icon) {
    return '<span class="ef-upload-zone" style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border:1px dashed #cbd5e1;border-radius:6px;color:#94a3b8;font-size:12.5px;">' +
      '<i class="' + icon + '"></i>' + esc(text) + '</span>';
  }

  var _checkboxSvg = '<svg aria-hidden="true" focusable="false" viewBox="0 0 1024 1024" width="200" height="200" fill="currentColor" class="ef-checkbox-icon-check"><path d="M877.44815445 206.10060629a64.72691371 64.72691371 0 0 0-95.14856334 4.01306852L380.73381888 685.46812814 235.22771741 533.48933518a64.72691371 64.72691371 0 0 0-92.43003222-1.03563036l-45.82665557 45.82665443a64.72691371 64.72691371 0 0 0-0.90617629 90.61767965l239.61903446 250.10479331a64.72691371 64.72691371 0 0 0 71.19960405 15.14609778 64.33855261 64.33855261 0 0 0 35.08198741-21.23042702l36.24707186-42.71976334 40.5190474-40.77795556-3.36579926-3.49525333 411.40426297-486.74638962a64.72691371 64.72691371 0 0 0-3.88361443-87.64024149l-45.3088404-45.43829334z" p-id="840"></path></svg>';

  // 复选框选项预览：与运行时/框架主题一致的 label.ef-checkbox 结构
  // Checkbox option preview: same label.ef-checkbox structure as the framework theme.
  function choicePreview(kind, options) {
    if (kind !== 'checkbox') { return optionPreview(kind); }
    var html = '';
    (options || []).forEach(function (opt) {
      var value = String(opt.value != null ? opt.value : (opt.label || ''));
      var label = String(opt.label != null ? opt.label : value);
      var checked = !!opt.checked;
      html += '<label class="ef-checkbox' + (checked ? ' ef-checkbox-checked' : '') + '">'
        + '<input type="checkbox" class="ef-checkbox-target" value="' + esc(value) + '"' + (checked ? ' checked' : '') + '>'
        + '<span class="ef-icon-hover ef-checkbox-icon-hover' + (checked ? ' ef-icon-hover-disabled' : '') + '">'
        + '<div class="ef-checkbox-icon">' + (checked ? _checkboxSvg : '') + '</div></span>'
        + '<span class="ef-checkbox-label">' + esc(label) + '</span>'
        + '</label>';
    });
    return html;
  }

  function optionPreview(kind) {
    var html = '';
    for (var i = 0; i < 2; i++) {
      html += '<label style="display:inline-flex;align-items:center;gap:4px;margin-right:12px;color:#64748b;font-size:12.5px;">' +
        '<input type="' + kind + '" disabled> ' + esc(t('formControl.optionLabel')) + (i + 1) + '</label>';
    }
    return html;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function bindFieldToRow($row, fieldName, fieldType, label) {
    $row.find('.ef-form-label').each(function() {
      $(this).attr('data-field-name', fieldName).find('label').text(label);
    });
    $row.find('.ef-form-widget').each(function() {
      var $widget = $(this);
      $widget.attr('data-field-name', fieldName).attr('data-field-type', fieldType);
      var hasRealContent = $widget.children().not('.ef-component-close-btn').not('.unbound-placeholder').length > 0;
      if (!hasRealContent) {
        $widget.empty();
        $widget.append(getWidgetHtml(fieldType));
      }
      if (fieldType === 'progress' && window.efInitProgressWidget) { window.efInitProgressWidget($widget); }
      if (fieldType === 'color' && window.efInitColorWidget) { window.efInitColorWidget($widget); }
      if (fieldType === 'percent' && window.efInitPercentWidget) { window.efInitPercentWidget($widget); }
      if (fieldType === 'checkbox' && window.efInitCheckboxWidget) { window.efInitCheckboxWidget($widget); }
    });
    if ($row.find('> .drag-handle').length === 0) {
      $row.prepend('<div class="drag-handle" draggable="true"><i class="fa fa-grip-vertical"></i></div>');
    }
  }

  function findExistingRowByType(fieldType) {
    var $rows = $('.editor-field-row');
    var $match = $rows.filter(function() {
      return $(this).find('.ef-form-widget').data('field-type') === fieldType;
    });
    if ($match.length) return $match.first();
    var $any = $rows.filter(function() {
      return $(this).find('.ef-form-widget').data('field-type');
    });
    return $any.length ? $any.first() : null;
  }

  function buildEmptyRow() {
    var $newRow = $([
      '<div class="ef-row ef-row-align-start ef-row-justify-start ef-form-item ef-form-item-layout-horizontal editor-field-row">',
        '<div class="ef-col ef-col-8 ef-form-item-label-col editor-col">',
          '<div class="ef-component ef-form-label">',
            '<label class="ef-form-item-label"></label>',
          '</div>',
        '</div>',
        '<div class="ef-col ef-col-16 ef-form-item-wrapper-col editor-col">',
          '<div class="ef-form-item-content-wrapper">',
            '<div class="ef-form-item-content ef-form-item-content-flex">',
              '<div class="ef-component ef-form-widget">',
              '</div>',
            '</div>',
          '</div>',
        '</div>',
      '</div>'
    ].join(''));
    $newRow.prepend('<div class="drag-handle" draggable="true"><i class="fa fa-grip-vertical"></i></div>');
    return $newRow;
  }

  function appendRow($newRow) {
    var $itemBlock = $('.item-block').last();
    if ($itemBlock.length) {
      $itemBlock.closest('.ef-row').before($newRow);
    } else {
      $('.section-content').append($newRow);
    }
  }

  function createBoundRow(fieldName, fieldType, label, opts) {
    opts = opts || {};
    var $newRow;
    var $template = opts.fresh ? null : findExistingRowByType(fieldType);

    if ($template) {
      $newRow = $template.clone(true, true);
      $newRow.removeAttr('style').removeClass('dragging drop-target');
    } else {
      $newRow = buildEmptyRow();
    }

    bindFieldToRow($newRow, fieldName, fieldType, label);
    appendRow($newRow);

    if (!opts.silent && window.$.alert) {
      window.$.alert.success('\u5df2\u7ed1\u5b9a\u5b57\u6bb5: ' + label);
    }

    return $newRow;
  }

  // 生成独立控件字段名（与实体属性名不冲突）/ generate a field name for a standalone control.
  function generateFieldName(fieldType) {
    var base = 'f_' + String(fieldType).replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
    var n = 1;
    $('.editor-field-row').each(function() {
      var nm = $(this).find('.ef-form-widget').attr('data-field-name') || '';
      if (nm.indexOf(base + '_') === 0) {
        var k = parseInt(nm.substring((base + '_').length), 10);
        if (!isNaN(k) && k >= n) n = k + 1;
      }
    });
    return base + '_' + n;
  }

  function selectRow($row) {
    if (!$row || !$row.length) return;
    var $widget = $row.find('.ef-form-widget');
    if (!$widget.length) return;
    $('.ef-component').removeClass('selected');
    $widget.addClass('selected');
    $(document).trigger('componentSelected', [$widget[0]]);
  }

  // 供「表单控件」调色板调用：创建独立控件字段 / called by the form-control palette.
  window.efCreateFormField = function(fieldType, label) {
    var fieldName = generateFieldName(fieldType);
    var $row = createBoundRow(fieldName, fieldType, label, { fresh: true, silent: true });
    selectRow($row);
    if (window.efPromptFieldAlias) { window.efPromptFieldAlias(); }
    return fieldName;
  };

  // 供画布拖拽到表格单元格等场景使用：返回单个控件预览 HTML / 生成字段名
  // Exposed for dropping a control into a table cell etc.: widget preview HTML / field name.
  window.efFormWidgetHtml = function (fieldType) { return getWidgetHtml(fieldType); };
  window.efNewFieldName = function (fieldType) { return generateFieldName(fieldType); };

  $(document).on('click', '.model-properties table tr td', function(e) {
    e.stopPropagation();

    var $td = $(this);
    var $tr = $td.closest('tr');
    var fieldName = $tr.data('field-name');
    var fieldType = $tr.data('field-type');
    var label = $tr.data('label');
    var isLabelCell = $td.index() === 0;

    var $targetRow = null;
    if (activeComponent) {
      $targetRow = $(activeComponent).closest('.editor-field-row');
    }
    if (!$targetRow || !$targetRow.length) {
      $targetRow = $('.unbound-placeholder').closest('.editor-field-row').first();
    }
    if (!$targetRow || !$targetRow.length) {
      var $selectedCol = window.__selectedEmptyCol__ ? $(window.__selectedEmptyCol__) : null;
      if ($selectedCol && $selectedCol.length) {
        $targetRow = $selectedCol.closest('.editor-field-row');
      }
    }

    if ($targetRow && $targetRow.length) {
      if (isLabelCell) {
        var $label = $targetRow.find('.ef-form-label');
        if (!$label.length) {
          $targetRow.find('.ef-form-item-label-col')
            .append('<div class="ef-component ef-form-label"><label class="ef-form-item-label"></label></div>');
          $label = $targetRow.find('.ef-form-label');
        }
        $label.attr('data-field-name', fieldName).find('label').text(label);
        var $widget = $targetRow.find('.ef-form-widget');
        if ($widget.length) {
          $widget.attr('data-field-name', fieldName);
        }
      } else {
        var $widget = $targetRow.find('.ef-form-widget');
        if (!$widget.length) {
          $targetRow.find('.ef-form-item-content-flex')
            .append('<div class="ef-component ef-form-widget"></div>');
        }
        bindFieldToRow($targetRow, fieldName, fieldType, label);
      }

      // 清除空列选中状态
      $('.editor-col.selected').removeClass('selected');
      window.__selectedEmptyCol__ = null;
    } else {
      createBoundRow(fieldName, fieldType, label);
    }

    if (window.$.alert) {
      window.$.alert.success('\u5df2\u7ed1\u5b9a\u5b57\u6bb5: ' + label);
    }
  });

  // 统一组件目录：点击表单控件（kind=field）新建独立控件 / unified catalog: click a field control
  $(document).on('click', '.designer-palette .palette-item[data-kind="field"]', function() {
    var fieldType = $(this).data('field-type') || $(this).attr('data-field-type');
    var label = $(this).data('label') || fieldType;
    if (!fieldType) return;
    window.efCreateFormField(fieldType, label);
  });
  // 进度条：设计画布的默认配置与即时预览 / progress bar defaults & canvas preview
  var PROGRESS_DEFAULTS = {
    'progress-source': 'fixed',
    'progress-value': '0.6',
    'progress-scale': 'ratio',
    'progress-show-text': 'right',
    'progress-decimals': '0',
    'progress-height': '8',
    'progress-rounded': 'true',
    'progress-color': '#3370ff',
    'progress-track-color': '#e2e8f0',
    'progress-empty-text': '\u2014'
  };

  function ensureProgressDefaults($w) {
    Object.keys(PROGRESS_DEFAULTS).forEach(function (key) {
      if ($w.attr('data-' + key) === undefined) {
        $w.attr('data-' + key, PROGRESS_DEFAULTS[key]);
      }
    });
  }

  function progressPreviewPercent($w) {
    var source = $w.attr('data-progress-source') || 'fixed';
    var scale = $w.attr('data-progress-scale') || 'ratio';
    if (source === 'fixed') {
      var value = parseFloat($w.attr('data-progress-value'));
      if (isNaN(value)) { return null; }
      return scale === 'ratio' ? value * 100 : value;
    }
    // 绑定字段/比值在设计态没有真实数据：用示例值 / sample value in design mode
    return 60;
  }

  // 初始化单个进度条控件（补齐默认属性并绘制画布预览）
  // Initialize one progress widget: fill defaults and paint the canvas preview.
  window.efInitProgressWidget = function ($w) {
    if (!$w || !$w.length) { return; }
    ensureProgressDefaults($w);
    if (window.efPaintProgress) {
      window.efPaintProgress($w, progressPreviewPercent($w));
    }
  };

  function hydrateProgressWidgets() {
    $('.ef-form-widget[data-field-type="progress"]').each(function () {
      window.efInitProgressWidget($(this));
    });
  }
  window.efHydrateProgressWidgets = hydrateProgressWidgets;

  // 颜色控件：把旧版静态色块升级为可交互的色块 + 十六进制文本
  // Color field: upgrade legacy static swatches to an interactive swatch + hex text.
  function hydrateColorWidgets() {
    $('.ef-form-widget[data-field-type="color"]').each(function () {
      if (window.efInitColorWidget) { window.efInitColorWidget($(this)); }
    });
  }
  window.efHydrateColorWidgets = hydrateColorWidgets;

  // 百分比控件：补齐 inputmode/min/max/data-scale，并绑定失焦/提交规范化
  // Percentage field: set input hints and bind blur/submit normalization.
  function hydratePercentWidgets() {
    $('.ef-form-widget[data-field-type="percent"]').each(function () {
      if (window.efInitPercentWidget) { window.efInitPercentWidget($(this)); }
    });
  }
  window.efHydratePercentWidgets = hydratePercentWidgets;

  // 复选框：从 data-choices 或现有 DOM 提取选项，升级为框架主题结构
  // Checkbox: read choices from data-choices or the existing DOM and upgrade to the theme markup.
  function readCheckboxChoices($w) {
    var list = [];
    $w.find('label').each(function () {
      var $label = $(this);
      var $input = $label.find('input[type="checkbox"]').first();
      var label = $label.find('.ef-checkbox-label').first().text().trim();
      if (!label) { label = $label.text().trim(); }
      var value = $input.length ? String($input.attr('value') || '') : '';
      if (!value) { value = label; }
      if (label || value) { list.push({ value: value, label: label || value }); }
    });
    return list;
  }

  window.efRenderCheckboxGroup = function ($w, choices) {
    if (!$w || !$w.length) { return; }
    var list = [];
    (choices || []).forEach(function (c) {
      if (!c) { return; }
      var value = String(c.value != null ? c.value : (c.label != null ? c.label : ''));
      var label = String(c.label != null ? c.label : value);
      if (value === '' && label === '') { return; }
      list.push({ value: value || label, label: label || value });
    });
    if (!list.length) { return; }
    $w.attr('data-choices', JSON.stringify(list));
    var $keep = $w.children('.ef-component-close-btn, .ef-widget-delete-btn').detach();
    $w.empty().append('<span class="ef-checkbox-group">' + choicePreview('checkbox', list) + '</span>');
    if ($keep.length) { $w.append($keep); }
  };

  window.efInitCheckboxWidget = function ($w) {
    if (!$w || !$w.length) { return; }
    $w = $w.first();
    var choices = null;
    try { choices = JSON.parse($w.attr('data-choices') || 'null'); } catch (e) { choices = null; }
    if (!Array.isArray(choices) || !choices.length) {
      choices = readCheckboxChoices($w);
    }
    if (!choices.length) {
      choices = [
        { value: 'option_1', label: t('formControl.optionLabel') + '1' },
        { value: 'option_2', label: t('formControl.optionLabel') + '2' }
      ];
    }
    $w.attr('data-choices', JSON.stringify(choices));
    if (!$w.find('.ef-checkbox-group').length || !$w.find('.ef-checkbox-target').length) {
      var $keep = $w.children('.ef-component-close-btn, .ef-widget-delete-btn').detach();
      $w.empty().append('<span class="ef-checkbox-group">' + choicePreview('checkbox', choices) + '</span>');
      if ($keep.length) { $w.append($keep); }
    }
  };

  function hydrateCheckboxWidgets() {
    $('.ef-form-widget[data-field-type="checkbox"]').each(function () {
      window.efInitCheckboxWidget($(this));
    });
  }
  window.efHydrateCheckboxWidgets = hydrateCheckboxWidgets;

  // 画布中已保存的组织类控件（用户/部门/公司）若是旧占位样式，替换为框架真实选择器结构
  // Upgrade saved org controls (user/department/company) to the framework selectors.
  function hydrateOrgWidgets() {
    $('.ef-form-widget[data-field-type="user"]').each(function () {
      var $w = $(this);
      if (!$w.find('.ef-user-view-single').length) { $w.empty().append(getWidgetHtml('user')); }
      $w.find('.ef-user-view').toggleClass('ef-input-rounded', $w.attr('data-rounded') !== 'false');
      $w.find('.ef-user-view-input').attr('mode', $w.attr('data-multiple') === 'true' ? 'multiple' : 'single');
    });
    $('.ef-form-widget[data-field-type="department"]').each(function () {
      var $w = $(this);
      if (!$w.find('.ef-department-view-single').length) { $w.empty().append(getWidgetHtml('department')); }
      $w.find('.ef-department-view').toggleClass('ef-input-rounded', $w.attr('data-rounded') !== 'false');
      $w.find('.ef-department-view-input').attr('mode', $w.attr('data-multiple') === 'true' ? 'multiple' : 'single');
    });
    // 多选部门：初始化“一键清空”按钮 / init the clear-all button for multiple-select controls
    if (window.efSetupDeptClearAll) { window.efSetupDeptClearAll(); }
    $('.ef-form-widget[data-field-type="company"]').each(function () {
      var $w = $(this);
      if (!$w.find('.ef-org-selector').length) { $w.empty().append(getWidgetHtml('company')); }
      var $sel = $w.find('.ef-org-selector');
      $sel.attr('data-multiple', $w.attr('data-multiple') === 'true' ? '1' : '0');
      // 通用范围选择器是空容器，需要实例化后才可见 / the scope selector is an empty container until instantiated
      if (window.EfScopeSelector && $sel.length && !$sel.data('efScopeInit')) {
        $sel.data('efScopeInit', true);
        try {
          new window.EfScopeSelector($sel[0], {
            types: ['company'],
            value: [],
            multiple: $w.attr('data-multiple') === 'true',
            placeholder: $sel.attr('data-placeholder') || undefined
          });
        } catch (err) { /* ignore */ }
      }
      $w.toggleClass('ef-widget-no-border', $w.attr('data-border') === 'false');
      $w.toggleClass('ef-widget-no-rounded', $w.attr('data-rounded') === 'false');
    });
  }
  window.efHydrateOrgWidgets = hydrateOrgWidgets;
  $(document).ready(hydrateOrgWidgets);
  $(document).ready(hydrateProgressWidgets);
  $(document).ready(hydrateColorWidgets);
  $(document).ready(hydratePercentWidgets);
  $(document).ready(hydrateCheckboxWidgets);
  $(document).on('cell-selection-changed', hydrateOrgWidgets);

})();
