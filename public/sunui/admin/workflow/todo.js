/**
 * 我的待办 / My todo center.
 */
$(function () {
  function nope(msg) {
    alert(msg);
  }

  function act(id, action) {
    $.ajax({
      url: '/api/admin/workflow/task/' + id + '/action',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({ action: action })
    }).done(function (res) {
      if (res && res.code === 200) {
        load();
      } else {
        nope(t('app.workflow.msg.action_failed'));
      }
    }).fail(function (xhr) {
      nope(window.apiMsg ? window.apiMsg(xhr) : t('app.workflow.msg.action_failed'));
    });
  }

  function load() {
    $.get('/api/admin/workflow/tasks').done(function (res) {
      var $body = $('#workflow-todo-body').empty();
      var data = (res && res.data) || [];

      if (!data.length) {
        $body.append($('<tr>').append($('<td colspan="4" class="muted">').text(t('app.workflow.todo.empty'))));
        return;
      }

      data.forEach(function (task) {
        var $tr = $('<tr>');
        $tr.append($('<td>').text(task.workflow || ''));
        $tr.append($('<td>').text(task.nodeKey || ''));
        $tr.append($('<td>').text(task.createdAt || ''));

        var $actions = $('<td>');
        $('<button class="btn primary small">').text(t('app.workflow.action.approve')).on('click', function () { act(task.id, 'approve'); }).appendTo($actions);
        $('<button class="btn small">').text(t('app.workflow.action.reject')).on('click', function () { act(task.id, 'reject'); }).appendTo($actions);
        $tr.append($actions);

        $body.append($tr);
      });
    });
  }

  load();
});
