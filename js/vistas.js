/* Conmutación explícita de vistas. No son permisos ni cuentas de seguridad. */
(() => {
  'use strict';
  const toOperator = !window.GEMAO_OPERATOR_MODE;
  async function cambiarVista(){
    try {
      if(cloudIsEditingOpen()) { alert('Cierra los formularios o ventanas de edición antes de cambiar de vista.');return; }
      if(!cloudIsConnected() || cloudState.status!=='idle' || cloudState.running || await cloudOutboxCount()>0) { alert('Antes de cambiar de vista, conecta Dropbox y espera a que indique Sincronizado, sin operaciones pendientes.');return; }
      if(!confirm('Cambiar de vista recargará GEMAO. Las vistas usan almacenamiento local independiente y pueden requerir su propia conexión a Dropbox. Continúa solo si ya está todo sincronizado.'))return;
      location.hash=toOperator?'operario':'dashboard';location.reload();
    } catch (_) { alert('No se pudo comprobar la sincronización. No se ha cambiado de vista.'); }
  }
  window.gemaoCambiarVista=cambiarVista;
  if(toOperator){const button=document.createElement('button');button.type='button';button.id='gemaoCambiarVista';button.className='nav-item';button.textContent='Abrir vista de operario';button.addEventListener('click',cambiarVista);const nav=document.querySelector('#sidebar nav')||document.querySelector('#sidebar');nav.appendChild(button);}
})();
