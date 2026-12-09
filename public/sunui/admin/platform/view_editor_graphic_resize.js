/**
 * 文字图形等比缩放 / proportional resize for text graphics.
 *
 * 选中图形后显示缩放手柄：自由定位时四角都有，跟随布局时只用右下角，
 * 保持布局流不变。拖动时按图形原始宽高比同时缩放宽度与文字字号；
 * 自由定位从左侧/上方缩放时同步调整 left/top，保持对角锚点。
 *
 * Selected graphics show resize handles: four corners in free positioning,
 * bottom-right only in flow layout. Dragging keeps the SVG aspect ratio and scales
 * the text font proportionally; free graphics also adjust left/top to anchor the
 * opposite corner.
 */
(function ($) {
  'use strict';

  var MIN_WIDTH = 40;
  var MAX_WIDTH = 1200;
  var dragging = null;

  function num(value, fallback) {
    var n = parseFloat(value);
    return isFinite(n) ? n : fallback;
  }

  function graphicOf($widget) {
    return $widget && $widget.length ? $widget.find('.ef-graphic').first() : $();
  }

  function textOf($g) {
    return $g.find('.ef-graphic-text').first();
  }

  function isGraphicWidget($widget) {
    if (!$widget || !$widget.length) { return false; }
    var type = $widget.attr('data-field-type');
    return type === 'graphic' || type === 'badge';
  }

  function clamp(value, min, max) {
    if (value < min) { return min; }
    if (value > max) { return max; }
    return value;
  }

  function currentWidth($g) {
    if (!$g || !$g.length) { return 0; }
    var rectWidth = $g[0].getBoundingClientRect().width;
    if (rectWidth > 0) { return rectWidth; }
    return num($g.css('width'), num($g.outerWidth(), 150));
  }

  function fontOf($g) {
    var $text = textOf($g);
    return $text.length ? (num($text.css('font-size'), 13) || 13) : 13;
  }

  /** 按定位方式更新手柄：自由定位四角，跟随布局仅右下角 / handles per positioning mode */
  function applyHandles($widget) {
    var $g = graphicOf($widget);
    if (!$g.length) { return; }
    var dirs = $widget.hasClass('ef-graphic-free') ? ['nw', 'ne', 'sw', 'se'] : ['se'];
    var existing = $g.children('.ef-graphic-resize-handle');
    var current = existing.map(function () { return $(this).attr('data-dir'); }).get().join(',');
    if (current === dirs.join(',')) { return; }
    existing.remove();
    dirs.forEach(function (dir) {
      $('<span class="ef-graphic-resize-handle"></span>').attr('data-dir', dir).appendTo($g);
    });
  }

  window.efEnsureGraphicResizeHandles = function ($widget) {
    if (isGraphicWidget($widget)) { applyHandles($widget); }
  };

  window.efRemoveGraphicResizeHandles = function (root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-graphic-resize-handle').remove();
  };

  /**
   * 设置图形宽度并按比例缩放文字 / set width and scale the text font.
   * @param {jQuery} $widget
   * @param {number} width
   * @param {{keepFont?:boolean}} [opts]
   */
  window.efSetGraphicWidth = function ($widget, width, opts) {
    opts = opts || {};
    var $g = graphicOf($widget);
    if (!$g.length) { return 0; }
    var oldWidth = currentWidth($g);
    var oldFont = fontOf($g);
    var next = clamp(num(width, oldWidth), MIN_WIDTH, MAX_WIDTH);
    $g.css('width', Math.round(next) + 'px');
    var $text = textOf($g);
    if (!opts.keepFont && $text.length) {
      var font = oldFont * (next / Math.max(1, oldWidth));
      $text.css('font-size', Math.max(8, Math.round(font * 10) / 10) + 'px');
    }
    $(document).trigger('graphicResized', [$widget, Math.round(next)]);
    return Math.round(next);
  };

  function beginResize(event) {
    if (event.button !== 0) { return; }
    event.preventDefault();
    event.stopPropagation();

    var $handle = $(this);
    var $g = $handle.closest('.ef-graphic');
    var $widget = $g.closest('.ef-form-widget');
    if (!$g.length || !$widget.length) { return; }

    var rect = $g[0].getBoundingClientRect();
    var free = $widget.hasClass('ef-graphic-free');
    var startX = free ? num($widget.attr('data-graphic-x'), num($widget.css('left'), 0)) : 0;
    var startY = free ? num($widget.attr('data-graphic-y'), num($widget.css('top'), 0)) : 0;

    dragging = {
      $widget: $widget,
      $g: $g,
      dir: String($handle.attr('data-dir') || 'se'),
      startClientX: event.clientX,
      startClientY: event.clientY,
      startWidth: Math.max(1, rect.width),
      startHeight: Math.max(1, rect.height),
      startFont: fontOf($g),
      free: free,
      startX: startX,
      startY: startY
    };
    $g.addClass('ef-graphic-resizing');
    $('body').addClass('ef-graphic-resizing-cursor');
  }

  function moveResize(event) {
    if (!dragging) { return; }
    event.preventDefault();

    var dx = event.clientX - dragging.startClientX;
    var dy = event.clientY - dragging.startClientY;
    var signX = dragging.dir.indexOf('e') !== -1 ? 1 : -1;
    var signY = dragging.dir.indexOf('s') !== -1 ? 1 : -1;
    var outwardX = signX * dx;
    var outwardY = signY * dy;
    // 两个方向都向外取较大值，都向内取较小值 / outward uses the larger movement
    var delta = (outwardX >= 0 || outwardY >= 0) ? Math.max(outwardX, outwardY) : Math.min(outwardX, outwardY);
    var width = clamp(dragging.startWidth + delta, MIN_WIDTH, MAX_WIDTH);
    var ratio = width / dragging.startWidth;
    var height = dragging.startHeight * ratio;

    dragging.$g.css('width', Math.round(width) + 'px');
    var $text = textOf(dragging.$g);
    if ($text.length) {
      var font = Math.max(8, Math.round(dragging.startFont * ratio * 10) / 10);
      $text.css('font-size', font + 'px');
    }

    // 自由定位：左侧/上方手柄要移动 left/top，保持对角锚点。
    // Free positioning: adjust left/top for west/north handles to anchor the opposite corner.
    if (dragging.free && window.efGraphicSetPosition) {
      var x = dragging.startX + (signX < 0 ? (dragging.startWidth - width) : 0);
      var y = dragging.startY + (signY < 0 ? (dragging.startHeight - height) : 0);
      window.efGraphicSetPosition(dragging.$widget, x, y);
    }

    $(document).trigger('graphicResized', [dragging.$widget, Math.round(width)]);
  }

  function endResize() {
    if (!dragging) { return; }
    dragging.$g.removeClass('ef-graphic-resizing');
    dragging = null;
    $('body').removeClass('ef-graphic-resizing-cursor');
  }

  $(document).on('mousedown', '.ef-graphic-resize-handle', beginResize);
  $(document).on('mousemove', moveResize);
  $(document).on('mouseup', endResize);

  $(document).on('componentSelected', function (event, component) {
    var $widget = $(component);
    if (!$widget.hasClass('ef-form-widget')) {
      $widget = $widget.closest('.ef-form-widget');
    }
    $('.ef-graphic-resize-handle').remove();
    if (isGraphicWidget($widget)) { applyHandles($widget); }
  });

  $(document).on('componentDeselected', function () {
    $('.ef-graphic-resize-handle').remove();
  });
})(window.jQuery);
