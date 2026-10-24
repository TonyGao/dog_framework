/**
 * 应用构建器 / App builder.
 */
$(function () {
  var plan = null;

  function status(text) {
    $('#app-build-status').text(text);
  }

  function renderPlan(result) {
    var $box = $('#app-plan-result').empty();
    var steps = (result && result.steps) || [];

    $box.append($('<div class="app-design-muted">').text(t('app.design.checklist')));
    var $ul = $('<ul>');
    steps.forEach(function (step) {
      $ul.append($('<li>').text((step.type || '') + ' · ' + (step.key || step.name || '')));
    });
    $box.append($ul);
  }

  $('#app-plan-btn').on('click', function () {
    var message = $.trim($('#app-requirement').val());
    if (!message) {
      alert(t('app.design.requirement_required'));
      return;
    }

    status(t('app.design.planning'));
    $.ajax({
      url: '/api/admin/app/' + window.__APP_ID__ + '/plan',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({ message: message })
    }).done(function (res) {
      if (res && res.code === 200) {
        plan = res.data;
        renderPlan(plan);
        status(t('app.design.plan_ok'));
        $('#app-apply-btn').show();
      } else {
        status(t('app.design.plan_failed'));
      }
    }).fail(function (xhr) {
      status(window.apiMsg ? window.apiMsg(xhr) : t('app.design.plan_failed'));
    });
  });

  $('#app-apply-btn').on('click', function () {
    if (!plan) {
      return;
    }

    status(t('app.design.applying'));
    $.ajax({
      url: '/api/admin/app/' + window.__APP_ID__ + '/apply',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({ plan: plan })
    }).done(function (res) {
      if (res && res.code === 200) {
        status(t('app.design.apply_ok'));
        location.reload();
      } else {
        status(t('app.design.apply_failed'));
      }
    }).fail(function (xhr) {
      status(window.apiMsg ? window.apiMsg(xhr) : t('app.design.apply_failed'));
    });
  });
});
