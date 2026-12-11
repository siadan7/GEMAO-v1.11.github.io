/* GEMAO única · evita abrir dos motores de la misma vista en el mismo perfil.
   Web Locks no sustituye control de revisiones Dropbox ni protege otros perfiles. */
(() => {
  'use strict';
  const view = window.GEMAO_OPERATOR_MODE ? 'operario' : 'administracion';
  const pane = document.createElement('div');
  pane.id = 'gemaoInicioSeguro';
  pane.setAttribute('role', 'status');
  Object.assign(pane.style, {position:'fixed',inset:'0',zIndex:'2147483647',display:'grid',placeItems:'center',padding:'24px',background:'#f3f6f2',color:'#183b2f',font:'16px/1.5 system-ui,sans-serif'});
  pane.innerHTML = '<div style="max-width:480px;padding:24px;border:1px solid #d5e3d9;border-radius:16px;background:#fff"><strong style="font-size:20px">GEMAO</strong><p>Comprobando que esta vista no esté abierta en otra pestaña…</p></div>';
  document.body.appendChild(pane);
  window.__gemaoBloqueoActivo = false;
  let release = null;
  function waitScreen(title, body, retry) {
    pane.setAttribute('role','alert');
    pane.innerHTML = '<div style="max-width:480px;padding:24px;border:1px solid #d5e3d9;border-radius:16px;background:#fff"><strong style="font-size:20px"></strong><p></p><button type="button" style="background:#174b3d;color:#fff;border:0;border-radius:9px;padding:12px 16px;font-weight:700;cursor:pointer">Volver a comprobar</button></div>';
    pane.querySelector('strong').textContent = title;pane.querySelector('p').textContent = body;
    const btn=pane.querySelector('button');btn.hidden=!retry;btn.addEventListener('click',()=>location.reload());
  }
  function load(src) { return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.async=false;script.onload=resolve;script.onerror=()=>reject(new Error('No se pudo cargar '+src));document.body.appendChild(script);}); }
  if (!navigator.locks || !navigator.locks.request) {
    waitScreen('Navegador no compatible','Por seguridad, abre GEMAO en una versión actual de Chrome o Edge que admita bloqueos entre pestañas.',false);return;
  }
  window.addEventListener('pagehide', () => { window.__gemaoBloqueoActivo=false;if(release) release(); });
  window.addEventListener('pageshow', e => { if(e.persisted) location.reload(); });
  navigator.locks.request('gemao-unica-v1:'+view,{mode:'exclusive',ifAvailable:true},async lock=>{
    if(!lock){waitScreen('Esta vista ya está abierta','Cierra la otra pestaña o ventana de esta misma vista, espera a que termine de sincronizar y pulsa Volver a comprobar. No cierres una pestaña con cambios pendientes.',true);return;}
    window.__gemaoBloqueoActivo = true;
    try {
      await load('js/dropbox.js');await load('js/app.js');await load('js/operario.js');await load('js/vistas.js');
      pane.remove();
      await new Promise(resolve=>{release=resolve;});
    } catch (e) {
      window.__gemaoBloqueoActivo=false;
      waitScreen('No se pudo iniciar GEMAO',String(e && e.message || e)+'. Comprueba la conexión y vuelve a intentarlo.',true);
    }
  }).catch(e=>{window.__gemaoBloqueoActivo=false;waitScreen('No se pudo comprobar la sesión',String(e && e.message || e),true)});
})();
