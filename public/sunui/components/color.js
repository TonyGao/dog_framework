/**
 * 颜色控件运行期组件 / Color field runtime component.
 *
 * 把设计画布里的颜色控件升级为「色块 + 十六进制文本」：点击色块打开浏览器颜色选择器，
 * 文本可输入 #RRGGBB；设计态修改会同步为默认值，运行态只改当前值。
 * Upgrades the color field to a swatch + hex text: the swatch opens the native picker,
 * the text accepts #RRGGBB; design-time edits update the default value.
 *
 * 用法 / Usage:
 *   window.efInitColorWidget($widget)   初始化单个颜色控件（幂等）
 *   window.efInitColorWidgets(root?)    初始化范围内全部颜色控件
 *   window.efSetColorValue($widget, v)  设置颜色值
 */
(function ($) {
  'use strict';
  if (!$) { return; }

  var DEFAULT_COLOR = '#3370ff';

  function isDesigner($w) {
    return $w.closest('#canvas').length > 0 && $('.component-panel').length > 0;
  }

  /** 规范化 #RGB / #RRGGBB / RRGGBB / rgb(...) / 颜色名，仅接受 hex。
   *  Normalize to #rrggbb; only hex is accepted (native color inputs need it). */
  function normalizeHex(value) {
    if (value === null || value === undefined) { return null; }
    var v = String(value).trim();
    if (v === '') { return null; }
    if (v.charAt(0) !== '#') { v = '#' + v; }
    if (/^#[0-9a-f]{3}$/i.test(v)) {
      v = '#' + v.charAt(1) + v.charAt(1) + v.charAt(2) + v.charAt(2) + v.charAt(3) + v.charAt(3);
    }
    return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null;
  }

  function hexText(hex) {
    return hex ? String(hex).toUpperCase() : '';
  }

  /** 控件关联的标签节点（标准字段行）/ the label node for a standard field row. */
  function labelOf($w) {
    if (!$w || !$w.length) { return $(); }
    if ($w.hasClass('ef-form-label')) { return $w; }
    return $w.closest('.editor-field-row').find('.ef-form-label').first();
  }

  /** 设计态同步默认值：保存映射读标签节点，设计文件运行读控件节点。
   *  In design mode mirror the value into data-default-value on both nodes. */
  function setDefaultValue($w, hex) {
    $w.attr('data-default-value', hex);
    var $label = labelOf($w);
    if ($label.length && $label[0] !== $w[0]) {
      $label.attr('data-default-value', hex);
    }
  }

  function legacyValue($w) {
    var candidates = [
      $w.attr('data-default-value'),
      $w.attr('data-color')
    ];
    // 旧版静态色块 + 只读文本框 / legacy static swatch + readonly text input
    $w.find('input[type="text"]').each(function () {
      candidates.push($(this).val());
    });
    $w.find('input[type="color"]').each(function () {
      candidates.push($(this).val());
    });
    for (var i = 0; i < candidates.length; i++) {
      var hex = normalizeHex(candidates[i]);
      if (hex) { return hex; }
    }
    return null;
  }

  function build($w) {
    if ($w.find('.ef-color-input').length) { return; }
    var value = legacyValue($w) || DEFAULT_COLOR;

    // 升级旧结构，保留设计器删除按钮 / upgrade legacy markup, keep designer controls
    $w.children().not('.ef-component-close-btn').not('.ef-widget-delete-btn').remove();
    $w.append(
      '<span class="ef-color-control">' +
        '<input type="color" class="ef-color-input">' +
        '<input type="text" class="ef-color-text" maxlength="7" spellcheck="false" autocomplete="off">' +
      '</span>'
    );

    var $color = $w.find('.ef-color-input').first();
    var $text = $w.find('.ef-color-text').first();
    var label = String($w.attr('data-field-alias') || $w.attr('data-field-name') || '');
    if (label) { $color.attr('aria-label', label); }
    $color.val(value);
    $text.val(hexText(value));
    $w.attr('data-color', value);
  }

  /** 设置颜色（会规范化并同步文本）/ set and normalize the color. */
  function setValue($w, value, options) {
    if (!$w || !$w.length) { return; }
    $w = $w.first();
    build($w);

    var hex = normalizeHex(value) || DEFAULT_COLOR;
    var $color = $w.find('.ef-color-input').first();
    var $text = $w.find('.ef-color-text').first();

    $color.val(hex);
    $text.val(hexText(hex)).removeClass('ef-color-invalid');
    $w.attr('data-color', hex);

    if (options && options.updateDefault && isDesigner($w)) {
      setDefaultValue($w, hex);
    }
  }

  function bind($w) {
    if ($w.data('efColorBound')) { return; }
    $w.data('efColorBound', true);

    var $color = $w.find('.ef-color-input');
    var $text = $w.find('.ef-color-text');

    $color.on('input change', function () {
      var hex = normalizeHex($(this).val()) || DEFAULT_COLOR;
      $text.val(hexText(hex)).removeClass('ef-color-invalid');
      $w.attr('data-color', hex);
      if (isDesigner($w)) { setDefaultValue($w, hex); }
    });

    $text.on('input', function () {
      var hex = normalizeHex($(this).val());
      if (!hex) {
        $(this).addClass('ef-color-invalid');
        return;
      }
      $(this).removeClass('ef-color-invalid');
      $color.val(hex);
      $w.attr('data-color', hex);
      if (isDesigner($w)) { setDefaultValue($w, hex); }
    }).on('blur', function () {
      var hex = normalizeHex($(this).val());
      if (!hex) {
        var current = normalizeHex($color.val()) || DEFAULT_COLOR;
        $(this).val(hexText(current)).removeClass('ef-color-invalid');
      } else {
        $(this).val(hexText(hex));
      }
    }).on('keydown', function (e) {
      if (e.key === 'Enter') { $(this).trigger('blur'); }
    });
  }

  /**
   * 初始化单个颜色控件 / initialize one color widget.
   * 服务端 Symfony 表单里的原生 color 输入（带 name）保持原样，不重建。
   * Server-rendered Symfony color inputs (with name) are left untouched.
   */
  function initWidget($w) {
    if (!$w || !$w.length) { return; }
    $w = $w.first();
    if ($w.data('efColorReady')) { return; }
    if ($w.find('input[name]').length) { return; }

    build($w);
    bind($w);
    setValue($w, legacyValue($w) || DEFAULT_COLOR, { updateDefault: false });

    if (String($w.attr('data-readonly') || '') === 'true') {
      $w.find('.ef-color-text').prop('readonly', true).addClass('ef-color-readonly');
    }

    $w.data('efColorReady', true).attr('data-ef-color-ready', '1');
  }

  window.efInitColorWidget = function (target) {
    initWidget(target && target.jquery ? target : $(target));
  };

  /** 设置颜色值；设计态可选择同步默认值 / set the color, optionally syncing the default. */
  window.efSetColorValue = function (target, value) {
    var $w = target && target.jquery ? target : $(target);
    if (!$w.length) { return; }
    // 服务端 Symfony 表单：只改原生输入，不重建 / server form: only set the native input
    if ($w.find('input[name]').length) {
      var hex = normalizeHex(value) || DEFAULT_COLOR;
      $w.find('input[type="color"]').val(hex);
      return;
    }
    setValue($w, value, { updateDefault: isDesigner($w) });
  };

  window.efInitColorWidgets = function (root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-form-widget[data-field-type="color"]').each(function () {
      initWidget($(this));
    });
    $root.filter('.ef-form-widget[data-field-type="color"]').each(function () {
      initWidget($(this));
    });
  };

  $(function () {
    setTimeout(function () { window.efInitColorWidgets(document); }, 0);
  });
})(window.jQuery);
