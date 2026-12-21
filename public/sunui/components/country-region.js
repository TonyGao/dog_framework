/**
 * 国家 → 地区/州省级联 / Country → region cascader.
 *
 * 国家下拉由服务端渲染；切换国家时按需加载该国的 ISO 3166-2 一级行政区。
 * The country select is server-rendered; changing it loads that country's ISO 3166-2
 * subdivisions on demand. The selected pair is stored as JSON in the hidden input.
 */
(function (global, $) {
  var MODAL_ID = 'ef-country-region-modal';
  var activeWrap = null;

  function t(key) {
    return (global.t ? global.t(key) : key);
  }

  function ensureModal() {
    if ($('#' + MODAL_ID).length) { return; }
    var html = ''
      + '<div class="ef-modal-container ef-country-region-modal" id="' + MODAL_ID + '" style="z-index: 3100;">'
      +   '<div class="ef-modal-mask" data-country-region-close></div>'
      +   '<div class="ef-modal-wrapper ef-modal-wrapper-align-center">'
      +     '<div class="ef-modal" style="width: 520px; max-width: calc(100vw - 32px);">'
      +       '<div class="ef-modal-header">'
      +         '<div class="ef-modal-title ef-modal-title-align-left" id="ef-country-region-modal-title">' + t('formControl.countryRegionTitle') + '</div>'
      +         '<div tabindex="-1" role="button" aria-label="' + t('action.cancel') + '" class="ef-modal-close-btn" data-country-region-close><span class="ef-icon-hover"><i class="fa-solid fa-xmark"></i></span></div>'
      +       '</div>'
      +       '<div class="ef-modal-body ef-country-region-modal-body"></div>'
      +       '<div class="ef-modal-footer">'
      +         '<button type="button" class="btn primary small" data-country-region-close>' + t('action.confirm') + '</button>'
      +       '</div>'
      +     '</div>'
      +   '</div>'
      + '</div>';
    $('body').append(html);
    var $modal = $('#' + MODAL_ID);
    $modal.on('mousedown', '[data-country-region-close]', function (event) { event.stopPropagation(); });
    $modal.on('click', '[data-country-region-close]', function (event) {
      event.preventDefault();
      closeModalFor();
    });
  }

  function openModalFor($wrap) {
    ensureModal();
    if (activeWrap) { closeModalFor(); }
    activeWrap = $wrap;
    var $fields = $wrap.children('.ef-country-region-fields');
    $('#' + MODAL_ID).find('.ef-country-region-modal-body').append($fields);
    $('#' + MODAL_ID).find('#ef-country-region-modal-title')
      .text(String($wrap.attr('data-label') || '').trim() || t('formControl.countryRegionTitle'));
    $wrap.find('.ef-country-region-view').attr('aria-expanded', 'true');
    if (typeof global.openModal === 'function') { global.openModal(MODAL_ID); }
    else { $('#' + MODAL_ID).show(); }
    setTimeout(function () {
      $fields.find('.ef-country-region-search-input').first().trigger('focus');
    }, 0);
  }

  function closeModalFor() {
    if (!$('#' + MODAL_ID).length) { return; }
    var $modal = $('#' + MODAL_ID);
    if (activeWrap) {
      $modal.find('.ef-country-region-picker').each(function () {
        var picker = $(this).closest('.ef-country-region-field').find('select').data('efPicker');
        if (picker && typeof picker.close === 'function') { picker.close(true); }
      });
      activeWrap.append($modal.find('.ef-country-region-fields'));
      activeWrap.find('.ef-country-region-view').attr('aria-expanded', 'false');
    }
    if (typeof global.closeModal === 'function') { global.closeModal(MODAL_ID); }
    else { $modal.hide(); }
    activeWrap = null;
  }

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

  var PICKER_CHEVRON = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-select-caret" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>';

  /**
   * 把原生 select 增强为可输入关键字过滤的选择器。
   * Enhance a native select into a type-to-filter picker while keeping the select as the value source.
   */
  function enhanceSelect($select, placeholder) {
    if ($select.data('efPickerInit')) { return; }
    $select.data('efPickerInit', true).addClass('ef-country-region-native');

    var $field = $select.closest('.ef-country-region-field');
    var $picker = $('<span class="ef-country-region-picker"></span>');
    var $input = $('<input type="text" class="ef-input ef-input-size-small ef-country-region-search-input" autocomplete="off">')
      .attr('placeholder', placeholder || '');
    var $icon = $('<span class="ef-country-region-search-icon"></span>').html(PICKER_CHEVRON);
    var $panel = $('<div class="ef-country-region-search-panel"><ul class="ef-country-region-search-list"></ul></div>');
    var $list = $panel.find('.ef-country-region-search-list');
    var state = { items: [], active: -1 };

    $picker.append($input, $icon, $panel);
    $field.append($picker);

    function options() {
      var out = [];
      $select.find('option').each(function () {
        out.push({ value: String($(this).val() == null ? '' : $(this).val()), label: String($(this).text() || '') });
      });
      return out;
    }

    function selectedLabel() {
      var current = String($select.val() == null ? '' : $select.val());
      var label = '';
      options().forEach(function (item) {
        if (item.value === current && item.value !== '') { label = item.label; }
      });
      return label;
    }

    function placeholderText() {
      var first = $select.find('option').first();
      return first.length ? String(first.text() || '') : (placeholder || '');
    }

    function isOpen() { return $picker.hasClass('is-open'); }

    function paint(query) {
      var q = String(query || '').toLowerCase();
      var current = String($select.val() == null ? '' : $select.val());
      var items = options().filter(function (item) {
        if (item.value === '' && q !== '') { return false; }
        return q === '' || item.label.toLowerCase().indexOf(q) !== -1;
      });
      state.items = items;
      state.active = -1;
      $list.empty();
      if (!items.length) {
        $list.append($('<li class="ef-country-region-search-empty"></li>').text('—'));
        return;
      }
      items.forEach(function (item, index) {
        var $li = $('<li></li>')
          .attr('data-value', item.value)
          .toggleClass('is-selected', item.value !== '' && item.value === current)
          .text(item.label || item.value);
        if (item.value === current && item.value !== '') { state.active = index; }
        $list.append($li);
      });
    }

    function open() {
      if ($input.prop('disabled')) { return; }
      $input.val('');
      $picker.addClass('is-open');
      paint('');
      $input.trigger('focus');
    }

    function close(restore) {
      $picker.removeClass('is-open');
      if (restore !== false) { $input.val(selectedLabel()); }
      $input.attr('placeholder', placeholderText());
    }

    function refresh() {
      $input.prop('disabled', $select.prop('disabled'));
      if (!isOpen()) { $input.val(selectedLabel()); }
      $input.attr('placeholder', placeholderText());
      if (isOpen()) { paint($input.val()); }
    }

    $select.on('change.efPicker', refresh);
    $input.on('focus click', function () {
      if (!isOpen()) { open(); }
    });
    $input.on('input', function () {
      if (!isOpen()) { $picker.addClass('is-open'); }
      paint($(this).val());
    });
    $input.on('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close(true);
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!isOpen()) { open(); return; }
        if (!state.items.length) { return; }
        var delta = event.key === 'ArrowDown' ? 1 : -1;
        state.active = (state.active + delta + state.items.length) % state.items.length;
        $list.children('li').removeClass('is-active').eq(state.active).addClass('is-active');
        var activeEl = $list.children('li').get(state.active);
        if (activeEl) { activeEl.scrollIntoView({ block: 'nearest' }); }
        return;
      }
      if (event.key === 'Enter') {
        if (!isOpen() || state.active < 0 || !state.items[state.active]) { return; }
        event.preventDefault();
        var item = state.items[state.active];
        $select.val(item.value).trigger('change');
        close(true);
      }
    });
    $list.on('click', 'li[data-value]', function () {
      var value = String($(this).attr('data-value') || '');
      $select.val(value).trigger('change');
      close(true);
    });
    $panel.on('mousedown', function (event) { event.preventDefault(); });

    $select.data('efPicker', { refresh: refresh, close: close });
    refresh();
  }

  function refreshPicker($select) {
    var picker = $select.data('efPicker');
    if (picker) { picker.refresh(); }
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
    var $cityLabel = $wrap.find('.ef-country-region-city-label');
    var $view = $wrap.find('.ef-country-region-view');
    var regionsUrl = $wrap.attr('data-regions-url') || '/api/i18n/regions';
    var citiesUrl = $wrap.attr('data-cities-url') || '/api/i18n/cities';
    var placeholderRegion = $wrap.attr('data-placeholder-region') || '';
    var placeholderCity = $wrap.attr('data-placeholder-city') || '';
    var emptyRegion = $wrap.attr('data-empty-region') || '';
    var loadingRegion = $wrap.attr('data-loading-region') || '';
    var requestId = 0;
    var cityRequestId = 0;
    var isDisabled = $country.prop('disabled');
    var profiles = {};
    try { profiles = JSON.parse($wrap.attr('data-profiles') || '{}') || {}; } catch (e) { profiles = {}; }
    var defaultCountry = String($wrap.attr('data-default-country') || '');

    enhanceSelect($country, $wrap.attr('data-placeholder-country') || '');
    enhanceSelect($region, $wrap.attr('data-placeholder-region') || '');
    enhanceSelect($city, $wrap.attr('data-placeholder-city') || '');

    function selectedLabel($select) {
      var value = String($select.val() || '');
      if (!value) { return ''; }
      var label = value;
      $select.find('option').each(function () {
        if (String($(this).val() || '') === value) { label = String($(this).text() || value); }
      });
      return label;
    }

    function updateView() {
      var parts = [selectedLabel($country), selectedLabel($region), selectedLabel($city)].filter(function (v) { return v !== ''; });
      var text = parts.join(' / ');
      var $value = $view.find('.ef-select-view-value');
      $value.text(text).toggleClass('ef-select-view-value-hidden', text === '');
      $view.find('.ef-select-view-input').toggleClass('ef-select-view-input-hidden', text !== '');
      $view.attr({ chosen: text !== '' ? 'true' : 'false', title: text });
    }

    /**
     * 同步所选国家的档案（语言/时区/电话区号）并广播事件。
     * Mirror the selected country profile (locale/timezone/phone code) and emit an event.
     */
    function syncProfile() {
      var code = String($country.val() || '');
      var profile = profiles[code] || null;
      $wrap.attr('data-selected-country', code);
      if (profile) {
        $wrap.attr({
          'data-locale': String(profile.locale || ''),
          'data-timezone': String(profile.timezone || ''),
          'data-phone-code': String(profile.phone_code || '')
        });
      } else {
        $wrap.removeAttr('data-locale');
        $wrap.removeAttr('data-timezone');
        $wrap.removeAttr('data-phone-code');
      }
      if (typeof global.CustomEvent === 'function') {
        $wrap[0].dispatchEvent(new CustomEvent('ef:country-change', {
          bubbles: true,
          detail: { country: code, profile: profile }
        }));
      }
    }

    function write() {
      $hidden.val(JSON.stringify({
        country: String($country.val() || ''),
        region: String($region.val() || ''),
        city: String($city.val() || '')
      })).trigger('change');
      updateView();
      syncProfile();
    }

    $view.on('click', function () {
      if (isDisabled) { return; }
      openModalFor($wrap);
    });
    $view.on('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') { return; }
      event.preventDefault();
      if (!isDisabled) { openModalFor($wrap); }
    });

    function resetRegions(message, disabled) {
      $region.empty().append($('<option value=""></option>').text(message || placeholderRegion));
      $region.prop('disabled', isDisabled || disabled !== false);
      refreshPicker($region);
    }

    function hideCities() {
      ++cityRequestId;
      $cityField.hide();
      $cityLabel.hide();
      $city.empty().append($('<option value=""></option>').text(placeholderCity));
      $city.prop('disabled', true);
      refreshPicker($city);
    }

    function setCityOptions(items, selected) {
      if (!$.isArray(items) || !items.length) {
        hideCities();
        write();
        return;
      }
      $cityField.show();
      $cityLabel.show();
      $city.empty().append($('<option value=""></option>').text(placeholderCity));
      items.forEach(function (item) {
        $city.append($('<option></option>')
          .attr('value', String(item.value == null ? '' : item.value))
          .text(String(item.label == null ? item.value : item.label)));
      });
      $city.prop('disabled', isDisabled);
      if (selected) { $city.val(String(selected)); }
      refreshPicker($city);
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
      $cityLabel.show();
      $city.empty().append($('<option value=""></option>').text(loadingRegion));
      $city.prop('disabled', true);
      refreshPicker($city);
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
          hideCities();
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
          refreshPicker($region);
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

    function applyValue(raw, allowSystemDefault) {
      var value = parseValue(raw);
      if (value.country) { $country.val(value.country); }
      if (value.country) {
        loadRegions(value.country, value.region, value.city);
      } else if (allowSystemDefault && defaultCountry && !isDisabled && $country.find('option[value="' + defaultCountry + '"]').length) {
        // 系统默认国家 / system default country
        $country.val(defaultCountry);
        loadRegions(defaultCountry, '', '');
      } else {
        $country.val('');
        resetRegions(placeholderRegion, true);
        hideCities();
      }
      updateView();
      syncProfile();
    }

    // 供默认值回填/程序化设置使用（设置隐藏域并按值重新加载联动）/ programmatic setter for defaults
    $wrap.data('efCountryRegionApi', {
      setValue: function (raw) {
        var normalized = raw == null ? '' : (typeof raw === 'string' ? raw : JSON.stringify(raw));
        $hidden.val(normalized);
        applyValue(normalized, false);
      }
    });

    applyValue($hidden.val(), true);
  }

  function initAll() {
    $('.ef-country-region').each(function () { initOne(this); });
  }

  // 单个文档级点击监听：关闭其它打开的国家地区选择器 / one document listener closes other open pickers
  $(document).on('click.efCountryRegionPicker', function (event) {
    $('.ef-country-region-picker.is-open').each(function () {
      var el = this;
      if (el.contains(event.target)) { return; }
      var picker = $(this).closest('.ef-country-region-field').find('select').data('efPicker');
      if (picker && typeof picker.close === 'function') { picker.close(true); }
    });
  });

  $(initAll);
  global.EfCountryRegion = {
    init: initAll,
    initOne: function (el) { if (el) { initOne(el); } },
    close: function () { closeModalFor(); },
    setValue: function (el, raw) {
      var $wrap = $(el);
      if (!$wrap.length) { return; }
      var api = $wrap.data('efCountryRegionApi');
      if (api && typeof api.setValue === 'function') {
        api.setValue(raw);
        return;
      }
      var $hidden = $('#' + ($wrap.attr('data-target') || ''));
      if ($hidden.length) {
        var normalized = raw == null ? '' : (typeof raw === 'string' ? raw : JSON.stringify(raw));
        $hidden.val(normalized);
      }
    }
  };
})(window, jQuery);
