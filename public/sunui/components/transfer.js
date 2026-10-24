/**
 * 穿梭框 / Transfer (dual-list) selector.
 *
 * 左右两栏选择，选中值写入隐藏输入（JSON 数组）。
 * Dual-list transfer; writes selected values to the hidden input as a JSON array.
 */
(function (global, $) {
  function itemHtml(item) {
    return $('<div class="ef-transfer-item"></div>')
      .attr('data-value', item.value)
      .attr('data-label', item.label)
      .text(item.label);
  }

  function initOne(el) {
    var $wrap = $(el);
    if ($wrap.data('efTransferInit')) { return; }
    $wrap.data('efTransferInit', true);

    var $hidden = $('#' + ($wrap.attr('data-target') || ''));
    var choices = [];
    try { choices = JSON.parse($wrap.attr('data-choices') || '[]'); } catch (e) { choices = []; }
    var selected = [];
    try { selected = JSON.parse($hidden.val() || '[]'); } catch (e) { selected = []; }
    if (!$.isArray(selected)) { selected = []; }
    selected = selected.map(String);

    function render() {
      var $left = $wrap.find('.ef-transfer-left .ef-transfer-list').empty();
      var $right = $wrap.find('.ef-transfer-right .ef-transfer-list').empty();
      choices.forEach(function (c) {
        var isSel = selected.indexOf(String(c.value)) !== -1;
        itemHtml(c).appendTo(isSel ? $right : $left);
      });
      $hidden.val(JSON.stringify(selected)).trigger('change');
    }

    var html = '' +
      '<div style="display:flex;gap:8px;align-items:center;">' +
      '<div class="ef-transfer-left" style="flex:1;">' +
      '<input type="text" class="ef-input ef-input-size-small ef-transfer-search-left" style="width:100%;margin-bottom:4px;">' +
      '<div class="ef-transfer-list" style="border:1px solid #e2e8f0;border-radius:6px;min-height:140px;max-height:220px;overflow:auto;padding:4px;"></div>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;">' +
      '<button type="button" class="btn primary small ef-transfer-add">&gt;</button>' +
      '<button type="button" class="btn outline small ef-transfer-remove">&lt;</button>' +
      '</div>' +
      '<div class="ef-transfer-right" style="flex:1;">' +
      '<input type="text" class="ef-input ef-input-size-small ef-transfer-search-right" style="width:100%;margin-bottom:4px;">' +
      '<div class="ef-transfer-list" style="border:1px solid #e2e8f0;border-radius:6px;min-height:140px;max-height:220px;overflow:auto;padding:4px;"></div>' +
      '</div>' +
      '</div>';
    $wrap.html(html);

    $wrap.on('click', '.ef-transfer-left .ef-transfer-item', function () {
      $(this).toggleClass('is-active');
    });
    $wrap.on('click', '.ef-transfer-right .ef-transfer-item', function () {
      $(this).toggleClass('is-active');
    });
    $wrap.on('click', '.ef-transfer-add', function () {
      $wrap.find('.ef-transfer-left .ef-transfer-item.is-active').each(function () {
        var v = String($(this).attr('data-value'));
        if (selected.indexOf(v) === -1) { selected.push(v); }
      });
      render();
    });
    $wrap.on('click', '.ef-transfer-remove', function () {
      $wrap.find('.ef-transfer-right .ef-transfer-item.is-active').each(function () {
        var v = String($(this).attr('data-value'));
        var i = selected.indexOf(v);
        if (i !== -1) { selected.splice(i, 1); }
      });
      render();
    });
    $wrap.on('input', '.ef-transfer-search-left', function () {
      var k = String($(this).val()).toLowerCase();
      $wrap.find('.ef-transfer-left .ef-transfer-item').each(function () {
        $(this).toggle($(this).text().toLowerCase().indexOf(k) !== -1);
      });
    });
    $wrap.on('input', '.ef-transfer-search-right', function () {
      var k = String($(this).val()).toLowerCase();
      $wrap.find('.ef-transfer-right .ef-transfer-item').each(function () {
        $(this).toggle($(this).text().toLowerCase().indexOf(k) !== -1);
      });
    });

    render();
  }

  function initAll() {
    $('.ef-transfer').each(function () { initOne(this); });
  }

  $(initAll);
  global.EfTransfer = { init: initAll };
})(window, jQuery);
