/**
 * 计算时长控件 / duration field.
 *
 * 读取两个日期/日期时间控件（data-from-field / data-to-field），按 data-unit
 * （day / hour / minute）计算差值并写入本控件；data-duration-editable=true 时允许手动修改。
 * Computes the difference between two date controls and fills the duration input.
 */
(function ($) {
  'use strict';
  if (!$) { return; }

  function isDesignerCanvas($el) {
    return $el.closest('#canvas').length > 0 && $('.component-panel').length > 0;
  }

  /** 读取控件当前日期值 / read a control's date value as a Date */
  function parseDateValue($widget, part) {
    if (!$widget || !$widget.length) { return null; }
    var $input = $widget.find('input').not('[type="hidden"]').first();
    if (!$input.length) { return null; }
    var raw = String($input.val() || '').trim();
    if (!raw) { return null; }
    var type = String($widget.attr('data-field-type') || '');
    // 日期范围 / 日期时间范围：起始取区间前半段，结束取后半段
    // Date ranges: start uses the first half, end uses the second half.
    if (type === 'daterange' || type === 'datetimerange') {
      var parts = raw.split(' - ');
      raw = String((part === 'to' ? parts[1] : parts[0]) || parts[0] || '').trim();
      if (!raw) { return null; }
    }
    var fmt = $input.attr('data-format') || $widget.attr('data-format') || '';
    if (window.moment) {
      var m = null;
      if (fmt) { m = moment(raw, fmt, true); }
      if (!m || !m.isValid()) {
        var fallbacks = [
          'YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD HH:mm', 'YYYY-MM-DD',
          'YYYY/MM/DD HH:mm', 'YYYY/MM/DD', 'YYYY年MM月DD日 HH:mm', 'YYYY年MM月DD日',
          'YYYY-MM', 'HH:mm'
        ];
        for (var i = 0; i < fallbacks.length; i++) {
          m = moment(raw, fallbacks[i], true);
          if (m.isValid()) { break; }
        }
      }
      if (!m || !m.isValid()) { m = moment(raw); }
      return (m && m.isValid()) ? m.toDate() : null;
    }
    var normalized = raw.replace(/年|月/g, '-').replace(/日/g, '').replace(/\//g, '-');
    var t = Date.parse(normalized);
    return isNaN(t) ? null : new Date(t);
  }

  function unitMs(unit) {
    if (unit === 'hour') { return 3600000; }
    if (unit === 'minute') { return 60000; }
    return 86400000;
  }

  function applyEditable($field) {
    var $input = $field.find('input').not('[type="hidden"]').first();
    if (!$input.length) { return; }
    var editable = String($field.attr('data-duration-editable') || '') === 'true';
    if (isDesignerCanvas($field) || !editable) {
      $input.attr('readonly', 'readonly');
    } else {
      $input.removeAttr('readonly');
    }
  }

  function calcOne($field) {
    var $input = $field.find('input').not('[type="hidden"]').first();
    if (!$input.length) { return; }
    var fromName = String($field.attr('data-from-field') || '').trim();
    var toName = String($field.attr('data-to-field') || '').trim();
    if (!fromName || !toName) { return; }
    var $from = $('.ef-form-widget[data-field-name="' + fromName + '"]').first();
    var $to = $('.ef-form-widget[data-field-name="' + toName + '"]').first();
    var from = parseDateValue($from, 'from');
    var to = parseDateValue($to, 'to');

    // 任一来源为空：清空计算值，等待下次输入
    if (!from || !to) {
      if (!$input.is(':focus')) { $input.val(''); }
      return;
    }
    var unit = String($field.attr('data-unit') || 'day');
    var raw = (to.getTime() - from.getTime()) / unitMs(unit);
    if (raw < 0) { raw = 0; }
    // 按控件的小数位四舍五入（不再直接向下取整）/ round to the configured scale instead of flooring
    var scale = parseInt($field.attr('data-scale'), 10);
    if (isNaN(scale) || scale < 0) { scale = 0; }
    scale = Math.min(6, scale);
    var factor = Math.pow(10, scale);
    var diff = Math.round(raw * factor) / factor;
    if (scale > 0) { diff = diff.toFixed(scale); }
    if ($input.is(':focus')) { return; }
    if (String($input.val()) !== String(diff)) { $input.val(diff); }
  }

  function calcAll() {
    $('.ef-form-widget[data-field-type="duration"]').each(function () {
      var $field = $(this);
      applyEditable($field);
      calcOne($field);
    });
  }

  $(document).ready(function () {
    calcAll();
    // 默认值回填后再计算一次 / recalculate after default values are applied
    setTimeout(calcAll, 0);
  });

  // 来源控件变化时重算 / recalculate when source controls change
  $(document).on('input.efDuration change.efDuration', '.ef-form-widget input, .ef-form-widget textarea', function () {
    var $w = $(this).closest('.ef-form-widget');
    if ($w.attr('data-field-type') === 'duration') { return; }
    calcAll();
  });

  window.efCalcDurations = calcAll;
})(window.jQuery);
