/**
 * 只读控件文本化 / read-only controls as plain text.
 *
 * 只读控件不需要画输入框：把当前值以纯文本展示。控件本身保留在 DOM 中
 * （只读输入框仍随表单提交，值不会被丢掉）。
 *
 * 适用范围 / scope:
 *   - 设计里勾选「只读」的控件（`data-readonly="true"` / `.ef-widget-readonly`）；
 *   - 只读计算控件：计算公式（由 formula.js 处理）、关联汇总、计算时长；
 *   - 服务端渲染为只读的普通输入（`input[readonly]` / `disabled`）。
 * 设计器画布与属性面板不处理，保持控件外观。
 *
 * Read-only controls show their value as plain text; the control stays in the DOM so
 * readonly values still submit. The designer canvas and panels keep the control look.
 */
(function (window, document) {
  'use strict';

  var TEXT_CLASS = 'ef-readonly-text';
  var HOST_CLASS = 'ef-readonly-as-text';
  var COMPUTED = { formula: 1, relationSummary: 1 };
  var SCHEDULE_DELAY = 60;

  /** 多值分隔符 / multi-value separator */
  function separator() {
    var locale = String(window.__LOCALE__ || document.documentElement.lang || 'zh_CN');
    return /^zh/i.test(locale) ? '、' : ', ';
  }

  function tr(key, fallback) {
    if (typeof window.t === 'function') {
      var v = window.t(key);
      if (v && v !== key) { return v; }
    }
    return fallback;
  }

  function textOf(el) {
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function joinTexts(nodes) {
    var out = [];
    Array.prototype.forEach.call(nodes || [], function (node) {
      var text = textOf(node);
      if (text !== '' && out.indexOf(text) === -1) { out.push(text); }
    });
    return out.join(separator());
  }

  /** 设计器画布/属性面板不做文本化 / never in the designer canvas or property panels */
  function inDesigner(el) {
    if (el.closest('.component-panel, .property-panel, #property-panel')) { return true; }
    return !!(el.closest('#canvas') && document.querySelector('.component-panel'));
  }

  function selectionStyle(w) {
    return !!w.querySelector('.ef-select-view, .ef-user-view, .ef-department-view, .ef-org-selector, '
      + '.ef-tags-input, [role="switch"], .ef-switch, .ef-color-field, '
      + '.ef-radio-group, .ef-checkbox-group');
  }

  /** 是否只读 / is the widget read-only */
  function isReadonly(w) {
    var type = w.getAttribute('data-field-type') || '';
    if (COMPUTED[type]) { return true; }
    if (w.getAttribute('data-readonly') === 'true' || w.classList.contains('ef-widget-readonly')) { return true; }
    if (w.querySelector('.ef-select-view-disabled')) { return true; }

    if (type === 'duration') {
      if (w.getAttribute('data-duration-editable') === 'true') { return false; }
      var durationInput = w.querySelector('input[data-duration]');
      if (durationInput) { return hasReadonlyState(durationInput); }
    }

    // 选择类控件的搜索框常为只读/禁用，不能据此判定 / a search box is often readonly: not a signal
    if (selectionStyle(w)) { return false; }

    var input = w.querySelector('input:not([type="hidden"]), textarea');
    return !!(input && hasReadonlyState(input));
  }

  function hasReadonlyState(input) {
    return !!(input && (input.hasAttribute('readonly') || input.disabled));
  }

  /** 控件当前值的纯文本 / the control's current value as plain text */
  function valueOf(w) {
    var chips = w.querySelectorAll('.ef-select-chip-text');
    if (chips.length) { return joinTexts(chips); }

    var valueEl = w.querySelector('.ef-select-view-value');
    if (valueEl && !valueEl.classList.contains('ef-select-view-value-hidden')) {
      var selected = textOf(valueEl);
      if (selected !== '') { return selected; }
    }

    var scopeTags = w.querySelectorAll('.scope-tag');
    if (scopeTags.length) { return joinTexts(scopeTags); }

    var picked = w.querySelectorAll('.ef-user-selection a.ef-link, .ef-department-selection a.ef-link');
    if (picked.length) { return joinTexts(picked); }

    var tags = w.querySelectorAll('.ef-tag-text');
    if (tags.length) { return joinTexts(tags); }

    var checked = w.querySelectorAll('input[type="radio"]:checked, input[type="checkbox"]:checked');
    if (checked.length) {
      var labels = Array.prototype.map.call(checked, function (input) {
        return input.closest('label') || input;
      });
      return joinTexts(labels);
    }

    var toggle = w.querySelector('[role="switch"], .ef-switch');
    if (toggle) {
      return toggle.getAttribute('aria-checked') === 'true'
        ? tr('common.yes', 'Yes')
        : tr('common.no', 'No');
    }

    var input = w.querySelector('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]):not([type="color"]), textarea');
    if (input) {
      var text = String(input.value == null ? '' : input.value).trim();
      if (text !== '') {
        var prefix = w.querySelector('.ef-input-prefix');
        var suffix = w.querySelector('.ef-input-suffix');
        if (prefix) { text = textOf(prefix) + text; }
        if (suffix) { text = text + textOf(suffix); }
      }
      return text;
    }

    // 兜底：控件可见文本 / fallback: the control's visible text
    return textOf(w);
  }

  function teardown(w) {
    w.classList.remove(HOST_CLASS);
    var stale = null;
    Array.prototype.forEach.call(w.children, function (child) {
      if (child.classList && child.classList.contains(TEXT_CLASS)) { stale = child; }
    });
    if (stale && stale.parentNode) { stale.parentNode.removeChild(stale); }
  }

  function apply(w) {
    // 公式由 formula.js 负责，避免出现两个文本节点 / formulas are handled by formula.js
    if (w.getAttribute('data-field-type') === 'formula' || inDesigner(w)) { return; }
    if (!isReadonly(w)) { teardown(w); return; }

    var holder = null;
    Array.prototype.forEach.call(w.children, function (child) {
      if (child.classList && child.classList.contains(TEXT_CLASS)) { holder = child; }
    });
    if (!holder) {
      holder = document.createElement('span');
      holder.className = TEXT_CLASS;
      w.appendChild(holder);
    }
    w.classList.add(HOST_CLASS);

    var text = valueOf(w);
    if (holder.textContent !== text) { holder.textContent = text; }
  }

  function sync(root) {
    var scope = root && root.querySelectorAll ? root : document;
    if (scope.matches && scope.matches('.ef-form-widget[data-field-type]')) { apply(scope); }
    Array.prototype.forEach.call(scope.querySelectorAll('.ef-form-widget[data-field-type]'), apply);
  }

  var timer = null;
  function schedule(root) {
    if (timer) { clearTimeout(timer); }
    timer = setTimeout(function () {
      timer = null;
      sync(root || document);
    }, SCHEDULE_DELAY);
  }

  // 只读计算控件（关联汇总/计算时长）是脚本异步写值的，事件不一定会触发，轻量轮询兜底。
  // Computed read-only values are written asynchronously; a light poll keeps the text fresh.
  window.setInterval(function () {
    if (document.hidden) { return; }
    if (!document.querySelector('.ef-readonly-as-text, .ef-widget-readonly, [data-field-type="duration"], [data-field-type="relationSummary"]')) { return; }
    sync(document);
  }, 600);

  function boot() {
    sync(document);
    document.addEventListener('input', function () { schedule(document); }, true);
    document.addEventListener('change', function () { schedule(document); }, true);
    document.addEventListener('ef:formula-recalc', function () { schedule(document); });
    // 异步 hydrate 的控件（用户/部门等）加入后同步 / sync controls hydrated later
    if (window.MutationObserver && document.body) {
      new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var nodes = mutations[i].addedNodes;
          for (var j = 0; j < nodes.length; j++) {
            var node = nodes[j];
            if (!node || node.nodeType !== 1) { continue; }
            if ((node.classList && node.classList.contains('ef-form-widget'))
              || (node.querySelector && node.querySelector('.ef-form-widget'))) {
              schedule(document);
              return;
            }
          }
        }
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  window.efRenderReadonlyText = sync;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  window.addEventListener('load', function () { sync(document); });
})(window, document);
