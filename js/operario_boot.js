/* Modo de operario: misma aplicación y misma base; no constituye permisos. */
(() => {
  'use strict';
  // Esta copia es exclusivamente la interfaz de operario; los originales no se alteran.
  // La vuelta OAuth no trae el fragmento. Recuperar la vista solo si el state
  // coincide con la operación PKCE pendiente de esta vista y su App Key.
  let active = location.hash === '#operario';
  if (!active) try {
    const q = new URL(location.href).searchParams;
    const state = q.get('state');
    if (state && (q.has('code') || q.has('error'))) {
      const original = 'z70yuvo0105k3cb';
      const key = localStorage.getItem('gemao_unica_operario_app_key_v1') || original;
      const pendingKey = 'gemao_unica_operario_pkce_pending_v1' + (key === original ? '' : ':' + key);
      const pending = JSON.parse(localStorage.getItem(pendingKey) || 'null');
      active = !!(pending && pending.state === state && pending.verifier && Date.now() - Number(pending.at || 0) < 15 * 60 * 1000);
    }
  } catch (_) { /* sin acceso al almacenamiento: no inferir la vista */ }

  window.GEMAO_OPERATOR_MODE=active;
  if(active) document.documentElement.classList.add('gemao-operario');
  // El guardado se inicia solo cuando existe conexión y una revisión sincronizada.
  // Una pérdida posterior a la comprobación puede dejar cambios en cola; nunca se descartan.
  function canWrite(){
    try { return navigator.onLine && typeof cloudIsConnected==='function' && cloudIsConnected() && cloudState.status==='idle' && !!cloudLoadMeta().rev; }
    catch(_) { return false; }
  }
  function blocked(event){
    if(!window.GEMAO_OPERATOR_MODE || canWrite()) return false;
    event.preventDefault();event.stopImmediatePropagation();
    try { toast('Espera la sincronización','Conecta el destino y espera a que indique «Sincronizado». No cierres el formulario; vuelve a guardar cuando termine.','error'); } catch(_) { alert('Conecta el destino y espera a que termine la sincronización antes de guardar.'); }
    return true;
  }
  document.addEventListener('submit',e=>{if(e.target?.matches?.('#partForm,#pmCompleteForm'))blocked(e);},true);
  document.addEventListener('click',e=>{
    if(!window.GEMAO_OPERATOR_MODE)return;
    if(e.target.closest?.('#sigSave,[data-remove-resp],[data-remove-sign],[data-recalc-part],[data-del-part],[data-dup-part]')) blocked(e);
  },true);
  document.addEventListener('change',e=>{
    if(!window.GEMAO_OPERATOR_MODE)return;
    if(e.target.matches?.('#drawer [data-check]')){if(!canWrite()){e.target.checked=!e.target.checked;blocked(e);}}
    else if(e.target.id==='drawerStatus'&&!canWrite()){try{e.target.value=state.parts.find(p=>p.id===ui.selected)?.estado||e.target.value}catch(_){}blocked(e);}
  },true);
  window.gemaoOperarioCanWrite=canWrite;
})();
