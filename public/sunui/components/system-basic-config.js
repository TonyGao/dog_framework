/**
 * 系统基础配置：默认国家/地区联动默认语言、默认时区、默认货币
 * System basic config: selecting a default country fills its default locale/timezone/currency.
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

    // 用户切换默认国家时带出该国家的档案默认值；页面初始加载不覆盖已保存的配置
    // Only react to user changes; the saved configuration is not overridden on initial load.
    $(document).on('change', '#basic-default-country', function () {
      applyProfile($(this).val());
    });
  });
})(jQuery);
