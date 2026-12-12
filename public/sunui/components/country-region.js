/**
 * 国家 → 地区/州省级联 / Country → region cascader.
 *
 * 国家下拉由服务端渲染；切换国家时按需加载该国的 ISO 3166-2 一级行政区。
 * The country select is server-rendered; changing it loads that country's ISO 3166-2
 * subdivisions on demand. The selected pair is stored as JSON in the hidden input.
 */
(function (global, $) {
  function parseValue(raw) {
    var value = null;
    try { value = JSON.parse(raw || '{}'); } catch (e) { value = null; }
    if ($.isArray(value)) {
      return { country: String(value[0] || ''), region: String(value[1] || '') };
    }
    if (value && typeof value === 'object') {
      return { country: String(value.country || ''), region: String(value.region || '') };
    }
    return { country: '', region: '' };
  }

  function initOne(el) {
    var $wrap = $(el);
    if ($wrap.data('efCountryRegionInit')) { return; }
    $wrap.data('efCountryRegionInit', true);

    var $hidden = $('#' + ($wrap.attr('data-target') || ''));
    if (!$hidden.length) { return; }
    var $country = $wrap.find('.ef-country-region-country');
    var $region = $wrap.find('.ef-country-region-region');
    var regionsUrl = $wrap.attr('data-regions-url') || '/api/i18n/regions';
    var placeholderRegion = $wrap.attr('data-placeholder-region') || '';
    var emptyRegion = $wrap.attr('data-empty-region') || '';
    var loadingRegion = $wrap.attr('data-loading-region') || '';
    var requestId = 0;
    var isDisabled = $country.prop('disabled');

    function write() {
      $hidden.val(JSON.stringify({
        country: String($country.val() || ''),
        region: String($region.val() || '')
      })).trigger('change');
    }

    function resetRegions(message, disabled) {
      $region.empty().append($('<option value=""></option>').text(message || placeholderRegion));
      $region.prop('disabled', isDisabled || disabled !== false);
    }

    function loadRegions(country, selected) {
      var token = ++requestId;
      if (!country) {
        resetRegions(placeholderRegion, true);
        write();
        return;
      }
      resetRegions(loadingRegion, true);
      $.getJSON(regionsUrl, { country: country })
        .done(function (res) {
          if (token !== requestId) { return; }
          var items = (res && res.data) ? res.data : [];
          if (typeof items === 'string') {
            try { items = JSON.parse(items); } catch (e) { items = []; }
          }
          if (!$.isArray(items) || !items.length) {
            resetRegions(emptyRegion, true);
            write();
            return;
          }
          $region.empty().append($('<option value=""></option>').text(placeholderRegion));
          items.forEach(function (item) {
            $region.append($('<option></option>')
              .attr('value', String(item.value == null ? '' : item.value))
              .text(String(item.label == null ? item.value : item.label)));
          });
          $region.prop('disabled', isDisabled);
          if (selected) { $region.val(String(selected)); }
          write();
        })
        .fail(function () {
          if (token !== requestId) { return; }
          resetRegions(emptyRegion, true);
          write();
        });
    }

    $country.on('change', function () {
      if (isDisabled) { return; }
      $region.val('');
      loadRegions(String($country.val() || ''), '');
    });
    $region.on('change', function () { if (!isDisabled) { write(); } });
    $hidden.on('change.efCountryRegion', function () {
      // 外部（默认值等）写入后同步，避免和本控件自身的写回互相触发
      if ($wrap.data('efCountryRegionWriting')) { return; }
      $wrap.data('efCountryRegionWriting', true);
      var value = parseValue($hidden.val());
      if (String($country.val() || '') !== value.country) {
        $country.val(value.country);
        loadRegions(value.country, value.region);
      } else if (value.region && String($region.val() || '') !== value.region) {
        $region.val(value.region);
      }
      $wrap.data('efCountryRegionWriting', false);
    });

    var value = parseValue($hidden.val());
    if (value.country) { $country.val(value.country); }
    if (value.country) {
      loadRegions(value.country, value.region);
    } else {
      resetRegions(placeholderRegion, true);
    }
  }

  function initAll() {
    $('.ef-country-region').each(function () { initOne(this); });
  }

  $(initAll);
  global.EfCountryRegion = { init: initAll };
})(window, jQuery);
