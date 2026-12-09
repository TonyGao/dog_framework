/**
 * 数值范围校验 / Numeric range validation.
 *
 * 标准表单由服务端 Range 约束兜底；自定义表格布局/预览里保留的是设计时的静态
 * 输入框，不会自动走 Symfony 表单，因此这里统一补前端校验：
 * - 输入/失焦时校验并显示错误；
 * - 提交表单时拦截越界值；
 * - 设计器画布（#canvas）不显示错误，避免设计时干扰。
 *
 * Standard forms fall back to the server-side Range constraint. Custom table
 * layouts/previews keep the authored static input, so this shared script adds
 * the same check on input/blur and blocks out-of-range submissions.
 */
(function ($) {
  'use strict';

  // 带数值范围的控件类型 / numeric field types that support a range
  var TYPES = ['number', 'percent', 'money', 'integer', 'formula'];

  function isCanvas($widget) {
    return $widget.closest('#canvas').length > 0 && $('.component-panel').length > 0;
  }

  function inputOf($widget) {
    return $widget
      .find('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]), textarea')
      .first();
  }

  function wrapperOf($input) {
    var $wrapper = $input.closest('.ef-input-wrapper');
    return $wrapper.length ? $wrapper : $input;
  }

  function hasServerError($widget) {
    return $widget.find('.ui.pointing.red.label, .ef-form-error').length > 0;
  }

  function num(value) {
    if (value === undefined || value === null || String(value).trim() === '') { return null; }
    var n = parseFloat(String(value).replace(/,/g, ''));
    return isNaN(n) ? null : n;
  }

  /** 范围来自输入框 min/max，退回到控件的 data-min/data-max / bounds from input attrs or widget data */
  function bounds($widget, $input) {
    var min = num($input.attr('min'));
    var max = num($input.attr('max'));
    if (min === null) { min = num($widget.attr('data-min')); }
    if (max === null) { max = num($widget.attr('data-max')); }
    return { min: min, max: max };
  }

  function message(min, max) {
    var key = (min !== null && max !== null)
      ? 'formControl.rangeBetween'
      : (min !== null ? 'formControl.rangeMin' : 'formControl.rangeMax');
    try {
      var text = window.t ? window.t(key, { min: min, max: max }) : '';
      if (text && text !== key) { return text; }
    } catch (e) { /* ignore */ }
    if (min !== null && max !== null) { return 'Value must be between ' + min + ' and ' + max + '.'; }
    if (min !== null) { return 'Value must be at least ' + min + '.'; }
    return 'Value must be at most ' + max + '.';
  }

  function errorOf($widget) {
    var $error = $widget.children('.ef-field-error').first();
    if (!$error.length) {
      $error = $('<div class="ef-field-error" role="alert"></div>').appendTo($widget);
    }
    return $error;
  }

  function setState($widget, valid, min, max) {
    var $input = inputOf($widget);
    if (!$input.length) { return; }
    var $wrapper = wrapperOf($input);
    if (valid) {
      $wrapper.removeClass('ef-input-error');
      $widget.removeClass('ef-field-invalid');
      $widget.children('.ef-field-error').remove();
      $input.removeAttr('aria-invalid');
      return;
    }
    $wrapper.addClass('ef-input-error');
    $widget.addClass('ef-field-invalid');
    errorOf($widget).text(message(min, max));
    $input.attr('aria-invalid', 'true');
  }

  /** 校验单个数值控件；空值交给 required 处理 / validate one numeric widget; empty is left to required */
  function validateWidget($widget, options) {
    options = options || {};
    if (!$widget || !$widget.length) { return true; }
    if (isCanvas($widget)) { return true; }
    var $input = inputOf($widget);
    if (!$input.length || $input.is('[readonly]') || $input.is(':disabled')) { return true; }

    var range = bounds($widget, $input);
    if (range.min === null && range.max === null) { return true; }

    var value = String($input.val() == null ? '' : $input.val()).trim();
    if (value === '') {
      setState($widget, true);
      return true;
    }

    var n = num(value);
    var valid = n !== null
      && (range.min === null || n >= range.min)
      && (range.max === null || n <= range.max);

    if (!valid && hasServerError($widget)) {
      // 服务端已经渲染了错误，避免重复一条 / avoid a duplicate message when the server already rendered one.
      wrapperOf(inputOf($widget)).addClass('ef-input-error');
      $widget.addClass('ef-field-invalid');
      return false;
    }
    setState($widget, valid, range.min, range.max);
    if (!valid && options.focus) {
      $input.trigger('focus');
      var el = $widget[0];
      if (el && el.scrollIntoView) {
        try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* ignore */ }
      }
    }
    return valid;
  }

  function bind($widget) {
    if (!$widget.length || $widget.data('ef-range-bound')) { return; }
    $widget.data('ef-range-bound', true);
    var $input = inputOf($widget);
    if (!$input.length) { return; }

    $input.on('blur change', function () { validateWidget($widget); });
    $input.on('input', function () {
      if ($widget.hasClass('ef-field-invalid')) { validateWidget($widget); }
    });

    // 已有非空值时先校验一次（默认值/编辑回填）/ validate a pre-filled value once
    validateWidget($widget);
  }

  function init(root) {
    var $root = root ? $(root) : $(document);
    TYPES.forEach(function (type) {
      $root.find('.ef-form-widget[data-field-type="' + type + '"]').each(function () {
        bind($(this));
      });
    });
  }

  /**
   * 校验一个表单/容器内的所有数值范围控件 / validate every ranged widget in a form or container.
   * @returns {boolean}
   */
  window.efValidateRangeForm = function (root) {
    var $root = root ? (root.jquery ? root : $(root)) : $(document);
    var valid = true;
    var $first = null;
    TYPES.forEach(function (type) {
      $root.find('.ef-form-widget[data-field-type="' + type + '"]').each(function () {
        var $widget = $(this);
        if (!validateWidget($widget)) {
          valid = false;
          if (!$first) { $first = $widget; }
        }
      });
    });
    if ($first) { validateWidget($first, { focus: true }); }
    return valid;
  };

  window.efValidateRangeWidget = validateWidget;
  window.efInitRangeValidation = init;

  $(document).ready(function () {
    init();
    if (window.MutationObserver && document.body) {
      new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
          Array.prototype.forEach.call(mutation.addedNodes, function (node) {
            if (!node || node.nodeType !== 1) { return; }
            if (node.matches && node.matches('.ef-form-widget[data-field-type]')) {
              init(node);
            }
            if (node.querySelectorAll) { init(node); }
          });
        });
      }).observe(document.body, { childList: true, subtree: true });
    }
  });

  // 提交前统一校验；越界时阻止提交并聚焦第一个错误。
  // Validate before submit; block and focus the first out-of-range value.
  $(document).on('submit', 'form', function (event) {
    if (!window.efValidateRangeForm($(this))) {
      event.preventDefault();
    }
  });
})(window.jQuery);
