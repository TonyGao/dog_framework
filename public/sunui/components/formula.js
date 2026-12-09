/**
 * 计算公式组件 / Formula control runtime.
 *
 * 设计器画布、预览、运行期页面共用：读取控件上的公式表达式，用其它字段的当前值计算，
 * 结果写回只读输入框。不执行字符串代码（无 eval / Function），只解析四则运算与少量函数。
 * Shared by the designer canvas, preview and runtime pages: reads the expression stored on the
 * control, evaluates it from the current field values and writes the result into the read-only
 * input. No string code is executed (no eval / Function), only arithmetic and a few functions.
 *
 * 表达式语法 / expression syntax:
 *   字段名直接参与运算：`f_amount * 0.13`，支持 + - * / % ^（或 **）与括号、一元正负。
 *   函数：ROUND(x[, n]) ABS(x) CEIL(x) FLOOR(x) MIN(...) MAX(...) SUM(...) AVG(...)
 *   Bare field names, + - * / % ^ (or **), parentheses and unary signs.
 *   Functions: ROUND(x[, n]) ABS(x) CEIL(x) FLOOR(x) MIN(...) MAX(...) SUM(...) AVG(...)
 *
 * 表达式来源 / where the expression lives:
 *   - 自定义布局 / 设计器：`.ef-form-widget[data-field-type="formula"]` 上的
 *     `data-formula-expr`（行式布局也可能在 `.ef-form-label` 上）。
 *   - Entity forms: `input[data-formula="1"]` 的 `data-expr`（服务端 FormFieldRenderer 输出）。
 */
