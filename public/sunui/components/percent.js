/**
 * 百分比控件运行期组件 / Percentage field runtime component.
 *
 * 统一百分比控件的显示口径：输入框里是 0–100 的百分比数值，`%` 只是视觉后缀。
 * 失焦/提交时去掉 `%`、按「小数位」四舍五入、按「取值范围」夹紧；非法输入恢复上一次有效值。
 * Normalizes percentage inputs: the input holds 0–100, `%` is a visual suffix only.
 * On blur/submit it strips `%`, rounds by scale and clamps to min/max.
 *
 * 用法 / Usage:
 *   window.efInitPercentWidget($widget)
 *   window.efInitPercentWidgets(root?)
 */
(function ($) {
  'use strict';
  if (!$) { return; }

  function labelOf($w) {
    return $w.closest('.editor-field-row').find('.ef-form-label').first();
  }

  /** 读取控件或同一行标签上的配置 / read config from the widget or its row label. */
  function configAttr($w, name, fallback) {
    var v = $w.attr('data-' + name);
    if (v === undefined) {
      var $label = labelOf($w);
      v = $label.length ? $label.attr('data-' + name) : undefined;
    }
    return (v === undefined || v === '') ? fallback : v;
  }

  function parseNumber(value) {
    if (value === null || value === undefined) { return null; }
    var raw = String(value).trim();
    if (raw === '') { return null; }
    raw = raw.replace(/%/g, '').replace(/\s+/g, '').replace(/,/g, '');
    var n = parseFloat(raw);
    return isFinite(n) ? n : null;
  }

  function formatNumber(value, scale, min, max) {
    if (value === null) { return null; }
    var n = Math.min(max, Math.max(min, value));
    var decimals = Math.max(0, Math.min(6, scale));
    return String(Number(n.toFixed(decimals)));
  }

  function initWidget($w) {
    if (!$w || !$w.length) { return; }
    $w = $w.first();
    var $input = $w.find('input:not([type="hidden"])').first();
    if (!$input.length) { return; }
    if ($input.data('efPercentReady')) { return; }

    function readConfig() {
      var nextScale = parseInt(configAttr($w, 'scale', $input.attr('data-scale') || '0'), 10);
      if (!isFinite(nextScale)) { nextScale = 0; }
      nextScale = Math.max(0, Math.min(6, nextScale));
      var nextMin = parseNumber(configAttr($w, 'min', $input.attr('min') || '0'));
      var nextMax = parseNumber(configAttr($w, 'max', $input.attr('max') || '100'));
      if (nextMin === null) { nextMin = 0; }
      if (nextMax === null) { nextMax = 100; }
      if (nextMax < nextMin) { var swap = nextMin; nextMin = nextMax; nextMax = swap; }
      return { scale: nextScale, min: nextMin, max: nextMax };
    }

    var cfg = readConfig();
    $input.attr({
      inputmode: 'decimal',
      'data-percent': '1',
      'data-scale': String(cfg.scale),
      min: String(cfg.min),
      max: String(cfg.max)
    });

    function normalize() {
      var raw = $input.val();
      if (String(raw == null ? '' : raw).trim() === '') {
        $input.removeClass('ef-percent-invalid');
        return true;
      }
      var live = readConfig();
      var parsed = parseNumber(raw);
      var formatted = formatNumber(parsed, live.scale, live.min, live.max);
      if (formatted === null) {
        $input.addClass('ef-percent-invalid');
        return false;
      }
      $input.val(formatted).removeClass('ef-percent-invalid');
      $input.data('efPercentLast', formatted);
      return true;
    }

    // 初始值只在有效时规范化；空值保持空（必填判断交给 required_bg）
    // Normalize an existing value; keep empty values empty.
    if ($input.prop('readonly') || $input.prop('disabled')) {
      $input.data('efPercentReady', true);
      return;
    }

    if (String($input.val() == null ? '' : $input.val()).trim() !== '') {
      normalize();
    }

    $input.on('focus', function () {
      $input.data('efPercentLast', $input.val());
    }).on('blur change', function () {
      var before = $input.val();
      var ok = normalize();
      if (!ok) {
        var last = $input.data('efPercentLast');
        $input.val(last == null ? '' : last).removeClass('ef-percent-invalid');
      }
      if (String(before) !== String($input.val())) {
        $input.trigger('input');
      }
    }).on('input', function () {
      // 输入过程中允许 `%`、空白；只清掉错误态，失焦时再规范化
      $input.removeClass('ef-percent-invalid');
    });

    var $form = $input.closest('form');
    if ($form.length) {
      $form.on('submit.efPercent', function () { normalize(); });
    }

    $input.data('efPercentReady', true).attr('data-ef-percent-ready', '1');
  }

  window.efInitPercentWidget = function (target) {
    initWidget(target && target.jquery ? target : $(target));
  };

  window.efInitPercentWidgets = function (root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-form-widget[data-field-type="percent"]').each(function () {
      initWidget($(this));
    });
    $root.filter('.ef-form-widget[data-field-type="percent"]').each(function () {
      initWidget($(this));
    });
  };

  $(function () {
    setTimeout(function () { window.efInitPercentWidgets(document); }, 0);
  });
})(window.jQuery);
