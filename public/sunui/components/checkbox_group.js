/**
 * 复选框组运行期组件 / Checkbox group runtime component.
 *
 * 自定义设计（表格布局等）里的复选框组由本组件渲染选项、应用默认值并启用交互；
 * 服务端 Symfony 表单（输入带 name）保持原样，由主题 + default_value.js 处理。
 * Renders options, applies defaults and enables interaction for custom designs.
 * Server-rendered Symfony forms (inputs with name) are left untouched.
 *
 * 用法 / Usage:
 *   window.efInitCheckboxGroups(root?)
 *   window.efSetCheckboxValues($widget, values)
 */
(function ($) {
  'use strict';
  if (!$) { return; }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function isServerForm($w) {
    return $w.find('input[name]').length > 0;
  }

  function readDomChoices($w) {
    var list = [];
    $w.find('label').each(function () {
      var $label = $(this);
      var $input = $label.find('input[type="checkbox"]').first();
      var label = $label.find('.ef-checkbox-label').first().text().trim();
      if (!label) { label = $label.text().trim(); }
      var value = $input.length ? String($input.attr('value') || '') : '';
      if (!value) { value = label; }
      if (label || value) { list.push({ value: value, label: label || value }); }
    });
    return list;
  }

  function readChoices($w) {
    var raw = $w.attr('data-choices');
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          return parsed.map(function (c) {
            var value = String(c && c.value != null ? c.value : (c && c.label != null ? c.label : ''));
            var label = String(c && c.label != null ? c.label : value);
            return { value: value || label, label: label || value };
          });
        }
      } catch (e) { /* fall through */ }
    }
    return readDomChoices($w);
  }

  function optionHtml(option) {
    var value = esc(option.value);
    var label = esc(option.label);
    return '<label class="ef-checkbox">'
      + '<input type="checkbox" class="ef-checkbox-target" value="' + value + '">'
      + '<span class="ef-icon-hover ef-checkbox-icon-hover"><div class="ef-checkbox-icon"></div></span>'
      + '<span class="ef-checkbox-label">' + label + '</span>'
      + '</label>';
  }

  function render($w, choices) {
    var $keep = $w.children('.ef-component-close-btn, .ef-widget-delete-btn').detach();
    var html = '';
    choices.forEach(function (c) { html += optionHtml(c); });
    $w.empty().append('<span class="ef-checkbox-group">' + html + '</span>');
    if ($keep.length) { $w.append($keep); }
    $w.attr('data-choices', JSON.stringify(choices));
  }

  function parseValues(raw) {
    if (Array.isArray(raw)) { return raw.map(String); }
    if (raw === null || raw === undefined) { return []; }
    var text = String(raw).trim();
    if (text === '') { return []; }
    if (text.charAt(0) === '[') {
      try {
        var list = JSON.parse(text);
        if (Array.isArray(list)) { return list.map(String); }
      } catch (e) { /* fall through */ }
    }
    return text.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  }

  /** 设置选中项 / set checked options. */
  function setValues($w, values) {
    var wanted = parseValues(values);
    $w.find('input[type="checkbox"]').each(function () {
      var $input = $(this);
      var on = wanted.indexOf(String($input.val())) !== -1;
      if (window.efPaintCheckbox) {
        window.efPaintCheckbox($input, on);
        return;
      }
      // 兜底：没有 checkbox.js 时直接设置 checked / fallback when checkbox.js is absent
      $input.prop('checked', on);
    });
  }

  function initWidget($w) {
    if (!$w || !$w.length) { return; }
    $w = $w.first();
    if (isServerForm($w)) { return; }
    if ($w.data('efCheckboxGroupReady')) {
      setValues($w, $w.attr('data-default-value') || []);
      return;
    }

    var choices = readChoices($w);
    var needsRender = !$w.find('.ef-checkbox-group').length
      || !$w.find('input.ef-checkbox-target').length
      || !$w.find('label.ef-checkbox').length;
    if (choices.length && needsRender) {
      render($w, choices);
    } else if (choices.length) {
      $w.attr('data-choices', JSON.stringify(choices));
    }

    // 设计态点击过的状态不是默认值，运行期按 data-default-value 重新落值
    // A design-time click is not a default; runtime applies data-default-value.
    setValues($w, $w.attr('data-default-value') || []);

    if (String($w.attr('data-readonly') || '') === 'true') {
      $w.find('input[type="checkbox"]').prop('disabled', true);
    }

    $w.data('efCheckboxGroupReady', true).attr('data-ef-checkbox-ready', '1');
  }

  window.efInitCheckboxGroups = function (root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-form-widget[data-field-type="checkbox"]').each(function () {
      initWidget($(this));
    });
    $root.filter('.ef-form-widget[data-field-type="checkbox"]').each(function () {
      initWidget($(this));
    });
  };

  window.efSetCheckboxValues = function (target, values) {
    var $w = target && target.jquery ? target : $(target);
    if (!$w.length || isServerForm($w)) { return; }
    setValues($w, values);
  };

  $(function () {
    setTimeout(function () { window.efInitCheckboxGroups(document); }, 0);
  });
})(window.jQuery);
