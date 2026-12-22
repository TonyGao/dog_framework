/**
 * 控件默认值回填 / apply control default values at render time.
 *
 * 设计器写入 data-default-value（组织类/多选为 JSON），保存后进入字段配置
 * （FormFieldRenderer 另输出 data-default）。本组件在页面加载后把这些默认值
 * 真正填进控件里，使预览页/表单页的默认值与设计器中的设置一致。
 *
 * The designer stores data-default-value (JSON for organization / multi-select). This component
 * applies those defaults to the rendered controls so the preview and the real form match.
 *
 * 用法：window.efApplyDefaultValues(root?)  —— 幂等，每个控件只应用一次。
 */
(function ($) {
  'use strict';
  if (!$) { return; }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function asList(v) {
    if (Array.isArray(v)) { return v; }
    return v === '' || v == null ? [] : [v];
  }

  function firstId(list) {
    var it = list && list[0];
    if (!it) { return ''; }
    if (typeof it === 'object') { return it.id != null ? String(it.id) : ''; }
    return String(it);
  }

  function setHidden($w, val) {
    $w.find('input[type="hidden"]').each(function () {
      if (!$(this).attr('id') || $(this).attr('name')) { $(this).val(val); }
    });
  }

  /** 用户选择器 / user picker */
  function applyUser($w, value) {
    var list = asList(value);
    var $ul = $w.find('.ef-user-selection-span ul').first();
    if (!$ul.length) { return false; }
    var html = '';
    list.forEach(function (it) {
      var id = esc(it && it.id != null ? it.id : '');
      var name = esc(it && it.name != null ? it.name : '');
      if (!id && !name) { return; }
      html += '<li class="ef-user-selection-li"><div class="ef-user-selection-li-content">'
        + '<a href="link" class="ef-link" id="' + id + '">' + name + '</a>'
        + '<i class="fa-solid fa-xmark close-chose-user"></i></div></li>';
    });
    if (!html) { return false; }
    $ul.html(html);
    var $input = $w.find('.ef-user-view-input').first();
    $input.attr('chose', 'true').val('').hide();
    $input.siblings('input[type="hidden"]').val(firstId(list));
    setHidden($w, firstId(list));
    return true;
  }

  /** 部门选择器 / department picker */
  function applyDepartment($w, value) {
    var list = asList(value);
    var $ul = $w.find('.ef-department-selection-span ul').first();
    if (!$ul.length) { return false; }
    var html = '';
    list.forEach(function (it) {
      var id = esc(it && it.id != null ? it.id : '');
      var name = esc(it && it.name != null ? it.name : '');
      if (!id && !name) { return; }
      html += '<li class="ef-department-selection-li"><div class="ef-department-selection-li-content">'
        + '<a href="link" class="ef-link" id="' + id + '" data-name="' + name + '" data-path="' + name + '">' + name + '</a>'
        + '<i class="fa-solid fa-xmark close-chose-department"></i></div></li>';
    });
    if (!html) { return false; }
    $ul.html(html);
    $w.find('.ef-department-view-input').attr('chose', 'true').val('').hide();
    setHidden($w, firstId(list));
    if (typeof window.efSetupDeptClearAll === 'function') {
      try { window.efSetupDeptClearAll(); } catch (e) { /* ignore */ }
    }
    return true;
  }

  /** 公司/职务等通用范围选择器 / company & other scope selectors */
  function applyScope($w, value) {
    var list = asList(value);
    if (!list.length) { return false; }
    var $sel = $w.find('.ef-org-selector').first();
    if (!$sel.length) { return false; }
    var inst = $sel.data('efScopeInstance');
    if (inst && typeof inst.setValue === 'function') {
      inst.setValue(list);
    }
    var $hidden = $w.find('input[type="hidden"]').first();
    if ($hidden.length) { $hidden.val(JSON.stringify(list)).trigger('change'); }
    return true;
  }

  /** 两位数 / two digits */
  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  /**
   * 相对规则的日期值 / value of a relative date rule.
   * 周按周一开始 / weeks start on Monday.
   */
  /** 解析相对日期规则（JSON 或旧版枚举 token）/ parse a relative rule (JSON or legacy token) */
  function parseRelativeRule(raw) {
    if (!raw) { return null; }
    if (raw.charAt(0) === '{') {
      try {
        var obj = JSON.parse(raw);
        return obj && typeof obj === 'object' ? obj : null;
      } catch (e) { return null; }
    }
    var legacy = {
      today: { base: 'today', dir: 'before', count: 0, unit: 'day' },
      yesterday: { base: 'today', dir: 'before', count: 1, unit: 'day' },
      now: { base: 'now' },
      monthStart: { base: 'month', day: 1 },
      monthEnd: { base: 'month', last: true },
      yearStart: { base: 'year', month: 1, day: 1 },
      yearEnd: { base: 'year', last: true }
    };
    if (legacy[raw]) { return legacy[raw]; }
    var m = /^week([1-7])$/.exec(raw);
    return m ? { base: 'week', day: parseInt(m[1], 10) } : null;
  }

  function clampInt(value, min, max, def) {
    var n = parseInt(value, 10);
    if (isNaN(n)) { n = def; }
    return Math.max(min, Math.min(max, n));
  }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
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

  /** 起止范围中的时间窗口（默认值回填用）/ time window of the allowed range (for defaults) */
  function timeWindow($w) {
    var min = String($w.attr('data-min-date') || '');
    var max = String($w.attr('data-max-date') || '');
    if (!min || !max) { return null; }
    var sm = parseTimeOfDay(min);
    var em = parseTimeOfDay(max);
    if (!sm || !em) { return null; }
    if (sm.minutes === 0 && em.minutes === 0) { return null; }
    if (sm.minutes > em.minutes) { return null; }
    return { start: sm.minutes, end: em.minutes };
  }

  function addMonthsClamped(date, months) {
    var day = date.getDate();
    var first = new Date(date.getFullYear(), date.getMonth() + months, 1);
    first.setDate(Math.min(day, daysInMonth(first.getFullYear(), first.getMonth())));
    return first;
  }

  /**
   * 相对规则的日期值 / value of a relative date rule.
   * 周按周一开始 / weeks start on Monday.
   */
  function relativeDateValue(rule, format, type, window) {
    var now = new Date();
    var y = now.getFullYear();
    var m = now.getMonth();
    var d = now.getDate();
    var date = new Date(y, m, d);
    var baseNow = rule.base === 'now';

    if (baseNow) {
      // 当前时间（可前/后偏移）/ now, optionally offset
      date = new Date(now.getTime());
      var offset = clampInt(rule.count, 0, 9999, 0) * (rule.dir === 'after' ? 1 : -1);
      var unit = rule.unit || 'minute';
      if (offset !== 0) {
        if (unit === 'minute') {
          date = new Date(date.getTime() + offset * 60000);
        } else if (unit === 'hour') {
          date = new Date(date.getTime() + offset * 3600000);
        } else if (unit === 'week') {
          date.setDate(date.getDate() + offset * 7);
        } else if (unit === 'day') {
          date.setDate(date.getDate() + offset);
        } else if (unit === 'month') {
          date = addMonthsClamped(date, offset);
        } else if (unit === 'year') {
          date = addMonthsClamped(date, offset * 12);
        }
      }
    } else if (rule.base === 'week') {
      var idx = clampInt(rule.day, 1, 7, 1) - 1;
      var mondayOffset = (now.getDay() + 6) % 7;
      date = new Date(y, m, d - mondayOffset + idx);
    } else if (rule.base === 'month') {
      date = rule.last
        ? new Date(y, m + 1, 0)
        : new Date(y, m, Math.min(clampInt(rule.day, 1, 31, 1), daysInMonth(y, m)));
    } else if (rule.base === 'year') {
      if (rule.last) {
        date = new Date(y, 11, 31);
      } else {
        var mm = clampInt(rule.month, 1, 12, 1) - 1;
        date = new Date(y, mm, Math.min(clampInt(rule.day, 1, 31, 1), daysInMonth(y, mm)));
      }
    } else {
      var count = clampInt(rule.count, 0, 9999, 0) * (rule.dir === 'after' ? 1 : -1);
      var dayUnit = rule.unit || 'day';
      if (dayUnit === 'week') {
        date = new Date(y, m, d + count * 7);
      } else if (dayUnit === 'month') {
        date = addMonthsClamped(date, count);
      } else if (dayUnit === 'year') {
        date = addMonthsClamped(date, count * 12);
      } else {
        date = new Date(y, m, d + count);
      }
    }

    // 时刻 / time of day: base "now" 用偏移后的时刻，其它基准可选当前时刻或固定 HH:mm
    var hh = 0;
    var mi = 0;
    var ss = 0;
    if (baseNow) {
      hh = date.getHours();
      mi = date.getMinutes();
      ss = date.getSeconds();
    } else if (rule.time === 'now') {
      hh = now.getHours();
      mi = now.getMinutes();
      ss = now.getSeconds();
    } else if (typeof rule.time === 'string') {
      var tm = /^(\d{1,2}):(\d{2})/.exec(rule.time);
      if (tm) {
        hh = clampInt(tm[1], 0, 23, 0);
        mi = clampInt(tm[2], 0, 59, 0);
      }
    }

    // 跨天 datetime 范围：默认值时分也需落在每日窗口内 / clamp default time into the daily window
    if (window && type === 'datetime') {
      var total = hh * 60 + mi;
      if (total < window.start) {
        hh = Math.floor(window.start / 60);
        mi = window.start % 60;
      } else if (total > window.end) {
        hh = Math.floor(window.end / 60);
        mi = window.end % 60;
      }
    }

    var fmt = format || (type === 'datetime' ? 'YYYY-MM-DD HH:mm' : 'YYYY-MM-DD');

    return fmt
      .replace(/YYYY/g, String(date.getFullYear()))
      .replace(/MM/g, pad2(date.getMonth() + 1))
      .replace(/DD/g, pad2(date.getDate()))
      .replace(/HH/g, pad2(hh))
      .replace(/mm/g, pad2(mi))
      .replace(/ss/g, pad2(ss));
  }

  /** 相对日期默认值回填 / apply a relative date default */
  function applyRelativeDate($w, type, expr) {
    var rule = parseRelativeRule(expr);
    if (!rule) { return false; }
    var $input = $w.find('input').not('[type="hidden"]').first();
    if (!$input.length || $input.val()) { return false; }
    $input.val(relativeDateValue(rule, $w.attr('data-format') || '', type, type === 'datetime' ? timeWindow($w) : null));
    return true;
  }

  /** 日期时间类 / date-time pickers */
  function applyDate($w, value) {
    var $input = $w.find('input').not('[type="hidden"]').first();
    if (!$input.length || $input.val()) { return false; }
    $input.val(String(value));
    return true;
  }

  /** 开关 / boolean switch */
  function applySwitch($w, value) {
    var on = String(value) === 'true';
    var $sw = $w.find('[role="switch"]').add($w.find('.ef-switch')).first();
    if ($sw.length) {
      $sw.attr('aria-checked', on ? 'true' : 'false').toggleClass('ef-switch-checked', on);
    }
    $w.find('input[type="checkbox"]').prop('checked', on);
    return true;
  }

  /** 同步单选组的选中样式 / sync the checked style of a radio group */
  function syncRadioGroup($group) {
    if (!$group || !$group.length) { return; }
    $group.find('label.ef-radio').each(function () {
      var checked = $(this).find('input[type="radio"]').first().prop('checked') === true;
      $(this).toggleClass('ef-radio-checked', checked);
      $(this).children('span.ef-radio-icon-hover').first().toggleClass('ef-icon-hover-disabled', checked);
    });
  }

  /** 单选默认值 / radio group default value */
  function applyRadioGroup($w, value) {
    var $group = $w.is('.ef-radio-group') ? $w : $w.find('.ef-radio-group').first();
    if (!$group.length) { return false; }
    if ($group.find('input[type="radio"]:checked').length) { return false; }
    var val = String(value == null ? '' : value);
    if (!val) { return false; }
    var $input = $group.find('input[type="radio"]').filter(function () {
      return String($(this).val()) === val;
    }).first();
    if (!$input.length) { return false; }
    $input.prop('checked', true);
    syncRadioGroup($group);
    return true;
  }

  var CHECKBOX_CHECK_ICON = '<svg aria-hidden="true" focusable="false" viewBox="0 0 1024 1024" width="200" height="200" fill="currentColor" class="ef-checkbox-icon-check"><path d="M877.44815445 206.10060629a64.72691371 64.72691371 0 0 0-95.14856334 4.01306852L380.73381888 685.46812814 235.22771741 533.48933518a64.72691371 64.72691371 0 0 0-92.43003222-1.03563036l-45.82665557 45.82665443a64.72691371 64.72691371 0 0 0-0.90617629 90.61767965l239.61903446 250.10479331a64.72691371 64.72691371 0 0 0 71.19960405 15.14609778 64.33855261 64.33855261 0 0 0 35.08198741-21.23042702l36.24707186-42.71976334 40.5190474-40.77795556-3.36579926-3.49525333 411.40426297-486.74638962a64.72691371 64.72691371 0 0 0-3.88361443-87.64024149l-45.3088404-45.43829334z" p-id="840"></path></svg>';

  /** 按 input.checked 同步复选标签样式 / sync checkbox label styles from input state */
  function syncCheckboxGroup($group) {
    $group.find('label.ef-checkbox').each(function () {
      var $label = $(this);
      var $input = $label.find('input[type="checkbox"]').first();
      if (!$input.length) { return; }
      var checked = $input.prop('checked') === true;
      $label.toggleClass('ef-checkbox-checked', checked);
      var $hover = $label.children('span.ef-checkbox-icon-hover').first();
      if (!$hover.length) { return; }
      $hover.toggleClass('ef-icon-hover-disabled', checked);
      var $icon = $hover.children('.ef-checkbox-icon').first();
      if (!$icon.length) { return; }
      if (checked) {
        if (!$icon.children('.ef-checkbox-icon-check').length) { $icon.html(CHECKBOX_CHECK_ICON); }
      } else {
        $icon.empty();
      }
    });
  }

  /** 复选默认值 / checkbox group default value */
  function applyCheckboxGroup($w, value) {
    var $group = $w.is('.ef-checkbox-group') ? $w : $w.find('.ef-checkbox-group').first();
    if (!$group.length) { return false; }

    var values = value;
    if (typeof values === 'string') {
      try {
        var parsed = JSON.parse(values);
        if (Array.isArray(parsed)) { values = parsed; }
      } catch (e) { /* fall back to CSV */ }
    }
    if (!Array.isArray(values)) {
      values = String(value == null ? '' : value).split(',');
    }
    var wanted = values.map(function (v) { return String(v).trim(); }).filter(Boolean);
    if (!wanted.length) { return false; }

    var matched = false;
    var changed = false;
    $group.find('label.ef-checkbox').each(function () {
      var $label = $(this);
      var $input = $label.find('input[type="checkbox"]').first();
      if (!$input.length) { return; }
      var inputValue = String($input.val() == null ? '' : $input.val()).trim();
      var labelText = $.trim($label.find('.ef-checkbox-label').first().text());
      // value 优先；旧设计没有 value 时回退按 label 匹配 / value first, label fallback for legacy markup
      if (wanted.indexOf(inputValue) === -1 && wanted.indexOf(labelText) === -1) { return; }
      matched = true;
      if (!$input.prop('checked')) {
        $input.prop('checked', true);
        changed = true;
      }
    });
    if (changed) {
      syncCheckboxGroup($group);
      try { $group.find('input[type="checkbox"]').trigger('change'); } catch (e) { /* ignore */ }
    }
    return matched;
  }

  /** 文本/数值等输入 / plain inputs */
  function applyInput($w, value) {
    var $input = $w.find('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea').first();
    if (!$input.length || $input.val()) { return false; }
    $input.val(String(value));
    // 通知依赖控件刷新（颜色色块、条件、必填底色等）/ notify dependants (color swatch, conditions, required bg)
    try { $input.trigger('change').trigger('ef:defaultApplied'); $w.trigger('ef:defaultApplied'); } catch (e) { /* ignore */ }
    return true;
  }

  // 「显示信息」标签 / labels for the extra attributes shown for a picked user
  var DISPLAY_FIELD_LABELS = {
    employeeNo: 'formFieldComp.dfEmployeeNo',
    company: 'formFieldComp.dfCompany',
    department: 'formFieldComp.dfDepartment',
    position: 'formFieldComp.dfPosition',
    positionLevel: 'formFieldComp.dfPositionLevel',
    parent: 'formFieldComp.dfParent',
    code: 'formFieldComp.dfCode',
    levelOrder: 'formFieldComp.dfLevelOrder',
    salary: 'formFieldComp.dfSalaryRange',
    description: 'formFieldComp.dfDescription',
    manager: 'formFieldComp.dfManager',
    phone: 'formFieldComp.dfPhone',
    email: 'formFieldComp.dfEmail',
    address: 'formFieldComp.dfAddress'
  };

  // 组织关系缓存（显示信息）/ relations cache for the "display info" feature
  var relationsCache = {};

  function fetchRelations(type, id, keys) {
    var wanted = Array.isArray(keys) ? keys.filter(Boolean) : [];
    var key = type + ':' + id + (wanted.length ? ':' + wanted.join(',') : '');
    var dfd = $.Deferred();
    if (Object.prototype.hasOwnProperty.call(relationsCache, key)) {
      return dfd.resolve(relationsCache[key]).promise();
    }
    var params = { type: type, id: id };
    // 动态属性：让接口只解析勾选的字段 / dynamic attributes requested by the designer
    if (wanted.length) { params.fields = wanted.join(','); }
    $.get('/api/admin/org/relations', params)
      .done(function (res) {
        var d = res && res.data ? res.data : null;
        if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
        relationsCache[key] = d || {};
        dfd.resolve(relationsCache[key]);
      })
      .fail(function () { dfd.reject(); });
    return dfd.promise();
  }

  // 当前登录用户的关系（部门/公司），供「默认当前用户部门/公司」使用
  // Current user's relations (department/company) for the default-current settings.
  var currentUserRelations = null;
  var currentUserRelationsRequest = null;

  function loadCurrentUserRelations() {
    if (currentUserRelations) { return $.Deferred().resolve(currentUserRelations).promise(); }
    if (currentUserRelationsRequest) { return currentUserRelationsRequest; }
    var u = window.__CURRENT_USER__;
    if (!u || !u.id) { return $.Deferred().resolve(null).promise(); }
    var dfd = $.Deferred();
    currentUserRelationsRequest = dfd.promise();
    $.get('/api/admin/org/relations', { type: 'user', id: u.id })
      .done(function (res) {
        var d = res && res.data ? res.data : null;
        if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
        currentUserRelations = d || {};
        dfd.resolve(currentUserRelations);
      })
      .fail(function () {
        currentUserRelationsRequest = null;
        dfd.resolve(null);
      });
    return currentUserRelationsRequest;
  }

  // 组装显示信息文案 / build the "display info" text parts
  function buildDisplayParts(d, keys, tagText) {
    var parts = [];
    keys.forEach(function (k) {
      var v = d[k];
      if (!v) { return; }
      var text = (typeof v === 'object') ? String(v.path || v.name || '') : String(v);
      if (!text) { return; }
      // 标签里已出现的值不重复展示；单字符值容易误判（如编码 L03 含 3），仍然展示
      // Skip values already present in the tag; single-character values are too ambiguous.
      if (text.length > 1 && tagText && tagText.indexOf(text) !== -1) { return; }
      // 动态字段的标签由接口随数据返回 / dynamic field labels come with the response
      var label = (d._labels && d._labels[k]) ? d._labels[k] : t(DISPLAY_FIELD_LABELS[k] || k);
      parts.push(label + '：' + text);
    });
    return parts;
  }

  function displayFieldsOf($w) {
    var raw = String($w.attr('data-display-fields') || '').trim();
    if (!raw) { return []; }
    return raw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  }

  // 选中人员后额外展示其对象属性（多选时逐个展示）/ show extra attributes for every selected user
  function renderUserExtras($w) {
    var keys = displayFieldsOf($w);
    var $links = $w.find('.ef-user-selection-span ul a.ef-link');
    if (!keys.length || !$links.length) {
      $w.find('.ef-user-extra').remove();
      return;
    }
    $links.each(function () {
      var $a = $(this);
      var id = String($a.attr('id') || '');
      if (!id) { return; }
      var $content = $a.closest('.ef-user-selection-li-content');
      if (!$content.length) { return; }
      // 已渲染 / 正在请求同一个人 → 跳过（MutationObserver 会因为追加展示再次触发）
      // Already rendered (or in flight) for this id — the observer re-fires after we append.
      if ($content.data('efDfDone') === id || $content.data('efDfPending') === id) { return; }
      $content.data('efDfPending', id);
      fetchRelations('user', id, keys)
        .done(function (d) {
          $content.removeData('efDfPending');
          if (!$a.closest('.ef-user-selection-span').length) { return; } // 已删除 / removed meanwhile
          // 标签本身已经展示过的值（如统一显示格式里的部门路径 / 工号）不再重复展示
          var parts = buildDisplayParts(d, keys, String($a.text() || ''));
          $content.find('.ef-user-extra').remove();
          if (parts.length) {
            $content.append('<span class="ef-user-extra" style="margin-left:6px;color:#64748b;font-size:12px;">' + esc(parts.join(' · ')) + '</span>');
          }
          $content.data('efDfDone', id);
        })
        .fail(function () { $content.removeData('efDfPending'); });
    });
  }

  // 选中部门后额外展示部门属性 / show extra attributes for selected departments
  function renderDepartmentExtras($w) {
    var keys = displayFieldsOf($w);
    var $links = $w.find('.ef-department-selection-span ul a.ef-link');
    if (!keys.length || !$links.length) {
      $w.find('.ef-dept-extra').remove();
      return;
    }
    $links.each(function () {
      var $a = $(this);
      var id = String($a.attr('id') || '');
      if (!id) { return; }
      var $content = $a.closest('.ef-department-selection-li-content');
      if (!$content.length) { return; }
      if ($content.data('efDfDone') === id || $content.data('efDfPending') === id) { return; }
      $content.data('efDfPending', id);
      fetchRelations('department', id, keys)
        .done(function (d) {
          $content.removeData('efDfPending');
          if (!$a.closest('.ef-department-selection-span').length) { return; }
          var parts = buildDisplayParts(d, keys, String($a.text() || ''));
          $content.find('.ef-dept-extra').remove();
          if (parts.length) {
            $content.append('<span class="ef-dept-extra" style="margin-left:6px;color:#64748b;font-size:12px;">' + esc(parts.join(' · ')) + '</span>');
          }
          $content.data('efDfDone', id);
        })
        .fail(function () { $content.removeData('efDfPending'); });
    });
  }

  // 选中公司/其它范围项后额外展示属性 / show extra attributes for company scope tags
  function renderScopeExtras($w) {
    var keys = displayFieldsOf($w);
    var $sel = $w.find('.ef-org-selector').first();
    var inst = $sel.data('efScopeInstance');
    if (!inst || !Array.isArray(inst.value)) { return; }
    var $tags = $sel.find('.scope-tags .scope-tag');
    if (!keys.length) {
      $tags.find('.ef-org-extra').remove();
      return;
    }
    $tags.each(function (idx) {
      var $tag = $(this);
      var item = inst.value[idx];
      if (!item || !item.id) { return; }
      if ($tag.data('efDfDone') === item.id || $tag.data('efDfPending') === item.id) { return; }
      $tag.data('efDfPending', item.id);
      var relType = item.type === 'user' ? 'user' : (item.type || 'company');
      fetchRelations(relType, String(item.id), keys)
        .done(function (d) {
          $tag.removeData('efDfPending');
          var parts = buildDisplayParts(d, keys, String($tag.text() || ''));
          $tag.find('.ef-org-extra').remove();
          if (parts.length) {
            $tag.append('<span class="ef-org-extra" style="margin-left:6px;color:#64748b;font-size:12px;">' + esc(parts.join(' · ')) + '</span>');
          }
          $tag.data('efDfDone', item.id);
        })
        .fail(function () { $tag.removeData('efDfPending'); });
    });
  }

  function observeUserExtras($w) {
    var el = $w.find('.ef-user-selection-span')[0];
    if (!el || !window.MutationObserver) { return; }
    var o = new MutationObserver(function () { renderUserExtras($w); });
    o.observe(el, { childList: true, subtree: true });
  }

  function observeDepartmentExtras($w) {
    var el = $w.find('.ef-department-selection-span')[0];
    if (!el || !window.MutationObserver) { return; }
    if ($(el).data('efDfObserved')) { return; }
    $(el).data('efDfObserved', true);
    new MutationObserver(function () { renderDepartmentExtras($w); })
      .observe(el, { childList: true, subtree: true });
  }

  function observeScopeExtras($w) {
    var el = $w.find('.scope-tags')[0];
    if (!el || !window.MutationObserver) { return; }
    if ($(el).data('efDfObserved')) { return; }
    $(el).data('efDfObserved', true);
    new MutationObserver(function () { renderScopeExtras($w); })
      .observe(el, { childList: true, subtree: true });
  }

  /**
   * 默认当前用户所属部门/公司 / default to the current user's department or company.
   */
  function applyDefaultCurrent($w, type) {
    if ($w.data('efDefaultCurrentApplied')) { return; }
    if (type === 'company' || type === 'positionLevel') {
      var $sel = $w.find('.ef-org-selector').first();
      // 范围选择器可能还没挂载：最多重试一次 / may not be mounted yet: retry once.
      if ($sel.length && !$sel.data('efScopeInstance')) {
        if (!$w.data('efDefaultCurrentRetried')) {
          $w.data('efDefaultCurrentRetried', true);
          setTimeout(function () { applyDefaultCurrent($w, type); }, 200);
        }
        return;
      }
    }
    loadCurrentUserRelations().done(function (d) {
      if (!d) { return; }
      if (type === 'department' && d.department) {
        $w.data('efDefaultCurrentApplied', true);
        applyDepartment($w, [{ id: d.department.id, name: d.department.name }]);
        if (displayFieldsOf($w).length) { renderDepartmentExtras($w); }
      } else if (type === 'company' && d.company) {
        $w.data('efDefaultCurrentApplied', true);
        applyScope($w, [{ type: 'company', id: d.company.id, name: d.company.name }]);
        if (displayFieldsOf($w).length) { renderScopeExtras($w); }
      } else if (type === 'positionLevel' && d.positionLevel) {
        // 当前用户的主岗职级 / the current user's position level
        $w.data('efDefaultCurrentApplied', true);
        applyScope($w, [{ type: 'positionLevel', id: d.positionLevel.id, name: d.positionLevel.name }]);
        if (displayFieldsOf($w).length) { renderScopeExtras($w); }
      }
    });
  }

  /**
   * 字段状态：只读、默认当前用户、隐藏标题、显示信息 / field state.
   * 与默认值一样，这些配置在「自定义设计」渲染路径下不会经过 FormFieldRenderer，
   * 需要在运行期应用到实际控件上。
   */
  function applyWidgetState($w) {
    if ($w.data('efStateApplied')) { return; }
    // 设计器画布不处理 / skip the designer canvas
    if ($w.closest('#canvas').length && $('.component-panel').length) { return; }
    $w.data('efStateApplied', true);

    var type = $w.attr('data-field-type') || '';

    // 默认当前用户 / 当前用户部门 / 当前用户公司
    // Default to the logged-in user / their department / their company.
    if ($w.attr('data-default-current') === 'true' && !$w.attr('data-default-value')) {
      if (type === 'user') {
        var u = window.__CURRENT_USER__;
        if (u && u.id) { applyUser($w, [{ id: u.id, name: u.name || u.id }]); }
      } else if (type === 'department' || type === 'company' || type === 'positionLevel') {
        applyDefaultCurrent($w, type);
      }
    }

    // 只读：禁止手动编辑（保留提交值，故用 readonly + pointer-events，不用 disabled）
    // readonly: block manual editing but keep the value submittable.
    if ($w.attr('data-readonly') === 'true') {
      $w.addClass('ef-widget-readonly');
      $w.find('input:not([type="hidden"]), textarea').prop('readonly', true).attr('readonly', 'readonly');
      $w.find('.ef-user-view-input, .ef-department-view-input, .scope-search').prop('disabled', true);
      $w.find('.ef-user-view-single, .ef-department-view-single, .ef-org-selector, .ef-select-view, .ef-select-view-single, [role="switch"], .ef-switch, .ef-user-view-suffix, .ef-department-view-suffix')
        .css({ 'pointer-events': 'none' });
      $w.css('cursor', 'not-allowed');
    }

    // 隐藏标题 / hide the field title.
    // 表格布局：标题是「同一行内、控件之前、文本等于字段别名」的单元格 → 隐藏该单元格（用
    // visibility 保持列宽）。标准字段行布局：隐藏该字段行的标签列。
    // Table layout: hide the nearest preceding cell whose text equals the field alias.
    if ($w.attr('data-hide-label') === 'true') {
      var alias = String($w.attr('data-field-alias') || '').trim();
      var $cell = $w.closest('td, th');
      if ($cell.length) {
        $cell.prevAll('td, th').each(function () {
          var $c = $(this);
          if ($c.find('.ef-component').length) { return; }
          if (alias && $c.text().trim() === alias) { $c.css('visibility', 'hidden'); return false; }
        });
      } else {
        $w.closest('.editor-field-row').find('.ef-form-item-label-col').hide();
      }
    }

    // 可选范围限制：多选、可混合公司/部门/人员，编码为 "company:<id>,department:<id>,user:<id>"
    // Optional scope: multi-select & mixed, encoded as comma separated "type:id" tokens.
    var scopeVal = '';
    var scopeRef = [];
    try { scopeRef = JSON.parse($w.attr('data-scope-ref') || '[]'); } catch (e) { scopeRef = []; }
    if (Array.isArray(scopeRef) && scopeRef.length) {
      var scopeTokens = [];
      scopeRef.forEach(function (r) {
        if (!r || !r.id) { return; }
        var kind = r.type === 'employee' ? 'user' : String(r.type || '');
        if (kind === 'company' || kind === 'department' || kind === 'user' || kind === 'positionLevel' || kind === 'position') {
          scopeTokens.push(kind + ':' + r.id);
        }
      });
      scopeVal = scopeTokens.join(',');
    } else {
      // 兼容旧设计：data-scope-mode（myCompany / myDepartment）
      var scopeMode = String($w.attr('data-scope-mode') || '').trim();
      if (scopeMode === 'myCompany' || scopeMode === 'myDepartment') { scopeVal = scopeMode; }
    }
    if (scopeVal) {
      $w.find('.ef-org-selector, .ef-user-view-single, .ef-department-view-single').attr('data-scope', scopeVal);
    }

    // 显示信息：选中人员/部门/公司后展示其对象属性
    // Display extra attributes for the picked user / department / company.
    if (type === 'user' && displayFieldsOf($w).length) {
      renderUserExtras($w);
      observeUserExtras($w);
    } else if (type === 'department' && displayFieldsOf($w).length) {
      renderDepartmentExtras($w);
      observeDepartmentExtras($w);
    } else if (type === 'company' && displayFieldsOf($w).length) {
      renderScopeExtras($w);
      observeScopeExtras($w);
    } else if ((type === 'positionLevel' || type === 'position') && displayFieldsOf($w).length) {
      // 职级/岗位：在标签后展示对象属性 / show the object's attributes after each tag
      renderScopeExtras($w);
      observeScopeExtras($w);
    }
  }

  /** 单选下拉默认值：选中真实选择器控件中的对应选项 / select an option on the real choice widget */
  function applySelectChoiceValue($w, code, lowerFallback) {
    var candidates = [String(code)];
    if (lowerFallback) {
      var normalized = String(code).trim().toLowerCase().replace(/-/g, '_');
      if (candidates.indexOf(normalized) === -1) { candidates.push(normalized); }
    }
    var $view = $w.find('.ef-select-view').first();
    var $hidden = $w.find('input[component="select"]').first();
    if (!$hidden.length && $view.length) { $hidden = $view.prevAll('input[component="select"]').first(); }
    var current = $hidden.length ? String($hidden.val() == null ? '' : $hidden.val()) : '';
    if (current !== '') { return true; } // 已有值不覆盖 / preserve existing value
    if ($view.length) {
      for (var i = 0; i < candidates.length; i++) {
        if (window.EFSelect && typeof window.EFSelect.setValue === 'function') {
          try {
            if (window.EFSelect.setValue($view, candidates[i])) { return true; }
          } catch (e) { /* fallback below */ }
        }
        var $panel = $('#' + String($view.attr('contentid') || ''));
        var $option = $panel.find('.ef-select-option').filter(function () {
          return String($(this).attr('value')) === candidates[i];
        }).first();
        if (!$option.length) { continue; }
        var labelHtml = $option.children('.ef-select-option-content').first().html();
        if (labelHtml === undefined) { labelHtml = $option.text(); }
        $view.children('.ef-select-view-input').val('').addClass('ef-select-view-input-hidden');
        $view.children('.ef-select-view-value').html(labelHtml).removeClass('ef-select-view-value-hidden');
        $view.attr('chosen', 'true');
        $view.find('.ef-select-view-suffix .ef-select-view-icon').html('<i class="fa-regular fa-circle-xmark"></i>');
        if ($hidden.length) { $hidden.val(candidates[i]).attr('value', candidates[i]).trigger('change'); }
        return true;
      }
      return false;
    }
    var $native = $w.find('select').first();
    if ($native.length) {
      for (var j = 0; j < candidates.length; j++) {
        var found = $native.find('option').filter(function () { return String($(this).val()) === candidates[j]; }).length > 0;
        if (!found) { continue; }
        $native.val(candidates[j]).trigger('change');
        return true;
      }
      return false;
    }
    return false;
  }

  /** 国家/地区默认值：选中真实下拉控件中的对应国家 / apply a country default to the select widget */
  function applyCountry($w, value) {
    var code = String(value == null ? '' : value).trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) { return false; }
    return applySelectChoiceValue($w, code, false);
  }

  /** 语言默认值：选中真实语言下拉中的对应语言 / apply a language default to the select widget */
  function applyLanguage($w, value) {
    var code = String(value == null ? '' : value).trim();
    if (!code) { return false; }
    return applySelectChoiceValue($w, code, true);
  }

  /** 国家地区（多级）默认值：写入 JSON 并加载三级联动 / apply a country-region default JSON */
  function applyCountryRegion($w, value) {
    var raw = value;
    if (raw && typeof raw === 'object') {
      try { raw = JSON.stringify(raw); } catch (e) { raw = ''; }
    }
    raw = String(raw == null ? '' : raw).trim();
    if (!raw) { return false; }
    var parsed = null;
    try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    if ($.isArray(parsed)) {
      parsed = { country: parsed[0] || '', region: parsed[1] || '', city: parsed[2] || '' };
    }
    if (!parsed || typeof parsed !== 'object') { return false; }
    var code = String(parsed.country || '').trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) { return false; }
    var normalized = JSON.stringify({
      country: code,
      region: String(parsed.region || '').trim().toUpperCase(),
      city: String(parsed.city == null ? '' : parsed.city).trim()
    });

    var $wrap = $w.find('.ef-country-region').first();
    if (!$wrap.length) { return false; }
    var $hidden = $wrap.find('input[type="hidden"]').first();
    if (!$hidden.length) { return false; }
    var current = String($hidden.val() == null ? '' : $hidden.val()).trim();
    if (current !== '') {
      try {
        var cur = JSON.parse(current);
        if ($.isArray(cur)) { cur = { country: cur[0] || '' }; }
        if (cur && String(cur.country || '').trim() !== '') { return true; } // 已有值不覆盖 / preserve existing value
      } catch (e) {
        return true;
      }
    }
    $hidden.val(normalized);
    var api = $wrap.data('efCountryRegionApi');
    if (api && typeof api.setValue === 'function') {
      api.setValue(normalized);
    }
    return true;
  }

  function applyToWidget($w) {
    if ($w.data('efDefaultApplied')) { return; }
    // 设计器画布不回填（保持设计态）/ never prefill inside the designer canvas
    if ($w.closest('#canvas').length && $('.component-panel').length) { return; }
    var raw = $w.attr('data-default-value');
    var relative = $w.attr('data-default-relative');
    if ((raw === undefined || raw === '') && !relative) { return; }
    $w.data('efDefaultApplied', true);

    var value = raw === undefined ? '' : raw;
    if (typeof raw === 'string' && (raw.charAt(0) === '[' || raw.charAt(0) === '{')) {
      try { value = JSON.parse(raw); } catch (e) { value = raw; }
    }

    var type = $w.attr('data-field-type') || '';
    var done = false;
    switch (type) {
      case 'user': done = applyUser($w, value); break;
      case 'department': done = applyDepartment($w, value); break;
      case 'company': case 'positionLevel': case 'position': done = applyScope($w, value); break;
      case 'date': case 'datetime':
        // 相对日期优先于固定日期 / a relative rule wins over the fixed value
        done = relative ? applyRelativeDate($w, type, relative) : applyDate($w, value);
        break;
      case 'week': case 'month':
        // 多选值由 date.js 转换为文本输入后回填，避免写入原生 week/month 触发格式警告；
        // 单选时若默认值是列表，只取第一个，兼容取消多选后的旧默认值。
        // Multi values are applied by date.js; single mode keeps only the first item.
        if (String($w.attr('data-multiple') || '') === 'true') {
          done = true;
        } else {
          var single = String(value == null ? '' : value);
          if (single.indexOf(',') !== -1) { single = single.split(',')[0].trim(); }
          done = applyDate($w, single);
        }
        break;
      case 'time':
      case 'daterange': case 'datetimerange':
        done = applyDate($w, value); break;
      case 'boolean': case 'switch': done = applySwitch($w, value); break;
      case 'country': done = applyCountry($w, value); break;
      case 'language': case 'locale': done = applyLanguage($w, value); break;
      case 'countryRegion': done = applyCountryRegion($w, value); break;
      case 'radio': done = applyRadioGroup($w, value); break;
      case 'checkbox': done = applyCheckboxGroup($w, value); break;
      case 'tags':
        // 标签由 components/tags.js 维护 / tags are maintained by components/tags.js
        done = (typeof window.efTagsSetValue === 'function') ? window.efTagsSetValue($w, value) : true;
        break;
      default: done = applyInput($w, value);
    }
    if (!done) { $w.removeData('efDefaultApplied'); }
  }

  /** 表单侧：FormFieldRenderer 输出的 data-default（标量）/ server-rendered data-default */
  function applyToPlain($el) {
    if ($el.data('efDefaultApplied')) { return; }
    var raw = $el.attr('data-default');
    if (raw === undefined || raw === '') { return; }
    $el.data('efDefaultApplied', true);
    var value = raw;
    if (typeof raw === 'string' && (raw.charAt(0) === '[' || raw.charAt(0) === '{')) {
      try { value = JSON.parse(raw); } catch (e) { value = raw; }
    }
    var tag = ($el.prop('tagName') || '').toLowerCase();
    if (tag === 'select') {
      if (Array.isArray(value)) { $el.val(value.map(function (v) { return String(v); })); }
      else { $el.val(String(value)); }
    } else if ($el.attr('type') === 'checkbox' || $el.attr('type') === 'radio') {
      $el.prop('checked', String(value) === 'true' || String(value) === '1' || String($el.val()) === String(value));
    } else {
      $el.val(String(value));
    }
    try { $el.trigger('change').trigger('ef:defaultApplied'); $el.closest('.ef-color-field').trigger('ef:defaultApplied'); } catch (e) { /* ignore */ }
  }

  /**
   * 回填默认值 / apply default values.
   * @param {Element|Document|jQuery} [root] 限定范围，默认整页
   */
  window.efApplyDefaultValues = function (root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-form-widget[data-default-value], .ef-form-widget[data-default-relative]').each(function () { applyToWidget($(this)); });
    // 字段状态（只读 / 默认当前用户）：对所有字段控件生效 / field state applies to every control
    $root.find('.ef-form-widget[data-field-name], .ef-form-widget[data-field-type]').each(function () { applyWidgetState($(this)); });
    // 只处理可见控件；hidden 域（如组织类型的提交值）交由控件自身维护，避免写坏取值
    // Only visible controls; hidden fields are maintained by the control itself.
    $root.find('input[data-default]:not([type="hidden"]), textarea[data-default], select[data-default]').each(function () { applyToPlain($(this)); });
    // 展开的选择控件：data-default 在容器上 / expanded choice controls carry data-default on the group
    $root.find('.ef-radio-group[data-default]').each(function () { applyRadioGroup($(this), $(this).attr('data-default')); });
    $root.find('.ef-checkbox-group[data-default]').each(function () { applyCheckboxGroup($(this), $(this).attr('data-default')); });
  };

  $(document).ready(function () {
    window.efApplyDefaultValues();
  });
})(window.jQuery);
