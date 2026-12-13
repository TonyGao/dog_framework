/**
 * 省市区地址 / Region address.
 *
 * 依据选项集树渲染省/市/区三级级联 + 详细地址输入，结果写入隐藏输入（JSON）。
 * Renders province/city/district cascade plus a detail input; writes JSON to the hidden input.
 */
(function (global, $) {
  function t(key) {
    return (global.t ? global.t(key) : key);
  }

  function optionsHtml(nodes, placeholder) {
    var html = '<option value="">' + (placeholder || t('formControl.pickPlaceholder')) + '</option>';
    (nodes || []).forEach(function (n) {
      html += '<option value="' + n.value + '">' + n.label + '</option>';
    });
    return html;
  }

  function findNode(nodes, value) {
    for (var i = 0; i < (nodes || []).length; i++) {
      if (String(nodes[i].value) === String(value)) { return nodes[i]; }
    }
    return null;
  }

  function initOne(el) {
    var $wrap = $(el);
    if ($wrap.data('efRegionInit')) { return; }
    $wrap.data('efRegionInit', true);

    var $hidden = $('#' + ($wrap.attr('data-target') || ''));
    var placeholder = $wrap.attr('data-placeholder') || '';
    var detailPlaceholder = $wrap.attr('data-detail-placeholder') || '';
    var tree;
    try { tree = JSON.parse($wrap.attr('data-options') || '[]'); } catch (e) { tree = []; }
    var current = {};
    try { current = JSON.parse($hidden.val() || '{}') || {}; } catch (e) { current = {}; }

    var $province = $('<select class="ef-select ef-region-province"></select>').html(optionsHtml(tree, placeholder));
    var $city = $('<select class="ef-select ef-region-city"></select>').html(optionsHtml([], placeholder));
    var $district = $('<select class="ef-select ef-region-district"></select>').html(optionsHtml([], placeholder));
    var $detail = $('<input type="text" class="ef-input ef-input-size-small ef-region-detail">');
    if (detailPlaceholder) { $detail.attr('placeholder', detailPlaceholder); }
    var postal = $wrap.attr('data-postal') === '1';
    var $postal = postal ? $('<input type="text" class="ef-input ef-input-size-small ef-region-postal">') : null;

    var $row = $('<div style="display:flex;gap:6px;flex-wrap:wrap;"></div>');
    $row.append($province, $city, $district);
    var $detailRow = $('<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;"></div>').append($detail);
    if ($postal) { $detailRow.append($postal); }
    $wrap.empty().append($row).append($detailRow);

    function sync() {
      current.province = $province.val() || '';
      current.city = $city.val() || '';
      current.district = $district.val() || '';
      current.detail = $detail.val() || '';
      if ($postal) { current.postalCode = $postal.val() || ''; }
      $hidden.val(JSON.stringify(current)).trigger('change');
    }

    function fillChildren($select, nodes, value) {
      $select.html(optionsHtml(nodes, placeholder));
      if (value) { $select.val(value); }
    }

    $province.on('change', function () {
      var p = findNode(tree, $(this).val());
      var cities = p && p.children ? p.children : [];
      fillChildren($city, cities, '');
      fillChildren($district, [], '');
      sync();
    });
    $city.on('change', function () {
      var p = findNode(tree, $province.val());
      var cities = p && p.children ? p.children : [];
      var c = findNode(cities, $city.val());
      var districts = c && c.children ? c.children : [];
      fillChildren($district, districts, '');
      sync();
    });
    $district.on('change', sync);
    $detail.on('input', sync);
    if ($postal) { $postal.on('input', sync); }

    // 回填 / restore
    if (current.province) {
      $province.val(current.province);
      var p = findNode(tree, current.province);
      var cities = p && p.children ? p.children : [];
      fillChildren($city, cities, current.city || '');
      var c = findNode(cities, current.city);
      var districts = c && c.children ? c.children : [];
      fillChildren($district, districts, current.district || '');
    }
    if (current.detail) { $detail.val(current.detail); }
    if ($postal && current.postalCode) { $postal.val(current.postalCode); }
    sync();
  }

  function initAll() {
    $('.ef-region-address').each(function () { initOne(this); });
  }

  $(initAll);
  global.EfRegionAddress = { init: initAll };
})(window, jQuery);
