/**
 * EF Date Component Helper
 * 提供 daterangepicker 等日期组件的公共配置和辅助方法
 */
window.EFDate = window.EFDate || {};

/**
 * 获取 daterangepicker 的 i18n 本地化配置
 * 根据 document.documentElement.lang 自动判断中英文
 * @param {string} format - 日期/时间格式 (例如: 'YYYY-MM-DD')
 * @returns {object} locale config object
 */
window.EFDate.getLocaleConfig = function(format = 'YYYY-MM-DD') {
  const lang = document.documentElement.lang || 'zh_CN';
  const isZh = lang === 'zh_CN';

  const base = isZh ? {
    applyLabel: '确定',
    cancelLabel: '清除',
    fromLabel: '从',
    toLabel: '到',
    customRangeLabel: '自定义',
    daysOfWeek: ['日', '一', '二', '三', '四', '五', '六'],
    monthNames: ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
    firstDay: 1
  } : {
    applyLabel: 'Apply',
    cancelLabel: 'Clear',
    fromLabel: 'From',
    toLabel: 'To',
    customRangeLabel: 'Custom',
    daysOfWeek: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    monthNames: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    firstDay: 1
  };

  return Object.assign({}, base, { format: format });
};

/**
 * 获取 daterangepicker 的默认公共配置
 * 包含样式和多语言设置
 * @param {string} format - 日期/时间格式
 * @returns {object} default options for daterangepicker
 */
window.EFDate.getDefaultOptions = function(format = 'YYYY-MM-DD') {
  return {
    locale: window.EFDate.getLocaleConfig(format),
    buttonClasses: 'btn medium',
    applyButtonClasses: 'primary',
    cancelButtonClasses: 'secondary'
  };
};

/**
 * 日期/时间选择器初始化。
 * 覆盖类名：.date-picker .datetime-picker .time-picker .daterange-picker .datetimerange-picker。
 * 输出格式取自输入框或最近的 .ef-form-widget 的 data-format，缺省回退到标准格式。
 * Init date/time pickers; format read from data-format (input or its .ef-form-widget).
 */
(function ($) {
  if (!$) { return; }

  function fieldFormat($input, def) {
    return $input.attr('data-format') || $input.closest('.ef-form-widget').attr('data-format') || def;
  }

  function initSingle($input, cls, def, opts) {
    $input.filter(cls).each(function () {
      if ($(this).data('daterangepicker')) { return; }
      var fmt = fieldFormat($(this), def);
      $(this).daterangepicker(Object.assign({}, window.EFDate.getDefaultOptions(fmt), opts, { autoUpdateInput: false }))
        .on('show.daterangepicker', function (ev, picker) {
          if (opts && opts.timePicker && !opts.showDropdowns) { picker.container.addClass('time-picker-only'); }
          var val = ($(this).val() || '').trim();
          if (val) {
            var m = moment(val, fmt, true);
            if (m.isValid()) { picker.setStartDate(m); picker.setEndDate(m); picker.updateView(); }
          }
        })
        .on('hide.daterangepicker', function (ev, picker) {
          picker.container.removeClass('time-picker-only');
        })
        .on('apply.daterangepicker', function (ev, picker) {
          $(this).val(picker.startDate.format(fmt));
        })
        .on('cancel.daterangepicker', function () { $(this).val(''); });
    });
  }

  function initRange($input, cls, def, opts) {
    $input.filter(cls).each(function () {
      if ($(this).data('daterangepicker')) { return; }
      var fmt = fieldFormat($(this), def);
      $(this).daterangepicker(Object.assign({}, window.EFDate.getDefaultOptions(fmt), opts, { autoUpdateInput: false }))
        .on('show.daterangepicker', function (ev, picker) {
          var val = ($(this).val() || '').trim();
          if (val && val.indexOf(' - ') !== -1) {
            var parts = val.split(' - ');
            var s = moment(parts[0], fmt, true), e = moment(parts[1], fmt, true);
            if (s.isValid() && e.isValid()) { picker.setStartDate(s); picker.setEndDate(e); picker.updateView(); }
          }
        })
        .on('apply.daterangepicker', function (ev, picker) {
          $(this).val(picker.startDate.format(fmt) + ' - ' + picker.endDate.format(fmt));
        })
        .on('cancel.daterangepicker', function () { $(this).val(''); });
    });
  }

  function initDatePickers() {
    if (typeof $.fn.daterangepicker === 'undefined') { return; }
    initSingle($('.date-picker'), '.date-picker', 'YYYY-MM-DD', { singleDatePicker: true, showDropdowns: true });
    initSingle($('.datetime-picker'), '.datetime-picker', 'YYYY-MM-DD HH:mm', { singleDatePicker: true, showDropdowns: true, timePicker: true, timePicker24Hour: true });
    initSingle($('.time-picker'), '.time-picker', 'HH:mm', { singleDatePicker: true, timePicker: true, timePicker24Hour: true });
    initRange($('.daterange-picker'), '.daterange-picker', 'YYYY-MM-DD', { showDropdowns: true });
    initRange($('.datetimerange-picker'), '.datetimerange-picker', 'YYYY-MM-DD HH:mm', { timePicker: true, timePicker24Hour: true });
  }

  window.EFInitDatePickers = initDatePickers;

  $(document).ready(function () {
    initDatePickers();
  });
})(window.jQuery);
