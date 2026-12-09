/**
 * 显示条件求值 / Condition evaluation for field visibility.
 *
 * 设计器把条件存进控件的 data-show-condition（JSON）。本组件在运行期求值：
 *   可见 → 正常显示；不可见 → 隐藏控件与其标题，禁用其输入，并标记为「不需填写」。
 *
 * 模型（向后兼容旧的平铺结构）：
 *   {
 *     "join": "and" | "or",
 *     "rules": [
 *       { "kind": "rule",  "field": "f_x", "op": "eq", "valueType": "const", "value": "A" },
 *       { "kind": "rule",  "field": "f_y", "op": "gt", "valueType": "field", "value": "f_z" },
 *       { "kind": "group", "join": "or", "rules": [ ...嵌套... ] }
 *     ]
 *   }
 * 旧结构 `{ join, rules: [ { field, op, value } ] }` 直接可用（缺省 kind=rule、valueType=const）。
 *
 * 运算符：eq ne gt ge lt le between contains notContains in notIn empty notEmpty true false
 *        （true/false 与 isTrue/isFalse 等价）/ numeric when both sides parse as numbers.
 *
 * 入口：
 *   window.efEvalCondition(model, getValue)   求值单个模型
 *   window.efApplyConditions(root?)           应用到页面上所有带条件的控件（幂等，可重复调用）
 *   window.efIsFieldHidden(fieldName)         供必填校验等查询「该字段当前是否被条件隐藏」
 */
