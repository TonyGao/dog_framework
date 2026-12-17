$(document).ready(function () {
  // 下拉菜单：单选 / 多选（chips）、可搜索、可清空、只读
  // Select: single / multi (chips), searchable, clearable, read-only.
  var CHEVRON_SVG = `
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-select-caret" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 9l6 6 6-6"></path>
  </svg>
`;
  var SEARCH_SVG = `
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-icon-search" stroke-width="4" stroke-linecap="butt" stroke-linejoin="miter">
      <path d="M33.072 33.071c6.248-6.248 6.248-16.379 0-22.627-6.249-6.249-16.38-6.249-22.628 0-6.248 6.248-6.248 16.379 0 22.627 6.248 6.248 16.38 6.248 22.628 0Zm0 0 8.485 8.485"></path>
    </svg>
  `;
  var CLEAR_ICON = '<i class="fa-regular fa-circle-xmark"></i>';

  function viewPanel($view) {
    return $('#' + ($view.attr('contentid') || ''));
  }

  function isMulti($view) {
    return $view.attr('data-multiple') === 'true';
  }

  function isDisabled($view) {
    return $view.attr('data-disabled') === 'true';
  }

  /** 选中值来自同名隐藏域（多选时每个值一个）/ selected values live in component="select" hidden inputs */
  function hiddenInputs($view) {
    return $view.prevAll('input[component="select"]');
  }

  function selectedValues($view) {
    var values = [];
    // prevAll 是逆序，按文档顺序还原（chips 与隐藏域顺序一致）/ prevAll is reversed: restore document order
    hiddenInputs($view).get().reverse().forEach(function (el) {
      var value = $(el).val();
      if (value !== null && String(value) !== '') {
        values.push(String(value));
      }
    });
    return values;
  }

  function optionLabelMap($view) {
    var map = {};
    viewPanel($view).find('.ef-select-option').each(function () {
      var value = String($(this).attr('value'));
      map[value] = $.trim($(this).children('.ef-select-option-content').first().text());
    });
    return map;
  }

  function initTree($view) {
    var $panel = viewPanel($view);
    var $nodes = $panel.find('.ef-select-tree-node');
    if (!$nodes.length) { return; }
    var selected = selectedValues($view);
    // 设计器配置「默认展开」时展开所有层，否则只展开已选值所在路径
    // The designer's "expand by default" opens every level; otherwise only the selected path.
    var expandAll = $view.attr('data-tree-expand') === 'true';
    $nodes.removeClass('is-open');
    if (expandAll) {
      $nodes.addClass('is-open');
    } else {
      $nodes.each(function () {
        var $node = $(this);
        var selfSelected = selected.indexOf(String($node.children('.ef-select-option').first().attr('value'))) !== -1;
        var descendantSelected = false;
        $node.children('.ef-select-tree-children').find('.ef-select-option').each(function () {
          if (selected.indexOf(String($(this).attr('value'))) !== -1) { descendantSelected = true; }
        });
        if (descendantSelected || selfSelected) { $node.addClass('is-open'); }
      });
    }
    $nodes.each(function () {
      var $node = $(this);
      var open = $node.hasClass('is-open');
      $node.data('efOpen', open);
      $node.children('.ef-select-option').find('.ef-select-tree-toggle').attr('aria-expanded', open ? 'true' : 'false');
    });
  }

  function filterTree($view, query) {
    var $panel = viewPanel($view);
    var q = String(query || '').toLowerCase().trim();
    var $roots = $panel.find('.ef-select-dropdown-list > .ef-select-tree-node');
    if (!q) {
      $panel.find('.ef-select-tree-node').show();
      $panel.find('.ef-select-tree-node').each(function () {
        var $node = $(this);
        var open = $node.data('efOpen') === true;
        $node.toggleClass('is-open', open);
        $node.children('.ef-select-option').find('.ef-select-tree-toggle').attr('aria-expanded', open ? 'true' : 'false');
      });
      $panel.find('.ef-select-option-active').removeClass('ef-select-option-active');
      var selected = selectedValues($view);
      $panel.find('.ef-select-option').each(function () {
        if (selected.indexOf(String($(this).attr('value'))) !== -1) { $(this).addClass('ef-select-option-active'); }
      });
      return;
    }
    var walk = function ($node) {
      var $opt = $node.children('.ef-select-option').first();
      var text = $.trim($opt.children('.ef-select-option-content').first().text()).toLowerCase();
      var own = text.indexOf(q) !== -1;
      var childMatch = false;
      $node.children('.ef-select-tree-children').children('.ef-select-tree-node').each(function () {
        if (walk($(this))) { childMatch = true; }
      });
      var show = own || childMatch;
      $node.toggle(show);
      $node.toggleClass('is-open', childMatch);
      $opt.find('.ef-select-tree-toggle').attr('aria-expanded', childMatch ? 'true' : 'false');
      $opt.toggleClass('ef-select-option-active', own);
      return show;
    };
    $roots.each(function () { walk($(this)); });
  }

  function setSuffix($view, hasValue) {
    var $icon = $view.children('.ef-select-view-suffix').find('.ef-select-view-icon');
    if (!$icon.length) {
      return;
    }
    if (isDisabled($view)) {
      $icon.empty();
      return;
    }
    $icon.html(hasValue && $view.attr('data-clearable') !== 'false' ? CLEAR_ICON : CHEVRON_SVG);
  }

  function setPlaceholder($view, hasChips) {
    var $input = $view.children('.ef-select-view-input');
    if (!$input.length) {
      return;
    }
    if ($view.attr('data-placeholder') === undefined) {
      $view.attr('data-placeholder', $input.attr('placeholder') || '');
    }
    $input.attr('placeholder', hasChips ? '' : ($view.attr('data-placeholder') || ''));
  }

  /** 多选：把选中值渲染成 chips / render selected values as chips */
  function renderChips($view, values) {
    var $value = $view.children('.ef-select-view-value');
    if (!$value.length) {
      return;
    }
    var labels = optionLabelMap($view);
    $value.empty().toggleClass('ef-select-view-value-hidden', values.length === 0);
    $.each(values, function (idx, value) {
      var $chip = $('<span class="ef-select-chip"></span>').attr('data-value', value);
      $('<span class="ef-select-chip-text"></span>')
        .text(labels[value] !== undefined ? labels[value] : value)
        .appendTo($chip);
      if (!isDisabled($view) && $view.attr('data-clearable') !== 'false') {
        $('<i class="fa-solid fa-xmark ef-select-chip-close"></i>').appendTo($chip);
      }
      $value.append($chip);
    });
    $view.attr('chosen', values.length ? 'true' : 'false');
    setSuffix($view, values.length > 0);
    setPlaceholder($view, values.length > 0);
  }

  /** 多选：重建隐藏域（name 已带 []）+ chips / rebuild hidden inputs and chips */
  function writeMulti($view, values) {
    var name = $view.attr('data-name') || '';
    hiddenInputs($view).remove();
    $.each(values, function (idx, value) {
      $('<input type="hidden" component="select">')
        .attr({ name: name, value: value })
        .insertBefore($view);
    });
    renderChips($view, values);
    hiddenInputs($view).first().trigger('change');
  }

  function markOptions($view) {
    var values = selectedValues($view);
    viewPanel($view).find('.ef-select-option').each(function () {
      $(this).toggleClass('ef-select-option-active', values.indexOf(String($(this).attr('value'))) !== -1);
    });
  }

  function toggleMulti($view, value) {
    var values = selectedValues($view);
    var index = values.indexOf(String(value));
    if (index === -1) {
      values.push(String(value));
    } else {
      values.splice(index, 1);
    }
    writeMulti($view, values);
    markOptions($view);
  }

  /** 关闭所有下拉面板与打开态 / close every dropdown panel and the open state */
  function closePanels() {
    $('.ef-trigger-popup.ef-trigger-position-bl').hide();
    $('.ef-select-view-opened').removeClass('ef-select-view-opened');
  }

  function syncSelectPopupSize(selectInput, contentId) {
    const panel = $('#' + contentId);
    if (panel.length === 0) {
      return;
    }

    const elementWidth = selectInput.outerWidth();
    panel.css({
      width: elementWidth,
      minWidth: elementWidth,
    });
  }

  function autoFitDropdownWidth(panel) {
    if (!panel || !panel[0]) return;
    panel.css({ width: '' });
    requestAnimationFrame(function () {
      var panelEl = panel[0];
      var rect = panelEl.getBoundingClientRect();
      var viewportWidth = window.innerWidth;
      var overflowRight = rect.right - viewportWidth;
      var overflowLeft = -rect.left;
      if (overflowRight > 0 || overflowLeft > 0) {
        var currentLeft = parseFloat(panelEl.style.left) || 0;
        var adjust = 0;
        if (overflowRight > 0) adjust = -(overflowRight + 10);
        if (overflowLeft > 0) adjust = overflowLeft + 10;
        panel.css({ left: (currentLeft + adjust) + 'px' });
      }
    });
  }

  $('body').on('click', '.ef-select-view-search', function (event) {
    if ($(event.target).closest('.ef-select-chip-close').length) {
      return;
    }
    var $view = $(this);
    if (isDisabled($view)) {
      return;
    }
    if (!$view.attr('contentid')) {
      return; // 画布预览没有下拉面板 / canvas preview has no dropdown panel
    }

    let isSelected = $view.attr('chosen');
    $view.addClass('ef-select-view-opened');
    if (isSelected === 'true' && !isMulti($view) && $view.attr('data-searchable') !== 'false') {
      // 已选值的单选：切到搜索态，可直接输入关键字或删空清空 / chosen single enters search mode
      var $searchInput = $view.children('.ef-select-view-input');
      var currentLabel = $.trim($view.children('.ef-select-view-value').text());
      $view.children('.ef-select-view-value').addClass('ef-select-view-value-hidden');
      $searchInput.removeClass('ef-select-view-input-hidden').val(currentLabel);
      $searchInput.trigger('focus');
      try { $searchInput[0].setSelectionRange(0, currentLabel.length); } catch (e) {}
      $view.find('.ef-select-view-icon').html(SEARCH_SVG);
    } else if (isSelected !== 'true' && $view.attr('data-searchable') !== 'false') {
      $view.find('input:first').focus();
      $view.find('.ef-select-view-icon svg').remove();
      $view.find('.ef-select-view-icon').html(SEARCH_SVG);
    }

    let id = $view.attr('id');
    let contentId = $view.attr('contentid');
    let height = $view.outerHeight();

    const panel = $('#' + contentId);
    const desiredWidth = $view.outerWidth();
    const viewRect = $view[0].getBoundingClientRect();

    // 每次打开前恢复上一次关键字过滤隐藏的选项 / restore options hidden by a previous filter
    if ($view.attr('data-tree-mode') !== 'true') {
      panel.find('.ef-select-option').show();
    }

    // 先归零测量，再按视口差值定位：兼容内容区内部滚动与任意 offsetParent。
    // Measure at 0/0, then correct by the viewport delta so inner scroll containers work.
    panel.css({ left: 0, top: 0, width: desiredWidth, display: 'block', right: 'auto' });
    syncSelectPopupSize($view, contentId);

    const panelRect = panel[0].getBoundingClientRect();
    const currentLeft = parseFloat(panel[0].style.left) || 0;
    const currentTop = parseFloat(panel[0].style.top) || 0;

    panel.css({
      left: currentLeft + (viewRect.left - panelRect.left),
      top: currentTop + (viewRect.bottom + 6 - panelRect.top),
    });

    autoFitDropdownWidth(panel);

    if (isMulti($view)) {
      markOptions($view);
    }

    $('.ef-select-view-opened').not($view).removeClass('ef-select-view-opened');
    $('.ef-trigger-popup.ef-trigger-position-bl')
      .not('#' + contentId)
      .hide();
  });

  $('body').on('focusout', '.ef-select-view-input', function (event) {
    var $view = $(this).closest('.ef-select-view');
    var $input = $(this);
    $input.val('');
    if (!isMulti($view) && $view.attr('data-searchable') !== 'false') {
      if (selectedValues($view).length > 0) {
        // 恢复已选值的展示 / restore the selected value display
        $view.children('.ef-select-view-value').removeClass('ef-select-view-value-hidden');
        $input.addClass('ef-select-view-input-hidden');
      } else {
        $view.children('.ef-select-view-value').addClass('ef-select-view-value-hidden');
        $input.removeClass('ef-select-view-input-hidden');
      }
    }
    setSuffix($view, selectedValues($view).length > 0);
  });

  $(document).on('click', function (event) {
    if (
      !$(event.target).closest(
        '.ef-trigger-popup-wrapper, .ef-select-view-single'
      ).length
    ) {
      closePanels();
    }
  });

  // 选取选项（单选：关闭面板；多选：切换选中并保持面板打开）
  $('body').on('click', '.ef-select-tree-toggle', function (event) {
    event.preventDefault();
    event.stopPropagation();
    var $node = $(this).closest('.ef-select-tree-node');
    var open = !$node.hasClass('is-open');
    $node.toggleClass('is-open', open).data('efOpen', open);
    $(this).attr('aria-expanded', open ? 'true' : 'false');
  });

  $('body').on('click', '.ef-select-option', function () {
    var $option = $(this);
    if ($option.hasClass('ef-select-option-disabled')) {
      return;
    }
    var $panel = $option.closest('.ef-trigger-popup');
    var $view = $('#' + $panel.attr('parentId'));
    if (!$view.length) {
      return;
    }
    var value = String($option.attr('value'));

    if (isMulti($view)) {
      toggleMulti($view, value);
      return;
    }

    let labelHtml = $option.children('.ef-select-option-content').first().html();
    hiddenInputs($view).val(value).attr('value', value);
    $view
      .children('.ef-select-view-input')
      .val('')
      .addClass('ef-select-view-input-hidden');
    $view
      .children('.ef-select-view-value')
      .html(labelHtml)
      .removeClass('ef-select-view-value-hidden');
    $view.attr('chosen', 'true');
    setSuffix($view, true);
    hiddenInputs($view).trigger('change');

    closePanels();
  });

  // 多选：移除单个标签 / multi: remove one chip
  $('body').on('click', '.ef-select-chip-close', function (event) {
    event.stopPropagation();
    var $chip = $(this).closest('.ef-select-chip');
    var $view = $chip.closest('.ef-select-view');
    // 穿梭框复用 select 芯片外观，但由 transfer.js 处理 / transfer reuses the chips, handled by transfer.js
    if (!$view.length || $view.hasClass('ef-transfer-view') || isDisabled($view)) {
      return;
    }
    var values = selectedValues($view);
    var index = values.indexOf(String($chip.attr('data-value')));
    if (index !== -1) {
      values.splice(index, 1);
    }
    writeMulti($view, values);
    markOptions($view);
  });

  // 清空（单选：清空值；多选：清空全部）/ clear one value or all chips
  $('body').on(
    'click',
    '.ef-select-view-icon .fa-regular.fa-circle-xmark, .ef-select-view-icon .ef-select-clear-btn',
    function (event) {
      event.stopPropagation();
      var $view = $(this).closest('.ef-select-view');
      if (!$view.length || $view.hasClass('ef-transfer-view') || isDisabled($view)) {
        return;
      }
      if (isMulti($view)) {
        writeMulti($view, []);
        markOptions($view);
        return;
      }
      $view.attr('chosen', 'false');
      $view
        .children('.ef-select-view-input')
        .val('')
        .removeClass('ef-select-view-input-hidden');
      $view
        .children('.ef-select-view-value')
        .addClass('ef-select-view-value-hidden')
        .html('');
      $view.attr('chosen', 'false');
      setSuffix($view, false);
      hiddenInputs($view).val('').removeAttr('value').trigger('change');
      closePanels();
    }
  );

  // 当在输入框输入时，将li元素遍历出来值并保存到原始数组中，并通过输入的内容模糊查询
  let dynamic = [];

  /**
   * flag 用来标记是否为中文输入完毕
   */
  let flag = true;
  $('body').on('compositionstart', '.ef-select-view-input', function () {
    flag = false;
  });

  $('body').on('compositionend', '.ef-select-view-input', function () {
    flag = true;
  });

  $('body').on(
    'input change',
    '.ef-select-view-input',
    _.debounce(function () {
      var $view = $(this).closest('.ef-select-view');
      if ($view.attr('data-searchable') === 'false' || isDisabled($view)) {
        return;
      }
      if (!flag) { return; }
      // 仅处理仍然聚焦的输入，失焦触发的 change 可能带空值，不能误清空 / ignore stale blur change events
      if (document.activeElement !== this) { return; }
      var query = String($(this).val() || '');
      // 单选已选值删空 = 清空选择 / clearing the chosen label clears the selection
      if (!isMulti($view) && $view.attr('chosen') === 'true' && query === '') {
        $view.attr('chosen', 'false');
        $view.children('.ef-select-view-value').addClass('ef-select-view-value-hidden').html('');
        hiddenInputs($view).val('').removeAttr('value').trigger('change');
        setSuffix($view, false);
      }
      if ($view.attr('data-tree-mode') === 'true') {
        filterTree($view, $(this).val());
        return;
      }
      if (flag) {
        let contentId = $(this).parent().attr('contentid');
        let optionList = $('#' + contentId)
          .children()
          .find('.ef-select-option-content');
        let ul = $('#' + contentId)
          .children()
          .find('.ef-select-dropdown-list');
        if (dynamic['selectOrigin' + contentId] === undefined) {
          dynamic['selectOrigin' + contentId] = [];
          optionList.each(function (idx, element) {
            let eleObj = {};
            eleObj['lowerText'] = $(this).text().toLowerCase();
            eleObj['orginText'] = $(this).text();
            eleObj['id'] = $(this).parent().attr('id');
            dynamic['selectOrigin' + contentId].push(eleObj);
          });
        }
        // 除了搜索的li，其他全部隐藏
        let searchResult = Str.searchArr(
          dynamic['selectOrigin' + contentId],
          $(this).val().toLowerCase()
        );
        let hideList = _.difference(
          dynamic['selectOrigin' + contentId],
          searchResult
        );
        if (hideList.length >= 0) {
          $.each(searchResult, function (idx, ele) {
            if (idx === 0) {
              $('#' + ele.id).addClass('ef-select-option-active');
            }
            $('#' + ele.id).show();
          });
          $.each(hideList, function (idx, ele) {
            $('#' + ele.id).hide();
          });
        }
      }
    }, 500)
  );

  $('body').on('focusout', '.ef-select-view-input', function () {
    var $view = $(this).closest('.ef-select-view');
    $(this).val('');
    if ($view.attr('data-tree-mode') === 'true') { filterTree($view, ''); }
  });

  // ── 键盘导航：上下箭头 + 回车选中（多选回车=切换，面板保持打开）──
  $(document).on('keydown', function (e) {
    const key = e.key;
    if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Enter' && key !== 'Escape') return;

    // 找到当前打开的 select 面板（含 .ef-select-option 的可见面板）
    const panel = $('.ef-trigger-popup.ef-trigger-position-bl:visible').filter(function () {
      return $(this).find('.ef-select-option').length > 0;
    }).first();

    if (!panel.length) return;

    e.preventDefault();

    if (key === 'Escape') {
      closePanels();
      return;
    }

    const options = panel.find('.ef-select-option:visible').not('.ef-select-option-disabled');
    if (!options.length) return;

    if (key === 'Enter') {
      const active = options.filter('.ef-select-option-active').first();
      if (active.length) active.trigger('click');
      return;
    }

    const currentIdx = options.index(options.filter('.ef-select-option-active'));
    let nextIdx;
    if (key === 'ArrowDown') {
      nextIdx = currentIdx < options.length - 1 ? currentIdx + 1 : 0;
    } else {
      nextIdx = currentIdx > 0 ? currentIdx - 1 : options.length - 1;
    }
    options.removeClass('ef-select-option-active');
    const nextOption = options.eq(nextIdx);
    nextOption.addClass('ef-select-option-active');

    // 滚动到可见区域
    const list = panel.find('.ef-select-dropdown-list');
    if (list.length) {
      const listEl = list[0];
      const optionEl = nextOption[0];
      if (optionEl.offsetTop < listEl.scrollTop) {
        listEl.scrollTop = optionEl.offsetTop;
      } else if (optionEl.offsetTop + optionEl.offsetHeight > listEl.scrollTop + listEl.clientHeight) {
        listEl.scrollTop = optionEl.offsetTop + optionEl.offsetHeight - listEl.clientHeight;
      }
    }
  });

  /**
   * 程序化设置单选框值（隐藏域 id / 控件 id / jQuery 元素均可）
   * Programmatically set a single select value (hidden input id, view id or jQuery element).
   *
   * @param {string|HTMLElement|object} target
   * @param {string} value
   * @returns {boolean} 是否成功匹配到选项 / whether an option matched
   */
  function setSelectValue(target, value) {
    var $el;
    if (target && target.jquery) {
      $el = target;
    } else if (target && target.nodeType === 1) {
      $el = $(target);
    } else {
      var sel = String(target || '');
      $el = $(sel.charAt(0) === '#' ? sel : '#' + sel);
    }
    if (!$el.length) { return false; }

    var $view = $el.hasClass('ef-select-view') ? $el : $el.closest('.ef-select-view');
    if (!$view.length) { $view = $el.next('.ef-select-view').first(); }
    if (!$view.length || isDisabled($view) || isMulti($view)) { return false; }

    var contentId = $view.attr('contentid');
    var $option = $('#' + contentId).find('.ef-select-option').filter(function () {
      return String($(this).attr('value')) === String(value);
    }).first();
    if (!$option.length) { return false; }

    var labelHtml = $option.children('.ef-select-option-content').first().html();
    if (labelHtml === undefined) { labelHtml = $option.text(); }

    $view.children('.ef-select-view-input').val('').addClass('ef-select-view-input-hidden');
    $view.children('.ef-select-view-value').html(labelHtml).removeClass('ef-select-view-value-hidden');
    $view.attr('chosen', 'true');
    setSuffix($view, true);
    hiddenInputs($view).val(String(value)).attr('value', String(value)).trigger('change');

    return true;
  }

  window.EFSelect = Object.assign(window.EFSelect || {}, { setValue: setSelectValue });

  // 初始化：多选回显 chips、单选图标状态 / init: chips for multi, icon state for single
  $('.ef-select').each(function () {
    var $view = $(this);
    if (!$view.attr('data-name')) {
      return;
    }
    if (isMulti($view)) {
      renderChips($view, selectedValues($view));
      setSuffix($view, selectedValues($view).length > 0);
    } else {
      setSuffix($view, selectedValues($view).length > 0);
    }
    if ($view.attr('data-tree-mode') === 'true') { initTree($view); }
  });
});
