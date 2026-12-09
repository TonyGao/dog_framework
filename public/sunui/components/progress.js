/**
 * 进度条运行期组件 / Progress bar runtime component.
 *
 * 读取进度条控件上的 data-progress-* 配置，把绑定字段/比值/固定值渲染为 0–100% 图形。
 * Reads data-progress-* on the widget and renders a 0–100% bar from a fixed value,
 * a bound field, or a current/total ratio.
 *
 * 用法 / Usage:
 *   window.efInitProgressBars(root?)   初始化（幂等）
 *   window.efRefreshProgressBars(root?) 重新计算并绘制
 *   window.efPaintProgress($widget, pct) 用指定百分比绘制（设计器预览复用）
 *
 * 约定：数值刻度默认 ratio（0–1），也支持 percent（0–100）；见 data-progress-scale。
 */
(function ($) {
  'use strict';
  if (!$) { return; }

  var DEFAULT_EMPTY_TEXT = '—';

  function attr($w, name, fallback) {
    var v = $w.attr('data-progress-' + name);
    return (v === undefined || v === null) ? fallback : v;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function clampInt(value, min, max, fallback) {
    var n = parseInt(value, 10);
    if (!isFinite(n)) { n = fallback; }
    return clamp(n, min, max);
  }

  function parseNumber(value) {
    if (value === null || value === undefined) { return null; }
    if (typeof value === 'number') { return isFinite(value) ? value : null; }
    var raw = String(value).trim();
    if (raw === '') { return null; }
    raw = raw.replace(/%/g, '').replace(/\s+/g, '').replace(/,/g, '');
    var n = parseFloat(raw);
    return isFinite(n) ? n : null;
  }

  function isDesignerWidget($w) {
    return $w.closest('#canvas').length > 0 && $('.component-panel').length > 0;
  }

  /** 找到来源字段控件 / find the source field widget. */
  function findFieldWidget(name) {
    if (!name) { return $(); }
    var $hit = $();
    $('.ef-form-widget[data-field-name]').each(function () {
      if (String($(this).attr('data-field-name')) === String(name)) {
        $hit = $(this);
        return false;
      }
    });
    return $hit.first();
  }

  /** 读取字段当前值（同时返回控件类型）/ read the current value and control type. */
  function readField(name) {
    if (!name) { return { n: null, type: '' }; }

    var $w = findFieldWidget(name);
    if ($w.length) {
      var type = String($w.attr('data-field-type') || '');

      var $sw = $w.find('[role="switch"]').add($w.find('.ef-switch')).first();
      if ($sw.length) {
        return { n: $sw.attr('aria-checked') === 'true' ? 1 : 0, type: type };
      }

      var $cb = $w.find('input[type="checkbox"]').first();
      if ($cb.length) {
        return { n: $cb.prop('checked') ? 1 : 0, type: type };
      }

      var $select = $w.find('select').first();
      if ($select.length) {
        return { n: parseNumber($select.val()), type: type };
      }

      var $input = $w.find('input:not([type="hidden"]), textarea').first();
      if ($input.length) {
        return { n: parseNumber($input.val()), type: type };
      }

      var $display = $w.find('.ef-select-view-value').first();
      if ($display.length) {
        return { n: parseNumber($display.text()), type: type };
      }

      return { n: null, type: type };
    }

    // 服务端 Symfony 表单兜底：按 name="form[field]" / "form[field][]" 查找
    // Fallback for server-rendered Symfony forms.
    var escaped = String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var exact = new RegExp('\\[' + escaped + '\\]$');
    var multi = new RegExp('\\[' + escaped + '\\]\\[\\]$');
    var $nodes = $('[name]').filter(function () {
      var n = String($(this).attr('name') || '');
      return exact.test(n) || multi.test(n);
    });

    if (!$nodes.length) { return { n: null, type: '' }; }

    var $first = $nodes.first();
    if ($first.attr('type') === 'radio') {
      var $checked = $nodes.filter(':checked').first();
      return { n: $checked.length ? parseNumber($checked.val()) : null, type: '' };
    }
    if ($first.attr('type') === 'checkbox') {
      var $on = $nodes.filter(':checked').first();
      return { n: $on.length ? 1 : 0, type: '' };
    }
    return { n: parseNumber($first.val()), type: '' };
  }

  /** 单字段值归一化为 0–100 / normalize a single value to 0–100. */
  function fieldPercent(result, scale) {
    if (!result || result.n === null) { return null; }
    var n = result.n;

    // 百分比控件的显示值已经是 0–100（PercentType 的视图值）/ Percent inputs already show 0–100.
    if (result.type === 'percent') {
      return clamp(n, 0, 100);
    }

    if (scale === 'percent') {
      return clamp(n, 0, 100);
    }
    return clamp(n * 100, 0, 100);
  }

  /** 计算控件的目标百分比；返回 null 表示空态 / compute the target; null = empty. */
  function computePercent($w) {
    var source = String(attr($w, 'source', 'fixed'));
    var scale = String(attr($w, 'scale', 'ratio'));

    if (source === 'field') {
      return fieldPercent(readField(attr($w, 'field', '')), scale);
    }

    if (source === 'ratio') {
      var current = readField(attr($w, 'current', ''));
      var total = readField(attr($w, 'total', ''));
      if (!current || !total || current.n === null || total.n === null || total.n <= 0) {
        return null;
      }
      return clamp(current.n / total.n * 100, 0, 100);
    }

    if (source === 'formula') {
      return null;
    }

    // 固定值 / fixed value
    var value = parseNumber(attr($w, 'value', '0.6'));
    if (value === null) { return null; }
    return scale === 'percent' ? clamp(value, 0, 100) : clamp(value * 100, 0, 100);
  }

  /** 确保进度条 DOM 存在 / ensure the bar markup exists. */
  function ensureDom($w) {
    var $inner = $w.children('.ef-progress').first();
    if ($inner.length && $inner.find('.ef-progress-track').length) {
      return $inner;
    }

    // 升级旧版静态进度条：移除旧内容，保留设计器删除按钮
    // Upgrade legacy static markup, keeping the designer's close button.
    $w.children().not('.ef-progress').not('.ef-component-close-btn').not('.ef-widget-delete-btn').remove();

    $w.append(
      '<div class="ef-progress">' +
        '<div class="ef-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100">' +
          '<div class="ef-progress-fill"></div>' +
        '</div>' +
        '<span class="ef-progress-text"></span>' +
      '</div>'
    );

    return $w.children('.ef-progress').first();
  }

  /**
   * 绘制进度条 / paint the bar.
   * @param {jQuery|Element} target 进度条控件（.ef-form-widget）
   * @param {number|null} pct 0–100；null 表示空态
   */
  function paint(target, pct) {
    var $w = target && target.jquery ? target : $(target);
    if (!$w.length) { return; }
    $w = $w.first();

    var $inner = ensureDom($w);
    var $track = $inner.find('.ef-progress-track').first();
    var $fill = $inner.find('.ef-progress-fill').first();
    var $text = $inner.find('.ef-progress-text').first();

    var showText = String(attr($w, 'show-text', 'right'));
    if (['none', 'right', 'above', 'inside'].indexOf(showText) === -1) { showText = 'right'; }

    var height = clampInt(attr($w, 'height', '8'), 4, 32, 8);
    // 太矮时条内文字放不下，回退到右侧 / fall back to the right when the bar is too short
    if (showText === 'inside' && height < 16) { showText = 'right'; }
    var rounded = ['false', '0'].indexOf(String(attr($w, 'rounded', 'true'))) === -1;
    var decimals = clampInt(attr($w, 'decimals', '0'), 0, 2, 0);
    var color = String(attr($w, 'color', '#3370ff'));
    var trackColor = String(attr($w, 'track-color', '#e2e8f0'));
    var textColor = String(attr($w, 'text-color', ''));
    var emptyText = attr($w, 'empty-text', DEFAULT_EMPTY_TEXT);
    var label = String($w.attr('data-field-alias') || $w.attr('data-field-name') || '');

    var radius = rounded ? '999px' : '0';
    var isEmpty = pct === null || !isFinite(pct);
    var value = isEmpty ? 0 : clamp(pct, 0, 100);
    var text = isEmpty ? String(emptyText) : value.toFixed(decimals) + '%';

    $inner.attr('data-show-text', showText).attr('data-state', isEmpty ? 'empty' : 'ok');
    $track.css({
      height: height + 'px',
      borderRadius: radius,
      background: trackColor
    });
    $fill.css({
      width: value + '%',
      background: color,
      borderRadius: radius
    });
    $text.text(text);
    $text.css('color', textColor || '');

    $track.attr('aria-valuenow', isEmpty ? '0' : value.toFixed(decimals));
    $track.attr('aria-valuetext', text);
    if (label) { $track.attr('aria-label', label); }

    // 条内文字：空态用灰色，填充覆盖中心时用白色 / inside text: gray when empty, white over the fill
    if (showText === 'inside') {
      $text.css('color', textColor || (isEmpty ? '#64748b' : (value >= 50 ? '#ffffff' : '#334155')));
    }

    $w.attr('data-ef-progress-ready', '1');
  }

  function initWidget($w) {
    if (!$w || !$w.length) { return; }
    if (isDesignerWidget($w)) { return; }
    paint($w, computePercent($w));
  }

  /** 初始化范围内全部进度条 / initialize all progress bars in scope. */
  window.efInitProgressBars = function (root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-form-widget[data-field-type="progress"]').each(function () {
      initWidget($(this));
    });
    $root.filter('.ef-form-widget[data-field-type="progress"]').each(function () {
      initWidget($(this));
    });
  };

  /** 重新计算范围内全部进度条 / recompute all progress bars in scope. */
  window.efRefreshProgressBars = function (root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-form-widget[data-field-type="progress"]').each(function () {
      var $w = $(this);
      if (isDesignerWidget($w)) { return; }
      paint($w, computePercent($w));
    });
  };

  /** 设计器/外部指定百分比绘制 / paint with an explicit percentage. */
  window.efPaintProgress = function (target, pct) {
    paint(target, pct === null || pct === undefined ? null : parseNumber(pct));
  };

  function refreshDependents(name) {
    if (!name) {
      window.efRefreshProgressBars(document);
      return;
    }
    $('.ef-form-widget[data-field-type="progress"]').each(function () {
      var $w = $(this);
      if (isDesignerWidget($w)) { return; }
      if (String(attr($w, 'source', 'fixed')) === 'fixed') { return; }
      var deps = [
        String(attr($w, 'field', '')),
        String(attr($w, 'current', '')),
        String(attr($w, 'total', ''))
      ];
      if (deps.indexOf(String(name)) !== -1) {
        paint($w, computePercent($w));
      }
    });
  }

  // 字段值变化：只刷新依赖该字段的进度条 / refresh bars depending on the changed field
  $(document).on('input change keyup', '.ef-form-widget', function () {
    var $w = $(this);
    if (isDesignerWidget($w)) { return; }
    refreshDependents($w.attr('data-field-name'));
  });

  // 组织类选择器没有原生事件，点选后统一刷新 / org pickers have no native event
  $(document).on('click', [
    '.ef-user-option', '.close-chose-user', '.ef-user-selection-li-content',
    '.close-chose-department', '.ef-department-selection-li-content',
    '.scope-option', '.scope-clear-btn'
  ].join(', '), function () {
    setTimeout(function () { window.efRefreshProgressBars(document); }, 0);
  });

  // 页面就绪：排在同一批 ready 回调中，默认值先回填（default_value.js 先注册）
  // Runs with other ready callbacks; default_value.js registers first, so defaults are applied.
  $(function () {
    setTimeout(function () { window.efInitProgressBars(document); }, 0);
  });
})(window.jQuery);
