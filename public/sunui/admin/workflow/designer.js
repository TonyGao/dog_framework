/**
 * 流程设计器（JSON 编辑）/ Workflow designer (JSON editing).
 */
$(function () {
  $('#workflow-save').on('click', function () {
    var spec;
    try {
      spec = JSON.parse($('#workflow-spec').val());
    } catch (e) {
      alert(t('app.workflow.designer.invalid_json'));
      return;
    }

    $.ajax({
      url: '/api/admin/workflow/' + window.__WORKFLOW_ID__ + '/spec',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({ spec: spec })
    }).done(function (res) {
      $('#workflow-save-status').text(res && res.code === 200 ? t('app.workflow.msg.save_ok') : t('app.workflow.msg.save_failed'));
    }).fail(function (xhr) {
      $('#workflow-save-status').text(window.apiMsg ? window.apiMsg(xhr) : t('app.workflow.msg.save_failed'));
    });
  });
});
