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

  /** 复选框组默认值 / checkbox group default values. */
  function applyCheckboxGroup($w, value) {
    var $boxes = $w.find('input[type="checkbox"]');
    if (!$boxes.length) { return false; }
    var list = [];
    if (Array.isArray(value)) {
      list = value.map(String);
    } else if (value !== null && value !== undefined) {
      var text = String(value).trim();
      if (text.charAt(0) === '[') {
        try {
          var parsed = JSON.parse(text);
          if (Array.isArray(parsed)) { list = parsed.map(String); }
        } catch (e) { list = []; }
      }
      if (!list.length && text !== '') {
        list = text.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      }
    }
    $boxes.each(function () {
      var $box = $(this);
      var on = list.indexOf(String($box.val())) !== -1;
      if (window.efPaintCheckbox) { window.efPaintCheckbox($box, on); }
      else { $box.prop('checked', on); }
    });
    return true;
  }

  /** 文本/数值等输入 / plain inputs */
  function applyInput($w, value) {
    var $input = $w.find('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea').first();
    if (!$input.length || $input.val()) { return false; }
    $input.val(String(value));
    return true;
  }

  /** 颜色控件：优先交给 color.js 同步色块与十六进制文本 / color: delegate to color.js */
  function applyColor($w, value) {
    if (window.efSetColorValue) {
      window.efSetColorValue($w, value);
      return true;
    }
    var $input = $w.find('input[type="color"], input:not([type="hidden"])').first();
    if (!$input.length) { return false; }
    $input.val(String(value));
    return true;
  }

  // 「显示信息」标签 / labels for the extra attributes shown for a picked user
  var DISPLAY_FIELD_LABELS = {
    employeeNo: 'formFieldComp.dfEmployeeNo',
    company: 'formFieldComp.dfCompany',
    department: 'formFieldComp.dfDepartment',
    position: 'formFieldComp.dfPosition',
    positionLevel: 'formFieldComp.dfPositionLevel'
  };

  function displayFieldsOf($w) {
    var raw = String($w.attr('data-display-fields') || '').trim();
    if (!raw) { return []; }
    return raw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  }

  // 选中人员后额外展示其对象属性 / show extra attributes of the selected user
  function renderUserExtras($w) {
    var keys = displayFieldsOf($w);
    if (!keys.length) { return; }
    var $a = $w.find('.ef-user-selection-span ul a.ef-link').first();
    if (!$a.length) {
      $w.find('.ef-user-extra').remove();
      $w.removeData('efDfId');
      return;
    }
    var id = String($a.attr('id') || '');
    if (!id || $w.data('efDfId') === id) { return; }
    $w.data('efDfId', id);
    $.get('/api/admin/org/relations', { type: 'user', id: id })
      .done(function (res) {
        var d = res && res.data ? res.data : null;
        if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
        if (!d) { return; }
        var parts = [];
        keys.forEach(function (k) {
          var v = d[k];
          if (!v) { return; }
          var text = (typeof v === 'object') ? String(v.path || v.name || '') : String(v);
          if (!text) { return; }
          parts.push(t(DISPLAY_FIELD_LABELS[k] || k) + '：' + text);
        });
        var $content = $a.closest('.ef-user-selection-li-content');
        $content.find('.ef-user-extra').remove();
        // 空值也清掉旧的展示 / always drop the stale hint
        if (parts.length) {
          $content.append('<span class="ef-user-extra" style="margin-left:6px;color:#64748b;font-size:12px;">' + esc(parts.join(' · ')) + '</span>');
        }
      });
  }

  function observeUserExtras($w) {
    var el = $w.find('.ef-user-selection-span')[0];
    if (!el || !window.MutationObserver) { return; }
    var o = new MutationObserver(function () { renderUserExtras($w); });
    o.observe(el, { childList: true, subtree: true });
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

    // 默认当前用户（用户控件）/ default to the currently logged-in user
    if ($w.attr('data-default-current') === 'true' && type === 'user' && !$w.attr('data-default-value')) {
      var u = window.__CURRENT_USER__;
      if (u && u.id) { applyUser($w, [{ id: u.id, name: u.name || u.id }]); }
    }

    // 只读：禁止手动编辑（保留提交值，故用 readonly + pointer-events，不用 disabled）
    // readonly: block manual editing but keep the value submittable.
    if ($w.attr('data-readonly') === 'true') {
      $w.addClass('ef-widget-readonly');
      $w.find('input:not([type="hidden"]), textarea').prop('readonly', true).attr('readonly', 'readonly');
      $w.find('.ef-user-view-input, .ef-department-view-input, .scope-search').prop('disabled', true);
      $w.find('.ef-user-view-single, .ef-department-view-single, .ef-org-selector, .ef-select-view, .ef-select-view-single, [role="switch"], .ef-switch, .ef-user-view-suffix, .ef-department-view-suffix, .ef-checkbox-group, .ef-radio-group')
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

    // 可选范围限制：把设计器的范围配置传给选择器 / pass the configured scope to the picker
    var scopeMode = String($w.attr('data-scope-mode') || '').trim();
    if (scopeMode) {
      var scopeVal = '';
      if (scopeMode === 'myCompany' || scopeMode === 'myDepartment') {
        scopeVal = scopeMode;
      } else {
        var scopeRef = [];
        try { scopeRef = JSON.parse($w.attr('data-scope-ref') || '[]'); } catch (e) { scopeRef = []; }
        if (scopeRef.length && scopeRef[0] && scopeRef[0].id) { scopeVal = scopeMode + ':' + scopeRef[0].id; }
      }
      if (scopeVal) {
        $w.find('.ef-org-selector, .ef-user-view-single, .ef-department-view-single').attr('data-scope', scopeVal);
      }
    }

    // 显示信息：选中人员后展示其对象属性 / display extra attributes of the picked user
    if (type === 'user' && displayFieldsOf($w).length) {
      renderUserExtras($w);
      observeUserExtras($w);
    }
  }

  function applyToWidget($w) {
    if ($w.data('efDefaultApplied')) { return; }
    // 设计器画布不回填（保持设计态）/ never prefill inside the designer canvas
    if ($w.closest('#canvas').length && $('.component-panel').length) { return; }
    var raw = $w.attr('data-default-value');
    if (raw === undefined || raw === '') { return; }
    $w.data('efDefaultApplied', true);

    var value = raw;
    if (typeof raw === 'string' && (raw.charAt(0) === '[' || raw.charAt(0) === '{')) {
      try { value = JSON.parse(raw); } catch (e) { value = raw; }
    }

    var type = $w.attr('data-field-type') || '';
    var done = false;
    switch (type) {
      case 'user': done = applyUser($w, value); break;
      case 'department': done = applyDepartment($w, value); break;
      case 'company': case 'positionLevel': case 'position': done = applyScope($w, value); break;
      case 'date': case 'datetime': case 'time': case 'week': case 'month':
      case 'daterange': case 'datetimerange':
        done = applyDate($w, value); break;
      case 'boolean': case 'switch': done = applySwitch($w, value); break;
      case 'checkbox': done = applyCheckboxGroup($w, value); break;
      case 'color': done = applyColor($w, value); break;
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
  }

  /**
   * 回填默认值 / apply default values.
   * @param {Element|Document|jQuery} [root] 限定范围，默认整页
   */
  window.efApplyDefaultValues = function (root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-form-widget[data-default-value]').each(function () { applyToWidget($(this)); });
    // 复选框组默认值（服务端 data-default 在组容器或选项输入上）/ checkbox group defaults
    $root.find('.ef-checkbox-group, .ef-radio-group').each(function () {
      var $group = $(this);
      var raw = $group.attr('data-default');
      if (raw === undefined) {
        var $first = $group.find('input[data-default]').first();
        if ($first.length) { raw = $first.attr('data-default'); }
      }
      if (raw === undefined || raw === '') { return; }
      if ($group.hasClass('ef-checkbox-group')) { applyCheckboxGroup($group, raw); }
    });
    // 字段状态（只读 / 默认当前用户）：对所有字段控件生效 / field state applies to every control
    $root.find('.ef-form-widget[data-field-name], .ef-form-widget[data-field-type]').each(function () { applyWidgetState($(this)); });
    // 只处理可见控件；hidden 域（如组织类型的提交值）交由控件自身维护，避免写坏取值
    // Only visible controls; hidden fields are maintained by the control itself.
    $root.find('input[data-default]:not([type="hidden"]), textarea[data-default], select[data-default]')
      .not('.ef-checkbox-group input, .ef-radio-group input')
      .each(function () { applyToPlain($(this)); });
  };

  $(document).ready(function () {
    window.efApplyDefaultValues();
  });
})(window.jQuery);
