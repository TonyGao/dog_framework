/**
 * 系统基础配置：默认国家/地区联动默认语言、时区、货币，以及地址格式实时预览
 * System basic config: default country fills locale/timezone/currency and refreshes the address preview.
 */
(function ($) {
  'use strict';

  $(function () {
    var $page = $('.ef-basic-page');
    if (!$page.length) { return; }

    var profiles = {};
    try {
      profiles = JSON.parse($page.attr('data-country-profiles') || '{}') || {};
    } catch (e) {
      profiles = {};
    }

    var previewData = {};
    try {
      previewData = JSON.parse($page.attr('data-address-preview') || '{}') || {};
    } catch (e) {
      previewData = {};
    }

    function applyProfile(code) {
      var profile = profiles[String(code || '').toUpperCase()];
      if (!profile || !window.EFSelect || typeof window.EFSelect.setValue !== 'function') { return; }

      if (profile.locale) {
        window.EFSelect.setValue('basic-default-locale', profile.locale);
      }
      if (profile.timezone) {
        window.EFSelect.setValue('basic-default-timezone', profile.timezone);
      }
      if (profile.currency) {
        window.EFSelect.setValue('basic-default-currency', profile.currency);
      }
    }

    function previewLanguage(locale) {
      var value = String(locale || '').toLowerCase();
      if (value.indexOf('zh') === 0) { return 'zh_CN'; }
      if (value.indexOf('pt') === 0) { return 'pt_BR'; }
      return 'en';
    }

    function fallbackCountryName(code) {
      var $option = $('#basic-default-country_select + .ef-trigger-popup .ef-select-option').filter(function () {
        return String($(this).attr('value')) === code;
      }).first();
      if (!$option.length) { return code; }
      return $.trim($option.children('.ef-select-option-content').first().text()) || code;
    }

    var ZH_COUNTRY_LABELS = {
      HK: '中国香港特别行政区',
      MO: '中国澳门特别行政区',
      TW: '中国台湾地区'
    };

    function countryName(code, lang) {
      if (!code) { return ''; }
      if (lang === 'zh_CN' && ZH_COUNTRY_LABELS[code]) { return ZH_COUNTRY_LABELS[code]; }
      try {
        if (window.Intl && typeof window.Intl.DisplayNames === 'function') {
          var displayLocale = lang === 'zh_CN' ? 'zh-CN' : (lang === 'pt_BR' ? 'pt-BR' : 'en');
          var name = new window.Intl.DisplayNames([displayLocale], { type: 'region' }).of(code);
          if (name && name !== code) { return name; }
        }
      } catch (e) {
        // ignore and keep the localized option label fallback
      }
      return fallbackCountryName(code);
    }

    function updateAddressPreview() {
      var $target = $('#basic-address-preview');
      if (!$target.length) { return; }
      var code = String($('#basic-default-country').val() || '').toUpperCase();
      var lang = previewLanguage($('#basic-default-locale').val());
      var format = String($('#basic-address-format').val() || '');
      if (!format) { $target.text(''); return; }

      var samples = previewData.samples || {};
      var generic = previewData.generic || {};
      var sample = (samples[code] && samples[code][lang]) || generic[lang] || {};

      var text = format
        .replace(/\{country\}/g, countryName(code, lang))
        .replace(/\{region\}/g, sample.region || '')
        .replace(/\{city\}/g, sample.city || '')
        .replace(/\{district\}/g, sample.district || '')
        .replace(/\{detail\}/g, sample.detail || '')
        .replace(/\s+/g, ' ')
        .trim();
      $target.text(text);
    }

    // 用户切换默认国家时带出该国家的档案默认值；页面初始加载不覆盖已保存的配置
    // Only react to user changes; the saved configuration is not overridden on initial load.
    $(document).on('change', '#basic-default-country', function () {
      applyProfile($(this).val());
    });

    // 地址格式预览跟随默认国家、默认语言和地址格式实时更新
    // Keep the address preview in sync with default country, default language and format.
    $(document).on('change', '#basic-default-country', updateAddressPreview);
    $(document).on('change', '#basic-default-locale', updateAddressPreview);
    $(document).on('input change', '#basic-address-format', updateAddressPreview);
    updateAddressPreview();
  });
})(jQuery);
