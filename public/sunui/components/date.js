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
  const cfg = window.EF_DATE_CONFIG || {};
  const firstDay = typeof cfg.firstDay === 'number' ? cfg.firstDay : 1;

  const base = isZh ? {
    applyLabel: '确定',
    cancelLabel: '清除',
    fromLabel: '从',
    toLabel: '到',
    customRangeLabel: '自定义',
    daysOfWeek: ['日', '一', '二', '三', '四', '五', '六'],
    monthNames: ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
    firstDay: firstDay
  } : {
    applyLabel: 'Apply',
    cancelLabel: 'Clear',
    fromLabel: 'From',
    toLabel: 'To',
    customRangeLabel: 'Custom',
    daysOfWeek: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    monthNames: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    firstDay: firstDay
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

  /**
   * 设计器画布内不启用日期弹窗 / no date popup inside the designer canvas.
   * 画布里的控件只用于预览排版，点击不应弹出日期面板；填写表单（预览页/运行页）才启用。
   */
  function inDesignerCanvas($el) {
    return $el.closest('#canvas').length > 0 && $('.component-panel').length > 0;
  }

  // 弹层贴边时向内收，避免超出视口显示不全 / keep the popup inside the viewport
  function clampPicker(container) {
    if (!container || !container.length) { return; }
    var el = container[0];
    var r = el.getBoundingClientRect();
    var pad = 8;
    var dx = 0;
    var dy = 0;
    if (r.right > window.innerWidth - pad) { dx = (window.innerWidth - pad) - r.right; }
    if (r.left + dx < pad) { dx = pad - r.left; }
    if (r.bottom > window.innerHeight - pad) { dy = (window.innerHeight - pad) - r.bottom; }
    if (r.top + dy < pad) { dy = pad - r.top; }
    if (!dx && !dy) { return; }
    var left = parseFloat(container.css('left')) || 0;
    var top = parseFloat(container.css('top')) || 0;
    container.css({ left: (left + dx) + 'px', right: 'auto', top: (top + dy) + 'px' });
  }

  // 可选范围（最早/最晚可选）/ allowed date range declared on the widget or input
  function fieldRange($input) {
    var $w = $input.closest('.ef-form-widget');
    var min = $input.attr('data-min-date') || ($w.length ? $w.attr('data-min-date') : '') || '';
    var max = $input.attr('data-max-date') || ($w.length ? $w.attr('data-max-date') : '') || '';
    var out = {};
    if (min) { out.minDate = moment(min); }
    if (max) { out.maxDate = moment(max); }
    return out;
  }

  /** 从 "YYYY-MM-DD HH:mm" 解析时分 / parse HH:mm out of a datetime string */
  function parseTimeOfDay(s) {
    var m = /(?:^|[T ])(\d{1,2}):(\d{2})/.exec(String(s || ''));
    if (!m) { return null; }
    var h = parseInt(m[1], 10);
    var mi = parseInt(m[2], 10);
    if (isNaN(h) || isNaN(mi) || h > 23 || mi > 59) { return null; }
    return { minutes: h * 60 + mi };
  }

  /**
   * 每日时间窗口 / daily time window.
   * datetime 的起止范围跨天且两端都带时分时，按「每天起始时刻–结束时刻」限制时分。
   * 同一天、或 00:00–00:00、或起始晚于结束（跨夜）时保持原来的连续区间语义。
   */
  function dailyTimeWindow($input) {
    if (!$input.hasClass('datetime-picker')) { return null; }
    var $w = $input.closest('.ef-form-widget');
    var min = $input.attr('data-min-date') || ($w.length ? $w.attr('data-min-date') : '') || '';
    var max = $input.attr('data-max-date') || ($w.length ? $w.attr('data-max-date') : '') || '';
    if (!min || !max) { return null; }
    var sm = parseTimeOfDay(min);
    var em = parseTimeOfDay(max);
    if (!sm || !em) { return null; }
    if (String(min).slice(0, 10) === String(max).slice(0, 10)) { return null; }
    if (sm.minutes === 0 && em.minutes === 0) { return null; }
    if (sm.minutes > em.minutes) { return null; }
    return { start: sm.minutes, end: em.minutes };
  }

  /**
   * 时间控件的可选取范围（每天 HH:mm–HH:mm）/ allowed time-of-day range of a time control.
   */
  function timeRangeWindow($input) {
    if (!$input.hasClass('time-picker')) { return null; }
    var $w = $input.closest('.ef-form-widget');
    var min = $input.attr('data-min-time') || ($w.length ? $w.attr('data-min-time') : '') || '';
    var max = $input.attr('data-max-time') || ($w.length ? $w.attr('data-max-time') : '') || '';
    if (!min || !max) { return null; }
    var sm = parseTimeOfDay(min);
    var em = parseTimeOfDay(max);
    if (!sm || !em || sm.minutes >= em.minutes) { return null; }
    return { start: sm.minutes, end: em.minutes };
  }

  /** 禁用每日窗口外的时/分选项 / disable hours & minutes outside the daily window */
  function applyDailyWindow(picker, win) {
    if (!win || !picker || !picker.container) { return; }
    picker.container.find('.calendar-time').each(function () {
      var $t = $(this);
      var $h = $t.find('select.hourselect');
      var hour = parseInt($h.val(), 10);
      if (isNaN(hour)) { hour = 0; }
      $h.find('option').each(function () {
        var hv = parseInt(this.value, 10);
        if (isNaN(hv)) { return; }
        this.disabled = this.disabled || (hv * 60 + 59) < win.start || (hv * 60) > win.end;
      });
      $t.find('select.minuteselect option').each(function () {
        var mv = parseInt(this.value, 10);
        if (isNaN(mv)) { return; }
        var value = hour * 60 + mv;
        this.disabled = this.disabled || value < win.start || value > win.end;
      });
    });
  }

  /** 把已选时刻收进每日窗口 / clamp a selected moment into the daily window */
  function clampToWindow(m, win) {
    if (!win || !m || typeof m.hours !== 'function') { return; }
    var value = m.hours() * 60 + m.minutes();
    if (value < win.start) {
      m.hours(Math.floor(win.start / 60)).minutes(win.start % 60).seconds(0);
    } else if (value > win.end) {
      m.hours(Math.floor(win.end / 60)).minutes(win.end % 60).seconds(0);
    }
  }

  // ===== 系统日历事件标记 / mark system-calendar events in the picker =====
  var calendarEventCache = {};
  var calendarEventStyleReady = false;

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /** 控件是否开启「显示日历事件」 / whether the widget shows calendar events */
  function calendarEventsEnabled($input) {
    var $w = $input.closest('.ef-form-widget');
    return $w.length > 0 && String($w.attr('data-show-calendar-events') || '') === 'true';
  }

  function ensureCalendarEventStyle() {
    if (calendarEventStyleReady || document.getElementById('ef-calendar-event-style')) {
      calendarEventStyleReady = true;
      return;
    }
    calendarEventStyleReady = true;
    $('<style id="ef-calendar-event-style">' +
      '.daterangepicker td.available.ef-cal-event { position: relative; }' +
      '.daterangepicker td.available.ef-cal-event::after { content: ""; position: absolute; left: 50%; bottom: 2px; width: 5px; height: 5px; margin-left: -2.5px; border-radius: 50%; background: #6b7280; pointer-events: none; }' +
      '.daterangepicker td.available.ef-cal-holiday::after { background: #dc2626; }' +
      '.daterangepicker td.available.ef-cal-workday::after { background: #ea580c; }' +
      '.daterangepicker td.available.ef-cal-makeup::after { background: #2563eb; }' +
      '.daterangepicker td.available.ef-cal-custom::after { background: #6b7280; }' +
      '.daterangepicker td.available.ef-cal-event.in-range::after, .daterangepicker td.available.ef-cal-event.active::after { background: #fff; }' +
      '</style>').appendTo('head');
  }

  function eventClass(type) {
    if (type === 'holiday') { return 'ef-cal-holiday'; }
    if (type === 'workday') { return 'ef-cal-workday'; }
    if (type === 'makeup_day') { return 'ef-cal-makeup'; }
    return 'ef-cal-custom';
  }

  function fetchCalendarEvents(year, month) {
    var key = year + '-' + month;
    if (calendarEventCache[key]) { return calendarEventCache[key]; }
    calendarEventCache[key] = $.ajax({
      url: '/api/calendar/events',
      method: 'GET',
      data: { year: year, month: month },
      timeout: 6000
    }).then(function (res) {
      var data = res && res.data !== undefined ? res.data : res;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (e) { data = []; }
      }
      return Array.isArray(data) ? data : [];
    }, function () { return []; });
    return calendarEventCache[key];
  }

  /** 给当前显示的月份格子打点 / mark event dots on the visible calendar cells */
  function decorateCalendar(picker, $input) {
    if (!picker || !picker.container || !calendarEventsEnabled($input)) { return; }
    ensureCalendarEventStyle();
    picker.container.find('.drp-calendar').each(function () {
      var $cal = $(this);
      // 用日历自身的 month 对象取当前显示月份：点上一月/下一月只调 updateCalendars，
      // 月份下拉框的值可能还停留在旧月份 / read the calendar month, not the selects.
      var side = $cal.hasClass('left') ? 'left' : 'right';
      var cal = side === 'left' ? picker.leftCalendar : picker.rightCalendar;
      var viewMonth = cal && cal.month;
      var year = viewMonth ? viewMonth.year() : NaN;
      var monthIndex = viewMonth ? viewMonth.month() : NaN;
      if (isNaN(monthIndex) || isNaN(year)) { return; }
      fetchCalendarEvents(year, monthIndex + 1).then(function (list) {
        // 用户在请求返回前又翻了月份 → 放弃这次标记 / skip if the view changed meanwhile
        var nowMonth = cal && cal.month;
        if (!nowMonth || nowMonth.year() !== year || nowMonth.month() !== monthIndex) { return; }
        var byDate = {};
        (list || []).forEach(function (ev) {
          if (!ev || !ev.date) { return; }
          (byDate[ev.date] = byDate[ev.date] || []).push(ev);
        });
        // 只标记本月格子；相邻月份的 off 格子不算 / skip adjacent-month cells
        $cal.find('td.available:not(.off)').each(function () {
          var $td = $(this);
          var day = parseInt($td.text(), 10);
          if (isNaN(day)) { return; }
          var key = year + '-' + pad2(monthIndex + 1) + '-' + pad2(day);
          var events = byDate[key] || [];
          $td.removeClass('ef-cal-event ef-cal-holiday ef-cal-workday ef-cal-makeup ef-cal-custom')
            .removeAttr('title');
          if (!events.length) { return; }
          $td.addClass('ef-cal-event ' + eventClass(events[0].type));
          $td.attr('title', events.map(function (ev) { return ev.title; }).join('、'));
        });
      });
    });
  }

  /** 绑定日历事件标记（仅开启该属性的控件）/ bind calendar-event marks when enabled */
  function bindCalendarEvents($input) {
    if (!calendarEventsEnabled($input)) { return; }
    var picker = $input.data('daterangepicker');
    if (!picker || picker.__efCalendarEvents) { return; }
    picker.__efCalendarEvents = true;
    var origUpdateView = picker.updateView;
    picker.updateView = function () {
      var result = origUpdateView.apply(this, arguments);
      decorateCalendar(this, $input);
      return result;
    };
    // 上一月/下一月只走 updateCalendars，需要同样重新标记 / prev/next go through updateCalendars
    var origUpdateCalendars = picker.updateCalendars;
    picker.updateCalendars = function () {
      var result = origUpdateCalendars.apply(this, arguments);
      decorateCalendar(this, $input);
      return result;
    };
    decorateCalendar(picker, $input);
  }

  function initSingle($input, cls, def, opts) {
    $input.filter(cls).each(function () {
      if ($(this).data('daterangepicker')) { return; }
      if (inDesignerCanvas($(this))) { return; }
      var fmt = fieldFormat($(this), def);
      // 12 小时制：关闭 24 小时下拉 / 12-hour format disables the 24-hour selects
      if (opts && opts.timePicker && /(^|[^A-Za-z])h{1,2}:/.test(fmt)) {
        opts = Object.assign({}, opts, { timePicker24Hour: false });
      }
      // 日期时间跨天范围按每日时间窗口；时间控件按起止时间窗口
      // daily window for cross-day datetimes; time-of-day window for time controls
      var dailyWin = dailyTimeWindow($(this)) || timeRangeWindow($(this));
      $(this).daterangepicker(Object.assign({}, window.EFDate.getDefaultOptions(fmt), opts, fieldRange($(this)), { autoUpdateInput: false, drops: 'auto' }))
        .on('show.daterangepicker', function (ev, picker) {
          clampPicker(picker.container);
          if (opts && opts.timePicker && !opts.showDropdowns) { picker.container.addClass('time-picker-only'); }
          var val = ($(this).val() || '').trim();
          if (val) {
            var m = moment(val, fmt, true);
            if (m.isValid()) { picker.setStartDate(m); picker.setEndDate(m); }
          }
          if (dailyWin) {
            clampToWindow(picker.startDate, dailyWin);
            clampToWindow(picker.endDate, dailyWin);
          }
          picker.updateView();
        })
        .on('hide.daterangepicker', function (ev, picker) {
          picker.container.removeClass('time-picker-only');
        })
        .on('apply.daterangepicker', function (ev, picker) {
          if (dailyWin) { clampToWindow(picker.startDate, dailyWin); }
          // trigger change: 属性面板的「默认值」监听 change 才会写回 data-default-value
          $(this).val(picker.startDate.format(fmt)).trigger('change');
        })
        .on('cancel.daterangepicker', function () { $(this).val('').trigger('change'); });

      // 每次重绘时分下拉后，再次套用每日时间窗口
      var inst = $(this).data('daterangepicker');
      if (dailyWin && inst) {
        var origRenderTime = inst.renderTimePicker;
        inst.renderTimePicker = function (side) {
          origRenderTime.call(this, side);
          applyDailyWindow(this, dailyWin);
        };
        applyDailyWindow(inst, dailyWin);
      }
      bindCalendarEvents($(this));
    });
  }

  function initRange($input, cls, def, opts) {
    $input.filter(cls).each(function () {
      if ($(this).data('daterangepicker')) { return; }
      if (inDesignerCanvas($(this))) { return; }
      var fmt = fieldFormat($(this), def);
      $(this).daterangepicker(Object.assign({}, window.EFDate.getDefaultOptions(fmt), opts, fieldRange($(this)), { autoUpdateInput: false, drops: 'auto' }))
        .on('show.daterangepicker', function (ev, picker) {
          clampPicker(picker.container);
          var val = ($(this).val() || '').trim();
          if (val && val.indexOf(' - ') !== -1) {
            var parts = val.split(' - ');
            var s = moment(parts[0], fmt, true), e = moment(parts[1], fmt, true);
            if (s.isValid() && e.isValid()) { picker.setStartDate(s); picker.setEndDate(e); picker.updateView(); }
          }
        })
        .on('apply.daterangepicker', function (ev, picker) {
          // trigger change: 属性面板的「默认值」监听 change 才会写回 data-default-value
          $(this).val(picker.startDate.format(fmt) + ' - ' + picker.endDate.format(fmt)).trigger('change');
        })
        .on('cancel.daterangepicker', function () { $(this).val('').trigger('change'); });
      bindCalendarEvents($(this));
    });
  }

  // ===== 周控件 / week control =====
  function ensureWeekStyle() {
    if (document.getElementById('ef-week-style')) { return; }
    $('<style id="ef-week-style">' +
      'input.week-picker::-webkit-calendar-picker-indicator{opacity:0;}' +
      '.ef-week-multi{height:auto!important;min-height:36px;flex-wrap:wrap;padding-top:3px!important;padding-bottom:3px!important;}' +
      '.ef-week-tags{display:flex;flex-wrap:wrap;gap:4px;align-items:center;min-height:20px;flex:1 1 auto;min-width:0;cursor:pointer;}' +
      '.ef-week-tags:empty::before{content:attr(data-placeholder);color:#757575;font-size:13px;}' +
      '.ef-week-chip{display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:4px;background:#eff4ff;color:#155eef;font-size:12px;line-height:18px;}' +
      '.ef-week-chip .x{cursor:pointer;opacity:.7;font-size:10px;}' +
      '.ef-week-chip .x:hover{opacity:1;}' +
      '.ef-week-values{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important;padding:0!important;border:0!important;}' +
      '.ef-week-placeholder{display:none;position:absolute;left:10px;top:50%;transform:translateY(-50%);color:#757575;font-size:13px;line-height:1;pointer-events:none;white-space:nowrap;z-index:1;}' +
      'input.week-picker.ef-week-empty{color:transparent!important;}' +
      'input.ef-week-empty ~ .ef-week-placeholder{display:block;}' +
      'input.week-picker.ef-week-empty:focus{color:inherit!important;}' +
      'input.ef-week-empty:focus ~ .ef-week-placeholder{display:none;}' +
      'input.month-picker::-webkit-calendar-picker-indicator{opacity:0;}' +
      '.ef-month-tags{display:flex;flex-wrap:wrap;gap:4px;align-items:center;min-height:20px;flex:1 1 auto;min-width:0;cursor:pointer;}' +
      '.ef-month-tags:empty::before{content:attr(data-placeholder);color:#757575;font-size:13px;}' +
      '.ef-month-chip{display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:4px;background:#eff4ff;color:#155eef;font-size:12px;line-height:18px;}' +
      '.ef-month-chip .x{cursor:pointer;opacity:.7;font-size:10px;}' +
      '.ef-month-chip .x:hover{opacity:1;}' +
      '.ef-month-values{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important;padding:0!important;border:0!important;}' +
      '.ef-month-multi{height:auto!important;min-height:36px;flex-wrap:wrap;padding-top:3px!important;padding-bottom:3px!important;}' +
      '.ef-multi-month-popup{display:none;position:absolute;z-index:4000;background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,.12);padding:10px;width:300px;}' +
      '.ef-multi-month-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;}' +
      '.ef-multi-month-year-wrap{display:flex;align-items:center;gap:4px;}' +
      '.ef-multi-month-year{width:64px;height:24px;text-align:center;border:1px solid #e2e8f0;border-radius:6px;background:#fff;font-size:13px;font-weight:600;color:#0f172a;padding:0 4px;}' +
      '.ef-multi-month-year:focus{outline:none;border-color:#155eef;box-shadow:0 0 0 2px rgba(21,94,239,.12);}' +
      '.ef-multi-month-year::-webkit-inner-spin-button,.ef-multi-month-year::-webkit-outer-spin-button{-webkit-appearance:none;margin:0;}' +
      '.ef-multi-month-year-suffix{font-size:12px;color:#64748b;}' +
      '.ef-multi-month-nav{width:26px;height:26px;border:1px solid #e2e8f0;border-radius:6px;background:#fff;cursor:pointer;color:#475569;}' +
      '.ef-multi-month-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;}' +
      '.ef-multi-month-cell{display:flex;align-items:center;gap:4px;padding:6px 6px;border:1px solid #e2e8f0;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;color:#0f172a;text-align:left;}' +
      '.ef-multi-month-cell:hover{border-color:#155eef;}' +
      '.ef-multi-month-cell.active{border-color:#155eef;background:#eff4ff;}' +
      '.ef-multi-month-cell .box{width:13px;height:13px;border:1px solid #cbd5e1;border-radius:3px;flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:8px;}' +
      '.ef-multi-month-cell.active .box{background:#155eef;border-color:#155eef;}' +
      '.ef-multi-month-cell.disabled{opacity:.35;cursor:not-allowed;}' +
      '.ef-multi-month-foot{display:flex;align-items:center;justify-content:space-between;margin-top:8px;gap:8px;}' +
      '.ef-multi-month-hint{font-size:11px;color:#94a3b8;}' +
      '.ef-multi-month-btn{height:26px;padding:0 10px;border-radius:6px;border:1px solid #e2e8f0;background:#fff;color:#475569;font-size:12px;cursor:pointer;}' +
      '.ef-multi-month-btn.primary{background:#155eef;border-color:#155eef;color:#fff;}' +
      '.ef-multi-week-popup{display:none;position:absolute;z-index:4000;background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,.12);padding:10px;width:320px;}' +
      '.ef-multi-week-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;}' +
      '.ef-multi-week-year{font-size:13px;font-weight:600;color:#0f172a;}' +
      '.ef-multi-week-nav{width:26px;height:26px;border:1px solid #e2e8f0;border-radius:6px;background:#fff;cursor:pointer;color:#475569;}' +
      '.ef-multi-week-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;max-height:260px;overflow:auto;}' +
      '.ef-multi-week-cell{display:flex;align-items:center;gap:4px;padding:6px 4px;border:1px solid #e2e8f0;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;color:#0f172a;text-align:left;}' +
      '.ef-multi-week-cell:hover{border-color:#155eef;}' +
      '.ef-multi-week-cell.active{border-color:#155eef;background:#eff4ff;}' +
      '.ef-multi-week-cell .box{width:13px;height:13px;border:1px solid #cbd5e1;border-radius:3px;flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:8px;}' +
      '.ef-multi-week-cell.active .box{background:#155eef;border-color:#155eef;}' +
      '.ef-multi-week-cell.disabled{opacity:.35;cursor:not-allowed;}' +
      '.ef-multi-week-foot{display:flex;align-items:center;justify-content:space-between;margin-top:8px;gap:8px;}' +
      '.ef-multi-week-hint{font-size:11px;color:#94a3b8;}' +
      '.ef-multi-week-btn{height:26px;padding:0 10px;border-radius:6px;border:1px solid #e2e8f0;background:#fff;color:#475569;font-size:12px;cursor:pointer;}' +
      '.ef-multi-week-btn.primary{background:#155eef;border-color:#155eef;color:#fff;}' +
      '</style>').appendTo('head');
  }

  function parseWeekList(value) {
    var out = [];
    String(value || '').split(',').forEach(function (s) {
      var v = s.trim();
      if (/^\d{4}-W\d{1,2}$/.test(v) && out.indexOf(v) < 0) { out.push(v); }
    });
    return out.sort();
  }

  /** 规范化为 YYYY-Www / normalize a week value */
  function normalizeWeek(v) {
    var m = /^(\d{4})-W(\d{1,2})$/.exec(String(v || '').trim());
    return m ? m[1] + '-W' + pad2(parseInt(m[2], 10)) : '';
  }

  /** 周控件允许选择的周（多选配置）/ allowed weeks configured by the multi-week picker */
  function allowedWeeks($input) {
    var $w = $input.closest('.ef-form-widget');
    var raw = $input.attr('data-allowed-weeks') || ($w.length ? $w.attr('data-allowed-weeks') : '') || '';
    var list = parseWeekList(raw);
    return list.length ? list : null;
  }

  function weekAllowed(key, allowedList) {
    return !allowedList || allowedList.indexOf(key) >= 0;
  }

  function weekNumber(v) {
    var m = /^(\d{4})-W(\d{1,2})$/.exec(String(v || ''));
    return m ? parseInt(m[1], 10) * 53 + parseInt(m[2], 10) : 0;
  }

  function nearestAllowed(allowedList, value) {
    if (!allowedList || !allowedList.length) { return value; }
    var n = weekNumber(value);
    var best = allowedList[0];
    var bestDiff = Infinity;
    allowedList.forEach(function (v) {
      var d = Math.abs(weekNumber(v) - n);
      if (d < bestDiff) { bestDiff = d; best = v; }
    });
    return best;
  }

  function openNativeWeekPicker($input) {
    var el = $input && $input[0];
    if (!el) { return; }
    if (typeof el.showPicker === 'function') {
      try { el.showPicker(); return; } catch (e) { /* ignore */ }
    }
    try { el.focus(); } catch (e2) { /* ignore */ }
  }

  // ===== 多选周的周网格弹层 / custom multi-week grid popup =====
  function isoWeekOf(date) {
    var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    var dow = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - dow + 3);
    var first = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
    return 1 + Math.round((d.getTime() - first.getTime()) / 604800000);
  }

  function weeksInYear(year) {
    return isoWeekOf(new Date(year, 11, 28));
  }

  function isoWeekStart(year, week) {
    var jan4 = new Date(year, 0, 4);
    var dow = (jan4.getDay() + 6) % 7;
    var start = new Date(year, 0, 4 - dow);
    start.setDate(start.getDate() + (week - 1) * 7);
    return start;
  }

  function renderMultiWeekGrid($pop, year, selected, allowedList) {
    var set = {};
    (selected || []).forEach(function (v) { set[v] = true; });
    var count = weeksInYear(year);
    var html = '';
    for (var w = 1; w <= count; w++) {
      var start = isoWeekStart(year, w);
      var end = new Date(start); end.setDate(start.getDate() + 6);
      var range = pad2(start.getMonth() + 1) + '-' + pad2(start.getDate()) + ' ~ ' + pad2(end.getMonth() + 1) + '-' + pad2(end.getDate());
      var key = year + '-W' + pad2(w);
      var active = set[key] ? ' active' : '';
      var allowed = weekAllowed(key, allowedList);
      html += '<button type="button" class="ef-multi-week-cell' + active + (allowed ? '' : ' disabled') + '" data-week="' + w + '" data-key="' + key + '" title="' + range + '"'
        + (allowed ? '' : ' disabled') + '>'
        + '<span class="box">' + (set[key] ? '\u2713' : '') + '</span><span>' + w + '</span>'
        + '<span style="color:#94a3b8;font-size:10px;">' + pad2(start.getMonth() + 1) + '-' + pad2(start.getDate()) + '</span></button>';
    }
    $pop.attr('data-year', year)
      .find('.ef-multi-week-year').text(year + ' \u5e74').end()
      .find('.ef-multi-week-grid').html(html);
  }

  function positionMultiWeekPopup($pop, $input) {
    var rect = $input[0].getBoundingClientRect();
    var top = rect.bottom + window.pageYOffset + 6;
    var left = rect.left + window.pageXOffset;
    var pw = $pop.outerWidth() || 320;
    var ph = $pop.outerHeight() || 300;
    if (left + pw > window.innerWidth - 8) { left = Math.max(8, window.innerWidth - pw - 8); }
    if (rect.bottom + 6 + ph > window.innerHeight && rect.top - ph - 6 > 0) {
      top = rect.top + window.pageYOffset - ph - 6;
    }
    $pop.css({ top: top + 'px', left: left + 'px' });
  }

  function closeMultiWeekPopup($input) {
    var $pop = $input.data('efMultiWeekPopup');
    if ($pop && $pop.length) { $pop.hide(); }
    $input.removeAttr('data-multi-week-open');
  }

  function openMultiWeekPopup($input) {
    ensureWeekStyle();
    if ($input.attr('data-multi-week-open')) { closeMultiWeekPopup($input); return; }
    var $pop = $input.data('efMultiWeekPopup');
    if (!$pop || !$pop.length) {
      $pop = $('<div class="ef-multi-week-popup"></div>').appendTo('body').html(
        '<div class="ef-multi-week-head">'
        + '<button type="button" class="ef-multi-week-nav" data-dir="-1">\u2039</button>'
        + '<span class="ef-multi-week-year"></span>'
        + '<button type="button" class="ef-multi-week-nav" data-dir="1">\u203a</button>'
        + '</div><div class="ef-multi-week-grid"></div>'
        + '<div class="ef-multi-week-foot"><span class="ef-multi-week-hint">\u53ef\u9009\u591a\u5468</span>'
        + '<span><button type="button" class="ef-multi-week-btn clear">\u6e05\u9664</button> '
        + '<button type="button" class="ef-multi-week-btn primary done">\u5b8c\u6210</button></span></div>'
      );
      $input.data('efMultiWeekPopup', $pop);
      $pop.on('click', '.ef-multi-week-nav', function (e) {
        e.stopPropagation();
        var y = parseInt($pop.attr('data-year'), 10) + parseInt($(this).attr('data-dir'), 10);
        renderMultiWeekGrid($pop, y, parseWeekList($input.val()), $pop.data('efWeekAllowed'));
      });
      $pop.on('click', '.ef-multi-week-cell', function (e) {
        e.stopPropagation();
        if ($(this).prop('disabled')) { return; }
        var key = String($(this).attr('data-key'));
        var list = parseWeekList($input.val());
        var i = list.indexOf(key);
        if (i >= 0) { list.splice(i, 1); } else { list.push(key); }
        $input.val(list.sort().join(',')).trigger('change');
        renderMultiWeekGrid($pop, parseInt($pop.attr('data-year'), 10), parseWeekList($input.val()), $pop.data('efWeekAllowed'));
      });
      $pop.on('click', '.ef-multi-week-btn.clear', function (e) {
        e.stopPropagation();
        $input.val('').trigger('change');
        renderMultiWeekGrid($pop, parseInt($pop.attr('data-year'), 10), [], $pop.data('efWeekAllowed'));
      });
      $pop.on('click', '.ef-multi-week-btn.done', function (e) {
        e.stopPropagation();
        closeMultiWeekPopup($input);
      });
    }
    var list = parseWeekList($input.val());
    var allowedList = allowedWeeks($input);
    $pop.data('efWeekAllowed', allowedList);
    var year = list.length ? parseInt(list[0].slice(0, 4), 10) : new Date().getFullYear();
    renderMultiWeekGrid($pop, year, list, allowedList);
    $pop.show();
    positionMultiWeekPopup($pop, $input);
    $input.attr('data-multi-week-open', '1');
  }

  /** 空值时用灰色占位文本覆盖原生 week 的分段占位 / gray placeholder over native week segments */
  function ensureWeekPlaceholder($input, $wrap) {
    if (!$wrap || !$wrap.length) { return; }
    var $ph = $wrap.find('.ef-week-placeholder');
    if (!$ph.length) {
      $ph = $('<span class="ef-week-placeholder"></span>').appendTo($wrap);
    }
    $ph.text($input.attr('placeholder') || '\u9009\u62e9\u5468');

    function refresh() {
      $input.toggleClass('ef-week-empty', !String($input.val() || ''));
    }

    $input.off('.efWeekPlaceholder')
      .on('input.efWeekPlaceholder change.efWeekPlaceholder blur.efWeekPlaceholder', refresh);
    refresh();
  }

  /**
   * 多选周：值以标签展示，点击图标/标签打开周网格，所有已选周都会显示选中态。
   * Multi week: tags for values; the grid marks every selected week.
   */
  function setupMultiWeekUI($input) {
    var $wrap = $input.closest('.ef-input-wrapper');
    if (!$wrap.length) { return; }
    var $widget = $input.closest('.ef-form-widget');
    var defVal = $widget.length ? String($widget.attr('data-default-value') || '') : '';
    if (!String($input.val() || '') && defVal) { $input.val(defVal); }
    $wrap.addClass('ef-week-multi');
    $input.addClass('ef-week-values');

    var $tags = $wrap.find('.ef-week-tags');
    if (!$tags.length) {
      $tags = $('<span class="ef-week-tags"></span>').prependTo($wrap);
    }
    $tags.attr('data-placeholder', $input.attr('placeholder') || '\u9009\u62e9\u5468');

    function render() {
      var list = parseWeekList($input.val());
      var html = '';
      list.forEach(function (v) {
        html += '<span class="ef-week-chip" data-week="' + v + '">' + v + '<i class="fa-solid fa-xmark x" title="\u79fb\u9664"></i></span>';
      });
      $tags.html(html);
    }

    function setValue(list) {
      $input.val(list.slice().sort().join(',')).trigger('change');
      render();
    }

    $input.off('.efWeekMulti').on('change.efWeekMulti', render);

    $tags.off('.efWeekMulti')
      .on('click.efWeekMulti', '.ef-week-chip .x', function (e) {
        e.stopPropagation();
        var week = $(this).closest('.ef-week-chip').attr('data-week');
        setValue(parseWeekList($input.val()).filter(function (v) { return v !== week; }));
      })
      .on('click.efWeekMulti', function (e) {
        if ($(e.target).closest('.ef-week-chip .x').length) { return; }
        openMultiWeekPopup($input);
      });

    render();
  }

  function initWeekPickers() {
    $('.week-picker, .ef-form-widget[data-field-type="week"] input:not([type="hidden"]):not(.ef-week-add):not(.ef-week-values)').each(function () {
      var $input = $(this);
      var $widget = $input.closest('.ef-form-widget');
      var multiple = String($widget.attr('data-multiple') || '') === 'true';
      ensureWeekStyle();

      var $wrap = $input.closest('.ef-input-wrapper');
      if ($wrap.length) {
        $wrap.addClass('ef-input-with-icon');
        if (!$wrap.find('.ef-input-icon-btn').length) {
          $wrap.append('<i class="fa-regular fa-calendar-plus ef-input-icon-btn is-static"></i>');
        }
      }

      // 多选：文本框存逗号分隔的周；单选：原生 week 输入
      if (multiple) {
        $input.attr('type', 'text').addClass('week-picker-multiple');
      } else if ($input.attr('type') !== 'week') {
        $input.attr('type', 'week');
      }

      $input.addClass('week-picker');
      if (!multiple) { ensureWeekPlaceholder($input, $wrap); }

      if (inDesignerCanvas($input)) {
        $input.attr('readonly', 'readonly');
        return;
      }
      $input.removeAttr('readonly').addClass('week-picker');

      if (multiple) {
        if ($wrap.length) {
          $wrap.find('.ef-input-icon-btn').css({ pointerEvents: 'auto', cursor: 'pointer' })
            .off('click.efWeekPick')
            .on('click.efWeekPick', function (e) {
              e.preventDefault();
              e.stopPropagation();
              openMultiWeekPopup($input);
            });
        }
        setupMultiWeekUI($input);
        return;
      }

      var allowedList = allowedWeeks($input);
      if (allowedList && allowedList.length) {
        $input.attr('min', allowedList[0]).attr('max', allowedList[allowedList.length - 1]);
      }
      $input.off('change.efWeekAllowed').on('change.efWeekAllowed', function () {
        var v = normalizeWeek($(this).val());
        if (!v || !allowedList) { return; }
        if (allowedList.indexOf(v) < 0) { $(this).val(nearestAllowed(allowedList, v)); }
      });

      if ($wrap.length) {
        var $icon = $wrap.find('.ef-input-icon-btn').first();
        if ($icon.length) {
          $icon.css({ pointerEvents: 'auto', cursor: 'pointer' })
            .off('click.efWeekPick')
            .on('click.efWeekPick', function (e) {
              e.preventDefault();
              e.stopPropagation();
              openNativeWeekPicker($input);
            });
        }
        if (!$wrap.data('efWeekPickBound')) {
          $wrap.data('efWeekPickBound', true).on('click.efWeekPick', function (e) {
            if ($(e.target).closest('.ef-input-icon-btn').length) { return; }
            openNativeWeekPicker($input);
          });
        }
      }
    });

    if (!initWeekPickers._multiBound) {
      initWeekPickers._multiBound = true;
      $(document).on('click.efMultiWeek', function (e) {
        if ($(e.target).closest('.ef-multi-week-popup, .ef-form-widget[data-field-type="week"]').length) { return; }
        $('.week-picker[data-multi-week-open]').each(function () { closeMultiWeekPopup($(this)); });
      });
      $(document).on('keydown.efMultiWeek', function (e) {
        if (e.key !== 'Escape') { return; }
        $('.week-picker[data-multi-week-open]').each(function () { closeMultiWeekPopup($(this)); });
      });
    }
  }

  // ===== 年月控件 / month control =====
  function normalizeMonth(v) {
    var m = /^(\d{4})-(\d{1,2})$/.exec(String(v || '').trim());
    return m ? m[1] + '-' + pad2(parseInt(m[2], 10)) : '';
  }

  function parseMonthList(value) {
    var out = [];
    String(value || '').split(',').forEach(function (s) {
      var v = normalizeMonth(s);
      if (v && out.indexOf(v) < 0) { out.push(v); }
    });
    return out.sort();
  }

  function allowedMonths($input) {
    var $w = $input.closest('.ef-form-widget');
    var raw = $input.attr('data-allowed-months') || ($w.length ? $w.attr('data-allowed-months') : '') || '';
    var list = parseMonthList(raw);
    return list.length ? list : null;
  }

  function monthAllowed(key, allowedList) {
    return !allowedList || allowedList.indexOf(key) >= 0;
  }

  function renderMultiMonthGrid($pop, year, selected, allowedList) {
    var set = {};
    (selected || []).forEach(function (v) { set[v] = true; });
    var html = '';
    for (var m = 1; m <= 12; m++) {
      var key = year + '-' + pad2(m);
      var active = set[key] ? ' active' : '';
      var allowed = monthAllowed(key, allowedList);
      html += '<button type="button" class="ef-multi-month-cell' + active + (allowed ? '' : ' disabled') + '" data-month="' + m + '" data-key="' + key + '"'
        + (allowed ? '' : ' disabled') + '>'
        + '<span class="box">' + (set[key] ? '\u2713' : '') + '</span><span>' + pad2(m) + ' \u6708</span></button>';
    }
    $pop.attr('data-year', year)
      .find('.ef-multi-month-year').val(year).end()
      .find('.ef-multi-month-grid').html(html);
  }

  function renderSingleMonthGrid($pop, year, current, allowedList) {
    var html = '';
    for (var m = 1; m <= 12; m++) {
      var key = year + '-' + pad2(m);
      var active = current === key ? ' active' : '';
      var allowed = monthAllowed(key, allowedList);
      html += '<button type="button" class="ef-multi-month-cell' + active + (allowed ? '' : ' disabled') + '" data-key="' + key + '"'
        + (allowed ? '' : ' disabled') + '>' + pad2(m) + ' \u6708</button>';
    }
    $pop.attr('data-year', year)
      .find('.ef-multi-month-year').val(year).end()
      .find('.ef-multi-month-grid').html(html);
  }

  function positionMultiMonthPopup($pop, $input) {
    var rect = $input[0].getBoundingClientRect();
    var top = rect.bottom + window.pageYOffset + 6;
    var left = rect.left + window.pageXOffset;
    var pw = $pop.outerWidth() || 300;
    var ph = $pop.outerHeight() || 240;
    if (left + pw > window.innerWidth - 8) { left = Math.max(8, window.innerWidth - pw - 8); }
    if (rect.bottom + 6 + ph > window.innerHeight && rect.top - ph - 6 > 0) {
      top = rect.top + window.pageYOffset - ph - 6;
    }
    $pop.css({ top: top + 'px', left: left + 'px' });
  }

  function closeMultiMonthPopup($input) {
    var $pop = $input.data('efMultiMonthPopup');
    if ($pop && $pop.length) { $pop.hide(); }
    $input.removeAttr('data-multi-month-open');
  }

  function closeSingleMonthPopup($input) {
    var $pop = $input.data('efSingleMonthPopup');
    if ($pop && $pop.length) { $pop.hide(); }
    $input.removeAttr('data-single-month-open');
  }

  function applyMonthPopupYear($pop, $input, $yearInput, rerender) {
    var y = parseInt($yearInput.val(), 10);
    if (isNaN(y)) { y = parseInt($pop.attr('data-year'), 10) || new Date().getFullYear(); }
    y = Math.max(1900, Math.min(2100, y));
    $yearInput.val(y);
    var prev = parseInt($pop.attr('data-year'), 10);
    $pop.attr('data-year', y);
    // 年份没变时不重绘，避免 blur 重绘把点击中的月格替换掉导致需要点两次
    // Skip re-render when unchanged; replacing the clicked cell would swallow the click.
    if (y !== prev) { rerender(y); }
  }

  function openSingleMonthPopup($input) {
    ensureWeekStyle();
    if ($input.attr('data-single-month-open')) { closeSingleMonthPopup($input); return; }
    var $pop = $input.data('efSingleMonthPopup');
    if (!$pop || !$pop.length) {
      $pop = $('<div class="ef-multi-month-popup" data-single="1"></div>').appendTo('body').html(
        '<div class="ef-multi-month-head">'
        + '<button type="button" class="ef-multi-month-nav" data-dir="-1">\u2039</button>'
        + '<span class="ef-multi-month-year-wrap"><input type="number" class="ef-multi-month-year" min="1900" max="2100" step="1"><span class="ef-multi-month-year-suffix">\u5e74</span></span>'
        + '<button type="button" class="ef-multi-month-nav" data-dir="1">\u203a</button>'
        + '</div><div class="ef-multi-month-grid"></div>'
        + '<div class="ef-multi-month-foot"><span class="ef-multi-month-hint">\u9009\u62e9\u6708\u4efd</span>'
        + '<button type="button" class="ef-multi-month-btn clear">\u6e05\u9664</button></div>'
      );
      $input.data('efSingleMonthPopup', $pop);
      $pop.on('click', '.ef-multi-month-nav', function (e) {
        e.stopPropagation();
        var y = parseInt($pop.attr('data-year'), 10) + parseInt($(this).attr('data-dir'), 10);
        y = Math.max(1900, Math.min(2100, y));
        renderSingleMonthGrid($pop, y, normalizeMonth($input.val()), $pop.data('efMonthAllowed'));
      });
      $pop.on('change', '.ef-multi-month-year', function () {
        applyMonthPopupYear($pop, $input, $(this), function (y) {
          renderSingleMonthGrid($pop, y, normalizeMonth($input.val()), $pop.data('efMonthAllowed'));
        });
      });
      $pop.on('input', '.ef-multi-month-year', function () {
        var raw = String($(this).val() || '').replace(/[^\d]/g, '');
        if (raw.length !== 4) { return; }
        var y = parseInt(raw, 10);
        if (y < 1900 || y > 2100) { return; }
        var prev = parseInt($pop.attr('data-year'), 10);
        if (y === prev) { return; }
        $pop.attr('data-year', y);
        renderSingleMonthGrid($pop, y, normalizeMonth($input.val()), $pop.data('efMonthAllowed'));
      });
      $pop.on('keydown', '.ef-multi-month-year', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); $(this).trigger('change'); }
      });
      $pop.on('focus', '.ef-multi-month-year', function () { $(this).select(); });
      $pop.on('click', '.ef-multi-month-cell', function (e) {
        e.stopPropagation();
        if ($(this).prop('disabled')) { return; }
        $input.val(String($(this).attr('data-key'))).trigger('change');
        closeSingleMonthPopup($input);
      });
      $pop.on('click', '.ef-multi-month-btn.clear', function (e) {
        e.stopPropagation();
        $input.val('').trigger('change');
        closeSingleMonthPopup($input);
      });
    }
    var allowedList = allowedMonths($input);
    $pop.data('efMonthAllowed', allowedList);
    var current = normalizeMonth($input.val());
    var year = current ? parseInt(current.slice(0, 4), 10) : new Date().getFullYear();
    renderSingleMonthGrid($pop, year, current, allowedList);
    $pop.show();
    positionMultiMonthPopup($pop, $input);
    $input.attr('data-single-month-open', '1');
  }

  function openMultiMonthPopup($input) {
    ensureWeekStyle();
    if ($input.attr('data-multi-month-open')) { closeMultiMonthPopup($input); return; }
    var $pop = $input.data('efMultiMonthPopup');
    if (!$pop || !$pop.length) {
      $pop = $('<div class="ef-multi-month-popup"></div>').appendTo('body').html(
        '<div class="ef-multi-month-head">'
        + '<button type="button" class="ef-multi-month-nav" data-dir="-1">\u2039</button>'
        + '<span class="ef-multi-month-year-wrap"><input type="number" class="ef-multi-month-year" min="1900" max="2100" step="1"><span class="ef-multi-month-year-suffix">\u5e74</span></span>'
        + '<button type="button" class="ef-multi-month-nav" data-dir="1">\u203a</button>'
        + '</div><div class="ef-multi-month-grid"></div>'
        + '<div class="ef-multi-month-foot"><span class="ef-multi-month-hint">\u53ef\u9009\u591a\u4e2a\u6708\u4efd</span>'
        + '<span><button type="button" class="ef-multi-month-btn clear">\u6e05\u9664</button> '
        + '<button type="button" class="ef-multi-month-btn primary done">\u5b8c\u6210</button></span></div>'
      );
      $input.data('efMultiMonthPopup', $pop);
      $pop.on('click', '.ef-multi-month-nav', function (e) {
        e.stopPropagation();
        var y = parseInt($pop.attr('data-year'), 10) + parseInt($(this).attr('data-dir'), 10);
        y = Math.max(1900, Math.min(2100, y));
        renderMultiMonthGrid($pop, y, parseMonthList($input.val()), $pop.data('efMonthAllowed'));
      });
      $pop.on('change', '.ef-multi-month-year', function () {
        applyMonthPopupYear($pop, $input, $(this), function (y) {
          renderMultiMonthGrid($pop, y, parseMonthList($input.val()), $pop.data('efMonthAllowed'));
        });
      });
      $pop.on('input', '.ef-multi-month-year', function () {
        var raw = String($(this).val() || '').replace(/[^\d]/g, '');
        if (raw.length !== 4) { return; }
        var y = parseInt(raw, 10);
        if (y < 1900 || y > 2100) { return; }
        var prev = parseInt($pop.attr('data-year'), 10);
        if (y === prev) { return; }
        $pop.attr('data-year', y);
        renderMultiMonthGrid($pop, y, parseMonthList($input.val()), $pop.data('efMonthAllowed'));
      });
      $pop.on('keydown', '.ef-multi-month-year', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); $(this).trigger('change'); }
      });
      $pop.on('focus', '.ef-multi-month-year', function () { $(this).select(); });
      $pop.on('click', '.ef-multi-month-cell', function (e) {
        e.stopPropagation();
        if ($(this).prop('disabled')) { return; }
        var key = String($(this).attr('data-key'));
        var list = parseMonthList($input.val());
        var i = list.indexOf(key);
        if (i >= 0) { list.splice(i, 1); } else { list.push(key); }
        $input.val(list.sort().join(',')).trigger('change');
        renderMultiMonthGrid($pop, parseInt($pop.attr('data-year'), 10), parseMonthList($input.val()), $pop.data('efMonthAllowed'));
      });
      $pop.on('click', '.ef-multi-month-btn.clear', function (e) {
        e.stopPropagation();
        $input.val('').trigger('change');
        renderMultiMonthGrid($pop, parseInt($pop.attr('data-year'), 10), [], $pop.data('efMonthAllowed'));
      });
      $pop.on('click', '.ef-multi-month-btn.done', function (e) {
        e.stopPropagation();
        closeMultiMonthPopup($input);
      });
    }
    var list = parseMonthList($input.val());
    var allowedList = allowedMonths($input);
    $pop.data('efMonthAllowed', allowedList);
    var year = list.length ? parseInt(list[0].slice(0, 4), 10) : new Date().getFullYear();
    renderMultiMonthGrid($pop, year, list, allowedList);
    $pop.show();
    positionMultiMonthPopup($pop, $input);
    $input.attr('data-multi-month-open', '1');
  }

  function setupMultiMonthUI($input) {
    var $wrap = $input.closest('.ef-input-wrapper');
    if (!$wrap.length) { return; }
    // 多选默认值（逗号分隔）在类型转换时可能已被原生输入丢弃，重新回填
    // Re-apply a multi default list that the previous input type may have rejected.
    var $widget = $input.closest('.ef-form-widget');
    var defVal = $widget.length ? String($widget.attr('data-default-value') || '') : '';
    if (!String($input.val() || '') && defVal) { $input.val(defVal); }
    $wrap.addClass('ef-month-multi');
    $input.addClass('ef-month-values');

    var $tags = $wrap.find('.ef-month-tags');
    if (!$tags.length) { $tags = $('<span class="ef-month-tags"></span>').prependTo($wrap); }
    $tags.attr('data-placeholder', $input.attr('placeholder') || '\u9009\u62e9\u5e74\u6708');

    function render() {
      var list = parseMonthList($input.val());
      var html = '';
      list.forEach(function (v) {
        html += '<span class="ef-month-chip" data-month="' + v + '">' + v + '<i class="fa-solid fa-xmark x" title="\u79fb\u9664"></i></span>';
      });
      $tags.html(html);
    }

    function setValue(list) {
      $input.val(list.slice().sort().join(',')).trigger('change');
      render();
    }

    $input.off('.efMonthMulti').on('change.efMonthMulti', render);

    $tags.off('.efMonthMulti')
      .on('click.efMonthMulti', '.ef-month-chip .x', function (e) {
        e.stopPropagation();
        var month = $(this).closest('.ef-month-chip').attr('data-month');
        setValue(parseMonthList($input.val()).filter(function (v) { return v !== month; }));
      })
      .on('click.efMonthMulti', function (e) {
        if ($(e.target).closest('.ef-month-chip .x').length) { return; }
        openMultiMonthPopup($input);
      });

    render();
  }

  function initMonthPickers() {
    $('.month-picker, .ef-form-widget[data-field-type="month"] input:not([type="hidden"]):not(.ef-month-values)').each(function () {
      var $input = $(this);
      var $widget = $input.closest('.ef-form-widget');
      var multiple = String($widget.attr('data-multiple') || '') === 'true';
      ensureWeekStyle();
      $input.addClass('month-picker');

      var $wrap = $input.closest('.ef-input-wrapper');
      if ($wrap.length) {
        $wrap.addClass('ef-input-with-icon');
        if (!$wrap.find('.ef-input-icon-btn').length) {
          $wrap.append('<i class="fa-regular fa-calendar-minus ef-input-icon-btn is-static"></i>');
        }
      }

      // 统一用文本输入承载值，弹层自己绘制（不再使用难用的原生 month 选择器）
      // Use a text input as the value carrier; the picker is our own popup.
      $input.attr('type', 'text');
      if (multiple) { $input.addClass('month-picker-multiple'); }
      // 文本输入自带 placeholder，移除旧版叠加的灰色占位层
      // The text input has a native placeholder; drop the legacy overlay.
      if ($wrap.length) { $wrap.find('.ef-month-placeholder').remove(); }
      $input.removeClass('ef-month-empty');

      if (inDesignerCanvas($input)) {
        $input.attr('readonly', 'readonly');
        return;
      }
      $input.removeAttr('readonly');

      if (multiple) {
        if ($wrap.length) {
          $wrap.find('.ef-input-icon-btn').css({ pointerEvents: 'auto', cursor: 'pointer' })
            .off('click.efMonthPick')
            .on('click.efMonthPick', function (e) {
              e.preventDefault();
              e.stopPropagation();
              openMultiMonthPopup($input);
            });
        }
        setupMultiMonthUI($input);
        return;
      }

      if ($wrap.length) {
        var $icon = $wrap.find('.ef-input-icon-btn').first();
        if ($icon.length) {
          $icon.css({ pointerEvents: 'auto', cursor: 'pointer' })
            .off('click.efMonthPick')
            .on('click.efMonthPick', function (e) {
              e.preventDefault();
              e.stopPropagation();
              openSingleMonthPopup($input);
            });
        }
        if (!$wrap.data('efMonthPickBound')) {
          $wrap.data('efMonthPickBound', true).on('click.efMonthPick', function (e) {
            if ($(e.target).closest('.ef-input-icon-btn').length) { return; }
            openSingleMonthPopup($input);
          });
        }
      }
    });

    if (!initMonthPickers._singleBound) {
      initMonthPickers._singleBound = true;
      $(document).on('click.efMonthSingle', function (e) {
        if ($(e.target).closest('.ef-multi-month-popup[data-single], .ef-form-widget[data-field-type="month"]').length) { return; }
        $('.month-picker[data-single-month-open]').each(function () { closeSingleMonthPopup($(this)); });
      });
      $(document).on('keydown.efMonthSingle', function (e) {
        if (e.key !== 'Escape') { return; }
        $('.month-picker[data-single-month-open]').each(function () { closeSingleMonthPopup($(this)); });
      });
    }
    if (!initMonthPickers._multiBound) {
      initMonthPickers._multiBound = true;
      $(document).on('click.efMonthMulti', function (e) {
        if ($(e.target).closest('.ef-multi-month-popup, .ef-form-widget[data-field-type="month"]').length) { return; }
        $('.month-picker[data-multi-month-open]').each(function () { closeMultiMonthPopup($(this)); });
      });
      $(document).on('keydown.efMonthMulti', function (e) {
        if (e.key !== 'Escape') { return; }
        $('.month-picker[data-multi-month-open]').each(function () { closeMultiMonthPopup($(this)); });
      });
    }
  }

  function initDatePickers() {
    initWeekPickers();
    initMonthPickers();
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
