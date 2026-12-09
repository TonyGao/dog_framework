/**
 * 公式编辑器（计算器弹窗）/ Formula editor (calculator dialog).
 *
 * 由属性面板调用 / Called from the property panel:
 *   window.EfFormulaEditor.open({
 *     expression: 'f_amount * 0.13',        // 当前表达式 / current expression
 *     fields: [{name, label, type}, ...],   // 可引用字段（已排除自身与非数字字段）
 *     validate: function (expr) { return {ok: boolean, message: string}; },
 *     onApply: function (expr) {}           // 应用（空字符串表示清除）
 *   });
 *
 * 设计要点 / Design notes:
 *  - 只有数字与计算/汇总类字段会出现在待选列表；日期、文本等控件不参与计算。
 *    Only numeric and computed fields are offered; date/text controls never are.
 *  - 公式栏可直接输入，计算器按键只是加速；插入始终发生在光标处。
 *    The formula bar accepts direct typing; keypad keys insert at the caret.
 *  - 校验交给调用方的 validate，复用属性面板已有的 efFormulaCheck 与本地化文案。
 *    Validation is delegated to the caller so it reuses the panel's checks and i18n.
 */
(function (window, document) {
  'use strict';

  if (window.EfFormulaEditor) { return; }

  var MODAL_ID = 'ef-formula-editor';
  var HISTORY_LIMIT = 50;
  var IDENT_CHAR = /[A-Za-z0-9_.\u4e00-\u9fa5]/;
  var IDENT_START = /[A-Za-z_\u4e00-\u9fa5]/;

  /** 组内顺序 / group order */
  var GROUP_ORDER = ['number', 'computed'];

  /** 函数键：模板中的 $1 为光标位置（或选中的文本）/ function keys, $1 = caret or selection */
  var FUNCTIONS = [
    { name: 'ROUND', label: 'ROUND(x, 2)', template: 'ROUND($1, 2)', caretBack: 4 },
    { name: 'ABS', label: 'ABS(x)', template: 'ABS($1)', caretBack: 1 },
    { name: 'CEIL', label: 'CEIL(x)', template: 'CEIL($1)', caretBack: 1 },
    { name: 'FLOOR', label: 'FLOOR(x)', template: 'FLOOR($1)', caretBack: 1 },
    { name: 'MIN', label: 'MIN(a, b)', template: 'MIN($1)', caretBack: 1 },
    { name: 'MAX', label: 'MAX(a, b)', template: 'MAX($1)', caretBack: 1 },
    { name: 'SUM', label: 'SUM(a, b)', template: 'SUM($1)', caretBack: 1 },
    { name: 'AVG', label: 'AVG(a, b)', template: 'AVG($1)', caretBack: 1 },
    { name: 'COUNT', label: 'COUNT(a, b)', template: 'COUNT($1)', caretBack: 1 }
  ];

  /** 数字键与运算符 / digit and operator keys */
  var KEYS = [
    { key: '7' }, { key: '8' }, { key: '9' }, { key: '/', text: '÷', op: true },
    { key: '4' }, { key: '5' }, { key: '6' }, { key: '*', text: '×', op: true },
    { key: '1' }, { key: '2' }, { key: '3' }, { key: '-', text: '−', op: true },
    { key: '0', wide: true }, { key: '.' }, { key: '+', text: '+', op: true },
    { key: '(' }, { key: ')' }, { key: '%' }, { action: 'backspace', text: '⌫' }
  ];

  var state = {
    open: false,
    fields: [],
    validate: null,
    onApply: null,
    initialExpr: '',
    lastValue: '',
    history: [],
    filter: '',
    lastFocused: null
  };

  function t(key) {
    return (typeof window.t === 'function') ? window.t(key) : key;
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** 分组：数字 vs 计算/汇总 / group a field type */
  function groupOf(type) {
    var value = String(type || '');
    if (value === 'formula' || value === 'duration' || value === 'relationSummary' || value === 'collectionColumn') {
      return 'computed';
    }
    return 'number';
  }

  function groupLabel(group) {
    return group === 'computed' ? t('formulaEditor.groupComputed') : t('formulaEditor.groupNumber');
  }

  // ===== DOM =====

  function buildDom() {
    var overlay = document.createElement('div');
    overlay.className = 'efe-overlay';
    overlay.id = MODAL_ID;
    overlay.hidden = true;

    var keysHtml = KEYS.map(function (item) {
      var text = item.text || item.key;
      var cls = 'efe-key';
      if (item.op) { cls += ' efe-key-op'; }
      if (item.wide) { cls += ' efe-key-wide'; }
      if (item.action === 'backspace') { cls += ' efe-key-util'; }
      var attrs = item.action
        ? ' data-action="' + esc(item.action) + '"'
        : ' data-key="' + esc(item.key) + '"';
      var title = item.action === 'backspace' ? t('formulaEditor.backspace') : '';
      return '<button type="button" class="' + cls + '"' + attrs
        + (title ? ' title="' + esc(title) + '" aria-label="' + esc(title) + '"' : '')
        + '>' + esc(text) + '</button>';
    }).join('');

    var fnsHtml = FUNCTIONS.map(function (fn) {
      return '<button type="button" class="efe-fn" data-fn="' + esc(fn.name) + '"'
        + ' title="' + esc(fn.label) + '">' + esc(fn.label) + '</button>';
    }).join('');

    overlay.innerHTML = ''
      + '<div class="efe-dialog" role="dialog" aria-modal="true" aria-labelledby="efe-title">'
      + '  <div class="efe-head">'
      + '    <div class="efe-title" id="efe-title">' + esc(t('formulaEditor.title')) + '</div>'
      + '    <button type="button" class="efe-close" data-action="close" aria-label="' + esc(t('formulaEditor.close')) + '">&times;</button>'
      + '  </div>'
      + '  <div class="efe-bar-wrap">'
      + '    <div class="efe-bar">'
      + '      <span class="efe-fx" aria-hidden="true">fx</span>'
      + '      <input type="text" class="efe-expr" spellcheck="false" autocomplete="off"'
      + '             aria-label="' + esc(t('formulaEditor.exprLabel')) + '"'
      + '             placeholder="f_amount * 0.13">'
      + '      <span class="efe-bar-state"></span>'
      + '    </div>'
      + '    <div class="efe-msg" role="status" aria-live="polite"></div>'
      + '  </div>'
      + '  <div class="efe-body">'
      + '    <section class="efe-fields">'
      + '      <div class="efe-sec-head">' + esc(t('formulaEditor.fieldsLabel')) + '</div>'
      + '      <input type="search" class="efe-search" autocomplete="off"'
      + '             placeholder="' + esc(t('formulaEditor.searchPlaceholder')) + '"'
      + '             aria-label="' + esc(t('formulaEditor.searchPlaceholder')) + '">'
      + '      <div class="efe-field-list"></div>'
      + '    </section>'
      + '    <section class="efe-calc">'
      + '      <div class="efe-sec-head">' + esc(t('formulaEditor.keypadLabel')) + '</div>'
      + '      <div class="efe-keys">' + keysHtml + '</div>'
      + '      <div class="efe-sec-head efe-sec-head-fn">' + esc(t('formulaEditor.functionsLabel')) + '</div>'
      + '      <div class="efe-fns">' + fnsHtml + '</div>'
      + '    </section>'
      + '  </div>'
      + '  <div class="efe-foot">'
      + '    <div class="efe-hint">' + esc(t('formulaEditor.hint')) + '</div>'
      + '    <div class="efe-actions">'
      + '      <button type="button" class="efe-btn" data-action="clear">' + esc(t('formulaEditor.clear')) + '</button>'
      + '      <button type="button" class="efe-btn" data-action="undo">' + esc(t('formulaEditor.undo')) + '</button>'
      + '      <button type="button" class="efe-btn" data-action="cancel">' + esc(t('formulaEditor.cancel')) + '</button>'
      + '      <button type="button" class="efe-btn efe-btn-primary" data-action="apply">' + esc(t('formulaEditor.apply')) + '</button>'
      + '    </div>'
      + '  </div>'
      + '</div>';

    document.body.appendChild(overlay);
    return overlay;
  }

  function overlayEl() {
    var el = document.getElementById(MODAL_ID);
    if (!el) {
      el = buildDom();
      bindEvents(el);
    }
    return el;
  }

  function exprEl() { return overlayEl().querySelector('.efe-expr'); }
  function listEl() { return overlayEl().querySelector('.efe-field-list'); }
  function msgEl() { return overlayEl().querySelector('.efe-msg'); }
  function stateEl() { return overlayEl().querySelector('.efe-bar-state'); }
  function applyEl() { return overlayEl().querySelector('[data-action="apply"]'); }

  // ===== 校验与状态 / validation and status =====

  function validate(expr) {
    if (typeof state.validate === 'function') {
      var res = state.validate(expr);
      if (res && typeof res === 'object') { return res; }
    }
    return { ok: true, message: '' };
  }

  function refreshStatus() {
    var input = exprEl();
    var value = String(input.value || '');
    var trimmed = value.trim();
    var $state = stateEl();
    var $msg = msgEl();
    var $apply = applyEl();

    $state.className = 'efe-bar-state';
    $msg.className = 'efe-msg';
    $msg.textContent = '';
    $apply.disabled = false;

    if (!trimmed) {
      $state.textContent = '';
      $msg.textContent = t('formulaEditor.emptyHint');
      return;
    }

    var res = validate(value);
    if (res && res.ok === false) {
      $state.textContent = t('formulaEditor.invalid');
      $state.classList.add('is-error');
      $msg.textContent = String(res.message || '');
      $msg.classList.add('is-error');
      $apply.disabled = true;
      return;
    }

    $state.textContent = t('formFieldComp.formulaValid');
    $state.classList.add('is-ok');
  }

  // ===== 历史记录 / undo history =====

  function pushHistory(previous) {
    state.history.push(previous);
    if (state.history.length > HISTORY_LIMIT) { state.history.shift(); }
  }

  function commit(value, caret) {
    var input = exprEl();
    if (input.value === value) { return; }
    pushHistory(input.value);
    input.value = value;
    state.lastValue = value;
    var pos = typeof caret === 'number' ? caret : value.length;
    try { input.setSelectionRange(pos, pos); } catch (e) { /* ignore */ }
    refreshStatus();
  }

  function undo() {
    var input = exprEl();
    if (!state.history.length) { return; }
    var previous = state.history.pop();
    input.value = previous;
    state.lastValue = previous;
    input.focus();
    try { input.setSelectionRange(previous.length, previous.length); } catch (e) { /* ignore */ }
    refreshStatus();
  }

  function backspace() {
    var input = exprEl();
    var value = input.value;
    var start = typeof input.selectionStart === 'number' ? input.selectionStart : value.length;
    var end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;

    if (start !== end) {
      commit(value.slice(0, start) + value.slice(end), start);
      return;
    }
    if (start === 0) { return; }

    var from = start - 1;
    // 字段名（含 a.b）整体删除；纯数字仍逐字符删除 / delete an identifier token, digits one by one
    if (IDENT_CHAR.test(value.charAt(from))) {
      var scan = from;
      while (scan > 0 && IDENT_CHAR.test(value.charAt(scan - 1))) { scan -= 1; }
      if (IDENT_START.test(value.slice(scan, start))) { from = scan; }
    }
    commit(value.slice(0, from) + value.slice(start), from);
  }

  // ===== 插入 / insertion =====

  function padBefore(before) {
    if (!before) { return ''; }
    return /[\s(+\-*/%^,]$/.test(before) ? '' : ' ';
  }

  function padAfter(after) {
    if (!after) { return ''; }
    return /^[\s)\-+*/%^,]/.test(after) ? '' : ' ';
  }

  /** 在光标处插入字段名 / insert a field name at the caret */
  function insertField(name) {
    var input = exprEl();
    var value = input.value;
    var start = typeof input.selectionStart === 'number' ? input.selectionStart : value.length;
    var end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;
    var before = value.slice(0, start);
    var after = value.slice(end);
    var token = padBefore(before) + name + padAfter(after);
    commit(before + token + after, start + token.length - padAfter(after).length);
    input.focus();
  }

  /** 插入二元运算符（两侧留空格）/ insert a binary operator with padding */
  function insertBinary(op) {
    var input = exprEl();
    var value = input.value;
    var start = typeof input.selectionStart === 'number' ? input.selectionStart : value.length;
    var end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;
    var before = value.slice(0, start);
    var after = value.slice(end);
    var lead = padBefore(before);
    // 表达式末尾也要留空格，避免下一次插入变成 "+f_x" / keep a trailing space at the end
    var trail = after ? padAfter(after) : ' ';
    var token = lead + op + trail;
    commit(before + token + after, start + token.length);
    input.focus();
  }

  /** 插入普通按键（数字、括号、小数点、百分号）/ insert a plain key */
  function insertPlain(text) {
    var input = exprEl();
    var value = input.value;
    var start = typeof input.selectionStart === 'number' ? input.selectionStart : value.length;
    var end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;
    commit(value.slice(0, start) + text + value.slice(end), start + text.length);
    input.focus();
  }

  /** 插入函数模板，有选中内容时作为第一个参数包裹 / wrap the selection when present */
  function insertFunction(name) {
    var fn = null;
    for (var i = 0; i < FUNCTIONS.length; i++) {
      if (FUNCTIONS[i].name === name) { fn = FUNCTIONS[i]; break; }
    }
    if (!fn) { return; }

    var input = exprEl();
    var value = input.value;
    var start = typeof input.selectionStart === 'number' ? input.selectionStart : value.length;
    var end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;
    var selected = value.slice(start, end);
    var snippet;
    var caretBack;

    if (selected) {
      snippet = fn.template.replace('$1', selected);
      caretBack = 0;
    } else {
      snippet = fn.template.replace('$1', '');
      caretBack = fn.caretBack;
    }

    commit(value.slice(0, start) + snippet + value.slice(end), start + snippet.length - caretBack);
    input.focus();
  }

  // ===== 字段列表 / field chips =====

  function renderFields() {
    var wrap = listEl();
    var query = String(state.filter || '').trim().toLowerCase();
    var groups = { number: [], computed: [] };

    (state.fields || []).forEach(function (field) {
      var name = String(field && field.name || '');
      if (!name) { return; }
      var label = String(field.label || name);
      if (query && label.toLowerCase().indexOf(query) === -1 && name.toLowerCase().indexOf(query) === -1) {
        return;
      }
      groups[groupOf(field.type)].push({ name: name, label: label, type: String(field.type || '') });
    });

    var html = '';
    var total = 0;
    GROUP_ORDER.forEach(function (group) {
      var items = groups[group];
      if (!items.length) { return; }
      total += items.length;
      html += '<div class="efe-group">';
      html += '<div class="efe-group-name">' + esc(groupLabel(group)) + '</div>';
      html += '<div class="efe-chips">';
      items.forEach(function (field) {
        html += '<button type="button" class="efe-chip" data-field="' + esc(field.name) + '"'
          + ' title="' + esc(field.name) + '"'
          + ' aria-label="' + esc(field.label + ' ' + field.name) + '">'
          + '<span class="efe-chip-label">' + esc(field.label) + '</span>'
          + (field.label !== field.name ? '<span class="efe-chip-name">' + esc(field.name) + '</span>' : '')
          + '</button>';
      });
      html += '</div></div>';
    });

    if (!total) {
      var emptyText = (state.fields && state.fields.length)
        ? t('formulaEditor.noMatch')
        : t('formFieldComp.formulaNoFields');
      html = '<div class="efe-empty">' + esc(emptyText) + '</div>';
    }

    wrap.innerHTML = html;
  }

  function firstVisibleField() {
    var chip = listEl().querySelector('.efe-chip');
    return chip ? String(chip.getAttribute('data-field') || '') : '';
  }

  // ===== 打开与关闭 / open and close =====

  function apply() {
    var input = exprEl();
    var value = String(input.value || '');
    var trimmed = value.trim();
    var res = validate(value);
    if (trimmed && res && res.ok === false) {
      var dialog = overlayEl().querySelector('.efe-dialog');
      dialog.classList.remove('is-shake');
      // 触发重绘后重新加动画类 / restart the shake animation
      void dialog.offsetWidth;
      dialog.classList.add('is-shake');
      input.focus();
      refreshStatus();
      return;
    }
    if (typeof state.onApply === 'function') { state.onApply(trimmed); }
    close();
  }

  function close() {
    if (!state.open) { return; }
    state.open = false;
    var overlay = overlayEl();
    overlay.hidden = true;
    document.body.classList.remove('efe-open');
    document.removeEventListener('keydown', onKeydown, true);
    var last = state.lastFocused;
    state.lastFocused = null;
    if (last && typeof last.focus === 'function' && document.contains(last)) {
      try { last.focus(); } catch (e) { /* ignore */ }
    }
  }

  function requestClose() {
    var input = exprEl();
    if (String(input.value || '').trim() !== String(state.initialExpr || '').trim()) {
      if (typeof window.confirm === 'function' && !window.confirm(t('formulaEditor.discardConfirm'))) {
        return;
      }
    }
    close();
  }

  // ===== 键盘 / keyboard =====

  function trapTab(event) {
    var overlay = overlayEl();
    var nodes = overlay.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])');
    var list = [];
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].getClientRects().length) { list.push(nodes[i]); }
    }
    if (!list.length) { return; }
    var first = list[0];
    var last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function onKeydown(event) {
    if (!state.open) { return; }

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      requestClose();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && String(event.key).toLowerCase() === 'z') {
      event.preventDefault();
      undo();
      return;
    }

    if (event.key === 'Tab') {
      trapTab(event);
      return;
    }

    if (event.key === 'Enter') {
      var active = document.activeElement;
      var overlay = overlayEl();
      if (active === exprEl()) {
        event.preventDefault();
        apply();
      } else if (active && active.classList && active.classList.contains('efe-search')) {
        event.preventDefault();
        var name = firstVisibleField();
        if (name) { insertField(name); }
      }
    }
  }

  // ===== 事件绑定 / event wiring =====

  function bindEvents(overlay) {
    overlay.addEventListener('click', function (event) {
      var target = event.target;
      if (target === overlay) { requestClose(); return; }

      var closeBtn = target.closest('[data-action]');
      if (closeBtn) {
        var action = closeBtn.getAttribute('data-action');
        if (action === 'close' || action === 'cancel') { requestClose(); return; }
        if (action === 'apply') { apply(); return; }
        if (action === 'undo') { undo(); return; }
        if (action === 'clear') { commit('', 0); exprEl().focus(); return; }
        if (action === 'backspace') { backspace(); return; }
      }

      var keyBtn = target.closest('[data-key]');
      if (keyBtn) {
        var key = String(keyBtn.getAttribute('data-key') || '');
        if (key === '+' || key === '-' || key === '*' || key === '/') {
          insertBinary(key);
        } else {
          insertPlain(key);
        }
        return;
      }

      var fnBtn = target.closest('[data-fn]');
      if (fnBtn) {
        insertFunction(String(fnBtn.getAttribute('data-fn') || ''));
        return;
      }

      var chip = target.closest('[data-field]');
      if (chip) {
        insertField(String(chip.getAttribute('data-field') || ''));
      }
    });

    overlay.querySelector('.efe-search').addEventListener('input', function () {
      state.filter = this.value || '';
      renderFields();
    });

    overlay.querySelector('.efe-expr').addEventListener('input', function () {
      pushHistory(state.lastValue);
      state.lastValue = this.value;
      refreshStatus();
    });
  }

  // ===== 对外接口 / public API =====

  function open(options) {
    options = options || {};
    if (state.open) { close(); }
    var overlay = overlayEl();

    state.fields = Array.isArray(options.fields) ? options.fields.slice() : [];
    state.validate = typeof options.validate === 'function' ? options.validate : null;
    state.onApply = typeof options.onApply === 'function' ? options.onApply : null;
    state.initialExpr = String(options.expression == null ? '' : options.expression);
    state.lastValue = state.initialExpr;
    state.history = [];
    state.filter = '';

    var input = exprEl();
    input.value = state.initialExpr;
    overlay.querySelector('.efe-search').value = '';
    renderFields();
    refreshStatus();

    overlay.hidden = false;
    state.open = true;
    document.body.classList.add('efe-open');

    state.lastFocused = document.activeElement;
    document.addEventListener('keydown', onKeydown, true);

    input.focus();
    try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) { /* ignore */ }
  }

  window.EfFormulaEditor = { open: open, close: close };
})(window, document);