(function (window, document) {
  'use strict';

  var MAX_PASSES = 8;
  var DEFAULT_SCALE = 2;

  /** 解析错误（带错误码，供面板翻译）/ parse error with a code for the designer panel */
  function parseError(code, token) {
    var err = new Error(code);
    err.code = code;
    err.token = token == null ? '' : String(token);
    throw err;
  }

  // ===== 安全解析：词法 / lexer =====
  function tokenize(src) {
    var s = String(src == null ? '' : src);
    var tokens = [];
    var i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      if (/\s/.test(ch)) { i += 1; continue; }
      // 幂：** 与 ^ 等价 / power: ** and ^ are equivalent
      if (ch === '*' && s.charAt(i + 1) === '*') {
        tokens.push({ t: 'op', v: '^' });
        i += 2;
        continue;
      }
      if ('+-*/%^(),'.indexOf(ch) !== -1) {
        tokens.push({ t: 'op', v: ch });
        i += 1;
        continue;
      }
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(s.charAt(i + 1)))) {
        var num = /^[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?/.exec(s.slice(i));
        if (!num) { parseError('char', ch); }
        tokens.push({ t: 'num', v: parseFloat(num[0]) });
        i += num[0].length;
        continue;
      }
      if (/[A-Za-z_\u4e00-\u9fa5]/.test(ch)) {
        // 允许 a.b（明细表列）/ allow a.b references to a collection column
        var id = /^[A-Za-z_\u4e00-\u9fa5][A-Za-z0-9_\u4e00-\u9fa5]*(?:\.[A-Za-z_\u4e00-\u9fa5][A-Za-z0-9_\u4e00-\u9fa5]*)*/.exec(s.slice(i));
        tokens.push({ t: 'id', v: id[0] });
        i += id[0].length;
        continue;
      }
      parseError('char', ch);
    }
    tokens.push({ t: 'eof', v: '' });
    return tokens;
  }

  // ===== 安全解析：语法 / parser =====
  function parse(src) {
    // 兼容表格软件习惯：允许以 = 开头 / spreadsheet habit: ignore a leading "="
    var source = String(src == null ? '' : src).trim();
    if (source.charAt(0) === '=') { source = source.slice(1); }
    var tokens = tokenize(source);
    var pos = 0;
    var fields = [];

    function peek() { return tokens[pos]; }
    function isOp(v) { var tk = tokens[pos]; return !!tk && tk.t === 'op' && tk.v === v; }
    function eatOp(v) { if (isOp(v)) { pos += 1; return true; } return false; }
    function expectOp(v) { if (!eatOp(v)) { parseError('paren', v); } }

    function parseExpr() { return parseAdd(); }

    function parseAdd() {
      var node = parseMul();
      while (peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        var op = tokens[pos++].v;
        node = { k: 'bin', op: op, a: node, b: parseMul() };
      }
      return node;
    }

    function parseMul() {
      var node = parseUnary();
      while (peek().t === 'op' && (peek().v === '*' || peek().v === '/' || peek().v === '%')) {
        var op = tokens[pos++].v;
        node = { k: 'bin', op: op, a: node, b: parseUnary() };
      }
      return node;
    }

    function parseUnary() {
      if (isOp('+') || isOp('-')) {
        var sign = tokens[pos++].v;
        return { k: 'neg', sign: sign, a: parseUnary() };
      }
      return parsePower();
    }

    function parsePower() {
      var base = parsePrimary();
      if (isOp('^')) {
        pos += 1;
        return { k: 'bin', op: '^', a: base, b: parseUnary() };
      }
      return base;
    }

    function parsePrimary() {
      var tk = peek();
      if (tk.t === 'num') { pos += 1; return { k: 'num', v: tk.v }; }
      if (tk.t === 'id') {
        pos += 1;
        var name = tk.v;
        if (isOp('(')) {
          pos += 1;
          var args = [];
          if (!isOp(')')) {
            args.push(parseExpr());
            while (eatOp(',')) { args.push(parseExpr()); }
          }
          expectOp(')');
          var fnName = name.toLowerCase();
          if (!FUNCS[fnName]) { parseError('function', name); }
          return { k: 'call', name: fnName, args: args };
        }
        if (fields.indexOf(name) === -1) { fields.push(name); }
        return { k: 'var', name: name };
      }
      if (eatOp('(')) {
        var inner = parseExpr();
        expectOp(')');
        return inner;
      }
      if (tk.t === 'eof') { parseError('incomplete'); }
      parseError('token', tk.v);
    }

    var ast = parseExpr();
    if (peek().t !== 'eof') { parseError('token', peek().v); }
    return { ast: ast, fields: fields };
  }

  // ===== 函数 / functions =====
  /** 数值化：数组（明细列）不能直接参与四则运算 / arrays can only be aggregated */
  function toNumber(v) {
    return typeof v === 'number' ? v : NaN;
  }

  /** 展开参数里的数组，只保留数字 / flatten nested arrays, keep finite numbers */
  function collectNumbers(args) {
    var nums = [];
    (function push(list) {
      for (var i = 0; i < list.length; i++) {
        var v = list[i];
        if (Array.isArray(v)) { push(v); }
        else if (typeof v === 'number' && isFinite(v)) { nums.push(v); }
      }
    })(args);
    return nums;
  }

  function reduceNumbers(args, reducer) {
    var nums = collectNumbers(args);
    if (!nums.length) { return NaN; }
    var out = nums[0];
    for (var i = 1; i < nums.length; i++) { out = reducer(out, nums[i]); }
    return out;
  }

  var FUNCS = {
    round: function (x, n) {
      x = toNumber(x);
      if (!isFinite(x)) { return NaN; }
      var digits = (n === undefined || !isFinite(toNumber(n))) ? 0 : Math.max(0, Math.min(10, Math.floor(toNumber(n))));
      var f = Math.pow(10, digits);
      return Math.round(x * f) / f;
    },
    abs: function (x) { return Math.abs(toNumber(x)); },
    ceil: function (x) { return Math.ceil(toNumber(x)); },
    floor: function (x) { return Math.floor(toNumber(x)); },
    min: function () { return reduceNumbers(arguments, Math.min); },
    max: function () { return reduceNumbers(arguments, Math.max); },
    sum: function () {
      var nums = collectNumbers(arguments);
      if (!nums.length) { return NaN; }
      var total = 0;
      for (var i = 0; i < nums.length; i++) { total += nums[i]; }
      return total;
    },
    avg: function () {
      var nums = collectNumbers(arguments);
      if (!nums.length) { return NaN; }
      var total = 0;
      for (var i = 0; i < nums.length; i++) { total += nums[i]; }
      return total / nums.length;
    },
    count: function () { return collectNumbers(arguments).length; }
  };

  // ===== 求值 / evaluate =====
  function evalNode(node, get) {
    switch (node.k) {
      case 'num':
        return node.v;
      case 'neg':
        var signed = toNumber(evalNode(node.a, get));
        return node.sign === '-' ? -signed : signed;
      case 'var':
        return get(node.name);
      case 'call':
        var fn = FUNCS[node.name];
        if (!fn) { throw new Error(node.name); }
        var args = [];
        for (var i = 0; i < node.args.length; i++) { args.push(evalNode(node.args[i], get)); }
        return fn.apply(null, args);
      case 'bin':
        var a = toNumber(evalNode(node.a, get));
        var b = toNumber(evalNode(node.b, get));
        switch (node.op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': return a / b;
          case '%': return a % b;
          case '^': return Math.pow(a, b);
          default: return NaN;
        }
      default:
        return NaN;
    }
  }

  // ===== 字段取值 / field value readers =====
  function numericOf(raw) {
    if (raw == null) { return NaN; }
    var s = String(raw).trim();
    if (s === '') { return NaN; }
    // 千分位与百分号 / thousands separators and a trailing percent sign
    s = s.replace(/[,\s]/g, '');
    if (s.charAt(s.length - 1) === '%') { s = s.slice(0, -1); }
    var n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }

  function widgetByName(name) {
    var list = document.querySelectorAll('.ef-form-widget[data-field-name]');
    for (var i = 0; i < list.length; i++) {
      if (list[i].getAttribute('data-field-name') === name) { return list[i]; }
    }
    return null;
  }

  function widgetRawValue(widget) {
    if (!widget) { return ''; }
    // 开关 / switch
    var sw = widget.querySelector('[role="switch"], .ef-switch');
    if (sw) { return sw.getAttribute('aria-checked') === 'true' ? '1' : '0'; }
    // 复选 / checkbox
    var cb = widget.querySelector('input[type="checkbox"]');
    if (cb) { return cb.checked ? (cb.value || '1') : ''; }
    var sel = widget.querySelector('select');
    if (sel) { return sel.value == null ? '' : String(sel.value); }
    var input = widget.querySelector('input:not([type="hidden"]), textarea');
    if (input) { return input.value == null ? '' : String(input.value); }
    var hidden = widget.querySelector('input[type="hidden"]');
    if (hidden) { return hidden.value == null ? '' : String(hidden.value); }
    return '';
  }

  function symfonyRawValue(name) {
    var nodes = document.querySelectorAll('[name$="[' + name + ']"], [name$="[' + name + '][]"]');
    if (!nodes.length) { return ''; }
    var first = nodes[0];
    if (first.type === 'radio') {
      var checked = document.querySelector('[name$="[' + name + ']"]:checked');
      return checked ? checked.value : '';
    }
    if (first.type === 'checkbox') {
      var vals = [];
      for (var i = 0; i < nodes.length; i++) { if (nodes[i].checked) { vals.push(nodes[i].value); } }
      return vals.length ? vals[0] : '';
    }
    return first.value == null ? '' : String(first.value);
  }

  /** 明细表行 / collection rows of a collection widget */
  function collectionRows(widget) {
    if (!widget) { return []; }
    var rows = widget.querySelectorAll('.ef-collection-items > .ef-collection-item');
    if (!rows.length) { rows = widget.querySelectorAll('.ef-collection-item'); }
    return rows;
  }

  /**
   * 明细表某列的数字值 / numeric values of one collection column.
   * 行内输入框按 name 结尾 [column] 匹配（Symfony 集合字段），其次 data-column。
   */
  function collectionColumnValues(collectionName, column) {
    var widget = widgetByName(collectionName);
    if (!widget || !column) { return []; }
    var suffix = '[' + column + ']';
    var rows = collectionRows(widget);
    var values = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var fields = row.querySelectorAll('input, select, textarea');
      var el = null;
      for (var j = 0; j < fields.length; j++) {
        var name = String(fields[j].name || fields[j].getAttribute('name') || '');
        if (name && name.slice(-suffix.length) === suffix) { el = fields[j]; break; }
      }
      if (!el) { el = row.querySelector('[data-column="' + column + '"]'); }
      if (!el) { continue; }
      var raw = el.type === 'checkbox'
        ? (el.checked ? (el.value || '1') : '')
        : (el.value == null ? '' : String(el.value));
      var num = numericOf(raw);
      if (isFinite(num)) { values.push(num); }
    }
    return values;
  }

  /** 按字段名读取原始字符串值（设计器控件优先，其次 Symfony 表单 name）/ raw value by field name */
  function rawValue(name) {
    var widget = widgetByName(name);
    if (widget) { return widgetRawValue(widget); }
    return symfonyRawValue(name);
  }

  /** 读取字段数值；空/非数字返回 NaN / numeric value; NaN when empty or not numeric */
  function numericValue(name) {
    return numericOf(rawValue(name));
  }

  // ===== 公式目标 / formula targets =====
  function widgetExpr(widget) {
    var expr = widget.getAttribute('data-formula-expr');
    if (expr === null || expr === '') {
      var row = widget.closest('.editor-field-row');
      if (row) {
        var label = row.querySelector('.ef-form-label[data-formula-expr]');
        if (label) { expr = label.getAttribute('data-formula-expr'); }
      }
    }
    return expr == null ? '' : String(expr);
  }

  function collectTargets(root) {
    var scope = root || document;
    var targets = [];
    var seen = [];

    function add(target) {
      if (!target.input) { return; }
      // 没有表达式的控件跳过；同一输入框只登记一次 / skip empty expressions; register each input once
      if (String(target.expr || '').trim() === '') { return; }
      if (seen.indexOf(target.input) !== -1) { return; }
      seen.push(target.input);
      targets.push(target);
    }

    // 设计器 / 自定义布局 / 运行期控件 / designer, custom layout and runtime widget
    var widgets = scope.querySelectorAll('.ef-form-widget[data-field-type="formula"]');
    for (var i = 0; i < widgets.length; i++) {
      var w = widgets[i];
      var input = w.querySelector('input:not([type="hidden"])');
      if (!input) { continue; }
      var fieldName = w.getAttribute('data-field-name') || '';
      // 自定义布局没有 Symfony 表单域：给只读结果一个 name，随外层表单一起提交
      // Custom layouts have no Symfony field: give the read-only result a name so it posts.
      if (fieldName && !input.name) { input.name = fieldName; }
      add({
        widget: w,
        input: input,
        name: fieldName,
        expr: widgetExpr(w)
      });
    }

    // Entity forms / 服务端渲染的表单域 / server-rendered form field
    var inputs = scope.querySelectorAll('input[data-formula="1"]');
    for (var j = 0; j < inputs.length; j++) {
      var el = inputs[j];
      var host = el.closest('.ef-form-widget');
      add({
        widget: host,
        input: el,
        name: (host && host.getAttribute('data-field-name')) || '',
        expr: el.getAttribute('data-expr') || ''
      });
    }

    return targets;
  }

  function targetScale(target) {
    var raw = (target.input.getAttribute('data-scale') ||
      (target.widget && target.widget.getAttribute('data-scale')) || '');
    var n = parseInt(raw, 10);
    return isFinite(n) && n >= 0 ? Math.min(10, n) : DEFAULT_SCALE;
  }

  function targetLimit(target, attr, domAttr) {
    var raw = (target.widget && target.widget.getAttribute('data-' + attr));
    if (raw === null || raw === undefined || raw === '') { raw = target.input.getAttribute(domAttr); }
    var n = parseFloat(raw);
    return isFinite(n) ? n : NaN;
  }

  function formatNumber(value, scale) {
    if (!isFinite(value)) { return ''; }
    var text = Number(value).toFixed(scale);
    // 避免 -0.00 / avoid negative zero
    if (Number(text) === 0) { text = (0).toFixed(scale); }
    return text;
  }

  /** 计算一个目标的表达式 / evaluate one target; returns {text, ok, error} */
  function computeTarget(target) {
    var parsed;
    try {
      parsed = parse(target.expr);
    } catch (e) {
      return { text: '', ok: false, error: 'syntax' };
    }
    if (target.name && parsed.fields.indexOf(target.name) !== -1) {
      // 自引用会震荡 / self reference would oscillate
      return { text: '', ok: false, error: 'self' };
    }

    var splitRef = function (name) {
      var at = String(name).indexOf('.');
      return at === -1 ? null : { collection: name.slice(0, at), column: name.slice(at + 1) };
    };
    var hasAny = false;
    for (var i = 0; i < parsed.fields.length; i++) {
      var ref = splitRef(parsed.fields[i]);
      var present = ref
        ? collectionColumnValues(ref.collection, ref.column).length > 0
        : String(rawValue(parsed.fields[i])).trim() !== '';
      if (present) { hasAny = true; break; }
    }
    // 引用的字段都还是空的：保持空值，不显示 0 / keep empty while the sources are empty
    if (parsed.fields.length && !hasAny) {
      return { text: '', ok: true, empty: true };
    }

    // 有值之后，个别空字段按 0 参与运算（与表格软件的合计习惯一致）
    // Once something is filled, empty fields count as 0 (spreadsheet-like totals).
    // 明细列（a.b）返回数字数组，只能交给 SUM/AVG/MIN/MAX/COUNT。
    var valueOf = function (name) {
      var ref = splitRef(name);
      if (ref) { return collectionColumnValues(ref.collection, ref.column); }
      var n = numericValue(name);
      return isFinite(n) ? n : 0;
    };

    var value;
    try {
      value = evalNode(parsed.ast, valueOf);
    } catch (e) {
      return { text: '', ok: false, error: e.message || 'eval' };
    }
    if (!isFinite(value)) {
      return { text: '', ok: true, empty: true };
    }

    var min = targetLimit(target, 'min', 'min');
    var max = targetLimit(target, 'max', 'max');
    if (isFinite(min) && value < min) { value = min; }
    if (isFinite(max) && value > max) { value = max; }

    return { text: formatNumber(value, targetScale(target)), ok: true, value: value };
  }

  /**
   * 重新计算 root 下的所有公式 / recompute every formula under root.
   * 多跑几轮，让「公式引用公式」也能收敛（最多 MAX_PASSES 轮，避免循环引用死循环）。
   * Several passes let formula→formula chains settle; cycles are bounded by MAX_PASSES.
   */
  function recalc(root) {
    var targets = collectTargets(root);
    if (!targets.length) { return; }

    for (var pass = 0; pass < MAX_PASSES; pass++) {
      var changed = false;
      for (var i = 0; i < targets.length; i++) {
        var target = targets[i];
        target.input.readOnly = true;
        var result = computeTarget(target);
        var text = result.text;
        if (target.input.value !== text) {
          target.input.value = text;
          changed = true;
        }
        if (text !== '' || result.ok) {
          target.input.setAttribute('data-formula-value', text);
        }
      }
      if (!changed) { break; }
    }

    // 金额大写跟随最终结果 / keep the uppercase companion in sync with the final value
    for (var k = 0; k < targets.length; k++) {
      syncUppercase(targets[k]);
      syncText(targets[k]);
    }
  }

  /** 校验表达式 / validate an expression (used by the designer panel) */
  function check(expr) {
    var text = String(expr == null ? '' : expr).trim();
    if (text === '') { return { ok: true, empty: true, fields: [] }; }
    try {
      var parsed = parse(text);
      return { ok: true, fields: parsed.fields };
    } catch (e) {
      return {
        ok: false,
        fields: [],
        code: (e && e.code) || 'syntax',
        token: (e && e.token) || '',
        error: String((e && e.message) || e)
      };
    }
  }

  // ===== 金额大写 / RMB uppercase =====
  var UPPER_DIGITS = '零壹贰叁肆伍陆柒捌玖';
  var UPPER_UNITS = ['', '拾', '佰', '仟'];
  var UPPER_SECTIONS = ['', '万', '亿', '兆'];

  /** 4 位一节转大写 / one 4-digit section -> uppercase */
  function sectionUpper(value) {
    var text = '';
    var pendingZero = false;
    for (var i = 3; i >= 0; i--) {
      var digit = Math.floor(value / Math.pow(10, i)) % 10;
      if (digit === 0) {
        if (text !== '') { pendingZero = true; }
        continue;
      }
      if (pendingZero) { text += UPPER_DIGITS.charAt(0); pendingZero = false; }
      text += UPPER_DIGITS.charAt(digit) + UPPER_UNITS[i];
    }
    return text;
  }

  /** 整数转大写 / integer part -> uppercase */
  function integerUpper(value) {
    var text = '';
    var pendingZero = false;
    var index = 0;
    while (value > 0 && index < UPPER_SECTIONS.length) {
      var section = value % 10000;
      if (section === 0) {
        if (text !== '') { pendingZero = true; }
      } else {
        if (pendingZero || (text !== '' && section < 1000)) { text = UPPER_DIGITS.charAt(0) + text; }
        text = sectionUpper(section) + UPPER_SECTIONS[index] + text;
        pendingZero = false;
      }
      value = Math.floor(value / 10000);
      index += 1;
    }
    return text;
  }

  /** 金额转人民币大写（四舍五入到分）/ amount -> RMB uppercase, rounded to fen */
  function rmbUpper(value) {
    var num = Number(value);
    if (!isFinite(num)) { return ''; }
    var negative = num < 0;
    var cents = Math.round(Math.abs(num) * 100);
    if (cents === 0) { return '零元整'; }

    var yuan = Math.floor(cents / 100);
    var jiao = Math.floor((cents % 100) / 10);
    var fen = cents % 10;

    var text = (yuan > 0 ? integerUpper(yuan) : '零') + '元';
    if (jiao === 0 && fen === 0) {
      text += '整';
    } else {
      if (jiao > 0) { text += UPPER_DIGITS.charAt(jiao) + '角'; }
      if (fen > 0) {
        if (jiao === 0) { text += UPPER_DIGITS.charAt(0); }
        text += UPPER_DIGITS.charAt(fen) + '分';
      }
    }
    return (negative ? '负' : '') + text;
  }

  // ===== 大写展示 / uppercase companion =====
  function uppercaseEnabled(target) {
    if (target.input.getAttribute('data-uppercase') === '1') { return true; }
    var widget = target.widget;
    if (!widget) { return false; }
    if (widget.getAttribute('data-show-uppercase') === 'true') { return true; }
    var row = widget.closest('.editor-field-row');
    if (row) {
      var label = row.querySelector('.ef-form-label[data-show-uppercase]');
      if (label && label.getAttribute('data-show-uppercase') === 'true') { return true; }
    }
    return false;
  }

  function findUppercase(parent) {
    if (!parent || !parent.children) { return null; }
    for (var i = 0; i < parent.children.length; i++) {
      var child = parent.children[i];
      if (child.classList && child.classList.contains('ef-formula-uppercase')) { return child; }
    }
    return null;
  }

  function uppercaseHolder(target, create) {
    var input = target.input;
    var host = input.closest('.ef-input-wrapper') || input;
    var parent = host.parentNode;
    if (!parent) { return null; }

    // 编辑器里 .ef-form-widget 是 display:contents，大写行要落到它的父容器（表格单元格）里
    // In the editor .ef-form-widget is display:contents: put the line in its parent (the cell).
    var container = parent;
    var anchor = host;
    if (parent.classList && parent.classList.contains('ef-form-widget')
      && typeof getComputedStyle === 'function' && getComputedStyle(parent).display === 'contents') {
      container = parent.parentNode || parent;
      anchor = parent;
    }

    var existing = findUppercase(parent) || (container !== parent ? findUppercase(container) : null);
    if (existing) { return existing; }
    if (!create) { return null; }

    var el = document.createElement('span');
    el.className = 'ef-formula-uppercase';
    el.style.cssText = 'display:block;margin-top:2px;font-size:12px;line-height:1.4;color:#64748b;'
      + 'white-space:normal;word-break:break-word;text-align:left;';
    if (anchor.nextSibling) { container.insertBefore(el, anchor.nextSibling); } else { container.appendChild(el); }
    // 表格单元格是 flex 行，换行让大写显示在控件下方 / table cells are flex rows: wrap below
    if (container.classList && container.classList.contains('cell-content')) {
      container.style.flexWrap = 'wrap';
      el.style.flex = '0 0 100%';
      el.style.width = '100%';
    }
    return el;
  }

  /** 按需显示/更新金额大写 / show or update the uppercase companion */
  function syncUppercase(target) {
    var holder = uppercaseHolder(target, false);
    var on = uppercaseEnabled(target);
    var text = String(target.input.value == null ? '' : target.input.value).trim();
    if (!on || text === '') {
      if (holder) { holder.parentNode.removeChild(holder); }
      return;
    }
    var upper = rmbUpper(text);
    if (upper === '') {
      if (holder) { holder.parentNode.removeChild(holder); }
      return;
    }
    holder = holder || uppercaseHolder(target, true);
    if (holder) { holder.textContent = upper; }
  }

  // ===== 只读文本展示 / read-only text display =====
  /**
   * 预览里控件不可编辑，公式结果直接以文本呈现（不画输入框）。
   * 由容器上的 data-formula-display="text" 开启；运行期表单保持输入框。
   *
   * In previews the control is not editable, so the formula result is shown as plain text;
   * enabled by data-formula-display="text" on the widget. Runtime forms keep the input.
   */
  function displayAsText(target) {
    if (!target.widget) { return false; }
    // 设计器画布保持控件外观 / the designer canvas keeps the control look
    var canvas = target.input.closest('#canvas');
    if (canvas && document.querySelector('.component-panel')) { return false; }
    return true;
  }

  function findTextHolder(parent) {
    if (!parent || !parent.children) { return null; }
    for (var i = 0; i < parent.children.length; i++) {
      var child = parent.children[i];
      if (child.classList && child.classList.contains('ef-formula-text')) { return child; }
    }
    return null;
  }

  function syncText(target) {
    var input = target.input;
    var host = input.closest('.ef-input-wrapper') || input;
    var parent = host.parentNode;
    if (!parent) { return; }
    var holder = findTextHolder(parent);
    if (!displayAsText(target)) {
      if (holder && holder.parentNode) { holder.parentNode.removeChild(holder); }
      host.classList.remove('ef-formula-as-text');
      return;
    }
    host.classList.add('ef-formula-as-text');
    if (!holder) {
      holder = document.createElement('span');
      holder.className = 'ef-formula-text';
      if (host.nextSibling) { parent.insertBefore(holder, host.nextSibling); } else { parent.appendChild(holder); }
    }
    holder.textContent = String(input.value == null ? '' : input.value);
  }

  // ===== 事件与初始化 / events & boot =====
  var timer = null;
  function schedule() {
    if (timer) { clearTimeout(timer); }
    timer = setTimeout(function () {
      timer = null;
      recalc(document);
    }, 40);
  }

  function onFieldEvent(e) {
    var el = e.target;
    if (!el) { return; }
    var tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { schedule(); }
  }

  function boot() {
    recalc(document);
    document.addEventListener('input', onFieldEvent, true);
    document.addEventListener('change', onFieldEvent, true);
    // 提交前立刻算一遍，避免防抖未触发时提交了旧值 / flush before submit
    document.addEventListener('submit', function () { recalc(document); }, true);
    document.addEventListener('ef:formula-recalc', function () { recalc(document); });
  }

  window.efFormulaCheck = check;
  window.efRecalcFormulas = recalc;
  window.efFormulaValue = function (name) { return numericValue(name); };
  window.efFormulaRmbUpper = rmbUpper;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  // 组织/用户等控件是异步 hydrate 的，页面 load 后再补算一次 / controls hydrate asynchronously
  window.addEventListener('load', function () { recalc(document); });
})(window, document);
