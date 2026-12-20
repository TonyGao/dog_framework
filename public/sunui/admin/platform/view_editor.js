$(document).ready(function () {
  /** 供其他js文件共享此 alert */
  let alert = new Alert($('.canvas'));
  window.alert = alert;
  let $canvas = $('.canvas');
  hideSelectionBorder = window.viewEditor && window.viewEditor.hideSelectionBorder;

  // 使用 || 操作符保留现有属性，而不是重置整个对象
  window.viewEditor = window.viewEditor || {};
  
  clearSelection = window.viewEditor.clearSelection;
  initDraggableDroppable = window.viewEditor.initDraggableDroppable;

  // ===== 表格单元格编辑：光标位置与单元格对齐方式一致 =====
  // Table cell editing: keep the caret aligned with the cell's horizontal/vertical formatting.
  // .cell-content 使用 display:flex + justify-content 实现居中/右对齐。内容是空的时候
  // flex 容器没有 flex item，浏览器会把光标画在最左侧；这里在编辑期插入零宽占位字符，
  // 让空单元格也有一个（零宽）flex item，光标就会落在居中的位置；有内容时按双击坐标定位，
  // 避免内容含 <span> 等嵌套节点时退回最左侧。Unified cell editing: keep the caret aligned
  // with the cell formatting.
  var CELL_CARET_PLACEHOLDER = '\u200B';

  function cellEditTarget($cell) {
    var $content = $cell.find('.cell-content').first();
    return $content.length ? $content : $cell;
  }

  function hasNonTextContent(target) {
    return !!(target.querySelector && target.querySelector(
      'img, svg, video, canvas, input, select, textarea, button, table, .ef-component, .ef-form-widget'
    ));
  }

  function stripCellCaretPlaceholder($cell) {
    var target = cellEditTarget($cell)[0];
    if (!target) { return; }
    var walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) {
      var node = walker.currentNode;
      if (node.nodeValue && node.nodeValue.indexOf(CELL_CARET_PLACEHOLDER) !== -1) {
        nodes.push(node);
      }
    }
    nodes.forEach(function (node) {
      node.nodeValue = node.nodeValue.split(CELL_CARET_PLACEHOLDER).join('');
      if (node.nodeValue === '' && node.parentNode) {
        node.parentNode.removeChild(node);
      }
    });
  }

  function leaveCellEdit($cell) {
    if (!$cell || !$cell.length) { return; }
    stripCellCaretPlaceholder($cell);
    var $contentDiv = $cell.find('.cell-content').first();
    if ($contentDiv.length) {
      $contentDiv.attr('contenteditable', 'false').css({ cursor: 'default', minHeight: '' });
    } else {
      $cell.attr('contenteditable', 'false').css('cursor', 'default');
    }
  }

  function rangeFromPoint(x, y) {
    try {
      if (document.caretRangeFromPoint) {
        return document.caretRangeFromPoint(x, y);
      }
      if (document.caretPositionFromPoint) {
        var pos = document.caretPositionFromPoint(x, y);
        if (pos && pos.offsetNode) {
          var r = document.createRange();
          r.setStart(pos.offsetNode, pos.offset);
          r.collapse(true);
          return r;
        }
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function placeCaretInTarget(target, event) {
    if (!window.getSelection || !document.createRange) { return; }
    var selection = window.getSelection();
    var range = null;

    // 内容为空时插入零宽占位，保证光标跟随居中对齐 / empty cell: add a zero-width flex item
    var strippedText = target.textContent.split(CELL_CARET_PLACEHOLDER).join('');
    if (strippedText === '' && !hasNonTextContent(target)) {
      target.textContent = CELL_CARET_PLACEHOLDER;
      range = document.createRange();
      range.setStart(target.firstChild, 0);
      range.collapse(true);
    } else {
      // 优先按双击位置定位，光标与渲染出来的文字对齐一致 / prefer the clicked point
      var nativeEvent = event && (event.originalEvent || event);
      if (nativeEvent && typeof nativeEvent.clientX === 'number' && typeof nativeEvent.clientY === 'number' &&
          (nativeEvent.clientX !== 0 || nativeEvent.clientY !== 0)) {
        var pointRange = rangeFromPoint(nativeEvent.clientX, nativeEvent.clientY);
        if (pointRange && pointRange.startContainer &&
            (pointRange.startContainer === target || target.contains(pointRange.startContainer))) {
          range = pointRange;
          range.collapse(true);
        }
      }
      // 无坐标（键盘 Enter 触发）或取点失败时，光标放到内容末尾而不是元素 0 偏移
      if (!range) {
        range = document.createRange();
        range.selectNodeContents(target);
        range.collapse(false);
      }
    }

    selection.removeAllRanges();
    selection.addRange(range);
  }

  function enterCellEdit($cell, event) {
    if (!$cell || !$cell.length) { return; }
    if (event && event._efCellEditHandled) { return; }
    if (event) { event._efCellEditHandled = true; }

    var $contentDiv = $cell.find('.cell-content').first();
    var $target = $contentDiv.length ? $contentDiv : $cell;
    var target = $target[0];
    if (!target) { return; }

    $target.attr('contenteditable', 'true').css('cursor', 'text');
    if ($contentDiv.length) {
      $contentDiv.css('min-height', '30px');
    }
    $cell.attr('data-cell-active', 'true');

    // 先准备占位内容再聚焦，最后设置选区 / prepare content, focus, then apply the caret range
    var strippedText = target.textContent.split(CELL_CARET_PLACEHOLDER).join('');
    if (strippedText === '' && !hasNonTextContent(target)) {
      target.textContent = CELL_CARET_PLACEHOLDER;
    }
    $target.focus();
    placeCaretInTarget(target, event);
  }

  // 编辑中删空内容时补回零宽占位，避免光标跳回最左侧
  // Re-add the zero-width placeholder when the cell is emptied while editing.
  $canvas.on('input', '.ef-table .cell-content[contenteditable="true"], .ef-table td[contenteditable="true"], .ef-table th[contenteditable="true"]', function (event) {
    if (event.originalEvent && event.originalEvent.isComposing) { return; }
    var target = this;
    var strippedText = target.textContent.split(CELL_CARET_PLACEHOLDER).join('');
    if (strippedText !== '' || hasNonTextContent(target)) { return; }
    target.textContent = CELL_CARET_PLACEHOLDER;
    if (document.activeElement === target && window.getSelection && document.createRange) {
      var range = document.createRange();
      range.setStart(target.firstChild, 0);
      range.collapse(true);
      var selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
  });

  // 失焦退出编辑并清理占位 / exit edit mode and clean the placeholder on focusout.
  $(document).on('focusout', '.ef-table .cell-content[contenteditable="true"], .ef-table td[contenteditable="true"], .ef-table th[contenteditable="true"]', function () {
    var $cell = $(this).is('td, th') ? $(this) : $(this).closest('td, th');
    if ($cell.length) { leaveCellEdit($cell); }
  });

  // 绑定表格事件的公共方法
  function bindTableEvents() {
    // 重新绑定表格单元格选择事件
    $('.ef-table td, .ef-table th').off('mousedown mousemove click dblclick blur mouseover');
    
    // 处理表格单元格点击事件，点击单元格
    $canvas.off('click', '.ef-table td').on('click', '.ef-table td', function(event) {
      const $currentCell = $(this);
      const $allEditableCells = $('.ef-table .cell-content[contenteditable="true"]');

      // 同步视图编辑器工具栏的按钮状态
      if (window.viewEditor && window.viewEditor.toolbar && window.viewEditor.toolbar.syncToolbarButtonStates) {
        window.viewEditor.toolbar.syncToolbarButtonStates($currentCell);
      }
      
      // 如果点击的是当前正在编辑的单元格内容，不做任何处理
      const $contentDiv = $currentCell.find('.cell-content');
      if ($contentDiv.length && $contentDiv.attr('contenteditable') === 'true') {
        return;
      }

      // 得到当前单元格的表格
      const $table = $currentCell.closest('table');
      clearSelection($table);

      // 标记当前单元格为活动状态
      $currentCell.attr('data-cell-active', 'true');
      
      // 只把被点击的可见单元格加入选中集；隐藏的合并占位单元格不是独立逻辑列，
      // 其可视区域已由所在可见单元格的矩形覆盖，不得单独进入选中集。
      // Only the clicked visible cell joins the selection; hidden merged placeholders are not
      // independent logical columns and are covered by the visible cell's own rectangle.
      showSelectionBorder($currentCell);
    });
    
    // 重新绑定表格组件的多选事件
    $('.ef-table-component').each(function() {
      const $component = $(this);
      bindTableComponentEvents($component);
    });
  }
  
  // 绑定单个表格组件的事件
  function bindTableComponentEvents($component) {
    let isSelecting = false;
    let startCell = null;
    let selectedCells = [];
    let startRowIndex = -1;
    let startColIndex = -1;
    let isSelected = false;
    let selectedRange = null;
    let multiSelectRanges = [];
    
    // 获取单元格的行列索引
    function getCellIndex(cell) {
      const $cell = $(cell);
      const $row = $cell.parent();

      // 逻辑列索引 = 该行中该单元格之前“可见单元格”的数量（隐藏的合并占位单元格不占逻辑列）
      // Logical column index = number of visible cells before it (hidden merged placeholders don't count).
      let logicalColIndex = 0;
      $row.find('td, th').each(function() {
        if (this === cell) {
          return false; // 找到目标单元格，停止循环
        }

        const $currentCell = $(this);
        if ($currentCell.attr('data-merged') || $currentCell.css('display') === 'none') {
          return; // 隐藏占位不占逻辑列
        }
        logicalColIndex += 1;
      });

      return {
        row: $row.index(),
        col: logicalColIndex,
        domIndex: $cell.index() // DOM中的实际索引
      };
    }

    // 选择区域内的所有单元格
    function selectCellsInRange(startCell, endCell, isMultiSelect = false) {
      const start = getCellIndex(startCell);
      const end = getCellIndex(endCell);
      const minRow = Math.min(start.row, end.row);
      const maxRow = Math.max(start.row, end.row);
      const minCol = Math.min(start.col, end.col);
      const maxCol = Math.max(start.col, end.col);
      
      // 如果不是多选模式，清除之前的选择
      if (!isMultiSelect) {
        clearSelection($component);
      }
      
      const selectedCells = [];
      $component.find('tr').each(function(rowIndex) {
        if (rowIndex >= minRow && rowIndex <= maxRow) {
          // 计算当前行的逻辑列映射
          let logicalColIndex = 0;
          $(this).find('td, th').each(function() {
            const $cell = $(this);
            const colspan = parseInt($cell.attr('colspan')) || 1;
            const rowspan = parseInt($cell.attr('rowspan')) || 1;
            const isHiddenCol = $cell.attr('data-merged') || $cell.css('display') === 'none';

            // 隐藏的合并占位单元格不占逻辑列 / hidden merged placeholders don't occupy a logical column
            if (isHiddenCol) { return; }

            // 每个可见单元格 = 1 逻辑列 / each visible cell is one logical column
            const cellStartCol = logicalColIndex;
            const cellEndCol = logicalColIndex;

            // 检查当前单元格的逻辑列是否在选择范围内
            if (cellStartCol >= minCol && cellStartCol <= maxCol) {
              // 只清除没有手动设置边框的单元格
              if (!$cell.attr('data-custom-border')) {
                $cell.css({
                  'border': '1px dashed #d5d8dc',
                  'border-width': '1px',
                  'border-style': 'dashed',
                  'border-color': '#d5d8dc'
                });
              }
              
              $cell.attr('data-cell-active', 'true');
              selectedCells.push($cell[0]);
              
              // rowspan：在覆盖的其它行、相同“可见列”处补选（隐藏占位不选）
              // rowspan: also select the same visible column in covered rows (hidden placeholders excluded).
              if (rowspan > 1) {
                for (let r = 1; r < rowspan; r++) {
                  const $targetRow = $component.find('tr').eq(rowIndex + r);
                  if (!$targetRow.length) { continue; }
                  let tCol = 0;
                  $targetRow.find('td, th').each(function () {
                    const $tc = $(this);
                    if ($tc.attr('data-merged') || $tc.css('display') === 'none') { return; }
                    if (tCol === logicalColIndex) {
                      if (!$tc.attr('data-custom-border')) {
                        $tc.css({
                          'border': '1px dashed #d5d8dc',
                          'border-width': '1px',
                          'border-style': 'dashed',
                          'border-color': '#d5d8dc'
                        });
                      }
                      $tc.attr('data-cell-active', 'true');
                      selectedCells.push($tc[0]);
                    }
                    tCol += 1;
                  });
                }
              }
            }
            
            logicalColIndex += 1;
          });
        }
      });
      
      // 对整个选中区域显示选择边框
      if (selectedCells.length > 0) {
        showSelectionBorder(selectedCells);
        $(document).trigger('cell-selection-changed');
      }
    }
    
    // 添加函数来重新渲染所有多选区域
    function renderAllSelections() {
      clearSelection($component);
      multiSelectRanges.forEach(range => {
        if (range.startCell && range.endCell) {
          selectCellsInRange(range.startCell, range.endCell, true);
        }
      });
    }
    
    // 鼠标按下时开始选择
    $component.find('td, th').off('mousedown').on('mousedown', function(e) {
      // 单元格内嵌入的控件由控件自身处理（选中/拖动），不启动单元格框选
      // Embedded controls handle their own selection/drag; do not start cell range selection.
      var $embedded = $(e.target).closest('.ef-component');
      if ($embedded.length && !$embedded.hasClass('ef-table-component')) { return; }
      // 如果单元格处于编辑状态，允许默认的文本选择行为
      const $contentDiv = $(this).find('.cell-content');
      if (($contentDiv.length && $contentDiv.attr('contenteditable') === 'true') || 
          $(this).attr('contenteditable') === 'true') {
        // 在编辑模式下，不阻止默认行为，允许文本选择
        return;
      }
      
      // 检查是否点击在拖拽手柄上
      if ($(e.target).hasClass('column-resize-handle') || 
          $(e.target).hasClass('left-resize-handle') ||
          $(e.target).hasClass('row-resize-handle') ||
          $(e.target).hasClass('resize-handle-corner')) {
        return;
      }
      
      e.preventDefault();
      isSelecting = true;
      startCell = this;
      
      // 检查是否按住了Ctrl(Windows/Linux)或Command(macOS)键
      const isMultiSelect = e.ctrlKey || e.metaKey;
      
      if (!isMultiSelect) {
        // 单选模式：清除之前的选择
        clearSelection($component);
        multiSelectRanges = [];
      } else {
        // 多选模式：检查当前单元格是否已经在选中区域内
        const clickedCellInSelection = $(this).attr('data-cell-active') === 'true';
        if (clickedCellInSelection) {
          // 如果点击的是已选中的单元格，不清除选择，允许继续拖拽
          return;
        }
      }
      
      const indices = getCellIndex(this);
      startRowIndex = indices.row;
      startColIndex = indices.col;
      isSelected = true;
    });

    // 鼠标移动时更新选择范围
    $component.find('td, th').off('mousemove').on('mousemove', function(e) {
      if (isSelecting) {
        const isMultiSelect = e.ctrlKey || e.metaKey;
        if (isMultiSelect) {
          // 多选模式：重新渲染所有已保存的区域，然后添加当前拖拽区域
          clearSelection($component);
          // 重新渲染之前保存的所有区域
          multiSelectRanges.forEach(range => {
            selectCellsInRangeForNewComponent(range.startCell, range.endCell, true);
          });
          // 添加当前拖拽的区域
          selectCellsInRange(startCell, this, true);
        } else {
          // 单选模式：只显示当前拖拽的区域
          selectCellsInRange(startCell, this, false);
        }
      }
    });

    // 将事件绑定到组件级别
    $component.off('click').on('click', function(e) {
      const $target = $(e.target);
      // 只有当点击的不是表格内容且不是在多选模式下时才清空选区
      if (!$target.closest('.ef-table').length && !(e.ctrlKey || e.metaKey)) {
        clearSelection($component);
        isSelected = false;
        selectedRange = null;
        multiSelectRanges = [];
      }
    });
    
    // 单独处理单元格点击事件
    $component.find('td, th').off('click').on('click', function(e) {
      const isMultiSelect = e.ctrlKey || e.metaKey;
      if (!isMultiSelect && !isSelecting) {
        // 单选模式且不在拖拽状态：选中当前单元格
        clearSelection($component);
        multiSelectRanges = [];
        
        const $currentCell = $(this);
        $currentCell.attr('data-cell-active', 'true');
        
        showSelectionBorder($currentCell);
      }
    });
    
    // 双击进入编辑模式
    $component.find('th, td').off('dblclick').on('dblclick', function(event) {
      if (event._efCellEditHandled) { return; }
      clearSelection($component); // 清除已有的选中效果
      enterCellEdit($(this), event);
    });
    
    // 鼠标松开时结束选择
    $(document).off('mouseup.tableComponent').on('mouseup.tableComponent', function(e) {
      if (isSelecting && startCell) {
        const isMultiSelect = e.ctrlKey || e.metaKey;
        if (isMultiSelect) {
          // 多选模式：保存当前选择区域
          const endCell = document.elementFromPoint(e.clientX, e.clientY);
          if (endCell && $(endCell).closest('.ef-table').length) {
            const currentRange = {
              startCell: startCell,
              endCell: endCell
            };
            multiSelectRanges.push(currentRange);
            // 重新渲染所有选择区域
            renderAllSelections();
          }
        } else {
          // 单选模式：清除多选区域
          multiSelectRanges = [];
        }
        if (selectedCells.length > 0) {
          selectedRange = {
            startCell: startCell,
            endCell: selectedCells[selectedCells.length - 1]
          };
        }
      }
      isSelecting = false;
      startCell = null;
    });
  }

  // 给canvas添加点击事件，处理空白区域点击
  $canvas.on('click', function(event) {
    // 检查点击的是否是canvas本身（空白区域）
    if (event.target === this) {
      // 清除所有表格单元格的选中状态（包括th和td元素）
      $('.ef-table th, .ef-table td').each(function() {
        const $cell = $(this);
        // 只清除没有手动设置边框的单元格
        if (!$cell.attr('data-custom-border')) {
          $cell.css({
            'border': '1px dashed #d5d8dc', 
            'border-top': '1px dashed #d5d8dc',
            'border-bottom': '1px dashed #d5d8dc',
            'border-left': '1px dashed #d5d8dc',
            'border-right': '1px dashed #d5d8dc'
          });
        }

        $cell.css({'outline': 'none'});  // 清除临时选取外部的蓝色边框
        $cell.removeAttr('data-cell-active');
      });
      
      // 隐藏所有选择边框图层
      hideSelectionBorder();
      
      // 移除所有section的active状态
      $('.section').removeClass('active');
    }
  });

  // 处理表格单元格点击事件，点击单元格
  $canvas.on('click', '.ef-table td', function(event) {
    const $currentCell = $(this);
    const $allEditableCells = $('.ef-table .cell-content[contenteditable="true"]');
    const $contentDiv = $currentCell.find('.cell-content');

    // 同步视图编辑器工具栏的按钮状态
    window.viewEditor.toolbar.syncToolbarButtonStates($currentCell);
    
    // 如果点击的是当前正在编辑的单元格内容，不做任何处理
    if ($contentDiv.length && $contentDiv.attr('contenteditable') === 'true') {
      return;
    }

    // 得到当前单元格的表格
    const $table = $currentCell.closest('table');
    clearSelection($table);

    // 标记当前单元格为活动状态
    $currentCell.attr('data-cell-active', 'true');
    
    showSelectionBorder($currentCell);
    $currentCell.focus();
    
    // 移除其他单元格的可编辑状态（并清理编辑期占位）
    $allEditableCells.each(function () {
      const $editableCell = $(this).is('td, th') ? $(this) : $(this).closest('td, th');
      if ($editableCell.length) {
        leaveCellEdit($editableCell);
      } else {
        $(this).removeAttr('contenteditable');
      }
    });
    
    // 触发单元格选择变化事件，更新split-cells按钮状态
    $(document).trigger('cell-selection-changed');
  });
  
  // 添加双击事件处理，使单元格可编辑
  $canvas.on('dblclick', '.ef-table td, .ef-table th', function(event) {
    enterCellEdit($(this), event);
  });
  
  // 添加键盘事件处理，当单元格处于编辑状态时按回车键取消编辑
  $canvas.on('keydown', function(event) {
    const contentDiv = $(this).find('.ef-table .cell-content[contenteditable="true"]');
    let currentCell = $(contentDiv).parent();

    if (contentDiv.length > 0 && contentDiv.attr('contenteditable') === 'true') {
      // 如果按下的是esc，取消编辑
      if (event.key === 'Escape' || event.keyCode === 27) {
        event.preventDefault();
        
        // 取消编辑状态
        leaveCellEdit(currentCell);
        hideSelectionBorder();
        contentDiv.blur();
        currentCell.blur();
        
        // 恢复到单击时的状态
        currentCell.attr('data-cell-active', 'true');
        showSelectionBorder(currentCell);
      }
    }
  });

  // 初始化页面时调用一次初始化函数
  initDraggableDroppable();

  // 页面加载时添加全局CSS规则来覆盖jQuery UI自动添加的position: relative样式
  if ($('#ui-draggable-override-style').length === 0) {
    $('<style id="ui-draggable-override-style">')
      .prop('type', 'text/css')
      .html('.ui-draggable:not(.being-dragged) { position: static !important; }')
      .appendTo('head');
  }

  let preventBlur = false;

  // 当 [contenteditable="true"] 失去焦点时，检查标志来决定是否隐藏
  $(document).on('blur', '[contenteditable="true"]', function () {
    if (!preventBlur) {
      $(this).closest('.ef-text-component')
        .css('border', 'none')
        .find('.ef-component-labels').hide();
    }
    // 重置标志
    preventBlur = false;
  });
  
  // 当 [contenteditable="true"] 获得焦点时显示
  $(document).on('focus', '[contenteditable="true"]', function () {
    $(this).closest('.ef-text-component')
      .css('border', '1px solid #116dff')
      .find('.ef-component-labels').show();
  });

  // 暴露bindTableEvents方法到全局
  window.viewEditor = window.viewEditor || {};
  Object.assign(window.viewEditor, {
    bindTableEvents: bindTableEvents,
    bindTableComponentEvents: bindTableComponentEvents,
    enterCellEdit: enterCellEdit,
    leaveCellEdit: leaveCellEdit,
    stripCellCaretPlaceholder: stripCellCaretPlaceholder
  });
});
