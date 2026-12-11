/* GEMAO operario · vista conectada sobre el motor original. */
(() => {
 'use strict';
 if(!window.GEMAO_OPERATOR_MODE)return;
 let view='parts', query='', filter='all', date=today(), pendingRender=false;
 const root=document.createElement('div');root.id='opApp';document.body.appendChild(root);
 function status(){
   if(!navigator.onLine)return {label:'Sin conexión',cls:'bad',notice:'Sin conexión. Puedes consultar lo cargado, pero no guardar cambios. Conéctate y espera la sincronización.'};
   if(!cloudIsConnected())return {label:'Conectar',cls:'bad',notice:'Conecta el destino y espera a que termine la primera sincronización para trabajar.'};
   if(cloudState.status==='conflict')return {label:'Revisar conflicto',cls:'bad',notice:'Hay un conflicto pendiente. Pulsa arriba para revisarlo. No se sobrescribirá automáticamente.'};
   if(cloudState.status==='error'||cloudState.status==='pending')return {label:'Sincronización pendiente',cls:'bad',notice:'Hay cambios pendientes o un error. Pulsa arriba para revisar y sincronizar antes de continuar.'};
   if(!gemaoOperarioCanWrite())return {label:'Sincronizando…',cls:'busy',notice:'Espera a que termine la sincronización antes de guardar.'};
   return {label:'Sincronizado',cls:'',notice:'Trabaja en un dispositivo cada vez y espera a que vuelva a indicar «Sincronizado» antes de cambiar.'};
 }
 function cardPart(p){
  const s=p.estado||'Pendiente', done=['Finalizado','Cerrado'].includes(s);
  return `<article class="op-card"><div class="op-card-top"><span class="op-code">${esc(p.codigo||'PARTE')}</span><span class="op-badge ${done?'done':'pending'}">${esc(s)}</span></div><h2 class="op-card-title">${esc(p.descripcion||'Sin descripción')}</h2><div class="op-meta">${esc(mqName(p.maquinaId))}<br>${esc(pmDate(p.fecha))}${Number(p.horas)?' · '+esc(p.horas)+' h':''}</div><div class="op-card-action"><button class="op-secondary" data-op="open" data-op-id="${esc(p.id)}">Ver parte</button><button class="op-secondary" data-op="edit" data-op-id="${esc(p.id)}">Editar</button></div></article>`;
 }
 function partsHTML(){
  const q=query.trim().toLocaleLowerCase('es');
  let list=state.parts.filter(p=>{
    const done=['Finalizado','Cerrado'].includes(p.estado);
    return (filter==='all'||(filter==='open'&&!done)||(filter==='done'&&done)) && (!q||[p.codigo,p.descripcion,mqName(p.maquinaId),p.observaciones,p.estado].join(' ').toLocaleLowerCase('es').includes(q));
  }).slice().sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||'')));
  return `<h1 class="op-title">Partes de trabajo</h1><p class="op-sub">Consulta todos los partes y registra tu trabajo.</p><div class="op-main-actions"><button class="op-primary" data-op="new" ${gemaoOperarioCanWrite()?'':'disabled'}>＋ Nuevo parte</button></div><input class="op-search" type="search" id="opSearch" value="${esc(query)}" placeholder="Buscar por trabajo, máquina o código" aria-label="Buscar partes"><div class="op-controls"><select id="opFilter" aria-label="Estado de los partes"><option value="all" ${filter==='all'?'selected':''}>Todos los estados</option><option value="open" ${filter==='open'?'selected':''}>Pendientes y en curso</option><option value="done" ${filter==='done'?'selected':''}>Finalizados y cerrados</option></select></div><p class="op-count"><strong>${list.length}</strong> parte(s)</p>${list.length?list.map(cardPart).join(''):'<div class="op-empty">No hay partes que coincidan con la búsqueda.</div>'}`;
 }
 function maintenanceHTML(){
  const data=pmDailyData({date,operator:'all',freq:'all',targetKey:'all',pendingOnly:false});
  const cards=data.items.map(x=>{
    const p=x.record?.plan||x.plan, part=pmOriginPart(x.planId,x.due), r=x.record;
    const badge=r?(r.result==='issue'?'Realizado con incidencia':'Realizado'):part?(pmFinished(part)?'Parte finalizado · falta confirmar':'Parte '+part.estado):'Pendiente';
    const lines=pmPlanLines(p);let action='';
    if(r){if(part||r.partId)action=`<button class="op-secondary" data-op="open" data-op-id="${esc(part?.id||r.partId)}">Ver parte</button>`;}
    else if(part&&!pmFinished(part))action=`<button class="op-secondary" data-op="edit" data-op-id="${esc(part.id)}">Abrir parte</button>`;
    else if(part)action=`<button class="op-primary" data-op="confirm" data-op-id="${esc(x.planId)}" data-op-date="${esc(x.due)}" ${gemaoOperarioCanWrite()?'':'disabled'}>Confirmar realización</button><button class="op-secondary" data-op="open" data-op-id="${esc(part.id)}">Ver parte</button>`;
    else if(pmCurrentTarget(x.plan)?.machineId)action=`<button class="op-primary" data-op="work" data-op-id="${esc(x.planId)}" data-op-date="${esc(x.due)}" ${gemaoOperarioCanWrite()?'':'disabled'}>Crear parte</button>`;
    else action='<span class="op-meta">Pide que se vincule una máquina para crear el parte.</span>';
    return `<article class="op-card"><div class="op-card-top"><span class="op-code">${esc(p.codigo||'MANTENIMIENTO')}</span><span class="op-badge ${r?'done':'pending'}">${esc(badge)}</span></div><h2 class="op-card-title">${esc(p.nombre||lines.element||'Mantenimiento')}</h2><div class="op-meta">${esc(x.target?.nombre||'Equipo no disponible')}<br>${esc(lines.action||'')}${part?' · '+esc(part.codigo):''}</div><div class="op-card-action">${action}</div></article>`;
  }).join('');
  return `<h1 class="op-title">Mantenimientos</h1><p class="op-sub">Selecciona un día para consultar su programación.</p><div class="op-date-row"><label>Fecha<input type="date" class="op-date" id="opDate" value="${esc(date)}"></label><button class="op-secondary" data-op="today">Hoy</button></div><p class="op-count"><strong>${data.items.length}</strong> actuación(es) · ${data.doneFiltered} realizadas</p>${cards||'<div class="op-empty">No hay mantenimientos programados para este día.</div>'}<p class="op-sign-note">El mantenimiento sigue pendiente hasta confirmar expresamente su realización.</p>`;
 }
 function draw(){
  const s=status();
  root.innerHTML=`<header class="op-top"><div class="op-row"><div class="op-brand">GEMAO <small>Trabajo de mantenimiento</small></div><button class="op-status-btn ${s.cls}" data-op="cloud">${esc(s.label)} ↗</button><button class="op-status-btn" data-op="admin">Administración</button></div></header><main class="op-main"><div class="op-notice ${s.cls?'':'ok'}">${esc(s.notice)}</div>${view==='parts'?partsHTML():maintenanceHTML()}</main><nav class="op-bottom" aria-label="Secciones"><button class="${view==='parts'?'active':''}" data-op="parts">▤ &nbsp;Partes</button><button class="${view==='maintenance'?'active':''}" data-op="maintenance">▦ &nbsp;Mantenimientos</button></nav>`;
 }
 function scheduleDraw(){if(pendingRender)return;pendingRender=true;setTimeout(()=>{pendingRender=false;draw();},0);}
 const oldRender=renderAll;renderAll=function(){const result=oldRender.apply(this,arguments);scheduleDraw();return result;};
 let lastStatus='';setInterval(()=>{const k=JSON.stringify(status());if(k!==lastStatus){lastStatus=k;scheduleDraw();}},1200);
 window.addEventListener('online',scheduleDraw);window.addEventListener('offline',scheduleDraw);
 root.addEventListener('input',e=>{if(e.target.id==='opSearch'){let pos=e.target.selectionStart;query=e.target.value;draw();const x=document.getElementById('opSearch');x.focus();x.setSelectionRange(pos,pos);}});
 root.addEventListener('change',e=>{if(e.target.id==='opDate'){date=pmDateOK(e.target.value)?e.target.value:today();draw();} if(e.target.id==='opFilter'){filter=e.target.value;draw();}});
 root.addEventListener('click',e=>{const b=e.target.closest('[data-op]');if(!b)return;const id=b.dataset.opId,due=b.dataset.opDate;switch(b.dataset.op){
  case 'parts':view='parts';draw();break;case 'maintenance':view='maintenance';draw();break;case 'today':date=today();draw();break;
  case 'cloud':cloudOpenPanelModal();break;case 'admin':window.gemaoCambiarVista?.();break;case 'new':partModal();break;case 'open':openDrawer(id);break;case 'edit':partModal(id);break;
  case 'work':pmWorkOrder(id,due);break;case 'confirm':{const p=pmOriginPart(id,due);if(p)pmCompleteModal(id,due,{partId:p.id});break;}
 }});
 // La ficha conserva validaciones y tratamiento de stock del motor. Solo se ocultan datos de gestión no necesarios.
 const obs=new MutationObserver(()=>{const form=document.querySelector('#partForm');if(form&&!form.dataset.opAdjusted){form.dataset.opAdjusted='1';
   for(const name of ['prioridad','horometro']){const field=form.elements[name]?.closest('.field');if(field)field.hidden=true;}
   form.querySelectorAll('.field').forEach(f=>{if(f.querySelector('.d-money'))f.hidden=true;});
   const notice=form.querySelector('.sig-notice');if(notice)notice.textContent='Las firmas del operario y del responsable son opcionales. Podrás añadirlas desde el detalle del parte después de guardar.';
   const hint=form.elements.operarioId?.closest('.field')?.querySelector('.hint');if(hint)hint.textContent='Asignación opcional; firmar no es obligatorio.';
 }});
 obs.observe(document.getElementById('modalLayer'),{childList:true,subtree:true});draw();
})();
