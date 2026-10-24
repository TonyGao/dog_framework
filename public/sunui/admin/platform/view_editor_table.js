$(document).ready(function () {
  let alert = window.alert;
  let $canvas = $('.canvas');

    // 显示选择边框的函数
  function showSelectionBorder(cells) {
    const $cells = $(cells);
    if ($cells.length === 0) return;
    
    // 边框元素挂在表格组件下（.table-container 为 display:contents，不能作包含块）
    // The border lives under the table component; .table-container is display:contents and
    // cannot be the containing block.
    const $tableContainer = $cells.closest('.ef-table-component').length
      ? $cells.closest('.ef-table-component')
      : $cells.closest('.table-container');
    const $table = $cells.closest('table');
    if ($tableContainer.length === 0 || $table.length === 0) return;

    // 统一用视口坐标计算选区，最后再测量边框自身包含块的原点来定位，
    // 无论 .ef-table-component 是否为定位元素都不会错位。
    // Compute the region in viewport coordinates, then measure the border's containing-block
    // origin at placement time so it is correct regardless of positioning context.
    function viewportRect(el) {
      const r = el.getBoundingClientRect();
      return { top: r.top, left: r.left, bottom: r.bottom, right: r.right };
    }
    
    // 计算选区最外围的位置（相对于表格容器）
    let top = Infinity, left = Infinity, bottom = -Infinity, right = -Infinity;
    const processedCells = new Set();
    
    $cells.each(function () {
      const $cell = $(this);
      
      // 如果是隐藏的合并单元格，需要找到对应的主合并单元格
      if ($cell.attr('data-merged') || $cell.css('display') === 'none') {
        // 查找对应的主合并单元格
        const rowIndex = $cell.closest('tr').index();
        const cellIndex = $cell.index();
        const $table = $cell.closest('table');
        
        // 在同一行或之前的行中查找包含此位置的合并单元格
        let $mainCell = null;
        $table.find('tr').each(function(trIndex) {
          if (trIndex > rowIndex) return false; // 只查找当前行及之前的行
          
          $(this).find('td, th').each(function() {
            const $candidate = $(this);
            const candidateRowspan = parseInt($candidate.attr('rowspan') || 1);
            const candidateColspan = parseInt($candidate.attr('colspan') || 1);
            const candidateRowIndex = $candidate.closest('tr').index();
            const candidateCellIndex = $candidate.index();
            
            // 检查当前隐藏单元格是否在这个候选单元格的合并范围内
            if (candidateRowIndex <= rowIndex && 
                candidateRowIndex + candidateRowspan > rowIndex &&
                candidateCellIndex <= cellIndex && 
                candidateCellIndex + candidateColspan > cellIndex &&
                !$candidate.attr('data-merged')) {
              $mainCell = $candidate;
              return false; // 找到了，退出循环
            }
          });
          
          if ($mainCell) return false; // 找到了，退出外层循环
        });
        
        if ($mainCell && !processedCells.has($mainCell[0])) {
          processedCells.add($mainCell[0]);
          
          const r = viewportRect($mainCell[0]);
          top = Math.min(top, r.top);
          left = Math.min(left, r.left);
          bottom = Math.max(bottom, r.bottom);
          right = Math.max(right, r.right);
        }
      } else {
        // 处理可见单元格
        if (!processedCells.has(this)) {
          processedCells.add(this);
          
          const r = viewportRect(this);
          top = Math.min(top, r.top);
          left = Math.min(left, r.left);
          bottom = Math.max(bottom, r.bottom);
          right = Math.max(right, r.right);
        }
      }
    });
    
    // 如果没有有效的边界，直接返回
    if (top === Infinity || left === Infinity || bottom === -Infinity || right === -Infinity) {
      return;
    }
    
    // 获取表格的边界（与单元格同一视口参考系），确保边框不超出表格范围
    const tableRect = viewportRect($table[0]);
    
    // 限制边框在表格范围内
    top = Math.max(top, tableRect.top);
    left = Math.max(left, tableRect.left);
    bottom = Math.min(bottom, tableRect.bottom);
    right = Math.min(right, tableRect.right);
    
    // 确保边框尺寸有效
    if (right <= left || bottom <= top) return;
    
    // 获取或创建选择边框div
    let $borderDiv = $tableContainer.find('.selection-border');
    if ($borderDiv.length === 0) {
      $borderDiv = $('<div class="selection-border"></div>');
      $tableContainer.append($borderDiv);
    }

    // 两段式定位：先归零测出包含块原点，再按目标视口位置放置（兼容任意定位上下文）。
    // Two-pass placement: zero the border to measure its containing-block origin, then place it
    // at the target viewport position (works for any positioning context).
    $borderDiv.css({ position: 'absolute', top: 0, left: 0, width: 0, height: 0, border: 'none', 'background-color': 'transparent', display: 'block' });
    const origin = $borderDiv[0].getBoundingClientRect();
    $borderDiv.css({
      top: (top - origin.top) + 'px',
      left: (left - origin.left) + 'px',
      width: (right - left) + 'px',
      height: (bottom - top) + 'px',
      'box-sizing': 'border-box',
      border: '2px solid rgb(0, 123, 255)',
      'background-color': 'rgba(0, 123, 255, 0.1)',
      'pointer-events': 'none',
      'z-index': 1000,
      display: 'block'
    });
  }

  // 隐藏选择边框的函数
  function hideSelectionBorder(container) {
    if (container) {
      container.find('.selection-border').hide();
    } else {
      $('.selection-border').hide();
    }
  }

  window.viewEditor = window.viewEditor || {};
  Object.assign(window.viewEditor, {
    hideSelectionBorder: hideSelectionBorder,
    showSelectionBorder: showSelectionBorder,
  })
})