/**
 * 表格内表单控件拖动 / drag form controls between table cells
 *
 * 画布上的表格单元格里可以放多个控件（用户、日期、计算时长等）。
 * 这里让已放入单元格的 .ef-form-widget 可以被拖到任意其他单元格；
 * 目标单元格已有控件时，两者交换位置。
 *
 * Controls already placed into table cells can be dragged to another cell;
 * when the target cell already holds a control, the two swap places.
 *
 * 交互细节：
 * - 从输入框、下拉、按钮等交互元素上按下时不启动拖动，避免影响控件自身操作；
 * - 鼠标移动超过 4px 才进入拖动，单击仍然是选中控件；
 * - 拖动中目标单元格使用 .ef-widget-drop-hover 高亮（与组件库拖入一致）。
 */
(function () {
  'use strict';

  var DRAG_THRESHOLD = 4;
  var pending = null;

  /** 单元格是否为空（没有文字/控件/媒体）：只有空单元格可接收控件
   *  A cell accepts a control only when it is empty (no text, control or media). */
  function isCellEmpty($cell) {
    if (typeof window.efIsEmptyTableCell === 'function') { return window.efIsEmptyTableCell($cell); }
    if (!$cell || !$cell.length) { return false; }
    var $td = $cell.is('td, th') ? $cell : $cell.closest('td, th');
    var $scope = $td.length ? $td.find('.cell-content').first() : $cell;
    if (!$scope.length) { $scope = $td.length ? $td : $cell; }
    if ($scope.find('.ef-form-widget, .ef-form-label, .ef-component, table, img, video, audio, iframe').length) { return false; }
    return String($scope.text() || '').replace(/\u00a0/g, ' ').trim() === '';
  }

  /** 单元格内承载控件的内容区 / content box that hosts the widgets of a cell */
  function cellContent($cell) {
    var $content = $cell.find('.cell-content').first();
    return $content.length ? $content : $cell;
  }

  /** 只排除会触发动作的元素（删除按钮、缩放手柄等），控件本体任意位置都可拖动
   *  Only ignore real action targets (delete buttons, resize handles); the rest of the control is draggable. */
  function isActionTarget(el) {
    return $(el).closest('.ef-widget-delete-btn, .ef-component-close-btn, .ef-table-quick-btn, ' +
      '.ef-table-controls, .drag-handle, .ui-resizable-handle, .ef-graphic-resize-handle, ' +
      '.column-resize-handle, .row-resize-handle, .left-resize-handle, .resize-handle-corner').length > 0;
  }

  function removeGhost(drag) {
    if (drag.$ghost) {
      drag.$ghost.remove();
      drag.$ghost = null;
    }
    drag.$widget.removeClass('ef-widget-dragging');
    $('.ef-widget-drop-hover').removeClass('ef-widget-drop-hover');
  }

  /** 文字图形 / text graphic widget */
  function isGraphicWidget($widget) {
    return $widget.attr('data-field-type') === 'graphic' || $widget.attr('data-field-type') === 'badge';
  }

  /**
   * 从自由定位回到表格布局：清掉绝对定位与坐标。
   * Leaving free positioning: clear absolute coordinates before placing the graphic into a cell.
   */
  function normalizeFlowGraphic($widget) {
    $widget.removeClass('ef-graphic-free ef-graphic-dragging')
      .attr('data-graphic-position', 'flow')
      .removeAttr('data-graphic-x')
      .removeAttr('data-graphic-y')
      .removeAttr('data-graphic-z')
      .css({ position: '', left: '', top: '', zIndex: '', margin: '' });
    $widget.find('.ef-graphic').first()
      .attr('data-graphic-position', 'flow')
      .removeAttr('data-graphic-x')
      .removeAttr('data-graphic-y')
      .removeAttr('data-graphic-z');
  }

  function startDrag(drag) {
    drag.started = true;
    drag.$widget.addClass('ef-widget-dragging');
    var width = drag.$widget.outerWidth() || 160;
    var height = drag.$widget.outerHeight() || 36;
    drag.$ghost = $('<div class="ef-widget-drag-ghost"></div>').css({ width: width, height: height });
    $('body').append(drag.$ghost);
  }

  /** 高亮鼠标下方的目标单元格 / highlight the cell under the pointer */
  function highlightCell(event) {
    $('.ef-widget-drop-hover').removeClass('ef-widget-drop-hover');
    var el = document.elementFromPoint(event.clientX, event.clientY);
    if (!el) { return $(); }
    var $cell = $(el).closest('.ef-table td, .ef-table th');
    if (!$cell.length) {
      $cell = $(el).closest('.ef-table-component td, .ef-table-component th');
    }
    if ($cell.length && isCellEmpty($cell)) { $cell.addClass('ef-widget-drop-hover'); }
    return $cell;
  }

  /** 放下控件：移动到目标单元格，目标已有控件时交换 / drop: move, or swap when occupied */
  function dropWidget(drag) {
    var $targetCell = $('.ef-widget-drop-hover').first();
    removeGhost(drag);
    // 只有空单元格可以接收控件 / only empty cells accept the control
    if (!$targetCell.length || !isCellEmpty($targetCell)) { return; }

    var $fromCell = drag.$cell;
    if ($fromCell.length && $targetCell[0] === $fromCell[0]) { return; }

    var $targetContent = cellContent($targetCell);
    if (!$targetContent.length) { return; }

    // 自由定位图形放回单元格时，先恢复普通布局并清掉坐标。
    // A free graphic dropped into a cell goes back to normal layout.
    if (isGraphicWidget(drag.$widget)) {
      normalizeFlowGraphic(drag.$widget);
    }

    $targetContent.append(drag.$widget);

    // 组织类控件移动后重新挂载选择器 / re-hydrate org selectors after the move
    if (typeof window.efHydrateAllOrgWidgets === 'function') {
      try { window.efHydrateAllOrgWidgets(); } catch (err) { /* ignore */ }
    }

    // 保持控件选中，右侧属性面板同步 / keep the moved control selected
    $('.ef-component').removeClass('selected');
    drag.$widget.addClass('selected');
    $(document).trigger('componentSelected', [drag.$widget[0]]);
  }

  $(document).on('mousedown',
    '.ef-table td .ef-form-widget, .ef-table th .ef-form-widget, .ef-table-component td .ef-form-widget, .ef-table-component th .ef-form-widget, ' +
    '.ef-form-widget[data-field-type="graphic"]',
    function (event) {
    if (event.button !== 0) { return; }
    if (isActionTarget(event.target)) { return; }

    var $widget = $(this);
    // 自由定位图形由 view_editor_free_position.js 处理，避免两套拖动同时启动。
    // Free graphics are handled by view_editor_free_position.js; do not start two drags.
    if ($widget.hasClass('ef-graphic-free')) { return; }
    var $cell = $widget.closest('td, th');
    // 跟随布局的图形可能在 section 里（不在单元格内），也允许拖进空单元格。
    // A flow graphic may sit in the section outside a cell; it can still be dragged into one.
    if (!$cell.length && !isGraphicWidget($widget)) { return; }

    pending = {
      $widget: $widget,
      $cell: $cell,
      startX: event.clientX,
      startY: event.clientY,
      started: false,
      $ghost: null
    };
  });

  $(document).on('mousemove', function (event) {
    if (!pending) { return; }

    if (!pending.started) {
      if (Math.abs(event.clientX - pending.startX) < DRAG_THRESHOLD &&
          Math.abs(event.clientY - pending.startY) < DRAG_THRESHOLD) {
        return;
      }
      startDrag(pending);
    }

    event.preventDefault();
    if (pending.$ghost) {
      var width = pending.$ghost.outerWidth() || 160;
      var height = pending.$ghost.outerHeight() || 36;
      pending.$ghost.css({
        left: event.clientX - width / 2,
        top: event.clientY - height / 2
      });
    }
    highlightCell(event);
  });

  $(document).on('mouseup', function () {
    if (!pending) { return; }
    var drag = pending;
    pending = null;
    if (!drag.started) { return; }
    dropWidget(drag);
  });
})();
