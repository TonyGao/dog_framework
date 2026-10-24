/**
 * 工作台 / Workbench.
 */
$(function () {
  function kindLabel(kind) {
    var key = 'app.workbench.kind.' + kind;
    var label = t(key);
    return label === key ? kind : label;
  }

  $.get('/api/admin/workbench').done(function (res) {
    var workbench = (res && res.data) || { elements: [] };
    var $wrap = $('#workbench-elements').empty();
    var elements = workbench.elements || [];

    if (!elements.length) {
      $wrap.append($('<div class="app-empty">').text(t('app.workbench.empty')));
      return;
    }

    elements.forEach(function (element) {
      var $body = $('<div class="app-card-body">');
      $body.append($('<div class="app-card-name">').text(element.title || kindLabel(element.kind)));

      if (element.kind === 'todo') {
        $body.append($('<div class="app-card-code">').text((element.count || 0) + ' ' + t('app.workbench.todoCount')));
      }
      if (element.dataUrl) {
        $body.append(
          $('<a class="app-card-status">').attr('href', String(element.dataUrl).replace('/data', '')).text(t('app.workbench.open'))
        );
      }

      $('<div class="app-card">')
        .append($('<div class="app-card-icon"><i class="fa-solid fa-grip"></i></div>'))
        .append($body)
        .appendTo($wrap);
    });
  });
});
