/**
 * 邮箱格式校验 / Email format validation.
 *
 * 标准表单由 Symfony EmailType + 服务端 Email 约束校验；自定义表格布局/预览里
 * 保留的是设计时的静态输入框，不会自动走 Symfony 表单，因此这里统一补前端校验：
 * - 失焦/修改时校验并显示错误；
 * - 提交表单时拦截无效邮箱；
 * - 设计器画布（#canvas）不显示错误，避免设计时干扰。
 *
 * Standard forms validate through Symfony EmailType + the server Email constraint.
 * Custom table layouts/preview keep the authored static input, so this shared script
 * adds the same format check on blur/change and blocks invalid form submissions.
 */
(function ($) {
  'use strict';

  // 要求本地部分 + @ + 域名 + 点 + 顶级域；比浏览器 type=email 更严格。
  // Requires local part, @, domain, dot and TLD; stricter than native type=email.
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function message() {
    try {
      var text = window.t ? window.t('formControl.emailInvalid') : '';
      if (text && text !== 'formControl.emailInvalid') { return text; }
    } catch (e) { /* ignore */ }
    return 'Please enter a valid email address.';
  }

  function isCanvas($widget) {
    return $widget.closest('#canvas').length > 0 && $('.component-panel').length > 0;
  }

  function inputOf($widget) {
    return $widget
      .find('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"])')
      .first();
  }

  function wrapperOf($input) {
    var $wrapper = $input.closest('.ef-input-wrapper');
    return $wrapper.length ? $wrapper : $input;
  }

  function hasServerError($widget) {
    return $widget.find('.ui.pointing.red.label, .ef-form-error').length > 0;
  }

  function clearServerError($widget) {
    $widget.find('.ui.pointing.red.label, .ef-form-error').remove();
  }

  function errorOf($widget) {
    var $error = $widget.children('.ef-field-error').first();
    if (!$error.length) {
      $error = $('<div class="ef-field-error" role="alert"></div>').appendTo($widget);
    }
    return $error;
  }

  function setState($widget, valid) {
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
    errorOf($widget).text(message());
    $input.attr('aria-invalid', 'true');
  }

  /** 校验单个邮箱控件；空值交给 required 处理 / validate one email widget; empty is left to required */
  function validateWidget($widget, options) {
    options = options || {};
    if (!$widget || !$widget.length) { return true; }
    if (isCanvas($widget)) { return true; }
    var $input = inputOf($widget);
    if (!$input.length) { return true; }

    var value = String($input.val() == null ? '' : $input.val()).trim();
    if (value === '') {
      setState($widget, true);
      return true;
    }

    var valid = EMAIL_RE.test(value);
    if (!valid && hasServerError($widget)) {
      // 服务端已经渲染了错误，避免重复一条 / avoid a duplicate message when the server already rendered one.
      wrapperOf(inputOf($widget)).addClass('ef-input-error');
      $widget.addClass('ef-field-invalid');
      return false;
    }
    setState($widget, valid);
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
    if (!$widget.length || $widget.data('ef-email-bound')) { return; }
    $widget.data('ef-email-bound', true);
    var $input = inputOf($widget);
    if (!$input.length) { return; }

    // 自定义布局/预览里的静态 text 输入补成 email，移动端键盘与浏览器提示更准确。
    // The authored static input becomes type=email for the mobile keyboard and native hint.
    if (!isCanvas($widget) && String($input.attr('type') || 'text').toLowerCase() !== 'email') {
      $input.attr('type', 'email');
    }

    $input.on('blur change', function () { validateWidget($widget); });
    $input.on('input', function () {
      clearServerError($widget);
      if ($widget.hasClass('ef-field-invalid')) { validateWidget($widget); }
    });

    // 已有非空值时先校验一次（例如默认值/编辑回填）
    // Validate a pre-filled value once (default value or edit mode).
    validateWidget($widget);
  }

  function init(root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-form-widget[data-field-type="email"]').each(function () {
      bind($(this));
    });
  }

  /**
   * 校验一个表单/容器内的所有邮箱控件 / validate every email widget in a form or container.
   * @returns {boolean}
   */
  window.efValidateEmailForm = function (root) {
    var $root = root ? (root.jquery ? root : $(root)) : $(document);
    var valid = true;
    var $first = null;
    $root.find('.ef-form-widget[data-field-type="email"]').each(function () {
      var $widget = $(this);
      if (!validateWidget($widget)) {
        valid = false;
        if (!$first) { $first = $widget; }
      }
    });
    if ($first) { validateWidget($first, { focus: true }); }
    return valid;
  };

  window.efValidateEmailWidget = validateWidget;
  window.efInitEmailValidation = init;

  $(document).ready(function () {
    init();
    if (window.MutationObserver && document.body) {
      new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
          Array.prototype.forEach.call(mutation.addedNodes, function (node) {
            if (!node || node.nodeType !== 1) { return; }
            if (node.matches && node.matches('.ef-form-widget[data-field-type="email"]')) {
              bind($(node));
            }
            if (node.querySelectorAll) { init(node); }
          });
        });
      }).observe(document.body, { childList: true, subtree: true });
    }
  });

  // 提交前统一校验；无效时阻止提交并聚焦第一个错误。
  // Validate before submit; block and focus the first invalid email.
  $(document).on('submit', 'form', function (event) {
    if (!window.efValidateEmailForm($(this))) {
      event.preventDefault();
    }
  });
})(window.jQuery);
