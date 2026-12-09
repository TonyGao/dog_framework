/**
 * 文字图形动态内容 / dynamic text for text graphics.
 *
 * 图形文字可以来自：
 * - 审批状态（draft / running / approved / rejected / canceled）；
 * - 控件字段值（{value} 占位）；
 * - 条件分支（复用 condition.js 的条件模型，从上到下匹配第一个命中的文本）。
 *
 * 设计态（编辑器画布）显示可读的预览：审批状态用「预览状态」，字段显示「字段值」，
 * 条件显示第一个分支文本；运行态才按真实数据求值。无值/无命中时回退到图形默认文字。
 *
 * Graphic text can come from approval status, a field value, or conditional branches
 * (reusing condition.js models). The designer canvas shows a readable preview; the
 * runtime evaluates real values and falls back to the graphic's default text.
 */
(function ($) {
  'use strict';

  var DEFAULT_STATUS_KEYS = {
    draft: 'formFieldComp.graphicStatusDraft',
    running: 'formFieldComp.graphicStatusRunning',
    pending: 'formFieldComp.graphicStatusRunning',
    processing: 'formFieldComp.graphicStatusRunning',
    approved: 'formFieldComp.graphicStatusApproved',
    rejected: 'formFieldComp.graphicStatusRejected',
    canceled: 'formFieldComp.graphicStatusCanceled',
    cancelled: 'formFieldComp.graphicStatusCanceled'
  };

  var DEFAULT_STATUS_TEXT = {
    draft: 'Draft',
    running: 'In approval',
    pending: 'In approval',
    processing: 'In approval',
    approved: 'Approved',
    rejected: 'Rejected',
    canceled: 'Canceled',
    cancelled: 'Canceled'
  };

  function tr(key, fallback) {
    try {
      var value = window.t ? window.t(key) : '';
      if (value && value !== key) { return value; }
    } catch (e) { /* ignore */ }
    return fallback;
  }

  function parseJson(raw, fallback) {
    if (!raw) { return fallback; }
    try {
      var value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (e) {
      return fallback;
    }
  }

  function isBlank(value) {
    if (value === '' || value === null || value === undefined) { return true; }
    if (Array.isArray(value)) { return value.length === 0; }
    return false;
  }

  function isCanvas($g) {
    return $g.closest('#canvas').length > 0 && $('.component-panel').length > 0;
  }

  /** 读取控件字段值 / read the current value of a form control */
  function fieldValue(fieldName) {
    if (!fieldName) { return ''; }
    var $w = $('.ef-form-widget[data-field-name="' + fieldName + '"]').first();
    if (!$w.length) {
      $w = $('[data-field-name="' + fieldName + '"]').first();
    }
    if (!$w.length) { return ''; }

    // 组织类：标签同时提供 id 与名称 / org controls expose ids and labels
    var $tag = $w.find('.ef-user-selection-span a.ef-link, .ef-department-selection-span a.ef-link');
    if ($tag.length) {
      var items = [];
      $tag.each(function () {
        var text = String($(this).text() || '').trim();
        var id = String($(this).attr('id') || '').trim();
        if (text) { items.push(text); }
        if (id) { items.push(id); }
      });
      return items;
    }

    var $scope = $w.find('.ef-org-selector');
    if ($scope.length) {
      var raw = String($w.find('input[type="hidden"]').last().val() || '');
      var arr = parseJson(raw, []);
      if (Array.isArray(arr)) {
        return arr.map(function (item) {
          if (item && typeof item === 'object') { return String(item.name || item.id || ''); }
          return String(item);
        }).filter(function (item) { return item !== ''; });
      }
      return [];
    }

    var $sw = $w.find('[role="switch"]').add($w.find('.ef-switch')).first();
    if ($sw.length) { return String($sw.attr('aria-checked') === 'true'); }

    var $cb = $w.find('input[type="checkbox"]').first();
    if ($cb.length) { return String($cb.prop('checked')); }

    var $sel = $w.find('select').first();
    if ($sel.length) { return String($sel.val() == null ? '' : $sel.val()); }

    var $input = $w.find('input:not([type="hidden"]), textarea').first();
    if ($input.length) { return String($input.val() == null ? '' : $input.val()); }

    return String($w.text() || '').trim();
  }

  /** 审批状态来源 / approval status source */
  function approvalCode() {
    var value = window.efApprovalStatus;
    if (value && typeof value === 'object') {
      value = value.code || value.status || value.value || value.label || '';
    }
    if (typeof value === 'string' && value !== '') { return value; }

    var el = document.querySelector('[data-approval-status]');
    if (el) {
      var attr = el.getAttribute('data-approval-status');
      if (attr) { return attr; }
      var text = String(el.textContent || '').trim();
      if (text) { return text; }
    }

    var input = document.querySelector(
      'input[name="approval_status"], input[name="form[approval_status]"], ' +
      'input[name="status"], input[name="form[status]"]'
    );
    if (input && input.value) { return String(input.value); }

    try {
      var query = new URLSearchParams(window.location.search).get('status');
      if (query) { return query; }
    } catch (e) { /* ignore */ }

    return '';
  }

  function statusLabel(code, mapRaw) {
    if (isBlank(code)) { return ''; }
    var key = String(code).trim();
    var lower = key.toLowerCase();
    var map = parseJson(mapRaw, {}) || {};
    var mapped = map[key] || map[lower];
    if (mapped) { return String(mapped); }
    var i18nKey = DEFAULT_STATUS_KEYS[lower];
    if (i18nKey) { return tr(i18nKey, DEFAULT_STATUS_TEXT[lower] || key); }
    return key;
  }

  function applyTemplate(template, value) {
    var text = template ? String(template) : '{value}';
    return text.replace(/\{value\}|\{status\}/g, String(value == null ? '' : value));
  }

  function conditionBranches($g, canvasMode) {
    var branches = parseJson($g.attr('data-graphic-branches'), []);
    if (!Array.isArray(branches) || !branches.length) { return ''; }
    var evaluator = window.efEvalCondition;

    for (var i = 0; i < branches.length; i++) {
      var branch = branches[i] || {};
      var text = branch.text == null ? '' : String(branch.text);
      var model = branch.match;
      var hasCondition = model && Array.isArray(model.rules) && model.rules.length > 0;

      if (canvasMode) {
        // 设计态：优先展示第一个有文字的分支，便于看清最终效果。
        // Designer canvas: show the first branch with text so the result is visible.
        if (text !== '') { return text; }
        continue;
      }
      if (!hasCondition) { return text; }
      if (typeof evaluator !== 'function') { continue; }
      try {
        if (evaluator(model, fieldValue)) { return text; }
      } catch (e) { /* ignore a broken branch */ }
    }
    return '';
  }

  function fallbackText($g) {
    var fallback = $g.attr('data-graphic-fallback');
    if (fallback != null && fallback !== '') { return String(fallback); }
    return String($g.attr('data-graphic-text') || '');
  }

  /** 计算图形当前应显示的文字 / resolve the text a graphic should show now */
  window.efResolveGraphicText = function ($g) {
    if (!$g || !$g.length) { return ''; }
    var mode = $g.attr('data-graphic-bind') || 'static';
    var canvasMode = isCanvas($g);
    var fallback = fallbackText($g);

    if (mode === 'status') {
      var code = canvasMode
        ? ($g.attr('data-graphic-preview-status') || 'running')
        : approvalCode();
      var label = statusLabel(code, $g.attr('data-graphic-status-map'));
      if (label === '') { return fallback; }
      return applyTemplate($g.attr('data-graphic-bind-template') || '{value}', label);
    }

    if (mode === 'field') {
      var fieldName = $g.attr('data-graphic-bind-field') || '';
      if (canvasMode) {
        var placeholder = tr('formFieldComp.graphicBindValuePlaceholder', 'Field value');
        return applyTemplate($g.attr('data-graphic-bind-template') || '{value}', placeholder);
      }
      var value = fieldValue(fieldName);
      if (isBlank(value)) { return fallback; }
      // 多选/组织返回数组：用「、」连接 / join arrays for display
      var display = Array.isArray(value) ? value.join('、') : value;
      return applyTemplate($g.attr('data-graphic-bind-template') || '{value}', display);
    }

    if (mode === 'conditions') {
      var text = conditionBranches($g, canvasMode);
      return text === '' ? fallback : text;
    }

    return fallback;
  };

  /** 应用图形动态文字 / apply the resolved text to every bound graphic */
  window.efApplyGraphicBindings = function (root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-graphic[data-graphic-bind]').each(function () {
      var $g = $(this);
      if (($g.attr('data-graphic-bind') || 'static') === 'static') { return; }
      var $text = $g.find('.ef-graphic-text').first();
      if (!$text.length) { return; }
      var next = window.efResolveGraphicText($g);
      if (next == null) { next = ''; }
      if ($text.text() !== next) { $text.text(next); }
    });
  };

  /** 外部设置审批状态并刷新 / set approval status from the host page */
  window.efSetApprovalStatus = function (status) {
    window.efApprovalStatus = status;
    window.efApplyGraphicBindings();
  };

  /**
   * 自由定位横坐标按百分比还原 / restore free-position left from the stored percentage.
   *
   * 编辑器画布宽度会变化，同一 px 在不同宽度的预览页会左右漂移；相对百分比与
   * 编辑器保存时的容器宽度对应，运行期按当前容器宽度还原。
   * The editor canvas is responsive; the percentage keeps the stamp at the same
   * relative horizontal position in the preview/runtime container.
   */
  function applyFreeGraphicPositions(root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-graphic-free[data-graphic-x-percent]').each(function () {
      var $widget = $(this);
      if ($widget.closest('#canvas').length) { return; }
      if ($widget.closest('.ef-graphic-free-row').length) { return; }
      var percent = parseFloat($widget.attr('data-graphic-x-percent'));
      if (!isFinite(percent)) { return; }
      percent = Math.max(0, Math.min(100, percent));
      $widget.css('left', percent + '%');
    });
  }

  window.efApplyFreeGraphicPositions = applyFreeGraphicPositions;

  $(document).ready(function () {
    applyFreeGraphicPositions();
    window.efApplyGraphicBindings();
  });

  // 字段变化后重算；组织类控件没有原生事件，点击后再刷新。
  // Re-evaluate on field changes; org controls are refreshed after their clicks.
  $(document).on('change input keyup', '.ef-form-widget', function () {
    window.efApplyGraphicBindings();
  });
  $(document).on('click', [
    '.ef-user-option', '.close-chose-user', '.ef-user-selection-li-content',
    '.close-chose-department', '.ef-department-selection-li-content',
    '.scope-option', '.scope-clear-btn'
  ].join(', '), function () {
    setTimeout(function () { window.efApplyGraphicBindings(); }, 0);
  });
})(window.jQuery);
