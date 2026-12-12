/**
 * 穿梭框 / Transfer selector.
 *
 * 控件本体是标准选择器外观，点击后打开模态窗，在左右两栏中移动选项；
 * 选中值以 JSON 数组写入隐藏输入。
 * The control itself looks like the standard selector; clicking opens a modal with
 * the dual-list picker. Selected values are written to the hidden input as a JSON array.
 */
(function (global, $) {
  var MODAL_ID = 'ef-transfer-modal';
  var state = null;

  function t(key) {
    return (global.t ? global.t(key) : key);
  }

  function parseList(raw) {
    var list = [];
    try { list = JSON.parse(raw || '[]'); } catch (e) { list = []; }
    if (!$.isArray(list)) { list = list ? [list] : []; }
    return list.map(function (v) { return String(v); });
  }

  function labelMap(choices) {
    var map = {};
    (choices || []).forEach(function (c) {
      map[String(c.value)] = String(c.label == null ? c.value : c.label);
    });
    return map;
  }

  function ensureModal() {
    if ($('#' + MODAL_ID).length) { return; }
    var html = ''
      + '<div class="ef-modal-container ef-transfer-modal" id="' + MODAL_ID + '" style="z-index: 3100;">'
      +   '<div class="ef-modal-mask" data-transfer-close></div>'
      +   '<div class="ef-modal-wrapper ef-modal-wrapper-align-center">'
      +     '<div class="ef-modal" style="width: 680px; max-width: calc(100vw - 32px);">'
      +       '<div class="ef-modal-header">'
      +         '<div class="ef-modal-title ef-modal-title-align-left" id="ef-transfer-modal-title">' + t('formControl.transferTitle') + '</div>'
      +         '<div tabindex="-1" role="button" aria-label="' + t('action.cancel') + '" class="ef-modal-close-btn" data-transfer-close><span class="ef-icon-hover"><i class="fa-solid fa-xmark"></i></span></div>'
      +       '</div>'
      +       '<div class="ef-modal-body">'
      +         '<div class="ef-transfer-grid">'
      +           '<div class="ef-transfer-panel ef-transfer-left">'
      +             '<input type="text" class="ef-input ef-input-size-small ef-transfer-search-left" placeholder="' + t('formControl.transferSearch') + '" autocomplete="off">'
      +             '<div class="ef-transfer-list"></div>'
      +           '</div>'
      +           '<div class="ef-transfer-actions">'
      +             '<button type="button" class="btn primary small ef-transfer-add" title="' + t('formControl.transferAdd') + '"><i class="fa-solid fa-arrow-right"></i></button>'
      +             '<button type="button" class="btn secondary small ef-transfer-remove" title="' + t('formControl.transferRemove') + '"><i class="fa-solid fa-arrow-left"></i></button>'
      +           '</div>'
      +           '<div class="ef-transfer-panel ef-transfer-right">'
      +             '<input type="text" class="ef-input ef-input-size-small ef-transfer-search-right" placeholder="' + t('formControl.transferSearch') + '" autocomplete="off">'
      +             '<div class="ef-transfer-list"></div>'
      +           '</div>'
      +         '</div>'
      +       '</div>'
      +       '<div class="ef-modal-footer">'
      +         '<button type="button" class="btn secondary small" data-transfer-close>' + t('action.cancel') + '</button>'
      +         '<button type="button" class="btn primary small" id="ef-transfer-confirm">' + t('action.confirm') + '</button>'
      +       '</div>'
      +     '</div>'
      +   '</div>'
      + '</div>';
    $('body').append(html);

    var $modal = $('#' + MODAL_ID);
    $modal.on('mousedown', '[data-transfer-close]', function (event) { event.stopPropagation(); });
    $modal.on('click', '[data-transfer-close]', function (event) {
      event.preventDefault();
      closePicker();
    });
    $modal.on('click', '.ef-transfer-add', function () { moveActive(true); });
    $modal.on('click', '.ef-transfer-remove', function () { moveActive(false); });
    $modal.on('click', '.ef-transfer-item', function () {
      $(this).toggleClass('is-active');
    });
    $modal.on('dblclick', '.ef-transfer-item', function () {
      $(this).addClass('is-active');
      moveActive($(this).closest('.ef-transfer-left').length > 0);
    });
    $modal.on('input', '.ef-transfer-search-left', function () { applySearch(); });
    $modal.on('input', '.ef-transfer-search-right', function () { applySearch(); });
    $('#ef-transfer-confirm').on('click', confirmPicker);
  }

  function choicesList() {
    return (state && state.choices) ? state.choices : [];
  }

  function itemNode(choice) {
    var label = String(choice.label == null ? choice.value : choice.label);
    return $('<div class="ef-transfer-item"></div>')
      .attr('data-value', String(choice.value))
      .text(label);
  }

  function emptyNode() {
    return $('<div class="ef-transfer-empty"></div>').text(t('formControl.transferEmpty'));
  }

  function renderLists() {
    if (!state) { return; }
    var $modal = $('#' + MODAL_ID);
    var $left = $modal.find('.ef-transfer-left .ef-transfer-list').empty();
    var $right = $modal.find('.ef-transfer-right .ef-transfer-list').empty();
    var labels = labelMap(state.choices);

    state.selected.forEach(function (value) {
      $right.append(itemNode({ value: value, label: labels[value] !== undefined ? labels[value] : value }));
    });
    state.choices.forEach(function (choice) {
      if (state.selected.indexOf(String(choice.value)) === -1) {
        $left.append(itemNode(choice));
      }
    });
    if (!$left.children().length) { $left.append(emptyNode()); }
    if (!$right.children().length) { $right.append(emptyNode()); }
    applySearch();
  }

  function applySearch() {
    if (!state) { return; }
    var $modal = $('#' + MODAL_ID);
    $modal.find('.ef-transfer-left').each(function () {
      var q = String($(this).find('.ef-transfer-search-left').val() || '').toLowerCase();
      $(this).find('.ef-transfer-item').each(function () {
        $(this).toggle($(this).text().toLowerCase().indexOf(q) !== -1);
      });
    });
    $modal.find('.ef-transfer-right').each(function () {
      var q = String($(this).find('.ef-transfer-search-right').val() || '').toLowerCase();
      $(this).find('.ef-transfer-item').each(function () {
        $(this).toggle($(this).text().toLowerCase().indexOf(q) !== -1);
      });
    });
  }

  function moveActive(toRight) {
    if (!state) { return; }
    var $modal = $('#' + MODAL_ID);
    var $source = $modal.find(toRight ? '.ef-transfer-left' : '.ef-transfer-right');
    $source.find('.ef-transfer-item.is-active').each(function () {
      var value = String($(this).attr('data-value'));
      var index = state.selected.indexOf(value);
      if (toRight && index === -1) { state.selected.push(value); }
      if (!toRight && index !== -1) { state.selected.splice(index, 1); }
    });
    renderLists();
  }

  function openPicker($wrap) {
    ensureModal();
    var $hidden = $('#' + ($wrap.attr('data-target') || ''));
    if (!$hidden.length) { return; }
    state = {
      $wrap: $wrap,
      choices: [],
      selected: parseList($hidden.val())
    };
    try { state.choices = JSON.parse($wrap.attr('data-choices') || '[]'); } catch (e) { state.choices = []; }
    if (!$.isArray(state.choices)) { state.choices = []; }

    var title = String($wrap.attr('data-label') || '').trim() || t('formControl.transferTitle');
    $('#' + MODAL_ID).find('#ef-transfer-modal-title').text(title);
    $('#' + MODAL_ID).find('.ef-transfer-search-left, .ef-transfer-search-right').val('');
    renderLists();
    $wrap.find('.ef-transfer-view').attr('aria-expanded', 'true');
    if (typeof global.openModal === 'function') { global.openModal(MODAL_ID); }
    else { $('#' + MODAL_ID).show(); }
  }

  function confirmPicker() {
    if (!state) { return; }
    var $wrap = state.$wrap;
    var $hidden = $('#' + ($wrap.attr('data-target') || ''));
    $hidden.val(JSON.stringify(state.selected)).trigger('change');
    closePicker();
    updateView($wrap);
  }

  function closePicker() {
    if (!$('#' + MODAL_ID).length) { return; }
    if (typeof global.closeModal === 'function') { global.closeModal(MODAL_ID); }
    else { $('#' + MODAL_ID).hide(); }
    if (state && state.$wrap) { state.$wrap.find('.ef-transfer-view').attr('aria-expanded', 'false'); }
    state = null;
  }

  function updateView($wrap) {
    var $hidden = $('#' + ($wrap.attr('data-target') || ''));
    if (!$hidden.length) { return; }
    var selected = parseList($hidden.val());
    var choices = [];
    try { choices = JSON.parse($wrap.attr('data-choices') || '[]'); } catch (e) { choices = []; }
    if (!$.isArray(choices)) { choices = []; }
    var labels = labelMap(choices);
    var $view = $wrap.find('.ef-transfer-view');
    var $value = $view.find('.ef-select-view-value');
    $value.empty();
    selected.forEach(function (value) {
      var label = labels[value] !== undefined ? labels[value] : value;
      var $chip = $('<span class="ef-select-chip"></span>').attr('data-value', value);
      $('<span class="ef-select-chip-text"></span>').text(label).appendTo($chip);
      $('<i class="fa-solid fa-xmark ef-select-chip-close" role="button" tabindex="-1"></i>').appendTo($chip);
      $value.append($chip);
    });
    var hasValue = selected.length > 0;
    $value.toggleClass('ef-select-view-value-hidden', !hasValue);
    $view.attr('chosen', hasValue ? 'true' : 'false');
    var placeholder = $wrap.attr('data-placeholder') || t('formControl.transferPlaceholder');
    $view.find('.ef-select-view-input').val('').attr('placeholder', hasValue ? '' : placeholder);
  }

  function initOne(el) {
    var $wrap = $(el);
    if ($wrap.data('efTransferInit')) { return; }
    $wrap.data('efTransferInit', true);

    var $hidden = $('#' + ($wrap.attr('data-target') || ''));
    if (!$hidden.length) { return; }

    $wrap.on('click', '.ef-transfer-view', function (event) {
      if ($(event.target).closest('.ef-select-chip-close').length) { return; }
      if ($(this).attr('data-disabled') === 'true' || $(this).hasClass('ef-select-view-disabled')) { return; }
      openPicker($wrap);
    });
    $wrap.on('keydown', '.ef-transfer-view', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') { return; }
      event.preventDefault();
      if ($(this).attr('data-disabled') === 'true' || $(this).hasClass('ef-select-view-disabled')) { return; }
      openPicker($wrap);
    });
    $wrap.on('click', '.ef-select-chip-close', function (event) {
      event.preventDefault();
      event.stopPropagation();
      var value = String($(this).closest('.ef-select-chip').attr('data-value'));
      var selected = parseList($hidden.val()).filter(function (v) { return v !== value; });
      $hidden.val(JSON.stringify(selected)).trigger('change');
      updateView($wrap);
    });
    // 外部（默认值/数据关联）写隐藏域后同步显示 / sync when another script writes the hidden value
    $hidden.on('change.efTransfer', function () { updateView($wrap); });

    updateView($wrap);
  }

  function initAll() {
    $('.ef-transfer').each(function () { initOne(this); });
  }

  var CHEVRON = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-select-caret" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>';

  /**
   * 用同一套选择器外观挂载一个穿梭框（属性面板默认值等动态场景）。
   * Mount a transfer with the same selector view (dynamic panels such as the default value).
   */
  function mount($wrap, options) {
    var opts = options || {};
    var id = String(opts.id || ('ef_transfer_' + Math.random().toString(36).slice(2, 9)));
    var placeholder = opts.placeholder || t('formControl.transferPlaceholder');
    var $hidden = $('<input type="hidden">').attr('id', id).val(opts.value == null ? '' : String(opts.value));
    var $value = $('<span class="ef-select-view-value ef-select-view-value-hidden"></span>');
    var $input = $('<input class="ef-select-view-input" readonly tabindex="-1">').attr('placeholder', placeholder);
    var $suffix = $('<span class="ef-select-view-suffix"><span class="ef-select-view-icon"></span></span>');
    $suffix.find('.ef-select-view-icon').html(CHEVRON);
    var viewClass = 'ef-transfer-view ef-select-view ef-select-view-single ef-select-view-size-medium ef-select-view-search ef-select-view-multiple'
      + (opts.rounded === false ? '' : ' ef-input-rounded');
    var $view = $('<span></span>')
      .addClass(viewClass)
      .attr({ role: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', chosen: 'false', 'data-searchable': 'false' })
      .append($value, $input, $suffix);

    $wrap.addClass('ef-transfer')
      .attr('data-target', id)
      .attr('data-choices', JSON.stringify(opts.choices || []))
      .attr('data-label', opts.label || '')
      .attr('data-placeholder', placeholder)
      .append($hidden, $view);
    initOne($wrap[0]);

    return $wrap;
  }

  $(initAll);
  global.EfTransfer = { init: initAll, open: function (el) { openPicker($(el)); }, mount: mount };
})(window, jQuery);
