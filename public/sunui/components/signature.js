/**
 * 手写签名 / Signature pad.
 *
 * 为表单控件的签名控件绘制画布，输出 PNG data URL 到隐藏输入。
 * Draws on a canvas for signature controls and writes a PNG data URL to the hidden input.
 */
(function (global, $) {
  function initOne(el) {
    var $wrap = $(el);
    if ($wrap.data('efSignatureInit')) { return; }
    $wrap.data('efSignatureInit', true);

    var $canvas = $wrap.find('.ef-signature-canvas');
    if (!$canvas.length) { return; }
    var canvas = $canvas[0];
    var ctx = canvas.getContext('2d');
    var $hidden = $('#' + ($wrap.attr('data-target') || ''));
    var drawing = false;
    var last = null;

    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e293b';

    function pos(e) {
      var rect = canvas.getBoundingClientRect();
      var cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
      var cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
      return { x: cx * (canvas.width / rect.width), y: cy * (canvas.height / rect.height) };
    }
    function start(e) { e.preventDefault(); drawing = true; last = pos(e); }
    function move(e) {
      if (!drawing) { return; }
      e.preventDefault();
      var p = pos(e);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      last = p;
    }
    function end() {
      if (!drawing) { return; }
      drawing = false;
      if ($hidden.length) { $hidden.val(canvas.toDataURL('image/png')).trigger('change'); }
    }

    $canvas.on('mousedown touchstart', start);
    $canvas.on('mousemove touchmove', move);
    $(document).on('mouseup touchend', end);
    $wrap.find('.ef-signature-clear').on('click', function () {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if ($hidden.length) { $hidden.val('').trigger('change'); }
    });

    // 回填已有签名 / restore existing signature
    var existing = $hidden.val();
    if (existing) {
      var img = new Image();
      img.onload = function () { ctx.drawImage(img, 0, 0, canvas.width, canvas.height); };
      img.src = existing;
    }
  }

  function initAll() {
    $('.ef-signature').each(function () { initOne(this); });
  }

  $(initAll);
  global.EfSignature = { init: initAll };
})(window, jQuery);
