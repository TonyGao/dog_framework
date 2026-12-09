/**
 * 显示条件编辑器（右侧抽屉）/ Show-condition editor (right drawer).
 *
 * 由属性面板（抽屉模式）或任何页面（内联模式）调用：
 *   window.EfConditionEditor.open({
 *     model,                        // 现有条件模型（可为 null）
 *     fields: [{name, label, type}], // 可作为判断源的字段
 *     onChange: function (model) {}, // 每次编辑回调（model 为 null 表示清空）
 *     inline: true, target: '#sel'   // 可选：内联渲染到指定元素（否则用右侧抽屉）
 *   });
 *
 * 模型结构与 components/condition.js 的求值器一致（连接词与取反挂在元素上）：
 *   { rules: [ {kind:'rule', field, op, valueType, value, connector?, negate?}
 *              | {kind:'group', rules:[...], connector?, negate?} ] }
 *   connector 取 'and' | 'or'（首个元素忽略）；negate=true 表示「非」。
 * 兼容旧的平铺/分组结构（{join, rules}，缺 kind/valueType 时按 rule/const 处理）。
 */
(function ($) {
  'use strict';
  if (!$) { return; }

  var DRAWER_ID = 'ef-condition-drawer';
  var WIDTH = 720;

  var state = { model: null, fields: [], onChange: null, inline: false, $host: null,
    aiText: '', aiBusy: false, aiError: '', pending: false, savedModel: null, aiOpen: false };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function attr(s) { return esc(s); }

  function asArray(v) {
    if (Array.isArray(v)) { return v; }
    return v === '' || v == null ? [] : [v];
  }

  // ---- 运算符 / operators -------------------------------------------------
  var OP_LABELS = {
    eq: 'formFieldComp.condEq', ne: 'formFieldComp.condNe', contains: 'formFieldComp.condContains',
    notContains: 'formFieldComp.condNotContains', gt: 'formFieldComp.condGt', ge: 'formFieldComp.condGe',
    lt: 'formFieldComp.condLt', le: 'formFieldComp.condLe', between: 'formFieldComp.condBetween',
    in: 'formFieldComp.condIn', notIn: 'formFieldComp.condNotIn',
    empty: 'formFieldComp.condEmpty', notEmpty: 'formFieldComp.condNotEmpty',
    'true': 'formFieldComp.condTrue', 'false': 'formFieldComp.condFalse',
    within: 'formFieldComp.condWithin', notWithin: 'formFieldComp.condNotWithin',
    beginsWith: 'formFieldComp.condBeginsWith', endsWith: 'formFieldComp.condEndsWith'
  };

  var NUM_TYPES = ['number', 'integer', 'money', 'percent', 'duration'];
  var DATE_TYPES = ['date', 'datetime', 'time', 'week', 'month', 'daterange', 'datetimerange'];
  var BOOL_TYPES = ['boolean', 'switch'];
  var MULTI_TYPES = ['user', 'department', 'company', 'positionLevel', 'position', 'select', 'cascadeSelect',
    'multiLevelSelect', 'treeSelect', 'transfer', 'checkbox', 'radio'];

  function opsForType(type) {
    var t = String(type || '');
    if (BOOL_TYPES.indexOf(t) !== -1) { return ['eq', 'ne', 'true', 'false', 'empty', 'notEmpty']; }
    if (NUM_TYPES.indexOf(t) !== -1 || DATE_TYPES.indexOf(t) !== -1) {
      return ['eq', 'ne', 'gt', 'ge', 'lt', 'le', 'between', 'empty', 'notEmpty'];
    }
    if (MULTI_TYPES.indexOf(t) !== -1) { return ['eq', 'ne', 'in', 'notIn', 'within', 'notWithin', 'empty', 'notEmpty']; }
    return ['eq', 'ne', 'contains', 'notContains', 'beginsWith', 'endsWith', 'in', 'notIn', 'empty', 'notEmpty'];
  }

  function needsNoValue(op) { return op === 'empty' || op === 'notEmpty' || op === 'true' || op === 'false'; }

  // 组织类字段 → 框架范围选择器类型 / org field → scope-selector type
  var SELECT_VALUE_TYPES = ['select', 'radio', 'checkbox', 'cascadeSelect', 'multiLevelSelect', 'treeSelect', 'transfer'];
  // 国际化类字段：值同样给下拉，取值来自后端 /api/admin/i18n/options
  var I18N_VALUE_TYPES = ['country', 'language', 'locale', 'timezone', 'currency'];

  var ORG_VALUE_TYPES = {
    user: 'employee', department: 'department', company: 'company',
    positionLevel: 'positionLevel', position: 'position'
  };

  /** 字段本身是否多选（读画布控件）/ whether the canvas control is multiple-select */
  function fieldIsMultiple(name) {
    if (!name) { return false; }
    var $w = $('.ef-form-widget[data-field-name="' + name + '"]').first();
    return String($w.attr('data-multiple') || '') === 'true'
      || String($w.find('.ef-org-selector').attr('data-multiple') || '') === '1';
  }

  function fieldType(name) {
    var hit = (state.fields || []).filter(function (f) { return f.name === name; })[0];
    return hit ? (hit.type || '') : '';
  }

  /**
   * 归一化模型：连接词(connector)与取反(negate)挂在元素上；兼容旧的 {join, rules} 结构。
   * Normalise the model: connectors and NOT live on the elements; legacy {join, rules} is converted.
   */
  function normalise(model) {
    var m = model && typeof model === 'object' ? model : null;
    var out = { rules: [] };
    if (!m) { return out; }
    var legacyJoin = String(m.join || '').toLowerCase() === 'or' ? 'or' : (m.join ? 'and' : '');
    asArray(m.rules).forEach(function (r, i) {
      if (!r || (!r.field && r.kind !== 'group' && !r.rules)) { return; }
      var el;
      if (r.kind === 'group' || r.rules) {
        el = normalise(r);
        el.kind = 'group';
      } else {
        el = {
          kind: 'rule',
          field: r.field || '',
          op: r.op || 'eq',
          valueType: r.valueType === 'field' ? 'field' : 'const',
          value: r.value == null ? '' : r.value
        };
      }
      if (i > 0) { el.connector = (r.connector || legacyJoin || 'and') === 'or' ? 'or' : 'and'; }
      if (r.negate) { el.negate = true; }
      out.rules.push(el);
    });
    return out;
  }

  function isMeaningful(model) {
    return !!(model && model.rules && model.rules.length);
  }

  // ---- 渲染 / render ------------------------------------------------------
  function fieldOptions(selected) {
    var html = '<option value=""></option>';
    (state.fields || []).forEach(function (f) {
      html += '<option value="' + attr(f.name) + '"' + (f.name === selected ? ' selected' : '') + '>'
        + esc(f.label || f.name) + '</option>';
    });
    return html;
  }

  function opOptions(type, selected) {
    var ops = opsForType(type);
    if (selected && ops.indexOf(selected) === -1) { ops = ops.concat([selected]); }
    return ops.map(function (op) {
      return '<option value="' + attr(op) + '"' + (op === selected ? ' selected' : '') + '>'
        + esc(t(OP_LABELS[op] || op)) + '</option>';
    }).join('');
  }

  function valueHtml(rule) {
    if (needsNoValue(rule.op)) { return ''; }
    var type = fieldType(rule.field);
    var raw = rule.value == null ? '' : rule.value;
    var out = '<select class="ef-input ef-input-size-small ef-cond-vtype">'
      + '<option value="const"' + (rule.valueType !== 'field' ? ' selected' : '') + '>' + esc(t('formFieldComp.condValueTypeConst')) + '</option>'
      + '<option value="field"' + (rule.valueType === 'field' ? ' selected' : '') + '>' + esc(t('formFieldComp.condValueTypeField')) + '</option>'
      + '</select>';

    if (rule.valueType === 'field') {
      out += efSelectHtml({
        cls: 'ef-cond-value ef-cond-fieldref', value: String(raw),
        options: fieldOptions2(String(raw)),
        placeholder: t('formFieldComp.condPickField')
      });
      return out;
    }
    if (rule.op === 'between') {
      var parts = asArray(raw);
      out += '<span class="ef-input-wrapper ef-input-rounded ef-cond-value-box">'
        + '<input class="ef-input ef-input-size-small ef-cond-value ef-cond-value-a" value="' + attr(parts[0] || '') + '"></span>'
        + '<span class="ef-cond-sep">~</span>'
        + '<span class="ef-input-wrapper ef-input-rounded ef-cond-value-box">'
        + '<input class="ef-input ef-input-size-small ef-cond-value ef-cond-value-b" value="' + attr(parts[1] || '') + '"></span>';
      return out;
    }
    // 国际化类字段：值用下拉（国家/语言/地区/时区/货币）
    if (I18N_VALUE_TYPES.indexOf(type) !== -1) {
      out += '<span class="ef-cond-value-opt" style="flex:1 1 auto;min-width:0;"'
        + ' data-src="i18n" data-i18n-type="' + type + '"'
        + ' data-path="' + (pendingRulePath || '') + '" data-multi="0">'
        + '<input class="ef-input ef-input-size-small ef-cond-value" disabled placeholder="' + attr(t('formFieldComp.condValueSelect')) + '">'
        + '</span>';
      return out;
    }

    // 选择类字段：值用下拉，选项取字段已配置的选项（异步）
    if (SELECT_VALUE_TYPES.indexOf(type) !== -1) {
      var multiSel = (type === 'checkbox' || type === 'transfer')
        || rule.op === 'in' || rule.op === 'notIn' || fieldIsMultiple(rule.field);
      out += '<span class="ef-cond-value-opt" style="flex:1 1 auto;min-width:0;"'
        + ' data-path="' + (pendingRulePath || '') + '" data-multi="' + (multiSel ? '1' : '0') + '">'
        + '<input class="ef-input ef-input-size-small ef-cond-value" disabled placeholder="' + attr(t('formFieldComp.condValueSelect')) + '">'
        + '</span>';
      return out;
    }

    if (ORG_VALUE_TYPES[type]) {
      // 组织类：值也用同类型选择器
      var isScope = (rule.op === 'within' || rule.op === 'notWithin');

      // 用户/部门（非范围判断）：与属性面板「默认值」用同一套控件
      // —— 已选标签 + 放大镜打开单/多用户（部门）弹窗 + 关键字自动补齐
      // user & department values reuse the default-value picker (tags + modal + autocomplete)
      if (!isScope && (type === 'user' || type === 'department')
        && typeof window.efFormWidgetHtml === 'function') {
        var pickHtml = window.efFormWidgetHtml(type);
        if (pickHtml) {
          // 基数规则 / cardinality rule：
          //  - 「属于/不属于」比的是**名单**，值永远是多选（可放多个候选，字段单选也成立：值 ∈ 名单）；
          //  - 「等于/不等于」比的是**个体**，跟随字段属性「是否多选」（与「默认值」控件一致）。
          // in/notIn always use a multi picker; eq/ne follow the field's own multiple flag.
          var pickMulti = (rule.op === 'in' || rule.op === 'notIn') || fieldIsMultiple(rule.field);
          out += '<span class="ef-cond-value-picker" data-path="' + attr(pendingRulePath || '') + '"'
            + ' data-org-type="' + type + '" data-multi="' + (pickMulti ? '1' : '0') + '"'
            + ' style="flex:1 1 auto;min-width:0;display:block;">' + pickHtml + '</span>';
          return out;
        }
      }
      // 范围判断：值选组织范围（人员→部门/公司；部门→部门；公司→公司）
      var valueTypes = ORG_VALUE_TYPES[type];
      if (isScope) {
        valueTypes = type === 'user' ? 'department,company' : (type === 'department' ? 'department' : 'company');
      }
      var multi = isScope || (rule.op === 'in' || rule.op === 'notIn') || fieldIsMultiple(rule.field);
      out += '<span class="ef-org-selector ef-cond-value-org"'
        + ' style="flex:1 1 auto;min-width:0;width:100%;"'
        + ' data-types="' + valueTypes + '"'
        + ' data-multiple="' + (multi ? '1' : '0') + '"'
        + ' data-path="' + (pendingRulePath || '') + '"></span>';
      return out;
    }

    if (BOOL_TYPES.indexOf(type) !== -1) {
      out += '<select class="ef-input ef-input-size-small ef-cond-value">'
        + '<option value="true"' + (String(raw) === 'true' ? ' selected' : '') + '>true</option>'
        + '<option value="false"' + (String(raw) === 'false' ? ' selected' : '') + '>false</option>'
        + '</select>';
      return out;
    }
    if (NUM_TYPES.indexOf(type) !== -1) {
      out += '<span class="ef-input-wrapper ef-input-rounded ef-cond-value-box">'
        + '<input type="number" class="ef-input ef-input-size-small ef-cond-value" value="' + attr(raw) + '"></span>';
      return out;
    }
    if (DATE_TYPES.indexOf(type) !== -1 && (type === 'date' || type === 'datetime')) {
      out += '<span class="ef-input-wrapper ef-input-rounded ef-cond-value-box">'
        + '<input type="date" class="ef-input ef-input-size-small ef-cond-value" value="' + attr(String(raw).slice(0, 10)) + '"></span>';
      return out;
    }
    var v = rule.op === 'in' || rule.op === 'notIn' ? asArray(raw).join(', ') : raw;
    out += '<span class="ef-input-wrapper ef-input-rounded ef-cond-value-box">'
      + '<input class="ef-input ef-input-size-small ef-cond-value" value="' + attr(v) + '" placeholder="'
      + attr(t('formFieldComp.condValueHint')) + '"></span>';
    return out;
  }

  var EF_SEL_SEQ = 0;

  // 「用户/部门」值选择器的监听器与已创建控件 id（重绘时清理）/ picker observers and ids
  var CD_OBSERVERS = [];
  var CD_PICKER_IDS = [];

  // 重绘前清理：断开观察器、删掉旧控件对应的选择弹窗
  // Cleanup before re-render: disconnect observers and drop the old pickers' modals.
  function cdCleanup() {
    CD_OBSERVERS.forEach(function (o) { try { o.disconnect(); } catch (e) { /* ignore */ } });
    CD_OBSERVERS = [];
    CD_PICKER_IDS.forEach(function (id) {
      if (!id) { return; }
      $(".ef-modal-container[inputid='" + id + "']").remove();
    });
    CD_PICKER_IDS = [];
  }

  // 回显已选值 / paint the stored value onto the picker
  function cdPaintPicker($box, type, list) {
    if (!list.length) { return; }
    var $ul = $box.find(type === 'user' ? '.ef-user-selection-span ul' : '.ef-department-selection-span ul').first();
    if (!$ul.length) { return; }
    var html = '';
    list.forEach(function (it) {
      var id = esc(it.id || '');
      var name = esc(it.name || '');
      if (type === 'user') {
        html += '<li class="ef-user-selection-li"><div class="ef-user-selection-li-content">'
          + '<a href="link" class="ef-link" id="' + id + '">' + name + '</a>'
          + '<i class="fa-solid fa-xmark close-chose-user"></i></div></li>';
      } else {
        html += '<li class="ef-department-selection-li"><div class="ef-department-selection-li-content">'
          + '<a href="link" class="ef-link" id="' + id + '" data-name="' + name + '" data-path="' + name + '">' + name + '</a>'
          + '<i class="fa-solid fa-xmark close-chose-department"></i></div></li>';
      }
    });
    $ul.html(html);
    $box.find('.ef-user-view-input, .ef-department-view-input').attr('chose', 'true').val('').hide();
  }

  // 读取已选值（与默认值同格式：[{type,id,name}]）/ read the picked values in the default-value format
  function cdReadPicker($box, type) {
    var selector = type === 'user'
      ? '.ef-user-selection-span ul a.ef-link'
      : '.ef-department-selection-span ul a.ef-link';
    var out = [];
    $box.find(selector).each(function () {
      var id = String($(this).attr('id') || '');
      var name = String($(this).attr('data-name') || $(this).text() || '').trim();
      if (!id && !name) { return; }
      out.push({ type: type === 'user' ? 'employee' : 'department', id: id, name: name });
    });
    return out;
  }

  // 挂载一个「用户/部门」值选择器 / mount one user/department value picker
  function mountCondPicker($box) {
    var type = String($box.attr('data-org-type') || 'user');
    var multi = $box.attr('data-multi') === '1';
    var $ctrl = $box.find(type === 'user' ? '.ef-user-view-single' : '.ef-department-view-single').first();
    if (!$ctrl.length) { return; }
    var id = String($ctrl.attr('id') || '');
    if (id) { CD_PICKER_IDS.push(id); }
    $ctrl.find('.ef-user-view-input, .ef-department-view-input').attr('mode', multi ? 'multiple' : 'single');

    var rule = nodeAt($box.attr('data-path'));
    var list = [];
    try { list = rule && rule.value ? JSON.parse(rule.value) : []; } catch (e) { list = []; }
    if (!Array.isArray(list)) { list = []; }
    // 单值场景只保留第一项（例如「等于」配单选字段，或运算符从「属于」改回「等于」）
    // keep a single value when the picker is single (e.g. eq on a single-select field)
    if (!multi && list.length > 1) {
      list = [list[0]];
      if (rule) { rule.value = JSON.stringify(list); }
    }
    cdPaintPicker($box, type, list);

    var sel = $box.find(type === 'user' ? '.ef-user-selection-span' : '.ef-department-selection-span')[0];
    if (!sel || !window.MutationObserver) { return; }
    var obs = new MutationObserver(function () {
      var r = nodeAt($box.attr('data-path'));
      if (!r) { return; }
      var picked = cdReadPicker($box, type);
      r.value = picked.length ? JSON.stringify(picked) : '';
      var $expr = editorRoot().find('.ef-cond-expr-body');
      if ($expr.length) { $expr.html(isMeaningful(state.model) ? exprHtml(state.model) : ''); }
      if (typeof state.onChange === 'function') {
        state.onChange(isMeaningful(state.model) ? state.model : null);
      }
    });
    obs.observe(sel, { childList: true, subtree: true });
    CD_OBSERVERS.push(obs);
  }
  // 框架 select 的箭头图标（与 select.js 的 selectIcon 一致）/ framework select suffix icon
  var EXPAND_SVG = '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-icon-expand" stroke-width="4" stroke-linecap="butt" stroke-linejoin="miter" style="transform: rotate(-45deg);"><path d="M7 26v14c0 .552.444 1 .996 1H22m19-19V8c0-.552-.444-1-.996-1H26"></path></svg>';

  /**
   * 框架自带的可搜索单选组件 / framework searchable single-select.
   *
   * 关键约定（见 components/select.js）：
   *  - 隐藏域 <input type="hidden" component="select"> 必须是 select 元素的前一个兄弟（承载取值）；
   *  - select 元素需 id（弹层用 parentId 回指）与 contentid（打开时用 contentid 找弹层）；
   *  - 弹层 .ef-trigger-popup 的 id = contentid，parentId = select 的 id；
   *  - 选项 <li class="ef-select-option" value="…"><span class="ef-select-option-content">标签</span></li>。
   *
   * @param {{cls:string,value:string,options:Array<{value:string,label:string}>,placeholder:string}} o
   */
  function efSelectHtml(o) {
    var sid = 'ef-sel-' + (++EF_SEL_SEQ);
    var cid = sid + '-pop';
    var hit = null;
    (o.options || []).forEach(function (op) { if (op.value === o.value) { hit = op; } });
    var label = hit ? hit.label : '';
    // 保持「可输入关键字」：不预置 chosen，把当前标签放进输入框（点击即可继续输入过滤）
    // Keep it searchable: never pre-chosen; the current label lives in the input.
    var chosen = false;
    var opts = '';
    (o.options || []).forEach(function (op) {
      opts += '<li class="ef-select-option" value="' + attr(op.value) + '">'
        + '<span class="ef-select-option-content">' + esc(op.label) + '</span></li>';
    });
    return '<input type="hidden" component="select" class="' + o.cls + '" value="' + attr(o.value || '') + '">'
      + '<div class="ef-select-view-single ef-select ef-select-view ef-select-view-size-medium ef-select-view-search ef-input-rounded ef-cond-sel ' + o.cls + '-sel"'
      + ' id="' + sid + '" contentid="' + cid + '" chosen="' + (chosen ? 'true' : 'false') + '">'
      + '<input class="ef-select-view-input" value="' + attr(label) + '" placeholder="' + attr(o.placeholder || '') + '">'
      + '<span class="ef-select-view-value ef-select-view-value-hidden">' + esc(label) + '</span>'
      + '<span class="ef-select-view-suffix"><span class="ef-select-view-icon">' + EXPAND_SVG + '</span></span>'
      + '</div>'
      + '<div class="ef-trigger-popup ef-trigger-position-bl" id="' + cid + '" parentId="' + sid + '"'
      + ' style="display:none;z-index:1200;pointer-events:auto;min-width:180px;">'
      + '<div class="ef-select-dropdown"><div class="ef-scrollbar ef-scrollbar-type-embed">'
      + '<div class="ef-scrollbar-container ef-select-dropdown-list-wrapper">'
      + '<ul class="ef-select-dropdown-list">' + opts + '</ul>'
      + '</div></div></div></div>';
  }

  function fieldOptions2(selected) {
    return (state.fields || []).map(function (f) {
      return { value: f.name, label: f.label || f.name };
    });
  }

  var pendingRulePath = '';

  function ruleHtml(rule, path) {
    pendingRulePath = path || '';
    var type = fieldType(rule.field);
    return '<div class="ef-cond-rule-fields">'
      + efSelectHtml({
        cls: 'ef-cond-field', value: rule.field, options: fieldOptions2(rule.field),
        placeholder: t('formFieldComp.condPickField')
      })
      + '<select class="ef-input ef-input-size-small ef-cond-op">' + opOptions(type, rule.op) + '</select>'
      + '<span class="ef-cond-value-wrap">' + valueHtml(rule) + '</span>'
      + '</div>';
  }

  function groupHtml(group, depth, path) {
    var html = '<div class="ef-cond-group" data-gpath="' + path + '" data-depth="' + depth + '">';
    if (depth > 0) {
      html += '<div class="ef-cond-group-head"><span class="ef-cond-group-label">'
        + esc(t('formFieldComp.condGroupLabel')) + '</span></div>';
    }

    (group.rules || []).forEach(function (r, i) {
      var childPath = path === '' ? String(i) : path + '.' + i;
      html += '<div class="ef-cond-node' + (r.negate ? ' is-negated' : '') + '" data-index="' + i + '" data-path="' + childPath + '">';
      html += '<button type="button" class="ef-cond-not' + (r.negate ? ' is-on' : '') + '" title="'
        + attr(t('formFieldComp.condNot')) + '">' + esc(t('formFieldComp.condNot')) + '</button>';
      if (r.kind === 'group') {
        html += groupHtml(r, depth + 1, childPath);
      } else {
        html += ruleHtml(r, childPath);
      }
      // 「且 / 或」放在上一行行尾（它控制下一个元素的连接词），使两行行首对齐
      // The AND/OR chip sits at the end of the previous row and controls the next element.
      var rules = group.rules || [];
      if (rules[i + 1]) {
        var nextPath = path === '' ? String(i + 1) : path + '.' + (i + 1);
        html += '<button type="button" class="ef-cond-conn-chip' + (rules[i + 1].connector === 'or' ? ' is-or' : '') + '"'
          + ' data-path="' + nextPath + '" title="' + attr(t('formFieldComp.condConnSwitch')) + '">'
          + esc(rules[i + 1].connector === 'or' ? t('formFieldComp.condConnOr') : t('formFieldComp.condConnAnd')) + '</button>';
      }
      html += '<button type="button" class="ef-cond-x ef-cond-del" title="' + attr(t('formFieldComp.condDeleteRule')) + '"><i class="fa-solid fa-xmark"></i></button>';
      html += '</div>';
    });

    html += '<div class="ef-cond-actions">'
      + '<button type="button" class="btn secondary small ef-cond-add-rule">' + esc(t('formFieldComp.condAddRule')) + '</button>'
      + (depth < 2 ? '<button type="button" class="btn secondary small ef-cond-add-group">' + esc(t('formFieldComp.condAddGroup')) + '</button>' : '')
      + '</div>';
    html += '</div>';
    return html;
  }

  function editorRoot() {
    if (state.inline) {
      if (!state.$host || !state.$host.length) { return $(); }
      if (!state.$host.find('.ef-cond-inline-body').length) {
        state.$host.append('<div class="ef-cond-inline-body ef-cond-editor-root"></div>');
      }
      return state.$host.find('.ef-cond-inline-body').first();
    }
    return $('#' + DRAWER_ID + ' .ef-drawer-body');
  }

  // AI 输出 {logic, filters:[{field,operator,value}|{logic,filters}]} → 本组件的条件模型
  // Convert the AI filter model into this editor's condition model.
  var AI_OPS = {
    equals: 'eq', not_equals: 'ne', contains: 'contains', not_contains: 'notContains',
    begins_with: 'beginsWith', ends_with: 'endsWith',
    greater_than: 'gt', less_than: 'lt', greater_than_or_equal: 'ge', less_than_or_equal: 'le',
    is_null: 'empty', is_not_null: 'notEmpty', in: 'in'
  };

  function fromAiSet(set) {
    var logic = String((set && set.logic) || 'and').toLowerCase() === 'or' ? 'or' : 'and';
    var rules = [];
    asArray(set && set.filters).forEach(function (item, i) {
      if (!item) { return; }
      var el;
      if (item.logic && item.filters) {
        el = fromAiSet(item);
        el.kind = 'group';
      } else {
        if (!item.field) { return; }
        el = {
          kind: 'rule',
          field: String(item.field),
          op: AI_OPS[item.operator] || 'eq',
          valueType: 'const',
          value: item.value == null ? '' : item.value
        };
      }
      if (i > 0) { el.connector = logic; }
      rules.push(el);
    });
    return { rules: rules };
  }

  // 条件表达式（带颜色与括号，随配置实时变化）/ colored expression with parentheses
  function exprHtml(model) {
    var aliasOf = function (name) {
      var hit = (state.fields || []).filter(function (f) { return f.name === name; })[0];
      return hit ? (hit.label || hit.name) : name;
    };
    var valOf = function (r) {
      if (needsNoValue(r.op)) { return ''; }
      if (r.valueType === 'field') { return '<span class="ef-cond-tok-field">' + esc(aliasOf(r.value)) + '</span>'; }
      // 组织类值以 JSON 字符串存储（[{type,id,name}]），先解析再用名称摘要
      // org values are stored as a JSON string: parse it so names can be shown
      var rawVal = r.value;
      if (typeof rawVal === 'string' && rawVal.charAt(0) === '[') {
        try {
          var parsedVal = JSON.parse(rawVal);
          if (Array.isArray(parsedVal)) { rawVal = parsedVal; }
        } catch (e) { /* 保持原样 / keep the raw value */ }
      }
      // 多选值：对象数组显示名称摘要（>2 项显示「首个 等 N 项」）/ summarize multi values
      if (Array.isArray(rawVal)) {
        var objs = rawVal.filter(function (x) { return x && typeof x === 'object'; });
        var names = objs.length
          ? objs.map(function (x) { return String(x.name || x.id || ''); })
          : rawVal.map(function (x) { return String(x); });
        if (!names.length) { return ''; }
        var txt = names.length > 2 ? (names[0] + ' 等 ' + names.length + ' 项') : names.join(', ');
        return '<span class="ef-cond-tok-val">' + esc(txt) + '</span>';
      }
      var v = (rawVal == null ? '' : rawVal);
      return v === '' ? '' : '<span class="ef-cond-tok-val">' + esc(v) + '</span>';
    };
    var one = function (r) {
      var txt;
      if (r.kind === 'group') {
        txt = '<span class="ef-cond-tok-paren">( </span>' + listOf(r.rules || []) + '<span class="ef-cond-tok-paren"> )</span>';
      } else {
        txt = '<span class="ef-cond-tok-field">' + esc(aliasOf(r.field)) + '</span> '
          + '<span class="ef-cond-tok-op">' + esc(t(OP_LABELS[r.op] || r.op)) + '</span> '
          + valOf(r);
      }
      return r.negate ? '<span class="ef-cond-tok-not">' + esc(t('formFieldComp.condNot')) + '</span>( ' + txt + ' )' : txt;
    };
    var listOf = function (rules) {
      var out = [];
      (rules || []).forEach(function (r, i) {
        if (i > 0) {
          out.push('<span class="ef-cond-tok-conn">'
            + esc(r.connector === 'or' ? t('formFieldComp.condConnOr') : t('formFieldComp.condConnAnd')) + '</span>');
        }
        out.push(one(r));
      });
      return out.join(' ');
    };
    return listOf(model.rules || []);
  }

  /**
   * 选择类字段的「值」下拉：选项来自字段已配置的选项（内联/选项集）。
   * Option dropdown for select-like fields; options come from the field's binding.
   */
  function mountValueOptions($box) {
    var rule = nodeAt($box.attr('data-path'));
    if (!rule) { return; }
    var vid = window.__VIEW_ID__ ? String(window.__VIEW_ID__) : '';
    if (!vid) { $box.find('input').prop('disabled', false); return; }
    var isI18n = $box.attr('data-src') === 'i18n';
    var url = isI18n ? '/api/admin/i18n/options' : '/api/admin/option/field-options';
    var params = isI18n ? { type: $box.attr('data-i18n-type') || 'country' } : { viewId: vid, fieldName: rule.field };
    $.get(url, params)
      .done(function (res) {
        var parsed = null;
        try {
          parsed = res && res.data ? (typeof res.data === 'string' ? JSON.parse(res.data) : res.data) : null;
        } catch (e) { parsed = null; }
        var values = isI18n ? (Array.isArray(parsed) ? parsed : []) : ((parsed && parsed.values) || []);
        if (!values.length) {
          // 无选项：退化为文本框 / no options: fall back to a text input
          $box.find('input').prop('disabled', false);
          return;
        }
        var multi = $box.attr('data-multi') === '1';
        var arr = [];
        var raw = rule.value;
        try {
          arr = (typeof raw === 'string' && raw.charAt(0) === '[') ? JSON.parse(raw) : (raw ? [String(raw)] : []);
        } catch (e) { arr = []; }
        if (!Array.isArray(arr)) { arr = []; }
        var html = '<select class="ef-input ef-input-size-small ef-cond-value-sel" style="width:100%;"'
          + (multi ? ' multiple' : '') + '>' + (multi ? '' : '<option value=""></option>');
        values.forEach(function (v) {
          var val = String(v.value == null ? '' : v.value);
          var label = String(v.label == null ? val : v.label);
          html += '<option value="' + attr(val) + '"' + (arr.indexOf(val) !== -1 ? ' selected' : '') + '>'
            + esc(label) + '</option>';
        });
        html += '</select>';
        $box.html(html);
        $box.find('.ef-cond-value-sel').on('change', function () {
          if (multi) {
            var sel = $(this).val() || [];
            rule.value = sel.length ? JSON.stringify(sel) : '';
          } else {
            rule.value = $(this).val() || '';
          }
          var $expr = editorRoot().find('.ef-cond-expr-body');
          if ($expr.length) { $expr.html(isMeaningful(state.model) ? exprHtml(state.model) : ''); }
          if (typeof state.onChange === 'function') {
            state.onChange(isMeaningful(state.model) ? state.model : null);
          }
        });
      })
      .fail(function () { $box.find('input').prop('disabled', false); });
  }

  function render() {
    var $root = editorRoot();
    if (!$root.length) { return; }
    cdCleanup();
    var status = '';
    if (state.aiBusy) {
      status = '<div class="ef-cond-ai-status is-busy">' + esc(t('formFieldComp.condAiGenerating')) + '</div>';
    } else if (state.aiError) {
      status = '<div class="ef-cond-ai-status is-error">' + esc(t('formFieldComp.condAiFailed')) + '：' + esc(state.aiError) + '</div>';
    }
    var pending = state.pending
      ? '<div class="ef-cond-pending"><span class="ef-cond-pending-text">' + esc(t('formFieldComp.condAiPending')) + '</span>'
        + '<button type="button" class="btn primary small ef-cond-apply">' + esc(t('formFieldComp.condAiApply')) + '</button>'
        + '<button type="button" class="btn secondary small ef-cond-discard">' + esc(t('formFieldComp.condAiDiscard')) + '</button></div>'
      : '';
    var expr = isMeaningful(state.model)
      ? exprHtml(state.model)
      : '<span class="ef-cond-expr-empty">' + esc(t('formFieldComp.condNone')) + '</span>';
    var aiBar = state.aiOpen
      ? '<div class="ef-cond-ai">'
        + '<div class="ef-cond-ai-box">'
        + '<textarea class="ef-cond-ai-input" rows="3" placeholder="' + attr(t('formFieldComp.condAiPlaceholder')) + '"'
        + (state.aiBusy ? ' disabled' : '') + '></textarea>'
        + '<button type="button" class="ef-cond-ai-run" title="'
        + attr(state.aiBusy ? t('formFieldComp.condAiGenerating') : t('formFieldComp.condAiRun')) + '"'
        + (state.aiBusy ? ' disabled' : '') + '>'
        + (state.aiBusy ? '<i class="fa-solid fa-spinner fa-spin"></i>' : '<i class="fa-solid fa-paper-plane"></i>')
        + '</button>'
        + '</div>'
        + '</div>'
      : '';
    $root.html(
      '<div class="ef-cond-empty" style="' + (isMeaningful(state.model) ? 'display:none;' : '') + 'color:#94a3b8;font-size:12px;margin-bottom:8px;">'
        + esc(t('formFieldComp.condNone')) + '</div>'
      + '<div class="ef-cond-tree">' + groupHtml(state.model, 0, '') + '</div>'
      + '<div class="ef-cond-expr">'
        + '<div class="ef-cond-expr-title">' + esc(t('formFieldComp.condExprTitle')) + '</div>'
        + '<div class="ef-cond-expr-body">' + expr + '</div>'
      + '</div>'
      + '<div class="ef-cond-ai-toggle">'
        + '<button type="button" class="btn secondary small ef-cond-ai-toggle-btn">'
        + '<i class="fa-solid fa-wand-magic-sparkles"></i> ' + esc(t('formFieldComp.condAiEdit')) + '</button>'
      + '</div>'
      + aiBar
      + status
      + pending
    );
    // 选择类「值」：按字段选项渲染下拉 / render options from the field binding
    $root.find('.ef-cond-value-opt').each(function () { mountValueOptions($(this)); });

    // 用户/部门「值」：与属性面板「默认值」同一套选择器 / same picker as the default-value control
    $root.find('.ef-cond-value-picker').each(function () { mountCondPicker($(this)); });

    // 组织类「值」：挂载框架范围选择器 / mount the scope selector for org values
    $root.find('.ef-cond-value-org').each(function () {
      var $el = $(this);
      if (!window.EfScopeSelector) { return; }
      var rule = nodeAt($el.attr('data-path'));
      if (!rule) { return; }
      var parsed = [];
      try { parsed = rule.value ? JSON.parse(rule.value) : []; } catch (e) { parsed = []; }
      if (!Array.isArray(parsed)) { parsed = []; }
      // data-types 可能是逗号串（人员范围 = department,company），必须拆开；
      // 传成 ['department,company'] 会让 ScopeSelector 找不到类型配置而报 url 未定义。
      // data-types may be a comma list ("department,company") — split it, otherwise the
      // selector cannot resolve TYPE_META and throws on `meta.url`.
      var scopeTypes = String($el.attr('data-types') || 'company').split(',')
        .map(function (s) { return s.trim(); })
        .filter(Boolean);
      var inst = new window.EfScopeSelector($el[0], {
        types: scopeTypes.length ? scopeTypes : ['company'],
        value: parsed,
        multiple: $el.attr('data-multiple') === '1',
        placeholder: t('formFieldComp.condValueSelect'),
        onChange: function (v) {
          rule.value = v && v.length ? JSON.stringify(v) : '';
          // 只刷新表达式与摘要，避免重建选择器 / refresh the expression only
          var $expr = editorRoot().find('.ef-cond-expr-body');
          if ($expr.length) { $expr.html(isMeaningful(state.model) ? exprHtml(state.model) : ''); }
          if (typeof state.onChange === 'function') {
            state.onChange(isMeaningful(state.model) ? state.model : null);
          }
        }
      });
      $el.data('efScopeInstance', inst);
      // 多类型（部门|公司）时页签单独占上方一行，行高由 CSS 预留（见 condition_editor.css）
      // With several scope types the tab strip gets its own band above the row.
      if (scopeTypes.length > 1) { $el.closest('.ef-cond-node').addClass('has-scope-tabs'); }
    });

    if (state.aiText) { $root.find('.ef-cond-ai-input').val(state.aiText); }
  }

  function emit() {
    state.pending = false;
    state.savedModel = null;
    if (!isMeaningful(state.model)) { state.model = { rules: [] }; }
    if (typeof state.onChange === 'function') { state.onChange(isMeaningful(state.model) ? state.model : null); }
    render();
  }

  // ---- 路径定位 / locate a node by its path --------------------------------
  function nodeAt(path) {
    var parts = String(path || '').split('.').filter(function (s) { return s !== ''; });
    var node = state.model;
    for (var i = 0; i < parts.length; i++) {
      if (!node || !node.rules) { return null; }
      node = node.rules[parseInt(parts[i], 10)];
    }
    return node || null;
  }

  function parentGroupOf(path) {
    var parts = String(path || '').split('.').filter(function (s) { return s !== ''; });
    if (!parts.length) { return null; }
    parts.pop();
    return nodeAt(parts.join('.'));
  }

  // ---- 抽屉 / drawer -------------------------------------------------------
  function ensureDrawer() {
    if (document.getElementById(DRAWER_ID)) { return; }
    var html = ''
      + '<div class="ef-drawer-container" id="' + DRAWER_ID + '" style="z-index: 1210; display: none;">'
      + '  <div class="ef-drawer-mask" maskid="' + DRAWER_ID + '"></div>'
      + '  <div class="ef-drawer" style="right: -' + WIDTH + 'px; width: ' + WIDTH + 'px; max-width: 94vw;">'
      + '    <div class="ef-drawer-header">'
      + '      <div class="ef-drawer-title">' + esc(t('formFieldComp.showCondition')) + '</div>'
      + '      <div tabindex="-1" role="button" aria-label="Close" class="ef-drawer-close-btn">'
      + '        <span class="ef-icon-hover"><svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-icon-close" stroke-width="4" stroke-linecap="butt" stroke-linejoin="miter"><path d="M9.857 9.858 24 24m0 0 14.142 14.142M24 24 38.142 9.858M24 24 9.857 38.142"></path></svg></span>'
      + '      </div>'
      + '    </div>'
      + '    <div class="ef-drawer-body ef-cond-editor-root"></div>'
      + '    <div class="ef-drawer-footer" style="display:flex;justify-content:space-between;gap:8px;padding:12px 20px;border-top:1px solid #eef2f7;">'
      + '      <button type="button" class="btn secondary small ef-cond-clear">' + esc(t('formFieldComp.condClear')) + '</button>'
      + '      <button type="button" class="btn primary small ef-cond-done">' + esc(t('formFieldComp.condDone')) + '</button>'
      + '    </div>'
      + '  </div>'
      + '</div>';
    document.body.insertAdjacentHTML('beforeend', html);
  }

  function openDrawer() {
    var $c = $('#' + DRAWER_ID);
    if (!$c.length) { return; }
    var $d = $c.find('.ef-drawer');
    $c.show();
    // 直接置位（不依赖动画，避免宿主环境里 animate 被中断）/ position directly, no animation
    $d.stop().css({ right: 0 });
  }

  function close() {
    // 自包含关闭，不依赖 drawer.js / self-contained, no dependency on drawer.js
    var $c = $('#' + DRAWER_ID);
    var $d = $c.find('.ef-drawer');
    var w = $d.outerWidth() || WIDTH;
    $d.stop().css({ right: -w });
    $c.hide();
  }

  // ---- 事件 / events -------------------------------------------------------
  function newRule() {
    var first = (state.fields || [])[0];
    return { kind: 'rule', field: first ? first.name : '', op: 'eq', valueType: 'const', value: '' };
  }

  // 连接词：写在两个元素之间，归属「后一个元素」/ connector belongs to the following element
  // 与/或 小字点击切换 / clicking the chip toggles AND <-> OR
  $(document).on('click', '.ef-cond-editor-root .ef-cond-conn-chip', function () {
    var el = nodeAt($(this).attr('data-path'));
    if (!el) { return; }
    el.connector = el.connector === 'or' ? 'and' : 'or';
    emit();
  });

  // 取反（非）/ NOT on the element
  $(document).on('click', '.ef-cond-editor-root .ef-cond-not', function () {
    var el = nodeAt($(this).closest('.ef-cond-node').attr('data-path'));
    if (!el) { return; }
    if (el.negate) { delete el.negate; } else { el.negate = true; }
    emit();
  });

  $(document).on('change', '.ef-cond-editor-root .ef-cond-field', function () {
    var rule = nodeAt($(this).closest('.ef-cond-node').attr('data-path'));
    if (!rule) { return; }
    rule.field = $(this).val() || '';
    // 字段变化后运算符/值类型可能不再适用 / re-validate op and value shape
    var ops = opsForType(fieldType(rule.field));
    if (ops.indexOf(rule.op) === -1) { rule.op = 'eq'; }
    rule.value = '';
    emit();
  });

  $(document).on('change', '.ef-cond-editor-root .ef-cond-op', function () {
    var rule = nodeAt($(this).closest('.ef-cond-node').attr('data-path'));
    if (!rule) { return; }
    rule.op = $(this).val() || 'eq';
    if (needsNoValue(rule.op)) { rule.value = ''; rule.valueType = 'const'; }
    emit();
  });

  $(document).on('change', '.ef-cond-editor-root .ef-cond-vtype', function () {
    var rule = nodeAt($(this).closest('.ef-cond-node').attr('data-path'));
    if (!rule) { return; }
    rule.valueType = $(this).val() === 'field' ? 'field' : 'const';
    rule.value = '';
    emit();
  });

  $(document).on('change input', '.ef-cond-editor-root .ef-cond-value, #' + DRAWER_ID + ' .ef-cond-fieldref', function () {
    var $node = $(this).closest('.ef-cond-node');
    var rule = nodeAt($node.attr('data-path'));
    if (!rule) { return; }
    if ($(this).hasClass('ef-cond-fieldref')) {
      rule.value = $(this).val() || '';
    } else if (rule.op === 'between') {
      rule.value = [
        String($node.find('.ef-cond-value-a').val() || ''),
        String($node.find('.ef-cond-value-b').val() || '')
      ];
    } else if (rule.op === 'in' || rule.op === 'notIn') {
      var parts = String($(this).val() || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      rule.value = parts;
    } else {
      rule.value = String($(this).val() || '');
    }
    if (typeof state.onChange === 'function') {
      state.onChange(isMeaningful(state.model) ? state.model : null);
    }
  });

  $(document).on('click', '.ef-cond-editor-root .ef-cond-add-rule', function () {
    var g = nodeAt($(this).closest('.ef-cond-group').attr('data-gpath'));
    if (!g) { return; }
    g.rules = g.rules || [];
    var r = newRule();
    // 新元素沿用前一个连接词，便于连续添加 / inherit the previous connector
    var prev = g.rules.length ? g.rules[g.rules.length - 1] : null;
    if (prev) { r.connector = prev.connector === 'or' ? 'or' : 'and'; }
    g.rules.push(r);
    emit();
  });

  $(document).on('click', '.ef-cond-editor-root .ef-cond-add-group', function () {
    var g = nodeAt($(this).closest('.ef-cond-group').attr('data-gpath'));
    if (!g) { return; }
    g.rules = g.rules || [];
    g.rules.push({ kind: 'group', rules: [newRule()] });
    emit();
  });

  $(document).on('click', '.ef-cond-editor-root .ef-cond-del', function () {
    var path = $(this).closest('.ef-cond-node').attr('data-path');
    var g = parentGroupOf(path);
    var idx = parseInt(String(path).split('.').pop(), 10);
    if (!g || !g.rules) { return; }
    g.rules.splice(idx, 1);
    emit();
  });

  // AI 一句话输入 / natural-language input
  // 「AI 编辑」开关：展开/收起底部的一句话输入
  $(document).on('click', '.ef-cond-editor-root .ef-cond-ai-toggle-btn', function () {
    state.aiOpen = !state.aiOpen;
    render();
    if (state.aiOpen) { editorRoot().find('.ef-cond-ai-input').trigger('focus'); }
  });

  $(document).on('input', '.ef-cond-editor-root .ef-cond-ai-input', function () {
    state.aiText = $(this).val();
  });

  $(document).on('click', '.ef-cond-editor-root .ef-cond-ai-run', function () {
    var text = String(state.aiText || '').trim();
    if (!text) { return; }
    state.aiBusy = true;
    state.aiError = '';
    render();
    $.ajax({
      url: '/api/admin/ai/parse-query',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({
        text: text,
        fields: (state.fields || []).map(function (f) {
          return { name: f.name, label: f.label, type: f.type };
        }),
        currentFilters: []
      })
    }).done(function (res) {
      state.aiBusy = false;
      var filters = res && res.filters ? res.filters : null;
      if (!filters || !asArray(filters.filters).length) {
        state.aiError = 'empty';
        render();
        return;
      }
      state.savedModel = normalise(state.model);
      state.model = fromAiSet(filters);
      state.pending = true;
      render();
    }).fail(function (xhr) {
      state.aiBusy = false;
      state.aiError = (window.apiMsg ? window.apiMsg(xhr) : ('HTTP ' + ((xhr && xhr.status) || '?')));
      render();
    });
  });

  // 应用 AI 生成的条件（此时才写回宿主）/ apply the generated condition (now it is persisted)
  $(document).on('click', '.ef-cond-editor-root .ef-cond-apply', function () {
    state.pending = false;
    state.savedModel = null;
    emit();
  });

  $(document).on('click', '.ef-cond-editor-root .ef-cond-discard', function () {
    if (state.savedModel) { state.model = state.savedModel; }
    state.savedModel = null;
    state.pending = false;
    render();
  });

  // 关闭：遮罩 / 关闭按钮 / 完成（不依赖 drawer.js）/ close handlers, self-contained
  $(document).on('click', '#' + DRAWER_ID + ' .ef-drawer-mask, #' + DRAWER_ID + ' .ef-drawer-close-btn', function () {
    close();
  });

  $(document).on('click', '#' + DRAWER_ID + ' .ef-cond-clear', function () {
    state.model = { rules: [] };
    emit();
  });

  $(document).on('click', '#' + DRAWER_ID + ' .ef-cond-done', function () { close(); });

  // 供属性面板等其他 UI 复用框架下拉组件 / reuse the framework select markup elsewhere
  window.efFrameworkSelectHtml = efSelectHtml;

  window.EfConditionEditor = {
    /**
     * @param {{model: object|null, fields: Array, onChange: Function}} opts
     */
    open: function (opts) {
      opts = opts || {};
      state.fields = opts.fields || [];
      state.model = normalise(opts.model);
      state.onChange = typeof opts.onChange === 'function' ? opts.onChange : null;
      // 内联模式：直接渲染到宿主元素（如高级搜索弹窗），不使用抽屉
      // Inline mode renders into a host element instead of the drawer.
      state.aiBusy = false;
      state.aiError = '';
      state.aiOpen = false;
      state.pending = false;
      state.savedModel = null;
      state.inline = !!opts.inline;
      state.$host = state.inline ? $(opts.target || '') : null;
      if (state.inline) {
        if (!state.$host.length) { return; }
        state.$host.empty();
        render();
        return;
      }
      ensureDrawer();
      render();
      openDrawer();
    },
    /**
     * AI/搜索侧筛选模型（{logic, filters} + SQL 风格运算符）→ 本组件条件模型。
     * Convert an AI/search filter model into this editor's condition model.
     */
    fromAiFilters: function (filters) {
      return filters ? fromAiSet(filters) : { rules: [] };
    },
    /** 内联模式下按需重绘（宿主切换数据时）/ repaint for inline usage */
    refresh: function () { if (state.inline) { render(); } },
    close: close
  };
})(window.jQuery);
