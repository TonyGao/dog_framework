/**
 * 必填“未填”底色 / Required (not-filled) background.
 *
 * 作为所有控件的标准行为：当控件带 data-required="true" 且**尚未填写/选择**时，显示
 * data-required-bg（或全局 requiredBg）底色；一旦有值立即去除，清空后又恢复。
 * 适用于人员、部门、公司、文本、下拉、日期等全部控件。
 *
 * Standard behavior for every control: when a control has data-required="true" and is
 * still empty, show its data-required-bg (or the global requiredBg); remove the background
 * as soon as it has a value, and restore it when cleared again.
 */
(function (window, document) {
  'use strict';

  var DEFAULT_BG = '#FFF2E8';

  function defaultColor(w) {
    var attr = w.getAttribute('data-required-bg');
    if (attr) { return attr; }
    if (window.__GENERAL_CONFIG__ && window.__GENERAL_CONFIG__.requiredBg) {
      return window.__GENERAL_CONFIG__.requiredBg;
    }
    return DEFAULT_BG;
  }

  // 控件是否有值 / whether the control currently has a value
  function hasValue(w) {
    var type = w.getAttribute('data-field-type') || '';
    if (type === 'user') { return w.querySelectorAll('.ef-user-selection-li').length > 0; }
    if (type === 'department') { return w.querySelectorAll('.ef-department-selection-li').length > 0; }
    if (type === 'company') { return w.querySelectorAll('.scope-tag').length > 0; }

    var els = w.querySelectorAll('input:not([type="hidden"]), textarea, select');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.type === 'radio' || el.type === 'checkbox') {
        if (el.checked) { return true; }
      } else if (String(el.value == null ? '' : el.value).trim() !== '') {
        return true;
      }
    }
    // 自定义下拉等：显示值非空 / custom selects: non-empty display value
    var disp = w.querySelector('.ef-select-view-value');
    if (disp && String(disp.textContent || '').trim() !== '') { return true; }
    return false;
  }

  function controlEl(w) {
    return w.querySelector('.ef-user-view, .ef-input-wrapper, .ef-select-view, .ef-textarea-wrapper, .ef-textarea');
  }

  // 按“是否有值”应用/去除底色 / apply or remove the background based on the value
  function apply(w) {
    if (!w || w.getAttribute('data-required') !== 'true') { return; }
    var control = controlEl(w);
    if (hasValue(w)) {
      w.classList.remove('ef-widget-required');
      if (control) { control.style.backgroundColor = ''; } else { w.style.backgroundColor = ''; }
    } else {
      w.classList.add('ef-widget-required');
      var color = defaultColor(w);
      if (control) { control.style.backgroundColor = color; } else { w.style.backgroundColor = color; }
    }
  }

  // 监听控件内部变化（标签增删、弹窗确定、数据关联带入等）
  // Observe inner DOM changes (tag add/remove, modal confirm, data-link, ...)
  function observe(w) {
    if (!w || w.__efReqObs) { return; }
    w.__efReqObs = true;
    if (window.MutationObserver) {
      new MutationObserver(function () { apply(w); }).observe(w, { childList: true, subtree: true });
    }
  }

  function bind(w) {
    if (!w || w.getAttribute('data-required') !== 'true') { return; }
    apply(w);
    observe(w);
  }

  function init(root) {
    var scope = root || document;
    var list = scope.querySelectorAll('.ef-form-widget[data-required="true"]');
    for (var i = 0; i < list.length; i++) { bind(list[i]); }
  }

  // 对外：刷新单个/全部控件的必填底色 / public API
  window.efApplyRequiredBg = function (el) { if (el) { bind(el); } };
  window.efInitRequiredBg = function (root) { init(root); };

  function ready() {
    init(document);
    // 捕获后续动态新增的必填控件 / attach to required widgets added later
    if (window.MutationObserver && document.body) {
      new MutationObserver(function (muts) {
        muts.forEach(function (m) {
          Array.prototype.forEach.call(m.addedNodes, function (n) {
            if (!n || n.nodeType !== 1) { return; }
            if (n.matches && n.matches('.ef-form-widget[data-required="true"]')) { bind(n); }
            if (n.querySelectorAll) { init(n); }
          });
        });
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ready);
  } else {
    ready();
  }

  // 文本/下拉/日期等输入型控件 / input-type controls
  document.addEventListener('input', function (e) {
    var w = (e.target && e.target.closest) ? e.target.closest('.ef-form-widget[data-required="true"]') : null;
    if (w) { apply(w); }
  }, true);
  document.addEventListener('change', function (e) {
    var w = (e.target && e.target.closest) ? e.target.closest('.ef-form-widget[data-required="true"]') : null;
    if (w) { apply(w); }
  }, true);
})(window, document);
