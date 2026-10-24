/**
 * 控件“数据关联/自动带入”运行时 / Control data-link (auto-fill) runtime.
 *
 * 目标控件（公司/部门）在“组件”属性里配置了：
 *   data-link-enabled="true" data-link-source="<源控件字段名>" data-link-attribute="company|department"
 * 当源控件（人员/部门）选中值变化时，向 /api/admin/org/relations 解析其关联属性，
 * 并带入目标控件（公司→通用范围选择器；部门→部门选择器）。
 *
 * The target control (company/department) is configured with data-link-* attributes. When the
 * source control (user/department) value changes, its related attribute is resolved via
 * /api/admin/org/relations and applied to the target control.
 */
(function (global, $) {
  if (!$) { return; }

  // 每个目标控件的最近一次来源 id，避免重复请求 / last source id per target to avoid repeated calls
  var lastSourceId = new WeakMap();

  function widgetByField(field) {
    if (!field) { return $(); }
    return $('.ef-form-widget[data-field-name="' + field + '"]').first();
  }

  // 读取源控件当前选中的全部对象 id / read all selected object ids of the source control
  function getSelectedIds($w) {
    if (!$w || !$w.length) { return []; }
    var type = $w.attr('data-field-type');
    var ids = [];
    if (type === 'user') {
      $w.find('.ef-user-selection-li a.ef-link').each(function () {
        var v = $(this).attr('id'); if (v) { ids.push(String(v)); }
      });
      if (!ids.length) {
        var hv = $w.find('.ef-user-selection-container input[type="hidden"]').last().val();
        if (hv) { ids.push(String(hv)); }
      }
      return ids;
    }
    if (type === 'department') {
      $w.find('.ef-department-selection-li a.ef-link').each(function () {
        var v = $(this).attr('id'); if (v) { ids.push(String(v)); }
      });
      return ids;
    }
    if (type === 'company') {
      var raw = $w.find('input[type="hidden"]').last().val() || '';
      try {
        var arr = JSON.parse(raw);
        if (arr && arr.length) { arr.forEach(function (a) { if (a && a.id) { ids.push(String(a.id)); } }); }
      } catch (e) { /* ignore */ }
      return ids;
    }
    return ids;
  }

  function isMultiple($w) {
    return $w.attr('data-multiple') === 'true' || $w.find('.ef-org-selector').attr('data-multiple') === '1';
  }

  // 公司（通用范围选择器）带入（可多个）/ apply to the company scope selector (possibly several)
  function setCompany($w, objs) {
    var $sel = $w.find('.ef-org-selector');
    if (!$sel.length) { return; }
    var inst = $sel.data('efScopeInstance');
    var seen = {};
    var value = [];
    (objs || []).forEach(function (o) {
      if (!o || !o.id) { return; }
      var id = String(o.id);
      if (seen[id]) { return; }
      seen[id] = true;
      value.push({ type: 'company', id: o.id, name: o.name });
    });
    if (!isMultiple($w)) { value = value.slice(0, 1); }
    if (inst && typeof inst.setValue === 'function') {
      inst.setValue(value);
    }
    // 兜底写入隐藏域：部分页面实例化范围选择器时未提供 onChange，setValue 不会回写。
    // Fallback: write the hidden input (some pages instantiate the selector without onChange).
    var $hidden = $w.find('input[type="hidden"]').last();
    if ($hidden.length) {
      $hidden.val(JSON.stringify(value)).trigger('change');
    }
  }

  // 部门选择器带入（可多个）/ apply to the department selector (possibly several)
  function setDepartment($w, objs) {
    var $single = $w.find('.ef-department-view-single');
    if (!$single.length) { return; }
    var $ul = $single.find('.ef-department-selection-span ul');
    var $input = $single.find('.ef-department-view-input');
    var seen = {};
    var list = [];
    (objs || []).forEach(function (o) {
      if (!o || !o.id) { return; }
      var id = String(o.id);
      if (seen[id]) { return; }
      seen[id] = true;
      list.push(o);
    });
    if (!isMultiple($w)) { list = list.slice(0, 1); }
    if (!list.length) {
      $ul.empty();
      $input.attr('chose', 'false');
      $single.attr('chosen', 'false');
      return;
    }
    var html = '';
    list.forEach(function (obj) {
      var label = obj.path || obj.name || obj.id;
      html += '<li class="ef-department-selection-li">'
        + '<div class="ef-department-selection-li-content">'
        + '<a href="link" class="ef-link" id="' + obj.id + '" data-name="' + (obj.name || '') + '" data-path="' + label + '">' + label + '</a>'
        + '<i class="fa-solid fa-xmark close-chose-department"></i>'
        + '</div></li>';
    });
    $ul.html(html);
    $input.attr('chose', 'true').val('').hide();
    $single.attr('chosen', 'true');
    var $hidden = $single.find('input[type="hidden"]').last();
    if ($hidden.length) { $hidden.val(list.map(function (o) { return o.id; }).join(',')); }
  }

  function applyTarget(targetType, $target, objs) {
    if (targetType === 'company') { setCompany($target, objs); }
    else if (targetType === 'department') { setDepartment($target, objs); }
  }

  // 目标的「默认值」（组织类为 [{type,id,name}]）/ the target's configured default value
  function defaultObjs($target) {
    var raw = $target.attr('data-default-value') || '';
    if (!raw) { return null; }
    var list = [];
    try { list = JSON.parse(raw); } catch (e) { list = []; }
    if (!Array.isArray(list)) { return null; }
    var objs = [];
    list.forEach(function (it) {
      if (it && typeof it === 'object' && it.id) {
        objs.push({ id: it.id, name: it.name || it.id, path: it.name || it.id });
      }
    });
    return objs.length ? objs : null;
  }

  function applyLink($target) {
    var targetType = $target.attr('data-field-type');
    var sourceField = $target.attr('data-link-source');
    if (!sourceField || (targetType !== 'company' && targetType !== 'department')) { return; }

    var attr = $target.attr('data-link-attribute') || targetType;
    var $src = widgetByField(sourceField);
    if (!$src.length) { return; }

    var ids = getSelectedIds($src);
    var key = ids.join(',');
    if (lastSourceId.get($target[0]) === key) { return; } // 未变化 / unchanged
    lastSourceId.set($target[0], key);

    // 来源无值：若目标配置了「默认值」则回退到默认值，否则清空。
    // 由此「数据关联」只在来源有值时覆盖默认值 / empty source falls back to the default value.
    if (!ids.length) {
      var defaults = defaultObjs($target);
      applyTarget(targetType, $target, defaults);
      return;
    }

    // 逐个来源解析关联属性后合并（保持顺序、按 id 去重）/ resolve each source then merge.
    var sourceType = $src.attr('data-field-type');
    var results = new Array(ids.length);
    var remaining = ids.length;
    ids.forEach(function (id, idx) {
      $.get('/api/admin/org/relations', { type: sourceType, id: id })
        .done(function (res) {
          var data = (res && res.data) || null;
          results[idx] = data ? data[attr] : null;
        })
        .always(function () {
          remaining--;
          if (remaining === 0) {
            applyTarget(targetType, $target, results.filter(function (o) { return o && o.id; }));
          }
        });
    });
  }

  function observeSource($src, $target) {
    var el = $src[0];
    if (!el) { return; }
    if (typeof MutationObserver !== 'undefined') {
      var mo = new MutationObserver(function () { applyLink($target); });
      mo.observe(el, { childList: true, subtree: true });
    }
    $src.on('change input', function () { applyLink($target); });
  }

  function init() {
    $('.ef-form-widget[data-link-enabled="true"][data-link-source]').each(function () {
      var $target = $(this);
      var $src = widgetByField($target.attr('data-link-source'));
      if (!$src.length) { return; }
      observeSource($src, $target);
      applyLink($target);
    });
  }

  global.efInitControlDatalink = init;
  $(document).ready(init);
})(window, window.jQuery);
