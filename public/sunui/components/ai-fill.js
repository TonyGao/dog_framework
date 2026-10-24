/**
 * 表单 AI 智能填充 / Form AI fill.
 *
 * 点击填充按钮，收集当前表单值并请求 lightweight 角色给出建议，回填匹配字段。
 * On click, collects current form values, asks the `lightweight` role for suggestions
 * and fills matching fields.
 */
(function (global, $) {
  function t(key) {
    return (global.t ? global.t(key) : key);
  }

  function collectFields($form) {
    var fields = {};
    $form.find('input, select, textarea').each(function () {
      var name = $(this).attr('name') || '';
      if (!name || $(this).attr('type') === 'file') { return; }
      var m = name.match(/\[([^\]]+)\]$/);
      if (!m) { return; }
      var key = m[1];
      if (fields[key] !== undefined) { return; }
      fields[key] = $(this).val();
    });
    return fields;
  }

  function applyValues($form, values) {
    var applied = 0;
    Object.keys(values || {}).forEach(function (key) {
      var $target = $form.find('[name$="[' + key + ']"]').first();
      if (!$target.length) { return; }
      $target.val(values[key]).trigger('change').trigger('input');
      applied++;
    });
    return applied;
  }

  $(document).on('click', '.ef-ai-fill-btn', function () {
    var $btn = $(this);
    if ($btn.prop('disabled')) { return; }
    var $form = $btn.closest('form');
    if (!$form.length) { return; }

    var original = $btn.html();
    $btn.prop('disabled', true).html('<i class="fa-solid fa-spinner fa-spin" style="margin-right:4px;"></i>' + t('aiFill.running'));

    $.ajax({
      url: '/api/admin/platform/form/ai-fill',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({
        role: $btn.attr('data-ai-role') || 'lightweight',
        prompt: $btn.attr('data-ai-prompt') || '',
        fields: collectFields($form)
      })
    }).done(function (resp) {
      var values = (resp && resp.data && resp.data.values) ? resp.data.values : {};
      var applied = applyValues($form, values);
      if (applied === 0 && window.alert) {
        window.alert.warning(t('aiFill.noResult'), { percent: '40%', closable: true });
      }
    }).fail(function (xhr) {
      if (window.alert) {
        window.alert.error((global.apiMsg ? global.apiMsg(xhr) : t('aiFill.failed')), { percent: '40%', closable: true });
      }
    }).always(function () {
      $btn.prop('disabled', false).html(original);
    });
  });

  global.EfAiFill = {};
})(window, jQuery);