(function ($) {
  'use strict';
  if (!$) { return; }

  function asArray(v) {
    if (Array.isArray(v)) { return v; }
    return v === '' || v == null ? [] : [v];
  }

  function isBlank(v) {
    if (v === '' || v === null || v === undefined) { return true; }
    if (Array.isArray(v)) { return v.length === 0; }
    return false;
  }

  function num(v) {
    if (typeof v === 'number') { return isNaN(v) ? null : v; }
    var s = String(v == null ? '' : v).trim();
    if (s === '') { return null; }
    var n = Number(s);
    return isNaN(n) ? null : n;
  }

  function toBool(v) {
    var s = String(v == null ? '' : v).toLowerCase();
    return s === 'true' || s === '1' || s === 'yes' || s === 'on' || s === 'checked';
  }

  /**
   * 相等：任一侧为数组时按「集合/多选」处理——有交集即相等。
   * Equality; when either side is an array treat it as a set (any overlap means equal).
   */
  function eq(left, right) {
    if (Array.isArray(right)) {
      var rs = right.map(String);
      if (Array.isArray(left)) {
        return left.some(function (v) { return rs.indexOf(String(v)) !== -1; });
      }
      return rs.indexOf(String(left == null ? '' : left)) !== -1;
    }
    if (Array.isArray(left)) {
      return left.map(String).indexOf(String(right == null ? '' : right)) !== -1;
    }
    return String(left == null ? '' : left) === String(right == null ? '' : right);
  }

  function ordered(op, left, right) {
    var a = num(left);
    var b = num(right);
    if (a !== null && b !== null) {
      if (op === 'gt') { return a > b; }
      if (op === 'ge') { return a >= b; }
      if (op === 'lt') { return a < b; }
      return a <= b;
    }
    // 非数值（如日期字符串）按字典序比较 / fall back to lexicographic comparison
    var s1 = String(left == null ? '' : left);
    var s2 = String(right == null ? '' : right);
    if (op === 'gt') { return s1 > s2; }
    if (op === 'ge') { return s1 >= s2; }
    if (op === 'lt') { return s1 < s2; }
    return s1 <= s2;
  }

  function compare(op, left, right) {
    switch (op) {
      case 'empty': return isBlank(left);
      case 'notEmpty': return !isBlank(left);
      case 'eq': return eq(left, right);
      case 'ne': return !eq(left, right);
      case 'contains': return String(left == null ? '' : left).indexOf(String(right == null ? '' : right)) !== -1;
      case 'notContains': return !compare('contains', left, right);
      case 'beginsWith': return String(left == null ? '' : left).indexOf(String(right == null ? '' : right)) === 0;
      case 'endsWith': {
        var ls = String(left == null ? '' : left);
        var rs = String(right == null ? '' : right);
        return rs === '' || ls.slice(-rs.length) === rs;
      }
      case 'notBeginsWith': return !compare('beginsWith', left, right);
      case 'notEndsWith': return !compare('endsWith', left, right);
      case 'gt': case 'ge': case 'lt': case 'le':
        return ordered(op, left, right);
      case 'between': {
        var r = asArray(right);
        var x = num(left);
        var lo = num(r[0]);
        var hi = num(r[1]);
        return x !== null && lo !== null && hi !== null && x >= lo && x <= hi;
      }
      case 'in': {
        // 多选：所有选中项都必须在集合内（子集）；单选：属于集合
        var list = asArray(right).map(String);
        if (Array.isArray(left)) {
          return left.length > 0 && left.every(function (v) { return list.indexOf(String(v)) !== -1; });
        }
        return list.indexOf(String(left == null ? '' : left)) !== -1;
      }
      case 'notIn': return !compare('in', left, right);
      case 'true': case 'isTrue': return toBool(left);
      case 'false': case 'isFalse': return !toBool(left);
      default: return eq(left, right);
    }
  }

  /** 读取字段当前值 / current value of a field (by field name) */
  function fieldValue(fieldName) {
    if (!fieldName) { return ''; }
    var $w = $('.ef-form-widget[data-field-name="' + fieldName + '"]').first();
    if (!$w.length) { return ''; }

    // 组织类：返回已选 id 数组 / organization controls: selected id list
    var $tag = $w.find('.ef-user-selection-span a.ef-link, .ef-department-selection-span a.ef-link');
    if ($tag.length) {
      var ids = [];
      $tag.each(function () {
        var v = $(this).attr('id');
        if (v) { ids.push(String(v)); }
        // 同时提供名称，便于按「姓名/部门名」比较（AI 生成的条件通常是名称）
        // also expose the label so name-based conditions match
        var label = $(this).text().trim();
        if (label) { ids.push(label); }
      });
      return ids;
    }
    var $scope = $w.find('.ef-org-selector');
    if ($scope.length) {
      var raw = String($w.find('input[type="hidden"]').last().val() || '');
      try {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) { return arr.map(function (o) { return String(o && o.id ? o.id : o); }); }
      } catch (e) { /* ignore */ }
      return [];
    }

    // 标签：隐藏域是 JSON 数组 / tags: the hidden input holds a JSON array
    var $tags = $w.find('[data-tags-widget]');
    if ($tags.length) {
      var rawTags = String($tags.find('input[type="hidden"]').first().val() || '');
      try {
        var tagList = JSON.parse(rawTags);
        if (Array.isArray(tagList)) { return tagList.map(String); }
      } catch (e) { /* ignore */ }
      return [];
    }

    // 开关 / switch
    var $sw = $w.find('[role="switch"]').add($w.find('.ef-switch')).first();
    if ($sw.length) {
      return String($sw.attr('aria-checked') === 'true');
    }
    var $cb = $w.find('input[type="checkbox"]').first();
    if ($cb.length) { return String($cb.prop('checked')); }

    var $sel = $w.find('select').first();
    if ($sel.length) { return String($sel.val() == null ? '' : $sel.val()); }

    var $input = $w.find('input:not([type="hidden"]), textarea').first();
    if ($input.length) { return String($input.val() == null ? '' : $input.val()); }

    return '';
  }

  // ── 组织「范围」判断 / organization scope check ────────────────────────
  var relCache = {};       // 人员 id → {companyId, departmentId}
  var relFetching = {};

  function parseScopeEntries(v) {
    var list = v;
    if (typeof v === 'string') {
      try { list = JSON.parse(v); } catch (e) { list = []; }
    }
    if (!Array.isArray(list)) { return []; }
    return list.map(function (o) {
      if (o && typeof o === 'object') { return { id: String(o.id || ''), type: String(o.type || '') }; }
      return { id: String(o || ''), type: '' };
    }).filter(function (e) { return !!e.id; });
  }

  // 部门范围的「含下级」：按 department:<id> 拉取子树 id 并缓存
  // Department scopes include descendants; the subtree ids are fetched and cached.
  var scopeTreeCache = {};
  var scopeTreeFetching = {};

  function fetchScopeTree(id) {
    if (!id || scopeTreeFetching[id]) { return; }
    scopeTreeFetching[id] = true;
    $.get('/api/admin/org/scope/departments', { scope: 'department:' + id })
      .done(function (res) {
        var list = res && res.data ? res.data : [];
        if (typeof list === 'string') { try { list = JSON.parse(list); } catch (e) { list = []; } }
        scopeTreeCache[id] = (Array.isArray(list) ? list : []).map(function (o) { return String(o && o.id ? o.id : o); });
        try { window.efApplyConditions(); } catch (e) { /* ignore */ }
      })
      .always(function () { scopeTreeFetching[id] = false; });
  }

  /** 范围的生效 id 集合（部门展开为子树）/ effective id set; department scopes expand to their subtree */
  function scopeIdSet(entries) {
    var ids = [];
    entries.forEach(function (e) {
      if (e.type === 'department') {
        if (scopeTreeCache[e.id]) { ids = ids.concat(scopeTreeCache[e.id]); }
        else { fetchScopeTree(e.id); }
      } else {
        ids.push(String(e.id));
      }
    });
    return ids;
  }

  /**
   * 组织类常量值里的 id 列表 / ids carried by an organisation-typed constant value.
   *
   * 值可能以 JSON 串（`"[{\"type\":\"employee\",\"id\":\"…\",\"name\":\"…\"}]"`）、
   * 对象数组或纯 id 串数组存储。普通字符串（AI 生成的按姓名条件）返回 null，
   * 继续走原来的名称比较，避免破坏既有行为。
   * Returns null for a plain string so name-based conditions keep working.
   */
  function entryIds(v) {
    var list = v;
    if (typeof v === 'string') {
      var s = v.trim();
      if (s.charAt(0) !== '[') { return null; }
      try { list = JSON.parse(s); } catch (e) { return null; }
    }
    if (!Array.isArray(list)) { return null; }
    var ids = [];
    list.forEach(function (o) {
      if (o && typeof o === 'object') {
        if (o.id) { ids.push(String(o.id)); }
      } else if (o != null && o !== '') {
        ids.push(String(o));
      }
    });
    return ids.length ? ids : null;
  }

  /**
   * 组织类控件当前选中的 id（不含显示名）/ ids currently held by an organisation control.
   *
   * `fieldValue()` 会把 id 和显示名混在一个数组里给「按姓名比较」用；做「等于/属于」
   * 这类集合比较时必须只用 id，否则姓名对不上会导致条件恒为假。
   * `fieldValue()` mixes ids and labels; set comparisons need the ids alone.
   */
  function orgFieldIds(fieldName) {
    if (!fieldName) { return []; }
    var $w = $('.ef-form-widget[data-field-name="' + fieldName + '"]').first();
    if (!$w.length) { return []; }
    var ids = [];
    $w.find('.ef-user-selection-span a.ef-link, .ef-department-selection-span a.ef-link').each(function () {
      var v = $(this).attr('id');
      if (v) { ids.push(String(v)); }
    });
    if (ids.length) { return ids; }
    if ($w.find('.ef-org-selector').length) {
      var raw = String($w.find('input[type="hidden"]').last().val() || '');
      try {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          return arr.map(function (o) { return String(o && o.id ? o.id : o); }).filter(Boolean);
        }
      } catch (e) { /* ignore */ }
    }
    return [];
  }

  function selectedOrgIds(fieldName) {
    // 与 orgFieldIds 同一套取值逻辑（标签优先，其次范围选择器的隐藏域）
    // same resolution as orgFieldIds (tags first, then the scope selector's hidden input)
    return orgFieldIds(fieldName);
  }

  function queueRelation(id) {
    if (!id || relFetching[id]) { return; }
    relFetching[id] = true;
    $.get('/api/admin/org/relations', { type: 'user', id: id })
      .done(function (res) {
        var d = res && res.data ? res.data : null;
        if (d) {
          relCache[id] = {
            companyId: d.company && d.company.id ? String(d.company.id) : '',
            departmentId: d.department && d.department.id ? String(d.department.id) : ''
          };
          try { window.efApplyConditions(); } catch (e) { /* ignore */ }
        }
      })
      .always(function () { relFetching[id] = false; });
  }

  /** 选中项是否落在给定组织范围内 / are the selected objects inside the given org scope? */
  function withinScope(fieldName, scopeValue) {
    var scope = scopeIdSet(parseScopeEntries(scopeValue));
    if (!scope.length) { return false; }
    var ids = selectedOrgIds(fieldName);
    if (!ids.length) { return false; }
    var $w = $('.ef-form-widget[data-field-name="' + fieldName + '"]').first();
    var type = $w.attr('data-field-type') || '';
    return ids.some(function (id) {
      if (type === 'user') {
        var rel = relCache[id];
        if (!rel) { queueRelation(id); return false; }
        return scope.indexOf(String(rel.departmentId || '')) !== -1
          || scope.indexOf(String(rel.companyId || '')) !== -1;
      }
      return scope.indexOf(String(id)) !== -1;
    });
  }

  /** 求值一个元素（规则或分组），并应用 NOT / evaluate one element, honouring NOT */
  function evalElement(r, getValue) {
    if (!r) { return true; }
    var val;
    if (r.kind === 'group') {
      val = evalModel(r, getValue);
    } else if (r.op === 'within' || r.op === 'notWithin') {
      val = withinScope(r.field, r.value);
      if (r.op === 'notWithin') { val = !val; }
    } else {
      var left = getValue(r.field);
      var right;
      if (r.valueType === 'field') {
        right = getValue(r.value);
        // 两个组织类控件互比：只用 id（fieldValue 里混了显示名）
        var lfIds = orgFieldIds(r.field);
        var rfIds = orgFieldIds(r.value);
        if (lfIds.length && rfIds.length) { left = lfIds; right = rfIds; }
      } else {
        // 组织类常量值存的是 [{type,id,name}]（可能是 JSON 串）：取出 id 再比
        var ids = entryIds(r.value);
        var lIds = ids ? orgFieldIds(r.field) : [];
        if (ids && lIds.length) {
          left = lIds;
          right = ids;
        } else {
          right = r.value;
        }
      }
      val = compare(r.op || 'eq', left, right);
    }
    return r.negate ? !val : val;
  }

  /**
   * 求值一个条件模型 / evaluate a condition model.
   *
   * 连接词挂在元素上（`connector`，取 and/or，首个元素忽略），NOT 为元素的 `negate`。
   * 求值遵循「与」优先于「或」（同 SQL）：先聚合相邻的「与」段，再用「或」连接各段。
   * 旧结构（无 connector）回退为模型上的 `join`，均匀应用于全部规则。
   *
   * Connectors live on the elements; AND binds tighter than OR, like SQL. Legacy models fall
   * back to the model-level `join` applied uniformly.
   */
  function evalModel(model, getValue) {
    var rules = (model && model.rules) || [];
    if (!rules.length) { return true; } // 未配置 = 显示 / no rules means visible
    var fallback = String((model && model.join) || 'and').toLowerCase() === 'or' ? 'or' : 'and';
    var result = null;  // 已完成的「或」段 / finished OR-group
    var current = null; // 当前「与」段 / running AND-group
    for (var i = 0; i < rules.length; i++) {
      var val = evalElement(rules[i], getValue);
      if (i === 0) { current = val; continue; }
      var conn = (rules[i] && rules[i].connector) ? String(rules[i].connector).toLowerCase() : fallback;
      if (conn === 'or') {
        result = (result === null) ? current : (result || current);
        current = val;
      } else {
        current = (current === null) ? val : (current && val);
      }
    }
    if (current === null) { return true; }
    return (result === null) ? current : (result || current);
  }

  window.efEvalCondition = function (model, getValue) {
    return evalModel(model, getValue || fieldValue);
  };

  /** 「字段当前是否被条件隐藏」/ is a field currently hidden by its condition */
  window.efIsFieldHidden = function (fieldName) {
    var $w = $('.ef-form-widget[data-field-name="' + fieldName + '"]').first();
    return !!$w.length && $w.attr('data-ef-hidden') === 'true';
  };

  // 找标题单元格（与「隐藏标题」同规则：同一行内、控件之前、文本=字段别名）
  function labelCellOf($w) {
    var cached = $w.data('efCondLabelCell');
    if (cached && cached.length) { return cached; }
    var $cell = $w.closest('td, th');
    var alias = String($w.attr('data-field-alias') || '').trim();
    if (!$cell.length || !alias) { return $(); }
    var $found = $();
    $cell.prevAll('td, th').each(function () {
      var $c = $(this);
      if ($c.find('.ef-component').length) { return; }
      if ($c.text().trim() === alias) { $found = $c; return false; }
    });
    if ($found.length) { $w.data('efCondLabelCell', $found); }
    return $found;
  }

  // ===== 表格行内压缩 / row-local compaction =====
  // 显示条件隐藏控件后，如果只把单元格设成 visibility:hidden，表格会留下空白格。
  // 这里把标签单元格和控件单元格真正移除（display:none），并把它们的 colspan 让给
  // 同一行最近的可见控件单元格；整行都不可见时再折叠整行。
  // When a condition hides a field, visibility:hidden leaves a blank table cell. Here we
  // remove the label/widget cells and give their colspan to the nearest visible widget in
  // the same row; if the whole row is hidden, collapse the row.
  function cellColspan($cell) {
    var n = parseInt($cell.attr('colspan') || '1', 10);
    return isNaN(n) || n < 1 ? 1 : n;
  }

  // 合并占位单元格永远不是逻辑列 / merged placeholder cells are never logical columns
  function isMergedPlaceholder($cell) {
    return $cell.is('[data-merged]');
  }

  function setCellHidden($cell, hidden) {
    if (!$cell || !$cell.length) { return; }
    if (hidden) {
      if (!$cell.hasClass('ef-cond-hidden')) {
        $cell.data('efCondPrevDisplay', $cell[0].style.display || '');
        $cell.addClass('ef-cond-hidden').css('display', 'none');
      }
    } else if ($cell.hasClass('ef-cond-hidden')) {
      var prev = $cell.data('efCondPrevDisplay');
      $cell.removeClass('ef-cond-hidden').css('display', prev || '');
      $cell.removeData('efCondPrevDisplay');
    }
  }

  function restoreRowCompaction($tr) {
    $tr.children('td, th').each(function () {
      var $c = $(this);
      var base = $c.attr('data-ef-cond-base-colspan');
      if (base !== undefined) {
        $c.attr('colspan', base);
        $c.removeAttr('data-ef-cond-base-colspan');
        $c.removeAttr('data-ef-cond-borrow');
      }
    });
    if ($tr.hasClass('ef-cond-row-hidden')) {
      $tr.removeClass('ef-cond-row-hidden').css('display', '');
    }
  }

  function borrowColspan($target, span) {
    if (!span || !$target.length) { return; }
    if ($target.attr('data-ef-cond-base-colspan') === undefined) {
      $target.attr('data-ef-cond-base-colspan', String(cellColspan($target)));
    }
    var borrowed = parseInt($target.attr('data-ef-cond-borrow') || '0', 10) || 0;
    $target.attr('colspan', String(cellColspan($target) + span));
    $target.attr('data-ef-cond-borrow', String(borrowed + span));
  }

  function compactRow($tr) {
    if (!$tr.length) { return; }
    restoreRowCompaction($tr);

    // 逻辑单元格：排除合并占位，以及非条件隐藏的 display:none 间距格。
    var $cells = $tr.children('td, th').filter(function () {
      var $c = $(this);
      if (isMergedPlaceholder($c)) { return false; }
      return $c.hasClass('ef-cond-hidden') || $c.css('display') !== 'none';
    });
    if (!$cells.length) { return; }

    var i = 0;
    while (i < $cells.length) {
      if (!$cells.eq(i).hasClass('ef-cond-hidden')) { i++; continue; }

      var span = 0;
      var j = i;
      while (j < $cells.length && $cells.eq(j).hasClass('ef-cond-hidden')) {
        span += cellColspan($cells.eq(j));
        j++;
      }

      // 优先让给后面的控件单元格，其次后面的任意可见格，最后前面的可见格。
      var $target = $();
      var k;
      for (k = j; k < $cells.length; k++) {
        if ($cells.eq(k).find('.ef-component, .ef-form-widget').length) {
          $target = $cells.eq(k);
          break;
        }
      }
      if (!$target.length && j < $cells.length) { $target = $cells.eq(j); }
      if (!$target.length) {
        for (k = i - 1; k >= 0; k--) {
          if (!$cells.eq(k).hasClass('ef-cond-hidden')) { $target = $cells.eq(k); break; }
        }
      }

      borrowColspan($target, span);
      i = j;
    }

    // 整行都被条件隐藏时折叠整行；含跨行单元格时不动，避免破版。
    var hasVisible = false;
    var hasRowspan = false;
    $tr.children('td, th').each(function () {
      var $c = $(this);
      if (isMergedPlaceholder($c)) { return; }
      if (!$c.hasClass('ef-cond-hidden')) { hasVisible = true; }
      if ((parseInt($c.attr('rowspan') || '1', 10) || 1) > 1) { hasRowspan = true; }
    });
    if (!hasVisible && !hasRowspan) {
      $tr.addClass('ef-cond-row-hidden').css('display', 'none');
    }
  }

  function compactRows($root) {
    // 只处理真正受影响的表格行，避免每次输入都扫描整页 / only touch affected rows.
    var rows = [];
    $root.find('.ef-cond-hidden, [data-ef-cond-borrow], tr.ef-cond-row-hidden').each(function () {
      var tr = this.tagName === 'TR' ? this : this.closest('tr');
      if (tr && rows.indexOf(tr) === -1) { rows.push(tr); }
    });
    rows.forEach(function (tr) { compactRow($(tr)); });
  }

  function applyVisibility($w, visible) {
    $w.toggleClass('ef-field-hidden', !visible);
    if (visible) { $w.removeAttr('data-ef-hidden'); } else { $w.attr('data-ef-hidden', 'true'); }

    var $widgetCell = $w.closest('td, th');
    var $label = labelCellOf($w);
    var hideLabel = $w.attr('data-hide-label') === 'true';

    if ($widgetCell.length) {
      // 表格布局：隐藏标签与控件单元格，稍后在同一行内压缩 colspan。
      setCellHidden($widgetCell, !visible);
      if ($label.length && !hideLabel) { setCellHidden($label, !visible); }
      $w.css('visibility', '');
    } else {
      // 非表格布局：保持原行为（占位但不显示）。
      $w.css('visibility', visible ? '' : 'hidden');
      if ($label.length && !hideLabel) {
        $label.css('visibility', visible ? '' : 'hidden');
      }
    }

    // 隐藏时不提交其值 / never submit values of hidden fields
    $w.find('input, textarea, select').prop('disabled', !visible);

    if (typeof window.efApplyRequiredBg === 'function') {
      try { window.efApplyRequiredBg($w[0]); } catch (e) { /* ignore */ }
    }
  }

  var applying = false;

  /** 求值并应用所有条件 / evaluate and apply every configured condition */
  window.efApplyConditions = function (root) {
    if (applying) { return; }
    applying = true;
    try {
      var $root = root ? $(root) : $(document);
      $root.find('.ef-form-widget[data-show-condition]').each(function () {
        var $w = $(this);
        // 设计器画布不处理（保持设计态）/ skip the designer canvas
        if ($w.closest('#canvas').length && $('.component-panel').length) { return; }
        var raw = $w.attr('data-show-condition');
        if (!raw) { return; }
        var model = null;
        try { model = JSON.parse(raw); } catch (e) { model = null; }
        if (!model) { return; }
        applyVisibility($w, evalModel(model, fieldValue));
      });

      // 条件应用完后统一做表格局部压缩 / compact table rows after all fields are updated
      compactRows($root);
    } finally {
      applying = false;
    }
  };

  $(document).ready(function () {
    window.efApplyConditions();
  });

  // 依赖字段变化即重算：原生表单事件 + 组织类选择（无原生事件）/ re-evaluate on change
  $(document).on('change input keyup', '.ef-form-widget', function () { window.efApplyConditions(); });
  $(document).on('click', [
    '.ef-user-option', '.close-chose-user', '.ef-user-selection-li-content',
    '.close-chose-department', '.ef-department-selection-li-content',
    '.scope-option', '.scope-clear-btn'
  ].join(', '), function () {
    setTimeout(function () { window.efApplyConditions(); }, 0);
  });
})(window.jQuery);
