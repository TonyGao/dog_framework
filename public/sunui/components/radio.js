$(document).ready(function () {
  /**
   * 同步一组单选的选中样式 / sync the checked style of a radio group.
   * 表单单选组的选中态由 label 的 ef-radio-checked class 驱动（radio.css）。
   */
  function syncRadioGroup($group) {
    if (!$group || !$group.length) { return; }
    $group.find('label.ef-radio').each(function () {
      let $label = $(this);
      let checked = $label.find('input[type="radio"]').first().prop('checked') === true;
      $label.toggleClass('ef-radio-checked', checked);
      $label.children('span.ef-radio-icon-hover').first().toggleClass('ef-icon-hover-disabled', checked);
    });
  }

  // 记录点击前的选中态，用于“再次点击取消选择” / remember the pre-click state for toggle-off
  $("body").on("mousedown", ".ef-radio", function () {
    let $input = $(this).find('input[type="radio"]').first();
    if ($input.length) { $input.data('efWasChecked', $input.prop('checked') === true); }
  });

  $("body").on("click", ".ef-radio", function (event) {
    let $label = $(this);
    let $input = $label.find('input[type="radio"]').first();
    let $group = $label.closest('.ef-radio-group');

    // 表单单选组：原生 radio 负责互斥，这里同步 label 选中样式；
    // 非必填、非只读的组再次点击已选项时取消选择（允许“不选任何选项”）。
    // Form radio group: native input handles exclusivity; clicking the checked option again
    // clears it for optional, editable groups (allow "no selection").
    if ($group.length && $input.length && !$input.prop('disabled')) {
      let wasChecked = $input.data('efWasChecked') === true;
      $input.removeData('efWasChecked');
      // 键盘 Space 触发的 click 不带 detail，不能走“再次点击取消”分支
      let isPointerClick = event.detail > 0;
      let optional = $group.find('input[type="radio"][required]').length === 0
        && !$group.closest('.ef-widget-readonly').length;
      if (isPointerClick && optional && wasChecked && $input.prop('checked')) {
        $input.prop('checked', false);
        syncRadioGroup($group);
        $input.trigger('change');
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      $input.prop('checked', true);
      syncRadioGroup($group);
      event.stopPropagation();
      return;
    }

    // 兼容人员/部门选择弹窗的 radioid 分组（原有逻辑）
    // Legacy radioid groups used by the user/department pickers.
    let id = $label.attr("radioid");
    let chosenRadio = $(`label.ef-radio-checked[radioid=${id}]`);
    if (!$label.hasClass("ef-radio-checked")) {
      chosenRadio.removeClass("ef-radio-checked");
      chosenRadio.children("span.ef-icon-hover-disabled").first().removeClass("ef-icon-hover-disabled");
      $label.addClass("ef-radio-checked");
      $label.children("span.ef-icon-hover").first().addClass("ef-icon-hover-disabled");
    }

    event.stopPropagation();
  });

  // 键盘方向键切换 / 程序化赋值 / keyboard or programmatic selection
  $("body").on("change", ".ef-radio-group input[type='radio']", function () {
    syncRadioGroup($(this).closest('.ef-radio-group'));
  });

  // 表单重置后恢复选中样式 / restore checked styles after a form reset
  $("body").on("reset", "form", function () {
    setTimeout(function () {
      $('.ef-radio-group').each(function () { syncRadioGroup($(this)); });
    }, 0);
  });
});
