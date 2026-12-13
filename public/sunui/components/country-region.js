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
      return { country: String(value[0] || ''), region: String(value[1] || ''), city: String(value[2] || '') };
    }
    if (value && typeof value === 'object') {
      return { country: String(value.country || ''), region: String(value.region || ''), city: String(value.city || '') };
    }
    return { country: '', region: '', city: '' };
  }

  function initOne(el) {
    var $wrap = $(el);
    if ($wrap.data('efCountryRegionInit')) { return; }
    $wrap.data('efCountryRegionInit', true);

    var $hidden = $('#' + ($wrap.attr('data-target') || ''));
    if (!$hidden.length) { return; }
    var $country = $wrap.find('.ef-country-region-country');
    var $region = $wrap.find('.ef-country-region-region');
    var $city = $wrap.find('.ef-country-region-city');
    var $cityField = $wrap.find('.ef-country-region-city-field');
    var $import = $wrap.find('.ef-country-region-import');
    var regionsUrl = $wrap.attr('data-regions-url') || '/api/i18n/regions';
    var citiesUrl = $wrap.attr('data-cities-url') || '/api/i18n/cities';
    var importUrl = $wrap.attr('data-import-url') || '/api/admin/i18n/cities/import';
    var canImport = $wrap.attr('data-can-import') === '1';
    var placeholderRegion = $wrap.attr('data-placeholder-region') || '';
    var placeholderCity = $wrap.attr('data-placeholder-city') || '';
    var emptyRegion = $wrap.attr('data-empty-region') || '';
    var emptyCity = $wrap.attr('data-empty-city') || placeholderCity;
    var loadingRegion = $wrap.attr('data-loading-region') || '';
    var importLabel = $wrap.attr('data-import-label') || 'Import city data';
    var importingLabel = $wrap.attr('data-importing-label') || 'Importing…';
    var importError = $wrap.attr('data-import-error') || 'Import failed';
    var requestId = 0;
    var cityRequestId = 0;
    var cityDataSeen = {};
    var isDisabled = $country.prop('disabled');

    function write() {
      $hidden.val(JSON.stringify({
        country: String($country.val() || ''),
        region: String($region.val() || ''),
        city: String($city.val() || '')
      })).trigger('change');
    }

    function resetRegions(message, disabled) {
      $region.empty().append($('<option value=""></option>').text(message || placeholderRegion));
      $region.prop('disabled', isDisabled || disabled !== false);
    }

    function hideCities() {
      ++cityRequestId;
      $cityField.hide();
      $import.hide();
      $city.empty().append($('<option value=""></option>').text(placeholderCity));
      $city.prop('disabled', true);
    }

    function showImportPrompt() {
      ++cityRequestId;
      var country = String($country.val() || '');
      if (!canImport || 'CN' === country || cityDataSeen[country]) {
        hideCities();
        return;
      }
      $cityField.show();
      $city.empty().append($('<option value=""></option>').text(emptyCity));
      $city.prop('disabled', true);
      $import.text(importLabel).prop('disabled', false).show();
    }

    function setCityOptions(items, selected) {
      if (!$.isArray(items) || !items.length) {
        showImportPrompt();
        write();
        return;
      }
      cityDataSeen[String($country.val() || '')] = true;
      $cityField.show();
      $import.hide();
      $city.empty().append($('<option value=""></option>').text(placeholderCity));
      items.forEach(function (item) {
        $city.append($('<option></option>')
          .attr('value', String(item.value == null ? '' : item.value))
          .text(String(item.label == null ? item.value : item.label)));
      });
      $city.prop('disabled', isDisabled);
      if (selected) { $city.val(String(selected)); }
      write();
    }

    function loadCities(country, region, selected) {
      var token = ++cityRequestId;
      if (!country || !region) {
        hideCities();
        write();
        return;
      }
      $cityField.show();
      $import.hide();
      $city.empty().append($('<option value=""></option>').text(loadingRegion));
      $city.prop('disabled', true);
      write();
      $.getJSON(citiesUrl, { country: country, region: region })
        .done(function (res) {
          if (token !== cityRequestId) { return; }
          var items = (res && res.data) ? res.data : [];
          if (typeof items === 'string') {
            try { items = JSON.parse(items); } catch (e) { items = []; }
          }
          setCityOptions(items, selected);
        })
        .fail(function () {
          if (token !== cityRequestId) { return; }
          showImportPrompt();
          write();
        });
    }

    function loadRegions(country, selected, selectedCity) {
      var token = ++requestId;
      if (!country) {
        resetRegions(placeholderRegion, true);
        hideCities();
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
            hideCities();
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
          loadCities(country, String($region.val() || ''), selectedCity);
        })
        .fail(function () {
          if (token !== requestId) { return; }
          resetRegions(emptyRegion, true);
          hideCities();
          write();
        });
    }

    $country.on('change', function () {
      if (isDisabled) { return; }
      $region.val('');
      hideCities();
      loadRegions(String($country.val() || ''), '', '');
    });
    $region.on('change', function () {
      if (isDisabled) { return; }
      hideCities();
      loadCities(String($country.val() || ''), String($region.val() || ''), '');
    });
    $city.on('change', function () { if (!isDisabled) { write(); } });
    var value = parseValue($hidden.val());
    if (value.country) { $country.val(value.country); }
    if (value.country) {
      loadRegions(value.country, value.region, value.city);
    } else {
      resetRegions(placeholderRegion, true);
      hideCities();
    }
  }

  function initAll() {
    $('.ef-country-region').each(function () { initOne(this); });
  }

  $(initAll);
  global.EfCountryRegion = { init: initAll };
})(window, jQuery);
