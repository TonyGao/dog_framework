/**
 * 树形选择器 / Tree selector.
 *
 * 为表单控件的「树形选择」提供节点选中，选中值写入隐藏输入（JSON）。
 * Handles node selection for tree-select controls; writes selection to hidden input (JSON).
 */
(function (global, $) {
  function initOne(el) {
    var $wrap = $(el);
    if ($wrap.data('efTreeSelectInit')) { return; }
    $wrap.data('efTreeSelectInit', true);

    var multiple = $wrap.attr('data-multiple') === '1';
    var $hidden = $('#' + ($wrap.attr('data-target') || ''));
    var selected = [];
    try { selected = JSON.parse($hidden.val() || '[]'); } catch (e) { selected = []; }
    if (!$.isArray(selected)) { selected = selected ? [String(selected)] : []; }
    selected = selected.map(String);

    function paint() {
      $wrap.find('.ef-tree-select-node').each(function () {
        var v = String($(this).attr('data-value'));
        $(this).toggleClass('is-selected', selected.indexOf(v) !== -1);
        $(this).children('.ef-tree-select-label').css({
          background: selected.indexOf(v) !== -1 ? '#eef2ff' : '',
          color: selected.indexOf(v) !== -1 ? '#3370ff' : '',
          'border-radius': '4px'
        });
      });
      $hidden.val(JSON.stringify(multiple ? selected : (selected[0] || ''))).trigger('change');
    }

    $wrap.on('click', '.ef-tree-select-label', function (e) {
      e.stopPropagation();
      var v = String($(this).closest('.ef-tree-select-node').attr('data-value'));
      if (multiple) {
        var i = selected.indexOf(v);
        if (i === -1) { selected.push(v); } else { selected.splice(i, 1); }
      } else {
        selected = [v];
      }
      paint();
    });

    paint();
  }

  function initAll() {
    $('.ef-tree-select').each(function () { initOne(this); });
  }

  $(initAll);
  global.EfTreeSelect = { init: initAll };
})(window, jQuery);
