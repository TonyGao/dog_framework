$(document).ready(function () {
  let alert = window.alert;
  let $canvas = $('.canvas');
  makeComponentDraggable = window.viewEditor.makeComponentDraggable;
  showSelectionBorder = window.viewEditor.showSelectionBorder;
  reinitializeDroppables = window.viewEditor.reinitializeDroppables;

  // 生成唯一ID的函数
  function generateUniqueId () {
    return Math.random().toString(36).substr(2, 9);
  }

  /**
   * 单元格是否为空：没有文字、没有控件/媒体。
   * 只有空单元格允许拖入控件；有文字或已有控件的单元格不接受放置。
   *
   * Whether a table cell is empty (no text, no control/media). Only empty cells accept drops.
   */
  function efIsEmptyTableCell($cell) {
    if (!$cell || !$cell.length) { return false; }
    var $td = $cell.is('td, th') ? $cell : $cell.closest('td, th');
    var $scope = $td.length ? $td.find('.cell-content').first() : $cell;
    if (!$scope.length) { $scope = $td.length ? $td : $cell; }
    if ($scope.find('.ef-form-widget, .ef-form-label, .ef-component, table').length) { return false; }
    if ($scope.find('img, video, audio, iframe, picture').length) { return false; }
    var text = String($scope.text() || '').replace(/\u00a0/g, ' ').trim();
    return text === '';
  }
  window.efIsEmptyTableCell = efIsEmptyTableCell;

  function transformSection (section) {
    section.css({ 'background-color': 'white' }); // 移除 background-color 样式
    section.children('.section-content').css({ 'background-color': 'white', 'min-height': '0px' }); // 清除子元素的背景色
  }

  // section 头部添加按钮点击事件，打开添加布局弹窗
  let sectionId;
  $('#canvas').on('click', '.btn-add', function () {
    sectionId = $(this).closest('.section').attr('id');
    $('#structureModal').css('display', 'flex');
  });

  // 处理 section 的关闭逻辑
  // TODO: 这里的历史记录有待完善
  $canvas.on('click', '.btn-close', function () {
    let $section = $(this).closest('.section');
    let sectionId = $section.attr('id');

    // 记录撤销重做状态
    if (window.undoRedoManager) {
      window.undoRedoManager.recordAction('remove_section', {
        sectionId: sectionId,
        sectionHtml: $section[0].outerHTML
      });
    }

    $section.remove();
  });

  let full24 = `
  	<div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%">
      <div class="ef-col-24 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center;border: 1px dashed #d5d8dc">
      </div>
	  </div>
  `;

  let halfAndHalf = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%">
      <div class="ef-col-12 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc">
      </div>
      <div class="ef-col-12 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc">
      </div>
    </div>
  `;

  let trisect = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%">
      <div class="ef-col-8 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc">
      </div>
      <div class="ef-col-8 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc">
      </div>
      <div class="ef-col-8 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc">
      </div>
    </div>
  `;

  let fourEqualParts = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%">
      <div class="ef-col-6 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc"></div>
      <div class="ef-col-6 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc"></div>
      <div class="ef-col-6 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc"></div>  
      <div class="ef-col-6 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc"></div>
    </div>
  `;

  let eightSixteen = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%">
      <div class="ef-col-8 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col-16 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
    </div>
  `;

  let sixteenEight = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%">
      <div class="ef-col-16 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col-8 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
    </div>
`;

  let sixSixTwelve = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%">
      <div class="ef-col-6 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col-6 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col-12 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
    </div>
  `;

  let twelveSixSix = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%">
      <div class="ef-col-12 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col-6 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col-6 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
    </div>
  `;

  let sixTwelveSix = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%">
      <div class="ef-col-6 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col-12 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col-6 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
    </div>
  `;

  let fiveEqualParts = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%; --columns: 5;">
      <div class="ef-col ef-col-auto item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col ef-col-auto item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col ef-col-auto item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col ef-col-auto item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col ef-col-auto item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
    </div>
  `;

  let sixEqualParts = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%;">
      <div class="ef-col-4 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc"></div>
      <div class="ef-col-4 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc"></div>
      <div class="ef-col-4 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc"></div>
      <div class="ef-col-4 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc"></div>
      <div class="ef-col-4 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc"></div>
      <div class="ef-col-4 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc"></div>
    </div>
  `;

  let fourSixteenFour = `
    <div class="ef-row ef-row-align-start ef-row-justify-start" style="width: 100%">
      <div class="ef-col-4 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col-16 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
      <div class="ef-col-4 item-block" style="min-height: 68px; line-height: 68px; color: white; text-align: center; border: 1px dashed #d5d8dc""></div>
    </div>
  `;

  // 点击选取添加到section的布局
  $('.ef-col-item').on('click', function (event) {
    $('#structureModal').hide();
    let itemId = $(this).attr('id');
    transformSection($('#' + sectionId));
    if (itemId === 'full-24') {
      $('#' + sectionId + ' .section-content').append(full24);
    }

    if (itemId === 'half-and-half') {
      $('#' + sectionId + ' .section-content').append(halfAndHalf);
    }

    if (itemId === 'trisect') {
      $('#' + sectionId + ' .section-content').append(trisect);
    }

    if (itemId === 'four-equal-parts') {
      $('#' + sectionId + ' .section-content').append(fourEqualParts);
    }

    if (itemId === 'eight-sixteen') {
      $('#' + sectionId + ' .section-content').append(eightSixteen);
    }

    if (itemId === 'sixteen-eight') {
      $('#' + sectionId + ' .section-content').append(sixteenEight);
    }

    if (itemId === 'six-six-twelve') {
      $('#' + sectionId + ' .section-content').append(sixSixTwelve);
    }

    if (itemId === 'twelve-six-six') {
      $('#' + sectionId + ' .section-content').append(twelveSixSix);
    }

    if (itemId === 'six-twelve-six') {
      $('#' + sectionId + ' .section-content').append(sixTwelveSix);
    }

    if (itemId === 'five-equal-parts') {
      $('#' + sectionId + ' .section-content').append(fiveEqualParts);
    }

    if (itemId === 'six-equal-parts') {
      $('#' + sectionId + ' .section-content').append(sixEqualParts);
    }

    if (itemId === 'four-sixteen-four') {
      $('#' + sectionId + ' .section-content').append(fourSixteenFour);
    }

    $canvas = $('.canvas');
    // 确保新添加的 item-block 能被拖拽
    reinitializeDroppables();
  })

  // 定义组件模板（假设已经存在）
  let textPlaceHolder = t('viewEditorComponentsJs.js1');
  const componentTemplates = {
    text: {
      template: `
      <div id="ef-text-comp-{uniqueId}" class="ef-component ef-text-component ef-text ef-text-comp-{uniqueId}" style="width:100%">
        <span class="ef-component-labels ef-label-small label-above-line label-top" style="left: 0px">
          <span class="ef-label-comp-type draggable">
            <span>Text</span>
          </span>
        </span>
        <div class="font_2 ef-rich-text editable" style="font-size:64px;color:#000;" contenteditable="true" data-placeholder="${t('viewEditorComponentsJs.js2')}">${textPlaceHolder}</div>
      </div>`,
      width: 512, // 模板的预期宽度
      height: 68 // 模板的预期高度
    },
    // 表格组件模板
    table: {
      template: `
      <div id="ef-table-comp-{uniqueId}" class="ef-component ef-table-component ef-table-comp-{uniqueId}" style="position: static; overflow-x: auto; overflow-y: hidden;">
        <span class="ef-component-labels ef-label-small label-above-line label-top table-label" style="left: 0px">
          <span class="ef-label-comp-type">
            <span>Table</span>
          </span>
        </span>
        <div class="table-container" style="position: relative;">
          <table class="ef-table" ef-table-hotkeys style="width: fit-content;">
            <thead>
              <tr style="height: 30px;">
                <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${t('viewEditorComponents.m15')}</th>
                <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${t('viewEditorComponents.m16')}</th>
                <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${t('viewEditorComponents.m17')}</th>
              </tr>
            </thead>
            <tbody>
              <tr style="height: 30px;">
                <td style="border: 1px solid #ddd; padding: 8px;" tabindex="0" data-cell-active="false">${t('viewEditorComponents.m18')}</td>
                <td style="border: 1px solid #ddd; padding: 8px;" tabindex="0" data-cell-active="false">${t('viewEditorComponents.m19')}</td>
                <td style="border: 1px solid #ddd; padding: 8px;" tabindex="0" data-cell-active="false">${t('viewEditorComponents.m20')}</td>
              </tr>
              <tr style="height: 30px;">
                <td style="border: 1px solid #ddd; padding: 8px;" tabindex="0" data-cell-active="false">${t('viewEditorComponents.m21')}</td>
                <td style="border: 1px solid #ddd; padding: 8px;" tabindex="0" data-cell-active="false">${t('viewEditorComponents.m22')}</td>
                <td style="border: 1px solid #ddd; padding: 8px;" tabindex="0" data-cell-active="false">${t('viewEditorComponents.m23')}</td>
              </tr>
            </tbody>
          </table>
          <div class="selection-border" style="display: none; position: absolute; border: 2px solid #007bff; pointer-events: none; z-index: 1000;"></div>
        </div>
      </div>`,
      width: 600, // 表格的预期宽度
      height: 200 // 表格的预期高度
    }
    // 可以添加更多组件类型
  };

  // 表单控件：可从组件库拖拽到画布中的表格单元格内（明细表等结构类控件不适用，保持点击创建）
  // Form controls can be dragged from the palette into a table cell; structural controls like the
  // detail collection stay click-to-create.
  var EF_CELL_DROP_EXCLUDE = ['collection'];

  /** 创建一个控件节点 / build a form widget node for the palette drag */
  function createDraggedWidget(fieldType, fieldName) {
    // 合并后的「文本」按展示文本落地，占满单元格
    // Merged "Text" is a display text and fills the cell.
    var canvasType = (fieldType === 'textBlock') ? 'descriptionText' : fieldType;
    var $widget = $('<div class="ef-component ef-form-widget"></div>')
      .attr('data-field-type', canvasType)
      .attr('data-field-name', fieldName);
    if (fieldType === 'textBlock') {
      $widget.addClass('ef-text-block').css({ width: '100%', display: 'flex' });
    }
    if (window.efFormWidgetHtml) { $widget.append(window.efFormWidgetHtml(fieldType)); }
    return $widget;
  }

  /** 鼠标位置在 section 内容区内的坐标 / pointer position inside section content */
  function dropPointInSection($section, clientX, clientY) {
    if (!$section || !$section.length) { return { x: 0, y: 0 }; }
    var el = $section[0];
    var rect = el.getBoundingClientRect();
    return { x: clientX - rect.left + el.scrollLeft, y: clientY - rect.top + el.scrollTop };
  }

  /**
   * 组件库字段拖拽预览：用真实控件预览 HTML 作为浮动影子，展示基本样式。
   * Drag preview for palette fields: a floating ghost rendered with the real widget preview HTML.
   */
  function createFieldDragPreview(fieldType) {
    var $preview = $('<div class="ef-drag-field-preview"></div>');
    var $widget = createDraggedWidget(fieldType, '');
    // 通用范围选择器（公司/职务级别/岗位）的画布预览是空容器，拖拽预览改用静态外观
    // Scope-selector previews are empty containers; render a static shell for the drag ghost.
    var scopePlaceholders = {
      company: t('formControl.pickCompany'),
      positionLevel: t('formControl.pickPositionLevel'),
      position: t('formControl.pickPosition')
    };
    if (scopePlaceholders[fieldType]) {
      var $scopeInput = $('<span class="scope-input" style="min-height: 36px;"></span>');
      $('<input type="text" class="scope-search" readonly tabindex="-1">')
        .attr('placeholder', scopePlaceholders[fieldType])
        .appendTo($scopeInput);
      $('<button type="button" class="scope-search-btn" tabindex="-1" aria-hidden="true"><i class="fa-solid fa-magnifying-glass"></i></button>')
        .appendTo($scopeInput);
      $widget.empty().append($scopeInput);
    }
    $preview.append($widget);
    $('body').append($preview);
    return $preview;
  }

  /** 让拖拽预览跟随鼠标并限制在视口内 / keep the drag preview near the pointer and inside the viewport */
  function positionFieldDragPreview($preview, clientX, clientY) {
    if (!$preview || !$preview.length) { return; }
    var offset = 14;
    var width = $preview.outerWidth() || 220;
    var height = $preview.outerHeight() || 40;
    var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 1024;
    var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 768;
    var left = Math.min(clientX + offset, Math.max(8, viewportWidth - width - 8));
    var top = Math.min(clientY + offset, Math.max(8, viewportHeight - height - 8));
    $preview.css({
      left: Math.max(8, left) + 'px',
      top: Math.max(8, top) + 'px'
    });
  }

  $('.designer-palette').on('mousedown', '.palette-item[data-kind="field"]', function (e) {
    var $item = $(this);
    var fieldType = $item.attr('data-field-type');
    if (!fieldType || EF_CELL_DROP_EXCLUDE.indexOf(fieldType) !== -1) return;
    e.preventDefault();

    var preview = createFieldDragPreview(fieldType);
    positionFieldDragPreview(preview, e.clientX, e.clientY);

    $(document).on('mousemove.userdrag', function (moveEvent) {
      positionFieldDragPreview(preview, moveEvent.clientX, moveEvent.clientY);
      $('.ef-drop-hover').removeClass('ef-drop-hover');
      var $under = $(document.elementFromPoint(moveEvent.clientX, moveEvent.clientY));
      var $cell = $under.closest('.ef-table td, .ef-table th');
      if ($cell.length && efIsEmptyTableCell($cell)) {
        $cell.addClass('ef-drop-hover');
      } else if (fieldType === 'graphic') {
        // 图形可以盖在表格/空白处：高亮 section 内容区 / a graphic may be stamped anywhere
        var $section = $under.closest('.section-content');
        if ($section.length) { $section.addClass('ef-drop-hover'); }
      }
    });

    $(document).on('mouseup.userdrag', function (upEvent) {
      $(document).off('mousemove.userdrag mouseup.userdrag');
      preview.remove();
      var $cell = $('.ef-table td.ef-drop-hover, .ef-table th.ef-drop-hover').first();
      var $sectionTarget = $('.section-content.ef-drop-hover').first();
      $('.ef-drop-hover').removeClass('ef-drop-hover');

      var fieldName = (window.efNewFieldName ? window.efNewFieldName(fieldType) : ('f_' + fieldType + '_1'));

      // 图形落在非空单元格/空白处：作为自由定位印章 / graphic dropped outside an empty cell becomes a free stamp
      if ((!$cell.length || !efIsEmptyTableCell($cell)) && fieldType === 'graphic' && $sectionTarget.length) {
        var $freeWidget = createDraggedWidget(fieldType, fieldName);
        $sectionTarget.append($freeWidget);
        var point = dropPointInSection($sectionTarget, upEvent.clientX, upEvent.clientY);
        var $graphicEl = $freeWidget.find('.ef-graphic').first();
        var gw = ($graphicEl.length ? $graphicEl.outerWidth() : 0) || 120;
        var gh = ($graphicEl.length ? $graphicEl.outerHeight() : 0) || 90;
        if (window.efGraphicSetFree) {
          window.efGraphicSetFree($freeWidget, true, {
            x: Math.max(0, point.x - gw / 2),
            y: Math.max(0, point.y - gh / 2)
          });
        }
        $freeWidget.addClass('selected');
        $(document).trigger('componentSelected', [$freeWidget[0]]);
        if (window.efPromptFieldAlias) { window.efPromptFieldAlias(); }
        return;
      }

      if (!$cell.length || !efIsEmptyTableCell($cell)) return;

      var $content = $cell.find('.cell-content').first();
      if (!$content.length) return;

      var $widget = createDraggedWidget(fieldType, fieldName);
      $content.append($widget);
      if (fieldType === 'progress' && window.efInitProgressWidget) { window.efInitProgressWidget($widget); }
      if (fieldType === 'percent' && window.efInitPercentWidget) { window.efInitPercentWidget($widget); }
      // 拖入单元格后立即挂载组织类选择器，避免控件空白、要再点一下才出现
      // Mount org selectors right after dropping into a cell, so the control is visible immediately.
      if (typeof window.efHydrateAllOrgWidgets === 'function') { window.efHydrateAllOrgWidgets(); }

      // 选中新加入的控件
      $('.ef-component').removeClass('selected');
      $widget.addClass('selected');
      $(document).trigger('componentSelected', [$widget[0]]);
      if (window.efPromptFieldAlias) { window.efPromptFieldAlias(); }
    });
  });

  // 使用事件委托，将画布元素设为可拖动（仅 kind=component；表单控件为点击创建）
  $('.designer-palette').on('mousedown', '.palette-item[data-kind="component"]', function (e) {
    e.preventDefault();

    // 获取拖拽的组件类型
    const componentType = $(this).attr('componenttype');
    const templateConfig = componentTemplates[componentType];
    if (!templateConfig) return;

    // 创建虚框，宽高与templateConfig相同
    const placeholder = $('<div class="dragging-placeholder"></div>').css({
      width: templateConfig.width,
      height: templateConfig.height,
      position: 'absolute',
      border: '1px dashed #007bff',
      backgroundColor: 'rgba(0, 123, 255, 0.1)',
      pointerEvents: 'none'
    });

    $('body').append(placeholder);

    $(document).on('mousemove.drag', function (moveEvent) {
      placeholder.css({
        top: moveEvent.pageY - placeholder.height() / 2,
        left: moveEvent.pageX - placeholder.width() / 2
      });
      // 高亮可附着的落点（表格单元格 / section 内容区）/ highlight droppable target
      $('.ef-drop-hover').removeClass('ef-drop-hover');
      var $under = $(document.elementFromPoint(moveEvent.clientX, moveEvent.clientY));
      var $cell = $under.closest('.ef-table td, .ef-table th');
      if ($cell.length) {
        if (efIsEmptyTableCell($cell)) { $cell.addClass('ef-drop-hover'); }
      } else {
        var $sc = $under.closest('.section-content');
        if ($sc.length) { $sc.addClass('ef-drop-hover'); }
      }
    });

    // 创建一个标志变量，用于防止重复处理
    let isProcessed = false;

    $(document).on('mouseup.drag', function () {
      // 如果已经处理过，则直接返回
      if (isProcessed) return;
      isProcessed = true;

      $(document).off('mousemove.drag mouseup.drag');
      placeholder.remove(); // 移除虚框
      $('.ef-drop-hover').removeClass('ef-drop-hover');

      // 有文字或已有控件的单元格不接受控件（表格组件本来就不会放入单元格）
      // Cells with text or an existing control do not accept dropped components.
      if (componentType !== 'table') {
        var $hoveredCell = $('.ef-table td:hover, .ef-table th:hover').first();
        if ($hoveredCell.length && !efIsEmptyTableCell($hoveredCell)) { return; }
      }

      // 检查放置位置：item-block > 表格单元格 > section-content
      // drop target priority: submit block > table cell > section content
      let droppableArea;
      const itemBlock = $('.item-block:hover');
      const cellContent = $('.ef-table .cell-content:hover').first();
      const hoveredCell = $('.ef-table td:hover, .ef-table th:hover').first();
      const sectionContent = $('.section-content:hover');

      if (componentType === 'table') {
        // 表格不放入已有单元格，避免嵌套导致后续表格无法选中单元格
        droppableArea = sectionContent.length ? sectionContent : itemBlock;
      } else if (itemBlock.length) {
        droppableArea = itemBlock;
      } else if (cellContent.length) {
        droppableArea = cellContent;
      } else if (hoveredCell.length) {
        droppableArea = hoveredCell;
      } else if (sectionContent.length) {
        droppableArea = sectionContent;
      }

      if (droppableArea && droppableArea.length) {
        // 如果是表格组件，显示表格模态窗口让用户输入行列数
        if (componentType === 'table') {
          // 保存当前拖放的位置和目标元素
          const dropTarget = droppableArea;

          // 显示表格行列输入模态框
          $('#tableModal').css('display', 'flex');

          // 处理确定按钮点击事件
          // 表格组件创建逻辑抽成可复用函数：便于模态框按钮调用，也便于自动化/手动测试。
          // Table creation extracted into a reusable function, callable from the modal button and for testing.
          window.efCreateTableComponent = function (dropTarget, rows, cols) {

            // 生成表格HTML
            let tableHtml = `
            <table class="ef-table" ef-table-hotkeys 
              data-table-keys='{
                "ctrl+a": "selectAll",
                "cmd+a": "selectAll",
                "ctrl+c": "copy",
                "cmd+c": "copy",
                "ctrl+v": "paste",
                "cmd+v": "paste",
                "tab": "nextCell",
                "shift+tab": "prevCell",
                "up": "moveUp",
                "down": "moveDown",
                "left": "moveLeft",
                "right": "moveRight"
              }' 
              style="width: fit-content; border-collapse: collapse; margin-left: 0px; margin-right: auto;">
              <colgroup>`;

            // 生成colgroup
            const sectionContent = dropTarget.closest('.section-content');
            const sectionWidth = sectionContent.width() - 4;
            const cellWidth = (sectionWidth / cols).toFixed(2);

            for (let i = 0; i < cols; i++) {
              tableHtml += `<col style="width: ${cellWidth}px;">`;
            }

            tableHtml += `</colgroup><tbody>`;

            // 生成表格内容
            for (let i = 0; i < rows; i++) {
              tableHtml += '<tr style="height: 30px;">';
              for (let j = 0; j < cols; j++) {
                tableHtml += `<td style="font-family: 'Microsoft YaHei', Helvetica, Tahoma, Arial, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Heiti SC', 'WenQuanYi Micro Hei', sans-serif; font-size: 14px; font-weight: normal; font-style: normal; text-decoration: none; text-align: left; vertical-align: middle; background-color: transparent; padding: 1px 2px; border: 1px dashed #d5d8dc; white-space: nowrap; width: ${cellWidth}px;" rowspan="1" colspan="1" tabindex="0" data-cell-active="false"><div class="cell-content" contenteditable="false" style="width: 100%; height: 100%; outline: none; border: none; background: transparent; cursor: default; display: flex; justify-content: flex-start; align-items: center;"></div></td>`;
              }
              tableHtml += '</tr>';
            }
            tableHtml += '</tbody></table>';

            // 创建表格组件
            const uniqueId = generateUniqueId();
            const componentHtml = `
              <div id="ef-table-comp-${uniqueId}" class="ef-component ef-table-component ef-table-comp-${uniqueId}" style="position: static; overflow-x: auto; overflow-y: hidden;">
                <span class="ef-component-labels ef-label-small label-above-line label-top" style="left: 0px">
                  <span class="ef-label-comp-type draggable">
                    <span>Table</span>
                  </span>
                </span>
                <div class="table-container" style="position: relative;">
                  ${tableHtml}
                  <div class="selection-border" style="display: none; position: absolute; border: 2px solid #007bff; pointer-events: none; z-index: 1000;"></div>
                </div>
              </div>`;

            const newComponent = $(componentHtml);

            // 设置组件位置并添加到目标位置
            newComponent.css({
              position: 'static !important',
              // 使用!important确保不被jQuery UI覆盖
              left: '',
              top: ''
            }).appendTo(dropTarget);

            // 使新添加的组件可以拖动
            makeComponentDraggable(newComponent);

            // 初始化表格交互功能
            /**
             * isSelecting: 一个标志变量，用于判断当前是否处于选择状态。
             * startCell: 选择开始时的单元格。
             * selectedCells: 存储已选择的单元格的数组。
             * startRowIndex: 选择开始时的行索引。
             * startColIndex: 选择开始时的列索引
             * 
             * isSelecting: 默认为false，当表格被点击时，将其设置为true。
             */
            let isSelecting = false;
            let startCell = null;
            let selectedCells = [];
            let startRowIndex = -1;
            let startColIndex = -1;

            // 获取单元格的行列索引
            function getCellIndex (cell) {
              const $cell = $(cell);
              const $row = $cell.parent();

              // 计算逻辑列索引，考虑合并单元格
              let logicalColIndex = 0;
              $row.find('td, th').each(function (index) {
                if (this === cell) {
                  return false; // 找到目标单元格，停止循环
                }

                const $currentCell = $(this);
                const colspan = parseInt($currentCell.attr('colspan')) || 1;
                logicalColIndex += colspan;
              });

              return {
                row: $row.index(),
                col: logicalColIndex,
                domIndex: $cell.index() // DOM中的实际索引
              };
            }

            // 选择区域内的所有单元格（为新组件定制）
            function selectCellsInRangeForNewComponent (startCell, endCell, isMultiSelect = false) {
              // 构建逻辑网格
              const logicalGrid = buildLogicalGrid(newComponent);
              
              // 使用逻辑网格获取准确的位置
              const start = getCellLogicalPosition(startCell, logicalGrid);
              const end = getCellLogicalPosition(endCell, logicalGrid);
              
              if (!start || !end) return [];
              
              const minRow = Math.min(start.row, end.row);
              const maxRow = Math.max(start.row, end.row);
              const minCol = Math.min(start.col, end.col);
              const maxCol = Math.max(start.col, end.col);

              // 如果不是多选模式，清除之前的选择
              if (!isMultiSelect) {
                clearSelection(newComponent);
              }

              let selectedCells = [];
              
              // 检查起始单元格是否有rowspan，如果有，需要扩展影响范围
              const $startCell = $(startCell);
              const startRowspan = parseInt($startCell.attr('rowspan')) || 1;
              
              // 计算最终的行范围（考虑rowspan扩展）
              let finalMinRow = minRow;
              let finalMaxRow = maxRow;
              
              if (startRowspan > 1) {
                // 扩展行范围到起始单元格的rowspan影响范围
                finalMaxRow = Math.max(finalMaxRow, start.row + startRowspan - 1);
              }
              
              // 在最终的行列范围内标记所有单元格
              for (let rowIndex = finalMinRow; rowIndex <= finalMaxRow; rowIndex++) {
                if (rowIndex < logicalGrid.length && logicalGrid[rowIndex]) {
                  for (let colIndex = minCol; colIndex <= maxCol; colIndex++) {
                    if (colIndex < logicalGrid[rowIndex].length && logicalGrid[rowIndex][colIndex]) {
                      const cellElement = logicalGrid[rowIndex][colIndex];
                      // 确保cellElement是真正的DOM元素，而不是'occupied'字符串
                      if (cellElement && typeof cellElement === 'object' && cellElement.nodeType === 1) {
                        const $cell = $(cellElement);
                        if (!$cell.attr('data-cell-active')) {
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
                        }
                      }
                    }
                  }
                }
              }

              // 显示选择边框
              if (selectedCells.length > 0) {
                showSelectionBorder(selectedCells);
              }

              return selectedCells;
            }

            // 保持选中状态
            let isSelected = false;
            let selectedRange = null;
            let multiSelectRanges = []; // 存储多选的区域

            // 鼠标按下时开始选择 拖动形成单元格选区 步骤1
            newComponent.on('mousedown', 'td, th', function (e) {
              // 单元格内嵌入的控件由控件自身处理（选中/拖动）/ embedded controls handle themselves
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
                clearSelection(newComponent);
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

            // 生成唯一的组件ID用于事件命名空间
            const componentId = 'newComponent_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);

            // 鼠标移动时更新选择范围 - 绑定到document以避免合并单元格的事件冲突 步骤2
            // console.log('准备绑定 mousemove 事件，componentId:', componentId);
            $(document).off('mousemove.' + componentId).on('mousemove.' + componentId, function (e) {
              // console.log('mousemove event triggered, isSelecting:', isSelecting, 'startCell:', startCell); // 添加这行调试
              if (isSelecting && startCell) {
                // 使用elementFromPoint获取鼠标位置下的实际元素
                const elementUnderMouse = document.elementFromPoint(e.clientX, e.clientY);
                const $cellUnderMouse = $(elementUnderMouse).closest('td, th');
                
                // 确保鼠标下的单元格属于当前表格组件
                if ($cellUnderMouse.length && $cellUnderMouse.closest(newComponent).length) {
                  const endCell = $cellUnderMouse[0];
                  const isMultiSelect = e.ctrlKey || e.metaKey;
                  
                  if (isMultiSelect) {
                    // 多选模式：重新渲染所有已保存的区域，然后添加当前拖拽区域
                    clearSelection(newComponent);
                    // 重新渲染之前保存的所有区域
                    multiSelectRanges.forEach(range => {
                      selectCellsInRangeForNewComponent(range.startCell, range.endCell, true);
                    });
                    // 添加当前拖拽的区域
                    selectCellsInRangeForNewComponent(startCell, endCell, true);
                  } else {
                    // 单选模式：只显示当前拖拽的区域
                    selectCellsInRangeForNewComponent(startCell, endCell, false);
                  }
                }
              }
            });

            // 构建表格的逻辑网格，考虑合并单元格
            function buildLogicalGrid(component) {
              const $table = component.find('table').first();
              const $rows = $table.find('tr');
              const grid = [];
              
              // 最大逻辑列数 = 单行可见单元格最大数（隐藏占位单元格不占逻辑列）
              // Max logical columns = max visible cells per row (hidden merged placeholders don't count).
              let maxCols = 0;
              $rows.each(function() {
                let colCount = 0;
                $(this).find('td, th').each(function() {
                  if ($(this).attr('data-merged') || $(this).css('display') === 'none') { return; }
                  colCount += 1;
                });
                maxCols = Math.max(maxCols, colCount);
              });
              if (maxCols === 0) { maxCols = 1; }

              // 初始化网格 - 创建二维数组
              for (let i = 0; i < $rows.length; i++) {
                grid[i] = new Array(maxCols).fill(null);
              }
              
              // 按行处理：每个可见单元格占 1 个逻辑列（隐藏占位不占）
              // Each visible cell occupies one logical column (hidden placeholders don't).
              $rows.each(function(rowIndex) {
                const $row = $(this);
                const cells = $row.find('td, th').toArray();
                let logicalColIndex = 0;

                cells.forEach((cell) => {
                  const $cell = $(cell);
                  const rowspan = parseInt($cell.attr('rowspan')) || 1;
                  const isHidden = $cell.css('display') === 'none' || $cell.attr('data-merged');

                  // 跳过已被上方 rowspan 占用的位置
                  while (logicalColIndex < maxCols && grid[rowIndex][logicalColIndex] !== null) {
                    logicalColIndex++;
                  }

                  if (isHidden) {
                    return;
                  }
                  if (logicalColIndex >= maxCols) {
                    return;
                  }

                  // 该可见单元格占据一个逻辑列（rowspan 影响多行）
                  for (let r = 0; r < rowspan && (rowIndex + r) < grid.length; r++) {
                    grid[rowIndex + r][logicalColIndex] = cell;
                  }

                  logicalColIndex += 1;
                });
              });

              return grid;
            }
            
            // 获取单元格在逻辑网格中的位置
            function getCellLogicalPosition(cell, logicalGrid) {
              for (let row = 0; row < logicalGrid.length; row++) {
                if (!logicalGrid[row]) continue;
                for (let col = 0; col < logicalGrid[row].length; col++) {
                  if (logicalGrid[row][col] === cell) {
                    return { row: row, col: col };
                  }
                }
              }
              return null;
            }

            // 处理合并单元格的选择逻辑（根据文档要求）
            function applyMergedCellSelectionLogic() {
              // 获取所有当前选中的单元格
              const $activeCells = newComponent.find('td[data-cell-active="true"], th[data-cell-active="true"]');
              if ($activeCells.length === 0) return;

              // 构建逻辑网格
              const logicalGrid = buildLogicalGrid(newComponent);
              const additionalCells = new Set();
              
              // 收集所有选中单元格的位置和属性
              const selectedCellsInfo = [];
              $activeCells.each(function() {
                const $cell = $(this);
                const position = getCellLogicalPosition(this, logicalGrid);
                if (position) {
                  selectedCellsInfo.push({
                    cell: this,
                    position: position,
                    rowspan: parseInt($cell.attr('rowspan')) || 1,
                    colspan: parseInt($cell.attr('colspan')) || 1
                  });
                }
              });
              
              // 找出所有有rowspan>1的单元格（纵向合并单元格）
              const mergedCells = selectedCellsInfo.filter(info => info.rowspan > 1);
              
              if (mergedCells.length > 0) {
                // 计算所有选中单元格覆盖的列范围
                const allSelectedCols = new Set();
                selectedCellsInfo.forEach(info => {
                  for (let c = info.position.col; c < info.position.col + info.colspan; c++) {
                    allSelectedCols.add(c);
                  }
                });
                
                // 计算所有纵向合并单元格影响的行范围
                const allAffectedRows = new Set();
                mergedCells.forEach(info => {
                  for (let r = info.position.row; r < info.position.row + info.rowspan; r++) {
                    allAffectedRows.add(r);
                  }
                });
                
                // 根据文档逻辑：纵向合并单元格影响的行 × 所有选中的列 = 需要激活的单元格
                allAffectedRows.forEach(row => {
                  allSelectedCols.forEach(col => {
                    if (logicalGrid[row] && logicalGrid[row][col]) {
                      additionalCells.add(logicalGrid[row][col]);
                    }
                  });
                });
              }

              // 标记额外需要选中的单元格
              additionalCells.forEach(cell => {
                const $cell = $(cell);
                if (!$cell.attr('data-custom-border')) {
                  $cell.css({
                    'border': '1px dashed #d5d8dc',
                    'border-width': '1px',
                    'border-style': 'dashed',
                    'border-color': '#d5d8dc'
                  });
                }
                $cell.attr('data-cell-active', 'true');
              });

              // 更新选择边框
              const allSelectedCells = newComponent.find('td[data-cell-active="true"], th[data-cell-active="true"]');
              if (allSelectedCells.length > 0) {
                showSelectionBorder(allSelectedCells);
              }
            }

            // 鼠标松开时结束选择 步骤3
            $(document).off('mouseup.' + componentId).on('mouseup.' + componentId, function (e) {
              if (isSelecting && startCell) {
                const isMultiSelect = e.ctrlKey || e.metaKey;
                if (isMultiSelect) {
                  // 多选模式：保存当前选择区域
                  const elementUnderMouse = document.elementFromPoint(e.clientX, e.clientY);
                  const $cellUnderMouse = $(elementUnderMouse).closest('td, th');
                  if ($cellUnderMouse.length && $cellUnderMouse.closest(newComponent).length) {
                    const currentRange = {
                      startCell: startCell,
                      endCell: $cellUnderMouse[0]
                    };
                    multiSelectRanges.push(currentRange);
                    // 重新渲染所有选择区域
                    renderAllSelections();
                  }
                } else {
                  // 单选模式：清除多选区域
                  multiSelectRanges = [];
                }
                
                // 应用合并单元格的选择逻辑
                applyMergedCellSelectionLogic();
                
                if (selectedCells.length > 0) {
                  selectedRange = {
                    startCell: startCell,
                    endCell: selectedCells[selectedCells.length - 1]
                  };
                }
              }
              isSelecting = false;
              startCell = null;
              // 清理事件监听器
              // $(document).off('mousemove.' + componentId);
            });

            // 将事件绑定到组件级别
            newComponent.on('click', function (e) {
              const $target = $(e.target);
              // 只有当点击的不是表格内容且不是在多选模式下时才清空选区
              if (!$target.closest('.ef-table').length && !(e.ctrlKey || e.metaKey)) {
                clearSelection(newComponent);
                isSelected = false;
                selectedRange = null;
                multiSelectRanges = [];
              }
            });

            // 单独处理单元格点击事件
            newComponent.on('click', 'td, th', function (e) {
              const isMultiSelect = e.ctrlKey || e.metaKey;
              if (!isMultiSelect && !isSelecting) {
                // 单选模式且不在拖拽状态：选中当前单元格
                clearSelection(newComponent);
                multiSelectRanges = [];

                const $currentCell = $(this);
                $currentCell.attr('data-cell-active', 'true');

                showSelectionBorder($currentCell);

                // 触发单元格选择变化事件 - Feature 5
                $(document).trigger('cell-selection-changed');
              }
            });

            // 双击进入编辑模式
            newComponent.on('dblclick', 'th, td', function (event) {
              if (event._efCellEditHandled) { return; }
              clearSelection(newComponent); // 清除已有的选中效果
              if (window.viewEditor && window.viewEditor.enterCellEdit) {
                window.viewEditor.enterCellEdit($(this), event);
              }
            });

            // 添加函数来重新渲染所有多选区域
            function renderAllSelections () {
              clearSelection(newComponent);
              multiSelectRanges.forEach(range => {
                if (range.startCell && range.endCell) {
                  selectCellsInRangeForNewComponent(range.startCell, range.endCell, true);
                }
              });
            }

            // 禁用单元格的默认编辑功能
            newComponent.find('th, td').attr({
              'contenteditable': 'false',
              'key-press': 'enter',
              'key-event': 'dblclick',
              'key-scope': '.ef-table-component'
            }).css('cursor', 'default');

            // 失去焦点时退出编辑模式（清理编辑占位；由 viewEditor.leaveCellEdit 统一处理）
            newComponent.on('focusout', 'th, td', function () {
              if (window.viewEditor && window.viewEditor.leaveCellEdit) {
                window.viewEditor.leaveCellEdit($(this));
              }
            });

            // 鼠标按下开始选择
            newComponent.on('mousedown', 'th, td', function (e) {
              // 单元格内嵌入的控件由控件自身处理（选中/拖动）/ embedded controls handle themselves
              var $embedded = $(e.target).closest('.ef-component');
              if ($embedded.length && !$embedded.hasClass('ef-table-component')) { return; }
              // 检查是否有任何单元格处于编辑状态
              const hasEditingCell = newComponent.find('td[contenteditable="true"], th[contenteditable="true"]').length > 0;

              if ($(this).attr('contenteditable') !== 'true' && !hasEditingCell) {
                isSelecting = true;
                startCell = this;
                clearSelection(newComponent);
                selectedCells = [this];
                $(this).attr('data-cell-active', 'true');
                showSelectionBorder($(this));
                e.preventDefault();
              }
              // 如果当前单元格处于编辑状态，不阻止默认行为，允许光标定位
            });

            // 鼠标移动时选择单元格
            newComponent.on('mouseover', 'th, td', function () {
              // 检查是否有任何单元格处于编辑状态
              const hasEditingCell = newComponent.find('td[contenteditable="true"], th[contenteditable="true"]').length > 0;

              if (isSelecting && $(this).attr('contenteditable') !== 'true' && !hasEditingCell) {
                selectCellsInRangeForNewComponent(startCell, this);
              }
            });

            newComponent.hotkeyManager();

            // 鼠标松开结束选择
            $(document).on('mouseup', function () {
              isSelecting = false;
            });

            // 隐藏模态窗口
            $('#tableModal').hide();

            // 设置section-content的背景色为白色
            dropTarget.css('background-color', 'white');
          };

          // 确定按钮：用模态框中的行列数调用可复用创建函数
          $('.create-table-btn').off('click').on('click', function () {
            const rows = parseInt($('#table-rows').val()) || 3;
            const cols = parseInt($('#table-cols').val()) || 3;
            if (typeof window.efCreateTableComponent === 'function') {
              window.efCreateTableComponent(dropTarget, rows, cols);
            }
          });

          // 处理取消按钮点击事件
          $('.cancel-table-btn').off('click').on('click', function () {
            $('#tableModal').hide();
          });
        } else {
          // 非表格组件的处理逻辑
          const uniqueId = generateUniqueId();
          const html = templateConfig.template.replace(/{uniqueId}/g, uniqueId);
          const newComponent = $(html);

          // 检查目标区域是否已包含相同ID的组件，避免重复添加
          const componentId = `ef-${componentType}-comp-${uniqueId}`;
          if (droppableArea.find(`#${componentId}`).length === 0) {
            // 将生成的组件添加到目标位置
            droppableArea.append(newComponent);
          }

          // 使新添加的组件可以拖动
          makeComponentDraggable(newComponent);

          // 文本组件的特定初始化逻辑
          if (componentType === 'text') {
            // 获取新添加组件中的可编辑元素
            const editableElement = newComponent.find('[contenteditable]');

            // 添加点击事件，用户手动点击后才清空 placeholder
            editableElement.one('click', function () {
              if ($(this).text() === textPlaceHolder) {
                $(this).empty(); // 清空 placeholder
                $(this).focus(); // 聚焦在该元素上
              }
            });

            // 监听该组件中 h2 的 input 事件
            newComponent.find('[contenteditable]').on('input', function () {
              if ($(this).html() === '<br>') {
                $(this).html(''); // 清除多余的 <br> 标签
              }
            });
          }
        }
      }
    });

    // 应用CSS规则来覆盖jQuery UI自动添加的样式
    if ($('#ui-draggable-override-style').length === 0) {
      $('<style id="ui-draggable-override-style">')
        .prop('type', 'text/css')
        .html('.ui-draggable:not(.being-dragged) { position: static !important; }')
        .appendTo('head');
    }
  });
})
// 全局表格单元格选择器：与具体表格实例解耦，确保任意数量表格都能选中
// Global cell selector, decoupled from table instances so any number of tables works.
$(document).ready(function () {
  var canvasEl = document.getElementById('canvas');
  if (!canvasEl) return;
  var g = { active: false, table: null, start: null, lastDown: null, lastDownTime: 0 };

  function isEditing(cell) {
    return cell.getAttribute('contenteditable') === 'true' ||
      !!cell.querySelector('.cell-content[contenteditable="true"]');
  }
  function clearTable($table) {
    $table.find('td, th').each(function () {
      var $c = $(this);
      $c.removeAttr('data-cell-active');
      if (!$c.attr('data-custom-border')) {
        $c.css({ border: '1px dashed #d5d8dc', 'border-width': '1px', 'border-style': 'dashed', 'border-color': '#d5d8dc' });
      }
    });
    if (window.viewEditor && window.viewEditor.hideSelectionBorder) {
      window.viewEditor.hideSelectionBorder($table.closest('.ef-table-component').length ? $table.closest('.ef-table-component') : $table.closest('.table-container'));
    }
  }
  function mark(cell) {
    var $c = $(cell);
    if (!$c.attr('data-custom-border')) {
      $c.css({ border: '1px dashed #d5d8dc', 'border-width': '1px', 'border-style': 'dashed', 'border-color': '#d5d8dc' });
    }
    $c.attr('data-cell-active', 'true');
  }
  function show($table) {
    var $sel = $table.find('td[data-cell-active="true"], th[data-cell-active="true"]');
    if ($sel.length && window.viewEditor && window.viewEditor.showSelectionBorder) {
      // 边框绘制异常不应阻断选中事件的派发 / a border glitch must not block the selection event
      try { window.viewEditor.showSelectionBorder($sel); } catch (err) { /* ignore */ }
    }
    try { $(document).trigger('cell-selection-changed'); } catch (err) { /* ignore */ }
  }

  // 捕获阶段处理，避免依赖每个表格实例上绑定的处理器。
  // 监听 document 而非仅 #canvas：即使表格被放到 #canvas 之外的容器也能选中。
  // Capture on document (not just #canvas) so cells select even if a table ends up outside #canvas.
  document.addEventListener('mousedown', function (e) {
    if (!e.target.closest) return;
    var cell = e.target.closest('.ef-table-component td, .ef-table-component th, .ef-table td, .ef-table th');
    if (!cell) return;
    if (isEditing(cell)) return;
    if (e.target.closest('.column-resize-handle, .row-resize-handle, .left-resize-handle, .resize-handle-corner')) return;
    // 单元格内嵌入的组件（如显示文本）交由其自身处理
    var comp = e.target.closest('.ef-component');
    if (comp && !comp.classList.contains('ef-table-component')) return;

    e.stopPropagation();
    e.preventDefault();
    // 选中单元格时取消控件选中状态 / selecting a cell clears any selected control
    $('.ef-component.selected').removeClass('selected');
    $('.selected-visual').removeClass('selected-visual').css({ outline: '', outlineOffset: '' });
    try { $(document).trigger('componentDeselected'); } catch (err) { /* ignore */ }
    var $cell = $(cell);
    var $table = $cell.closest('table');
    var additive = e.ctrlKey || e.metaKey;
    if (!additive) {
      // 跨表格互斥：清除所有表格的选中，再选中当前单元格
      $('.ef-table-component td[data-cell-active="true"], .ef-table-component th[data-cell-active="true"], .ef-table td[data-cell-active="true"], .ef-table th[data-cell-active="true"]').removeAttr('data-cell-active');
    }
    // 先标记当前单元格，确保即使后续绘制边框抛错也不会丢失选中
    // Mark the cell first so selection survives even if later border drawing throws.
    mark(cell);
    g.active = true; g.table = $table; g.start = cell;
    g.lastDown = cell; g.lastDownTime = Date.now();
    if (!additive && window.viewEditor && window.viewEditor.hideSelectionBorder) {
      try { window.viewEditor.hideSelectionBorder(); } catch (err) { /* ignore */ }
    }
    show($table);
  }, true);

  // 拖拽框选（同一表格内，按 DOM 顺序取范围）
  document.addEventListener('mouseover', function (e) {
    if (!g.active || !g.table || !e.target.closest) return;
    var cell = e.target.closest('.ef-table-component td, .ef-table-component th, .ef-table td, .ef-table th');
    if (!cell || !g.table[0] || !g.table[0].contains(cell)) return;

    // 矩形选区：按行/列索引取矩形，避免竖选时把中间行也一起选中（DOM 线性顺序会选成 L 形）。
    // Rectangular range by row/column index; linear DOM order made a vertical drag select an
    // L-shaped group (and merge then failed).
    var $startRow = $(g.start).closest('tr');
    var $endRow = $(cell).closest('tr');
    var row1 = g.table.find('tr').index($startRow);
    var row2 = g.table.find('tr').index($endRow);
    var col1 = $startRow.children('td, th').index(g.start);
    var col2 = $endRow.children('td, th').index(cell);
    if (row1 < 0 || row2 < 0 || col1 < 0 || col2 < 0) return;
    var minRow = Math.min(row1, row2), maxRow = Math.max(row1, row2);
    var minCol = Math.min(col1, col2), maxCol = Math.max(col1, col2);

    // 先清除本表格旧标记，再按矩形标记（缩小选区时也能正确更新）
    // Clear old marks in this table first, then mark the rectangle (so shrinking the range updates).
    g.table.find('td, th').removeAttr('data-cell-active');
    g.table.find('tr').each(function (ri) {
      if (ri < minRow || ri > maxRow) return;
      $(this).children('td, th').each(function (ci) {
        if (ci >= minCol && ci <= maxCol) mark(this);
      });
    });
    show(g.table);
  }, true);

  document.addEventListener('mouseup', function () {
    if (!g.active) return;
    g.active = false; g.start = null;
  }, true);

  // 表格内部横向/纵向滚动时，刷新单元格选择框，保持与单元格对齐（否则拖 scrollbar 时蓝框会“不动”）。
  // Keep the cell selection border aligned while a table scrolls internally; otherwise dragging its
  // scrollbar leaves the border stuck.
  document.addEventListener('scroll', function () {
    var $active = $('.ef-table-component td[data-cell-active="true"], .ef-table-component th[data-cell-active="true"], .ef-table td[data-cell-active="true"], .ef-table th[data-cell-active="true"]');
    if (!$active.length) return;
    if (window.viewEditor && window.viewEditor.showSelectionBorder) {
      try { window.viewEditor.showSelectionBorder($active); } catch (err) { /* ignore */ }
    }
  }, true);

  // 点击结算：仅在“真正的单元格单击”时，确保最终唯一选中项是本次按下的单元格；
  // 拖拽框选时 click 会落在祖先（table/tbody）上，此时不干预，保留多格选区。
  // Only on a genuine single-cell click, force the pressed cell to be the sole selection. During a
  // drag-select the click lands on an ancestor (table/tbody); skip settlement to keep the range.
  document.addEventListener('click', function (e) {
    if (e.ctrlKey || e.metaKey) { g.lastDown = null; return; }
    if (!g.lastDown) return;
    var recent = (Date.now() - g.lastDownTime) < 800;
    var cell = g.lastDown;
    g.lastDown = null;
    if (!recent || !cell || !cell.isConnected) return;
    // 只有点击目标就是按下的那个单元格才结算 / settle only when the click target is the pressed cell
    if (!e.target.closest || e.target.closest('td, th') !== cell) return;
    setTimeout(function () {
      var $active = $('.ef-table-component td[data-cell-active="true"], .ef-table-component th[data-cell-active="true"], .ef-table td[data-cell-active="true"], .ef-table th[data-cell-active="true"]');
      if ($active.length === 1 && $active[0] === cell) return;
      $active.removeAttr('data-cell-active');
      $(cell).attr('data-cell-active', 'true');
      if (window.viewEditor && window.viewEditor.showSelectionBorder) {
        try { window.viewEditor.showSelectionBorder($(cell)); } catch (err) { /* ignore */ }
      }
      try { $(document).trigger('cell-selection-changed'); } catch (err) { /* ignore */ }
    }, 0);
  }, true);
});

// 表格快捷操作：激活/悬停时在右下角显示「适应容器宽度」「删除表格」两个按钮
// Table quick actions: "fit to container width" and "delete table" buttons at the bottom-right,
// shown while the table is active or hovered.
// 注意：#canvas 上的 .section 点击处理器会 stopPropagation，委托到 document 的点击不会触发，
// 因此这里把事件直接绑到按钮本身。
// Note: the .section click handler on #canvas stops propagation, so bind directly to the buttons.
$(document).ready(function () {
  function tableControlsHtml() {
    return '<div class="ef-table-controls">'
      + '<button type="button" class="ef-table-quick-btn ef-table-fit-width" title="' + t('viewEditorComponentsJs.js3') + '"><i class="fa-solid fa-arrows-left-right-to-line"></i></button>'
      + '<button type="button" class="ef-table-quick-btn ef-table-delete" title="' + t('viewEditorComponentsJs.js4') + '"><i class="fa-solid fa-trash-can"></i></button>'
      + '<button type="button" class="ef-table-quick-btn ef-table-drag-handle" title="' + t('viewEditorComponentsJs.js5') + '"><i class="fa-solid fa-up-down-left-right"></i></button>'
      + '</div>';
  }

  function refreshActiveBorder($comp) {
    var $active = $comp.find('td[data-cell-active="true"], th[data-cell-active="true"]');
    if ($active.length && window.viewEditor && window.viewEditor.showSelectionBorder) {
      try { window.viewEditor.showSelectionBorder($active); } catch (err) { /* ignore */ }
    }
  }

  // 适应容器宽度：表格宽度撑满容器，各列均分
  function fitTableWidth($comp) {
    var $tbl = $comp.find('table.ef-table').first();
    if (!$tbl.length) return;
    try {
      if (window.undoRedoManager && window.undoRedoManager.recordAction) {
        window.undoRedoManager.recordAction('table_fit_width', {});
      }
    } catch (err) { /* 撤销记录失败不应阻断操作 / undo recording must not block the action */ }

    // 校正 colgroup 到表格“实际可见的逻辑列数”：排除 display:none 的隐藏合并单元格。
    // 隐藏单元格不应增加列数，否则 colgroup 会多出空列，使表格比该行单元格宽度之和大。
    // Reconcile the colgroup to the table's actual visible logical column count, excluding hidden
    // merged cells; otherwise extra empty columns make the table wider than its row's cells.
    var $colgroup = $tbl.find('colgroup');
    if ($colgroup.length) {
      var visibleCols = 0;
      $tbl.find('tr').each(function () {
        var c = 0;
        $(this).children('td, th').each(function () {
          if (this.style.display === 'none' || $(this).css('display') === 'none') return;
          c += (parseInt($(this).attr('colspan'), 10) || 1);
        });
        if (c > visibleCols) { visibleCols = c; }
      });
      var $colEls = $colgroup.find('col');
      if (visibleCols > 0) {
        if ($colEls.length > visibleCols) {
          $colEls.slice(visibleCols).remove();
        } else if ($colEls.length < visibleCols) {
          var $lastColEl = $colEls.last();
          var lw = ($lastColEl[0] && $lastColEl[0].style.width) ? $lastColEl[0].style.width
            : Math.max(1, Math.round(($comp[0].clientWidth || 100) / visibleCols)) + 'px';
          for (var m = $colEls.length; m < visibleCols; m++) { $colgroup.append('<col style="width:' + lw + '">'); }
        }
      }
    }

    var $cols = $tbl.find('colgroup col');
    var containerWidth = $comp[0].clientWidth || $comp.width();
    if (!containerWidth) return;

    // 列宽来源：优先 colgroup 的 col（含 colspan 的表格不能用首行单元格当列，否则会越点越大），
    // 退化到首行单元格。
    // Column widths come from the colgroup cols; with colspan cells the first row's cells are NOT one
    // column each, which made repeated clicks keep growing the table.
    var widths = [];
    var total = 0;
    var count = 0;
    if ($cols.length) {
      $cols.each(function () {
        var w = parseFloat(this.style.width);
        if (!w || isNaN(w)) { w = parseFloat($(this).css('width')) || 0; }
        if (!w || isNaN(w)) { w = 0; }
        widths.push(w);
        total += w;
      });
      count = $cols.length;
    } else {
      var $firstRowCells = $tbl.find('tr').first().children('td, th');
      $firstRowCells.each(function () {
        var w = this.getBoundingClientRect().width || 0;
        widths.push(w);
        total += w;
      });
      count = $firstRowCells.length;
    }
    if (!count) return;

    if (total <= 0) {
      // 无有效宽度时退回均分 / fall back to equal split
      for (var k = 0; k < count; k++) { widths[k] = containerWidth / count; }
      total = containerWidth;
    }

    // 按“最大余数法”把总宽按比例分配到各列：每次都用基准宽度重算，避免反复点击时误差被
    // 累积到最后一列（旧实现用 Math.floor + 末列吸收余数，导致最后一列不断变大）。
    // Largest-remainder allocation computed from the base widths, so repeated clicks are stable and
    // do not keep growing the last column (the old floor + last-column-remainder did).
    function allocate(baseW, baseTotal, targetSum) {
      var n = baseW.length;
      var out = [], rema = [], sumFloor = 0, i;
      for (i = 0; i < n; i++) {
        var v = baseTotal > 0 ? baseW[i] / baseTotal * targetSum : targetSum / n;
        var f = Math.floor(v);
        if (f < 1) { f = 1; }
        out.push(f);
        rema.push(v - Math.floor(v));
        sumFloor += f;
      }
      var remain = Math.round(targetSum) - sumFloor;
      var order = out.map(function (_, idx) { return idx; });
      order.sort(function (a, b) { return rema[b] - rema[a]; });
      var k = 0;
      while (remain > 0 && n > 0) { out[order[k % n]]++; remain--; k++; }
      k = order.length - 1;
      var guardR = 0;
      while (remain < 0 && guardR++ < n * 4) {
        var idx = order[k % n];
        if (out[idx] > 1) { out[idx]--; remain++; }
        k--;
      }
      return out;
    }

    function applyColWidths(widthsArr) {
      if ($cols.length) {
        $cols.each(function (idx) { this.style.width = widthsArr[idx] + 'px'; });
      }
      // 单元格宽度按逻辑列同步：隐藏单元格不占列（跳过），colspan=1 用单列宽，colspan>1 用跨列之和
      // Sync cell widths by logical columns: hidden cells do not occupy columns (skip them);
      // colspan=1 gets one column width, colspan>1 the sum.
      $tbl.find('tr').each(function () {
        var cursor = 0;
        $(this).children('td, th').each(function () {
          if (this.style.display === 'none' || $(this).css('display') === 'none') return;
          var colspan = parseInt($(this).attr('colspan'), 10) || 1;
          var w = 0;
          for (var c = cursor; c < cursor + colspan && c < count; c++) { w += widthsArr[c]; }
          $(this).css('width', (w || widthsArr[Math.min(cursor, count - 1)]) + 'px');
          cursor += colspan;
        });
      });
    }

    var baseWidths = widths.slice();
    var baseTotal = total;
    function applyAllocation(targetSum) {
      applyColWidths(allocate(baseWidths, baseTotal, targetSum));
      // 保持 fit-content：表格宽度=各列固定宽之和，之后拖拽缩窄仍能变小
      // Keep fit-content so the table width equals the sum of fixed column widths and can still shrink.
      $tbl.css('width', 'fit-content');
    }

    applyAllocation(containerWidth);

    // 保险：以容器的实际溢出（scrollWidth - clientWidth）为准，减少目标总宽后
    // 仍从基准宽度重算，直到不出现横向滚动条（避免把误差累积到最后一列）。
    // Safety: reduce the target total based on the container's real overflow and re-allocate from the
    // base widths until no horizontal scrollbar remains.
    if ($cols.length) {
      var guard = 0;
      while (guard++ < 4) {
        var scrollOver = $comp[0].scrollWidth - $comp[0].clientWidth;
        var tableWidth = $tbl[0].getBoundingClientRect().width;
        if (scrollOver <= 0 && tableWidth <= containerWidth + 0.5) break;
        var targetSum = Math.max(1, Math.round(Math.min(containerWidth, tableWidth) - Math.max(0, scrollOver) - 1));
        applyAllocation(targetSum);
      }
    }
    refreshActiveBorder($comp);
  }

  // 暴露给合并等操作：若表格因合并出现横向溢出，重新按容器宽度适配一次。
  // Exposed for merge etc.: if a table starts overflowing (e.g. after merging), refit it to the
  // container width once.
  window.efFitTableWidth = fitTableWidth;
  window.efFixTableOverflow = function ($comp) {
    if (!$comp || !$comp.length) return;
    if ($comp[0].scrollWidth > $comp[0].clientWidth) { fitTableWidth($comp); }
  };

  function deleteTable($comp) {
    try {
      if (window.undoRedoManager && window.undoRedoManager.recordAction) {
        window.undoRedoManager.recordAction('table_delete', {});
      }
    } catch (err) { /* ignore */ }
    $comp.remove();
    try { $(document).trigger('cell-selection-changed'); } catch (err) { /* ignore */ }
    try { $(document).trigger('componentDeselected'); } catch (err) { /* ignore */ }
  }

  // 共享快捷操作条：挂到 #canvas 上，避免被表格 overflow 裁剪；定位在表格右下方、表格下沿之外，不遮挡表格。
  // Shared controls appended to #canvas: not clipped by the table's overflow; placed at the table's
  // bottom-right, just below the table, so they do not cover the table.
  var $controls = null;
  var $activeComp = null;

  function ensureControls() {
    if ($controls && $controls.length) return $controls;
    $controls = $(tableControlsHtml());
    // #canvas 上的 .section 点击会 stopPropagation，委托到 document 不触发，因此直接绑定按钮
    $controls.find('.ef-table-fit-width').on('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if ($activeComp && $activeComp.length) fitTableWidth($activeComp);
    });
    $controls.find('.ef-table-delete').on('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if ($activeComp && $activeComp.length) deleteTable($activeComp);
    });
    $controls.find('.ef-table-drag-handle').on('mousedown', function (e) {
      startTableReorder($(this), e);
    });
    $('#canvas').append($controls);
    return $controls;
  }

  // 通过拖拽手柄，在同一容器内调整表格与其它布局控件 / ef-row 的前后顺序
  // Drag the handle to reorder the table among other layout controls / ef-row inside its container.
  function startTableReorder($handle, e) {
    var $item = $activeComp;
    if (!$item || !$item.length) return;
    var $container = $item.parent();
    if (!$container.length) return;
    e.preventDefault();
    e.stopPropagation();

    var itemEl = $item[0];
    var $ph = $('<div class="ef-table-reorder-placeholder"></div>').css({
      height: $item.outerHeight() + 'px',
      width: $item.outerWidth() + 'px'
    });
    $item.css('opacity', '0.4').after($ph);

    function onMove(ev) {
      var el = document.elementFromPoint(ev.clientX, ev.clientY);
      if (!el) return;
      var $target = $(el).closest('.ef-row, .ef-component');
      if (!$target.length) return;
      if ($target[0] === itemEl || itemEl.contains($target[0])) return;
      if ($target.closest('.ef-table-controls').length) return;
      if ($target.parent()[0] !== $container[0]) return;
      var rect = $target[0].getBoundingClientRect();
      var before = ev.clientY < rect.top + rect.height / 2;
      if (before) { $target.before($ph); } else { $target.after($ph); }
    }

    function onUp() {
      document.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('mouseup', onUp, true);
      $item.css('opacity', '');
      if ($ph.parent().length) {
        try {
          if (window.undoRedoManager && window.undoRedoManager.recordAction) {
            window.undoRedoManager.recordAction('table_reorder', {});
          }
        } catch (err) { /* ignore */ }
        $ph.replaceWith($item);
      } else {
        $ph.remove();
      }
      var $active = $item.find('td[data-cell-active="true"], th[data-cell-active="true"]');
      if ($active.length && window.viewEditor && window.viewEditor.showSelectionBorder) {
        try { window.viewEditor.showSelectionBorder($active); } catch (err) { /* ignore */ }
      }
      positionControls();
    }

    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('mouseup', onUp, true);
  }

  function positionControls() {
    ensureControls();
    if (!$activeComp || !$activeComp.length || !$activeComp.closest('#canvas').length) {
      if ($controls) $controls.hide();
      return;
    }
    // 两段式定位：先归零测出包含块原点，再按视口目标位置放置（表格右下、表格下沿外 4px）
    // Two-pass placement: zero it to find its containing-block origin, then place it at the table's
    // bottom-right, 4px below the table.
    $controls.css({ display: 'inline-flex', left: 0, top: 0 });
    var origin = $controls[0].getBoundingClientRect();
    var w = $controls.outerWidth();
    var r = $activeComp[0].getBoundingClientRect();
    $controls.css({
      left: (Math.max(0, r.right - w) - origin.left) + 'px',
      top: (r.bottom + 4 - origin.top) + 'px'
    });
  }

  // 仅在表格处于激活（有单元格被选中）时显示
  function syncActiveTable() {
    var $comp = $('.ef-table-component').filter(function () {
      return $(this).find('td[data-cell-active="true"], th[data-cell-active="true"]').length > 0;
    }).first();
    $activeComp = $comp.length ? $comp : null;
    positionControls();
  }

  $(document).on('cell-selection-changed', syncActiveTable);
  document.addEventListener('scroll', positionControls, true);
  $(window).on('resize', positionControls);
  syncActiveTable();

  // 让「组件」属性面板里的输入框采用框架原生输入框外观（.ef-input-wrapper）
  // Apply the framework's native input look (.ef-input-wrapper) to the properties panel inputs.
  function efWrapPanelInputs () {
    $('#form-label-properties input.ef-input').filter(function () {
      var ty = (this.type || '').toLowerCase();
      return ty !== 'checkbox' && ty !== 'radio' && ty !== 'range' && ty !== 'hidden';
    }).each(function () {
      if (!$(this).closest('.ef-input-wrapper').length) {
        $(this).wrap('<span class="ef-input-wrapper ef-input-rounded ef-input-h32"></span>');
      }
    });
  }
  window.efWrapPanelInputs = efWrapPanelInputs;
  $(document).on('componentSelected', function () { efWrapPanelInputs(); });
  setTimeout(efWrapPanelInputs, 300);
});
