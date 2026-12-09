/**
 * 颜色控件交互 / color field interactions.
 *
 * 色块/控件打开框架颜色选择器（标准色板 + 自定义色值 + 确定/取消）；
 * 色值文本可直接编辑；清空按钮把值置空。实际提交的是文本输入（十六进制或空）。
 *
 * The swatch/field opens the framework color picker (standard palette + custom hex + apply/cancel);
 * the hex text stays editable; clear empties it. The text input is the submitted value.
 */
(function ($) {
  'use strict';

  function isCanvas($field) {
    // 设计器画布与右侧属性面板都由面板自身处理交互 / designer canvas and property panel are handled by the panel
    if ($field.closest('.component-panel, .property-panel, #property-panel').length) { return true; }
    return $field.closest('#canvas').length > 0 && $('.component-panel').length > 0;
  }

  var sharedPicker = null;
  var activeField = null;

  /** rgb()/rgba() → hex（忽略 alpha）/ convert rgb/rgba to hex, ignoring alpha */
  function normalizeColor(value) {
    var raw = String(value == null ? '' : value).trim();
    var m = raw.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (m) {
      var toHex = function (n) { return ('0' + Math.max(0, Math.min(255, parseInt(n, 10))).toString(16)).slice(-2); };
      return ('#' + toHex(m[1]) + toHex(m[2]) + toHex(m[3])).toUpperCase();
    }
    return normalizeHex(raw);
  }

  function ensurePicker() {
    if (sharedPicker || !window.ColorPicker) { return sharedPicker; }
    sharedPicker = new window.ColorPicker({
      container: document.body,
      defaultColor: '#3370FF',
      themeColor: '#165DFF',
      onChange: function (color) {
        if (!activeField || !activeField.length) { return; }
        var hex = normalizeColor(color);
        if (!hex) { return; }
        var $text = activeField.find('.ef-color-value').first();
        $text.val(hex).trigger('input').trigger('change');
        setSwatch(activeField, hex);
      },
      onClose: function () { activeField = null; }
    });
    // 颜色控件不提交透明度 / the color field does not submit alpha
    try {
      var opacityRow = sharedPicker.element.querySelector('.opacity-row');
      if (opacityRow) { opacityRow.style.display = 'none'; }
    } catch (e) { /* ignore */ }
    return sharedPicker;
  }

  function openPicker($field) {
    var $text = $field.find('.ef-color-value').first();
    var hex = normalizeHex($text.val());
    var picker = ensurePicker();
    if (!picker) { return false; }
    activeField = $field;
    picker.setColor(hex || '#3370FF');
    var trigger = $field.find('.ef-color-swatch').first()[0] || $field[0];
    picker.open(trigger);
    return true;
  }

  function normalizeHex(value) {
    var raw = String(value == null ? '' : value).trim();
    if (!raw) { return ''; }
    if (raw.charAt(0) !== '#') { raw = '#' + raw; }
    if (/^#[0-9a-f]{3}$/i.test(raw)) {
      return '#' + raw.charAt(1) + raw.charAt(1) + raw.charAt(2) + raw.charAt(2) + raw.charAt(3) + raw.charAt(3);
    }
    if (/^#[0-9a-f]{6}$/i.test(raw)) { return raw.toUpperCase(); }
    return '';
  }

  function setSwatch($field, color) {
    var hex = normalizeHex(color);
    var $swatch = $field.find('.ef-color-swatch').first();
    if (!$swatch.length) { return; }
    if (hex) {
      $swatch.removeClass('is-empty').css('--ef-color', hex);
    } else {
      $swatch.addClass('is-empty').css('--ef-color', 'transparent');
    }
  }

  function syncFromText($field) {
    var $text = $field.find('.ef-color-value').first();
    var $native = $field.find('.ef-color-native').first();
    if (!$text.length) { return; }
    var raw = String($text.val() == null ? '' : $text.val()).trim();
    var hex = normalizeHex(raw);
    if (raw !== '' && !hex) {
      $field.addClass('ef-color-invalid');
      return;
    }
    $field.removeClass('ef-color-invalid');
    setSwatch($field, hex);
    if ($native.length && hex) { $native.val(hex); }
  }

  function bind($field) {
    if (!$field.length || $field.data('ef-color-bound')) { return; }
    $field.data('ef-color-bound', true);
    var $text = $field.find('.ef-color-value').first();
    var $native = $field.find('.ef-color-native').first();
    var $swatch = $field.find('.ef-color-swatch').first();
    var $clear = $field.find('.ef-color-clear').first();

    syncFromText($field);

    $swatch.on('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      if (openPicker($field)) { return; }
      if ($native.length && $native[0].click) { $native[0].click(); }
    });

    // 点击控件空白处也打开颜色选择器；输入框/清空按钮保持自身行为。
    // Clicking the field background also opens the picker; the input and clear keep their own behavior.
    $field.on('click', function (event) {
      if ($(event.target).is('input, .ef-color-clear, .ef-color-native')) { return; }
      if ($(event.target).closest('.ef-color-clear').length) { return; }
      if (openPicker($field)) {
        event.preventDefault();
        event.stopPropagation();
      }
    });

    $native.on('input change', function () {
      var hex = normalizeHex($(this).val());
      if (!hex) { return; }
      $text.val(hex).trigger('input').trigger('change');
      setSwatch($field, hex);
    });

    $text.on('input change blur', function () {
      syncFromText($field);
    });

    $clear.on('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      $text.val('').trigger('input').trigger('change');
      setSwatch($field, '');
      $field.removeClass('ef-color-invalid');
      if ($native.length) { $native.val('#000000'); }
      $text.trigger('focus');
    });

    // 默认值/外部赋值后刷新色块 / refresh after default values or external assignment
    $field.on('ef:defaultApplied', function () { syncFromText($field); });
  }

  function init(root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-color-field').each(function () {
      var $field = $(this);
      if (isCanvas($field)) { return; }
      bind($field);
    });
  }

  window.efInitColorFields = init;
  window.efRefreshColorFields = function (root) { init(root); };

  $(document).ready(function () {
    init();
    if (window.MutationObserver && document.body) {
      new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
          Array.prototype.forEach.call(mutation.addedNodes, function (node) {
            if (!node || node.nodeType !== 1) { return; }
            if (node.matches && node.matches('.ef-color-field')) { bind($(node)); }
            if (node.querySelectorAll) { init(node); }
          });
        });
      }).observe(document.body, { childList: true, subtree: true });
    }
  });
})(window.jQuery);
