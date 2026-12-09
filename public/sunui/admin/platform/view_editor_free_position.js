/**
 * 文字图形自由定位 / free positioning for text graphics.
 *
 * 让「文字图形」脱离表格/字段行，像盖章一样绝对定位到表单任意位置：
 * - 属性面板切换「自由定位」时，把图形移出原容器、按当前视觉位置换算成
 *   .section-content 内的 left/top；
 * - 自由定位的图形可直接按住拖动，坐标写回 data-graphic-x / data-graphic-y，
 *   随设计文件一起保存，运行期仍然保持同样的位置；
 * - 层级按拖动次序递增，后拖动的图形盖住先拖动的。
 *
 * Free-positioned graphics leave the table/field-row flow and are absolutely placed
 * inside .section-content. Their left/top/z-index are persisted as data attributes
 * so the runtime page keeps the same stamp position.
 */
(function ($) {
  'use strict';

  var DRAG_THRESHOLD = 3;
  var FREE_CLASS = 'ef-graphic-free';
  var pending = null;
  var zCounter = 0;

  function num(value, fallback) {
    var n = parseFloat(value);
    return isFinite(n) ? n : fallback;
  }

  function sectionOf($widget) {
    var $section = $widget.closest('.section-content');
    if (!$section.length) { $section = $('#canvas .section-content').first(); }
    return $section;
  }

  function widgetWidth($widget) {
    var $g = $widget.find('.ef-graphic').first();
    var width = $g.length ? $g.outerWidth() : $widget.outerWidth();
    return width || 120;
  }

  function clamp(value, min, max) {
    if (value < min) { return min; }
    if (value > max) { return max; }
    return value;
  }

  function isActionTarget(el) {
    return $(el).closest('.ef-widget-delete-btn, .ef-component-close-btn, .ef-table-quick-btn, ' +
      '.ef-table-controls, .drag-handle, .ui-resizable-handle, .ef-graphic-resize-handle, ' +
      '.column-resize-handle, .row-resize-handle, .left-resize-handle, .resize-handle-corner').length > 0;
  }

  /** 当前选择层最高 z-index + 1 / next stacking order above existing free graphics */
  function nextZ($section) {
    var max = 20;
    $section.find('.' + FREE_CLASS).each(function () {
      max = Math.max(max, num($(this).attr('data-graphic-z'), 20));
    });
    zCounter = Math.max(zCounter, max) + 1;
    return zCounter;
  }

  function writePosition($widget, x, y, z, $section) {
    x = Math.max(0, Math.round(x));
    y = Math.max(0, Math.round(y));
    var width = widgetWidth($widget);
    var sectionWidth = $section.length ? $section[0].clientWidth : 0;
    var maxX = Math.max(0, sectionWidth - width);
    // 允许纵向超出可视区（盖章常常靠近页面底部），横向保持在内容区内。
    // Vertical overflow is allowed; horizontal position stays inside the content box.
    if (maxX > 0) { x = clamp(x, 0, maxX); }

    // 同时记录相对宽度百分比：编辑器画布宽度会变化，运行期按百分比还原，
    // 避免同一 px 在不同宽度的预览页里左右漂移。
    // Store the horizontal percentage too; the editor canvas is responsive and the
    // runtime restores the same relative position in a different-width preview.
    var xPercent = sectionWidth > 0 ? (x / sectionWidth) * 100 : 0;
    xPercent = Math.max(0, Math.min(100, Math.round(xPercent * 100) / 100));

    $widget.addClass(FREE_CLASS)
      .attr('data-graphic-position', 'free')
      .attr('data-graphic-x', x)
      .attr('data-graphic-x-percent', xPercent)
      .attr('data-graphic-y', y)
      .attr('data-graphic-z', z)
      .css({ position: 'absolute', left: x + 'px', top: y + 'px', zIndex: z, margin: 0 });

    var $g = $widget.find('.ef-graphic').first();
    if ($g.length) {
      $g.attr('data-graphic-position', 'free')
        .attr('data-graphic-x', x)
        .attr('data-graphic-x-percent', xPercent)
        .attr('data-graphic-y', y)
        .attr('data-graphic-z', z);
    }
  }

  /** 按相对百分比还原自由定位横坐标 / restore left from the stored percentage */
  function applyPercentPosition($widget) {
    var $section = sectionOf($widget);
    if (!$section.length) { return; }
    var percent = num($widget.attr('data-graphic-x-percent'), NaN);
    if (!isFinite(percent)) { return; }
    var x = Math.round($section[0].clientWidth * percent / 100);
    var y = num($widget.attr('data-graphic-y'), num($widget.css('top'), 0));
    var z = num($widget.attr('data-graphic-z'), 20);
    writePosition($widget, x, y, z, $section);
  }

  /**
   * 编辑器初始化/窗口变化时同步自由定位百分比 / sync percentages on load and resize.
   *
   * 只处理已经记录百分比的新数据；旧数据保持原 px，避免窄画布下被误判为右对齐。
   * Only graphics with a stored percentage are re-applied; legacy px-only graphics
   * stay untouched so a narrow canvas cannot misread them as right-aligned.
   */
  function syncFreePositions() {
    $('#canvas .' + FREE_CLASS + '[data-graphic-x-percent]').each(function () {
      applyPercentPosition($(this));
    });
  }

  /** 选中自由定位图形（点击/拖动结束共用）/ select a free graphic on click or drag end */
  function selectFreeWidget($widget) {
    if (!$widget || !$widget.length) { return; }
    if (window.efSelectCanvasComponent) {
      window.efSelectCanvasComponent($widget);
      return;
    }
    $('.ef-component').removeClass('selected');
    $widget.addClass('selected');
    $(document).trigger('componentSelected', [$widget[0]]);
  }

  /**
   * 切换自由定位 / switch a graphic between flow and free positioning.
   *
   * @param {jQuery} $widget .ef-graphic-widget
   * @param {boolean} free
   * @param {{x?:number,y?:number}} [opts] target position when dropping from the palette
   */
  window.efGraphicSetFree = function ($widget, free, opts) {
    if (!$widget || !$widget.length) { return; }
    opts = opts || {};
    var $section = sectionOf($widget);
    if (!$section.length) { return; }

    var $g = $widget.find('.ef-graphic').first();

    if (free) {
      var x = opts.x;
      var y = opts.y;
      if (x == null || y == null) {
        var wr = $widget[0].getBoundingClientRect();
        var sr = $section[0].getBoundingClientRect();
        x = x == null ? wr.left - sr.left + $section[0].scrollLeft : x;
        y = y == null ? wr.top - sr.top + $section[0].scrollTop : y;
      }
      // 移出表格单元格/字段行，成为 section-content 的直接子元素。
      // Move out of the table cell / field row and become a direct child of section-content.
      if ($widget.parent()[0] !== $section[0]) { $section.append($widget); }
      writePosition($widget, x, y, nextZ($section), $section);
      $widget.addClass('ef-graphic-free');
      if ($g.length) { $g.attr('data-graphic-position', 'free'); }
    } else {
      $widget.removeClass(FREE_CLASS)
        .attr('data-graphic-position', 'flow')
        .removeAttr('data-graphic-x')
        .removeAttr('data-graphic-x-percent')
        .removeAttr('data-graphic-y')
        .removeAttr('data-graphic-z')
        .css({ position: '', left: '', top: '', zIndex: '', margin: '' });
      if ($g.length) {
        $g.attr('data-graphic-position', 'flow')
          .removeAttr('data-graphic-x')
          .removeAttr('data-graphic-x-percent')
          .removeAttr('data-graphic-y')
          .removeAttr('data-graphic-z');
      }
      // 返回普通布局时优先放回同名字段行，保持原表单结构；找不到再放到 section 末尾。
      // Back in flow mode, return to the matching field row; otherwise park it at the section end.
      var fieldName = $widget.attr('data-field-name') || '';
      var $target = $();
      if (fieldName) {
        var $row = $section.find('.editor-field-row').filter(function () {
          return $(this).find('.ef-form-label').filter(function () {
            return $(this).attr('data-field-name') === fieldName;
          }).length > 0;
        }).first();
        if ($row.length) {
          $target = $row.find('.ef-form-item-content').first();
          if (!$target.length) { $target = $row.find('.ef-form-item-content-wrapper').first(); }
          if (!$target.length) { $target = $row; }
        }
      }
      if (!$target.length) { $target = $section; }
      if ($widget.parent()[0] !== $target[0]) { $target.append($widget); }
    }

    selectFreeWidget($widget);
  };

  /** 设置自由定位坐标（缩放时保持对角锚点）/ set free-position coordinates (used by resize) */
  window.efGraphicSetPosition = function ($widget, x, y) {
    if (!$widget || !$widget.length) { return; }
    var $section = sectionOf($widget);
    if (!$section.length) { return; }
    var z = num($widget.attr('data-graphic-z'), 20);
    writePosition($widget, x, y, z, $section);
  };

  /** 读取自由定位状态 / read the current positioning state */
  window.efGraphicPosition = function ($widget) {
    if (!$widget || !$widget.length) { return { mode: 'flow' }; }
    var mode = $widget.attr('data-graphic-position') === 'free' || $widget.hasClass(FREE_CLASS) ? 'free' : 'flow';
    return {
      mode: mode,
      x: num($widget.attr('data-graphic-x'), num($widget.css('left'), 0)),
      y: num($widget.attr('data-graphic-y'), num($widget.css('top'), 0)),
      z: num($widget.attr('data-graphic-z'), 20)
    };
  };

  /** 自由定位拖动 / drag a free graphic anywhere inside the section */
  $(document).on('mousedown', '.' + FREE_CLASS, function (event) {
    if (event.button !== 0) { return; }
    if (isActionTarget(event.target)) { return; }
    // 双击/右键留给浏览器与上下文菜单 / leave double click and context menu alone
    if (event.detail > 1) { return; }

    var $widget = $(this);
    pending = {
      $widget: $widget,
      $section: sectionOf($widget),
      startX: event.clientX,
      startY: event.clientY,
      origX: num($widget.attr('data-graphic-x'), num($widget.css('left'), 0)),
      origY: num($widget.attr('data-graphic-y'), num($widget.css('top'), 0)),
      started: false
    };
  });

  $(document).on('mousemove', function (event) {
    if (!pending) { return; }
    var dx = event.clientX - pending.startX;
    var dy = event.clientY - pending.startY;
    if (!pending.started) {
      if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) { return; }
      pending.started = true;
      pending.$widget.addClass('ef-graphic-dragging');
      if (!pending.$widget.attr('data-graphic-z')) {
        writePosition(pending.$widget, pending.origX, pending.origY, nextZ(pending.$section), pending.$section);
      }
      // 拖动即置顶 / bring to front as soon as the drag starts
      var z = nextZ(pending.$section);
      pending.$widget.attr('data-graphic-z', z).css('z-index', z);
    }
    event.preventDefault();
    writePosition(pending.$widget, pending.origX + dx, pending.origY + dy,
      num(pending.$widget.attr('data-graphic-z'), 20), pending.$section);
  });

  $(document).on('mouseup', function () {
    if (!pending) { return; }
    var drag = pending;
    pending = null;
    drag.$widget.removeClass('ef-graphic-dragging');
    // 单击也要选中；拖动结束后同样选中（恢复属性面板与缩放手柄）。
    // A plain click must select too; a finished drag selects as well.
    selectFreeWidget(drag.$widget);
  });

  $(document).ready(function () {
    // 初次只还原已有百分比；旧数据等到布局稳定后再补百分比。
    setTimeout(syncFreePositions, 0);
    setTimeout(syncFreePositions, 300);
  });
  $(window).on('load', function () { setTimeout(syncFreePositions, 0); });

  var resizeTimer = null;
  $(window).on('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(syncFreePositions, 150);
  });
})(window.jQuery);
