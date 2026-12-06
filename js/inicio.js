/* GEMAO · tema inicial y aviso de errores. Se ejecuta antes del contenido. */

  (function(){ try { var t = localStorage.getItem('gemaot_theme') || localStorage.getItem('oficio_theme'); if (t === 'dark') document.documentElement.setAttribute('data-theme','dark'); } catch(e) {} })();


  // Salvaguarda: muestra un aviso visible si algo impide arrancar la interfaz.
  window.addEventListener('error', function (event) {
    var box = document.getElementById('bootError');
    if (box) {
      box.style.display = 'block';
      var msg = box.querySelector('[data-error-msg]');
      if (msg) msg.textContent = (event && event.message) ? event.message : 'Error desconocido';
    }
  });

