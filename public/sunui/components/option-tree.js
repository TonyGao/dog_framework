/**
 * 选项树选择器 / Option tree selector.
 *
 * 为表单控件的「级联下拉 / 多级下拉」渲染逐级下拉，选择结果写入隐藏输入（JSON）。
 * Renders level-by-level selects for cascader / multi-level controls; writes JSON to hidden input.
 */
(function (global, $) {
  function t(key) {
    return (global.t ? global.t(key) : key);
  }

  function buildLevels(node, level, placeholder) {
    var $sel = $('<select class="ef-select ef-option-tree-level"></select>');
    var ph = placeholder || t('formControl.pickPlaceholder');
    $sel.append($('<option value=""></option>').text(ph));
    (node || []).forEach(function (item) {
      $('<option></option>').attr('value', item.value).text(item.label).appendTo($sel);
    });
    $sel.data('level', level);
    return $sel;
  }

  function findNode(nodes, value) {
    for (var i = 0; i < (nodes || []).length; i++) {
      if (String(nodes[i].value) === String(value)) { return nodes[i]; }
    }
    return null;
  }

  function initOne(el) {
    var $el = $(el);
    if ($el.data('efOptionTreeInit')) { return; }
    $el.data('efOptionTreeInit', true);

    var $hidden = $('#' + ($el.attr('data-target') || ''));
    var placeholder = $el.attr('data-placeholder') || '';
    var options;
    try { options = JSON.parse($el.attr('data-options') || '[]'); } catch (e) { options = []; }
    if (!options.length) { return; }

    var path = [];
    try { path = JSON.parse($hidden.val() || '[]'); } catch (e) { path = []; }
    if (!$.isArray(path)) { path = []; }

    function sync() {
      $hidden.val(JSON.stringify(path)).trigger('change');
    }

    function renderFrom(levelIndex, node) {
      // 移除该级之后的下拉 / drop selects after this level
      $el.find('.ef-option-tree-level').each(function () {
        if (parseInt($(this).data('level'), 10) >= levelIndex) { $(this).remove(); }
      });
      var next = buildLevels(node, levelIndex, placeholder);
      next.appendTo($el);
      next.on('change', function () {
        var v = $(this).val();
        path = path.slice(0, levelIndex);
        if (v !== '') { path[levelIndex] = v; }
        var childNode = v === '' ? null : findNode(node, v);
        if (childNode && childNode.children && childNode.children.length) {
          renderFrom(levelIndex + 1, childNode.children);
        } else {
          $el.find('.ef-option-tree-level').each(function () {
            if (parseInt($(this).data('level'), 10) > levelIndex) { $(this).remove(); }
          });
        }
        sync();
      });
      // 回填选中 / restore selection
      if (path[levelIndex] !== undefined) {
        next.val(path[levelIndex]);
      }
      return next;
    }

    // 渲染第一级，并按已存路径逐级展开
    var current = options;
    var level = 0;
    renderFrom(level, current);
    var restored = false;
    for (var i = 0; path[i] !== undefined && current; i++) {
      var node = findNode(current, path[i]);
      if (!node) { break; }
      if (node.children && node.children.length) {
        current = node.children;
        renderFrom(i + 1, current);
      }
      restored = true;
    }
    // cascade 模式仅保留末级可选（简化处理：多级均可选）
    if (!restored) { sync(); }
  }

  function initAll() {
    $('.ef-option-tree').each(function () { initOne(this); });
  }

  $(initAll);
  global.EfOptionTree = { init: initAll };
})(window, jQuery);
