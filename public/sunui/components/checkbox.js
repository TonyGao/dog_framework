$(document).ready(function () {
  var CHECK_SVG = '<svg aria-hidden="true" focusable="false" viewBox="0 0 1024 1024" width="200" height="200" fill="currentColor" class="ef-checkbox-icon-check"><path d="M877.44815445 206.10060629a64.72691371 64.72691371 0 0 0-95.14856334 4.01306852L380.73381888 685.46812814 235.22771741 533.48933518a64.72691371 64.72691371 0 0 0-92.43003222-1.03563036l-45.82665557 45.82665443a64.72691371 64.72691371 0 0 0-0.90617629 90.61767965l239.61903446 250.10479331a64.72691371 64.72691371 0 0 0 71.19960405 15.14609778 64.33855261 64.33855261 0 0 0 35.08198741-21.23042702l36.24707186-42.71976334 40.5190474-40.77795556-3.36579926-3.49525333 411.40426297-486.74638962a64.72691371 64.72691371 0 0 0-3.88361443-87.64024149l-45.3088404-45.43829334z" p-id="840"></path></svg>';

  /**
   * 设置单个复选框的选中态与视觉（保留选项 value）
   * Set a checkbox's checked state and visuals, keeping its option value.
   */
  function paintCheckbox($input, on) {
    if (!$input || !$input.length) { return; }
    $input = $input.first();
    $input.prop("checked", !!on);
    var $label = $input.closest("label.ef-checkbox");
    if (!$label.length) { return; }
    $label.toggleClass("ef-checkbox-checked", !!on);
    var $hover = $label.children("span.ef-checkbox-icon-hover").first();
    $hover.toggleClass("ef-icon-hover-disabled", !!on);
    var $icon = $hover.children(".ef-checkbox-icon").first();
    if (!$icon.length) { $icon = $label.find(".ef-checkbox-icon").first(); }
    $icon.html(on ? CHECK_SVG : "");
  }

  window.efPaintCheckbox = paintCheckbox;

  $("body").on("click", "label.ef-checkbox", function (event) {
    let $label = $(this);
    let $target = $label.find(".ef-checkbox-target").first();
    // 禁用状态不切换 / do not toggle disabled checkboxes
    if (!$target.length || $target.prop("disabled")) {
      event.stopPropagation();
      event.preventDefault();
      return;
    }
    let notChecked = !$label.hasClass("ef-checkbox-checked");
    // 保留选项自身的 value（复选框组按选项值提交）/ keep the option value
    paintCheckbox($target, notChecked);
    $target.trigger("input").trigger("change");

    event.stopPropagation();
    event.preventDefault();
  });
});
