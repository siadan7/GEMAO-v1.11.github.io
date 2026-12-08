# GEMAO · Dropbox con Mantenimientos Hoy y App Key configurable

Gestión de Mantenimiento por Ordenador (**GEMAO7**) en HTML, CSS y JavaScript nativos, con **sincronización bidireccional automática con Dropbox** entre PC, tablet y móvil Android.

- **URL de producción:** `https://siadan7.github.io/GEMAO-v1.11.github.io/`
- **Dropbox App Console:** registra esa Redirect URI exactamente. Si el navegador conserva la anterior, pulsa **«Usar URL actual»** en la configuración y guarda.
- **Idiomas de interfaz:** Español · Català · English
- **Autenticación:** OAuth 2.0 Authorization Code + PKCE (S256), **sin App Secret** en el código
- **Funcionamiento offline:** aplicación instalable (PWA) + cola de cambios pendiente en IndexedDB
- **Documento detallado de puesta en marcha:** [`LEEME_SINCRONIZACION.txt`](./LEEME_SINCRONIZACION.txt)

---

## Configurar Dropbox desde el navegador

En **Base de datos TXT → Panel Dropbox → Configurar App Key** puedes indicar la App Key pública. Antes de cambiarla, sincroniza y desconecta; una cola pendiente bloquea el cambio. Se separan sesión, revisión y cola por clave. La URL de retorno se obtiene de la dirección HTTPS de la aplicación y debe registrarse exactamente en la consola de la App Key elegida. Para usar otra URL, publica y abre GEMAO en esa dirección. Nunca escribas el App Secret en la web.

Instrucciones para publicar, probar el lanzador Android y conservar tus datos: **GUIA_GEMAO_ANDROID.txt**.

## Mantenimientos Hoy: hoja compacta y cierre guiado

1. En **Calendario**, abre el día deseado y pulsa **Mantenimientos Hoy**. También puedes abrirlo desde **Mantenimiento programado**.
2. Filtra por fecha, periodicidad, máquina o responsable. En **Trabajar y cerrar partes**, abre la actuación: el parte recoge la máquina, el trabajo previsto y el responsable del plan.
3. Revisa fecha, trabajo y consumo real. Si utilizas **Usar cantidades previstas como consumo real**, comprueba los valores y confirma expresamente el consumo: no se convierten unidades automáticamente y se avisa si no coinciden o falta stock.
4. Marca **Finalizado**, confirma el trabajo y guarda. Después revisa y guarda la pantalla de realización: solo entonces se completa esa ocurrencia y se calcula la siguiente. Guardar un parte pendiente o cancelar la realización no completa el plan.
5. Abre **Vista previa A4** y pulsa **Imprimir / PDF**; el navegador permite guardar como PDF. Puedes imprimir solo pendientes, incluir notas o descargar una hoja HTML autónoma. La cantidad de páginas depende del contenido y de los filtros.

**Antes de sustituir una versión instalada**, guarda una copia portátil ZIP y una copia TXT de tus datos. En la edición local, conserva también tus adjuntos: cambiar de navegador, ubicación o dirección puede dar acceso a un almacenamiento local diferente. Comprueba la copia antes de actualizar.

---

## 1. ¿Qué edición elegir?

| Característica | **Esta edición: v1.11.3 + Dropbox** | **Edición de un solo archivo (local)** |
|---|---|---|
| Carpeta | `GEMAO_actualizacion_dropbox/` | `GEMAO_un_archivo_local/` |
| Archivos del programa | Varios (`index.html`, `js/`, `css/`, `sw.js`) | **1 único `index.html`** (+ `sw.js` opcional) |
| Sincronización entre equipos | **Automática** con tu Dropbox (TXT + adjuntos) | **Manual**: tú guardas/compartes el TXT o `.zip` en Drive, OneDrive, USB… |
| Necesita publicarse en HTTPS | **Sí** (GitHub Pages, por la Redirect URI de Dropbox) | **No**: funciona con doble clic (`file://`) |
| Adjuntos en el móvil | Se descargan de Dropbox **bajo demanda** al abrirlos | Viven en ese dispositivo; se trasladan con la copia `.zip` |
| Conflictos entre equipos | Control de revisión `rev` + comparador con copia previa en `Backup/` | No aplica (uso de un dispositivo cada vez y traslado manual) |
| Idiomas | Español, catalán e inglés | **Solo español** |
| Códigos QR de máquinas | Generador integrado / compatible con publicación web | **100 % offline integrado** (sin CDN) |

> **Regla común a ambas:** está pensada para trabajar en **un dispositivo cada vez** (uso secuencial), no como sistema multiusuario simultáneo.

---

## 2. Estructura de la carpeta

```text
GEMAO_actualizacion_dropbox/
├── index.html                 Interfaz y sprite de iconos SVG (92.650 B)
├── sw.js                      Service worker · caché gemao-dropbox-sync-1.11.5-apk
├── css/
│   └── styles.css             Estilos, modo oscuro, impresión y móvil (246.176 B)
├── js/
│   ├── inicio.js              Tema inicial + aviso de arranque (689 B · intacto del original)
│   ├── app.js                 Motor completo GEMAO v1.11.3 + módulo .zip, sync y hoja Mantenimientos Hoy
│   └── dropbox.js             OAuth 2.0 PKCE + cliente Dropbox API v2 (20.719 B)
├── LEEME_SINCRONIZACION.txt   Guía completa de despliegue y pruebas (22.362 B)
└── README.md                  Este documento
```

Los datos de los usuarios **no** están en estos archivos: viven en `localStorage` / IndexedDB del navegador, en tu Dropbox y, si los conectas, en el TXT y la carpeta del PC.

---

## 3. Requisitos y configuración de Dropbox App Console

La aplicación ya trae configurada la **App Key pública** `z70yuvo0105k3cb` en `js/dropbox.js`. **Nunca añadas el App Secret al repositorio**: PKCE no lo necesita.

En <https://www.dropbox.com/developers/apps>, abre la app y verifica:

1. **Settings → Redirect URIs** (exacta, con la `/` final y **sin** `index.html`):
   ```text
   https://siadan7.github.io/GEMAO-v1.11.github.io/
   ```
   > Si publicas en otro dominio o subcarpeta, añade también esa URL base exacta en Redirect URIs.
2. **Permissions** (marca y pulsa **Submit** si cambias algo):
   - `account_info.read`
   - `files.metadata.read`
   - `files.metadata.write`
   - `files.content.read`
   - `files.content.write`
3. **Tipo de acceso (App folder o Full Dropbox):** compatible con ambos.
   - Si `GEMAO_mantenimiento.txt` y `GEMAO_documentos/` están en la raíz visible de la app, los usa ahí.
   - Si están dentro de `/GEMAO/`, detecta automáticamente esa subcarpeta y trabaja dentro de ella.

### Estructura que crea en Dropbox

```text
(raíz de la app o /GEMAO/)
├── GEMAO_mantenimiento.txt
└── GEMAO_documentos/
    ├── <CODIGO_MAQUINA>/                              Adjuntos por equipo
    ├── Backup/
    │   ├── GEMAO_mantenimiento_YYYY-MM-DD.txt         Copia diaria automática
    │   ├── Conflicto_*.txt                            Respaldo previo al resolver conflictos
    │   └── Conflicto_Antes_restaurar_*.txt            Respaldo previo a restaurar un .zip
    └── _Papelera/
        └── YYYYMMDD-HHMMSS_nombre_archivo             Borrado recuperable (move_v2)
```

---

## 4. Publicación en GitHub Pages

En el repositorio `https://github.com/siadan7/GEMAO-v1.11.github.io`, haz copia previa (o crea una rama) y sustituye estos **5 archivos**:

1. `index.html`
2. `sw.js`
3. `js/app.js`
4. `js/dropbox.js`
5. `css/styles.css`

**No hace falta tocar:** `js/inicio.js` (idéntico byte a byte al original) ni `AYUDA_GEMAO.html` (además, el centro de ayuda genera su propio HTML/TXT autónomo desde *Ayuda y funcionamiento*).

Tras el commit en la rama publicada, GitHub Pages tarda **1–3 minutos**. En la primera visita recarga una vez (`Ctrl+F5` en PC; cerrar y reabrir la pestaña/PWA en Android) para activar `gemao-dropbox-sync-1.11.5-apk`, que elimina cachés antiguas.

---

## 5. Primera puesta en marcha (orden recomendado)

Empieza **siempre** desde el equipo que tenga los datos más completos y recientes (normalmente el PC).

### A) Primer equipo (PC)
1. Abre GEMAO y pulsa **Conectar Dropbox** (si no conservaba la sesión) y autoriza en Dropbox.
2. Espera a que termine *Comprobando cambios en Dropbox…*.
3. Si local y nube difieren, se abre el **comparador** (partes, máquinas y documentos a cada lado). **Nada se sobrescribe solo**:
   - **Subir la de este equipo** → guarda antes el TXT de Dropbox en `Backup/Conflicto_*`.
   - **Cargar la de Dropbox** → guarda antes tu TXT local en `Backup/Conflicto_*`.
4. Ve a **Base de datos TXT → Panel Dropbox → Comprobar y subir documentos** para cotejar el índice del TXT con `GEMAO_documentos/` y subir los adjuntos que solo estuvieran en tu PC.

### B) Resto de equipos (Android / otros PCs), después de A
1. Abre la URL en Chrome y conecta la misma cuenta de Dropbox.
2. Si el navegador estaba vacío, descarga automáticamente el TXT (unos pocos KB/MB). Si tenía datos antiguos distintos, elige **Cargar la de Dropbox** en el comparador.
3. Los **adjuntos no se descargan de golpe**: cada PDF, foto o Word se baja de Dropbox la primera vez que lo abres y queda en caché (IndexedDB) para abrirlo sin conexión.
4. Si vas a trabajar sin cobertura y necesitas todo: **Documentación → Descargar todo** (reanudable; comprueba antes el espacio libre estimado del navegador).

---

## 6. Funcionamiento diario y seguridad de datos

- **Autoguardado + subida en segundo plano:** cada cambio se guarda al instante en el dispositivo y se sube a Dropbox. Si tienes TXT o carpeta del PC vinculados (File System Access API en Chrome/Edge de escritorio), sigue escribiendo también en ellos.
- **Orden seguro de subida:** primero se sube el archivo adjunto a `GEMAO_documentos/<CODIGO>/` y **después** se actualiza el TXT. Ningún equipo verá una entrada en el índice cuyo archivo aún no exista.
- **Comprobación de cambios remotos:** al abrir la app, al volver a la pestaña (con margen de 20 s) y cada **60 s** mientras está abierta.
- **Control de revisión (`rev`) y conflictos 409:**
  - Toda subida del TXT exige la última revisión conocida (`mode: { '.tag': 'update', update: rev }`).
  - Si otro equipo guardó antes y el tuyo **no** tenía cambios sin subir, aplica la versión de Dropbox (esperando a cerrar ventanas de edición abiertas).
  - Si **ambos** lados cambiaron, detiene la sincronización y abre el comparador; la versión descartada queda respaldada en `Backup/Conflicto_*.txt`.
- **Sin conexión (cola persistente):** los cambios del TXT, nuevas subidas y traslados a papelera esperan en IndexedDB. Al volver la red se vacía la cola en orden seguro (binarios/movimientos primero, TXT al final).
- **Copia diaria automática:** en el primer guardado con conexión de cada día escribe `GEMAO_documentos/Backup/GEMAO_mantenimiento_YYYY-MM-DD.txt`.
- **Papelera recuperable:** eliminar un documento lo quita del índice del TXT y mueve el archivo real a `GEMAO_documentos/_Papelera/` mediante `move_v2`. **Nunca** llama a `delete_v2`.
- **Explorador de `GEMAO_documentos`:** en *Panel Dropbox*, recorre toda la carpeta en una sola pasada recursiva y clasifica coincidencias únicas, ambiguas, registros del TXT sin archivo y archivos huérfanos (separando `Backup/` y `_Papelera/`).
- **Apertura en Android:** si la PWA/navegador bloquea pestañas nuevas, muestra visor integrado con **Abrir con otra app**, **Descargar** y **Pestaña nueva**. Las miniaturas se cargan perezosamente al acercarse a pantalla (`IntersectionObserver`).

---

## 7. Botones del TXT y copias `.zip` sin límite de 80 MB

Todas las acciones sobre `GEMAO_mantenimiento.txt` están **centralizadas en Base de datos TXT** (se eliminaron botones repetidos en Panel/Partes/Compras y también **Copiar al portapapeles**). En Partes de trabajo, las salidas parciales se llaman **CSV (Excel)** e **Importar tabla**.

- **Con Dropbox conectado:** la acción principal de la tarjeta de estado es **Guardar y sincronizar / Sincronizar ahora**, junto a **Panel Dropbox**. Si hay conflicto, el banner superior reaparece con **Revisar conflicto** aunque lo hubieras ocultado.
- **Sin Dropbox:** **Vincular TXT del PC** (escritura automática en disco) y **Descargar copia TXT**.
- **Copia portátil con adjuntos (.zip):**
  - Sustituye al antiguo `.json` Base64 de 80 MB por un **`.zip` estándar por streaming** escrito en JS nativo (sin librerías externas).
  - Contiene `GEMAO_mantenimiento.txt`, `GEMAO_documentos/...` (incluidas gráficas de cámaras de frío) y `GEMAO_copia_indice.json` con tamaño, **CRC32** y **SHA-256** (en archivos de hasta 128 MB) de cada entrada.
  - **PC (Chrome/Edge):** escritura directa a disco en bloques pequeños mediante `showSaveFilePicker`.
  - **Android / navegador:** si supera ~350 MB se divide en partes `..._parte01-de-NN.zip` con un botón por parte, desbloqueadas en orden para evitar el bloqueo de multidescarga.
  - **Restauración atómica en dos fases:** selecciona el `.zip` (o **todas sus partes juntas**). Guarda antes `Backup/Conflicto_Antes_restaurar_*.txt`, verifica CRC32/SHA-256 en un área temporal (`__gemao_stage__`) y solo aplica el cambio en IndexedDB si el 100 % es íntegro. Si falta una parte o hay un byte dañado, no modifica nada.
  - Sigue restaurando las antiguas copias `.json` (hasta 150 MB). El `.zip` **no está cifrado**.

---

## 8. Módulos incluidos (motor v1.11.3)

- **Partes de trabajo:** preventivo/correctivo/mejora, repuestos consumidos con descuento de stock, checklist, costes de mano de obra y materiales, y **doble firma vectorial** (operario y responsable) que viaja dentro del TXT.
- **Maquinaria:** planes por horas/días, horómetro, agregados, fabricante vinculado y **QR de acceso rápido** imprimible.
- **Mantenimiento programado:** planes por equipo o cámara (semanal, mensual, bimestral = 2 meses, personalizada…), pausas, historial con anulaciones/rectificaciones e informe autónomo HTML/PDF. **Las fechas que caen en sábado o domingo se trasladan al lunes siguiente** (los festivos no se ajustan).
- **Calendario e Indicadores:** agenda unificada, avisos de atraso, MTBF, MTTR y disponibilidad.
- **Inventario y Entradas de compras:** stock, mínimos, albaranes/recepciones con auditoría (sin doble suma de stock al restaurar).
- **Proveedores (agenda de empresas) y Operarios:** empresas compartidas como proveedor/fabricante/empresa de operario, web `https://` validada y `mailto:`, operarios internos y externos.
- **Control del agua (RD 3/2023):** puntos, equipos, controles de campo/laboratorio, rectificaciones con historial e incidencias (documental; no notifica a SINAC ni sustituye al PPCL/PSL).
- **Cámaras y neveras:** lecturas de temperatura, gráficas con originales, copia portátil específica del módulo de frío.
- **Importación externa CSV/TXT/TSV:** equipos, proveedores, repuestos, partes históricos y planes con asignación de columnas y vista previa todo-o-nada.

---

## 9. Privacidad y almacenamiento

- No hay servidor propio ni telemetría. El navegador solo habla con Dropbox (`api.dropboxapi.com` / `content.dropboxapi.com` / `www.dropbox.com`) cuando conectas tu cuenta.
- El *refresh token* se guarda en `localStorage` (`gemao_dropbox_refresh_token_v1`) y el *access token* vive solo en memoria. **Desconectar Dropbox** desde el panel elimina la sesión de ese navegador.
- Borrar los datos de navegación del sitio elimina la copia local y los adjuntos cacheados en IndexedDB (no borra tu Dropbox).

---

## 10. Solución rápida de problemas

| Síntoma | Causa habitual | Qué hacer |
|---|---|---|
| Error `redirect_uri_mismatch` al conectar | La URL publicada no coincide carácter a carácter con Redirect URIs | Añade la URL base exacta con `/` final en Dropbox App Console |
| Aparece el comparador de conflicto | Ambos equipos modificaron desde la última sincronización | Elige la versión buena; la otra queda en `Backup/Conflicto_*.txt` |
| «Archivo no disponible» al abrir un documento | No está en caché local y falta en Dropbox o no hay red | En PC: *Panel Dropbox → Comprobar y subir documentos* o conecta la carpeta original |
| Cambios «pendientes» que no suben | Sin conexión o pestaña en segundo plano sin red | Vuelve a conectar y espera a que la cola llegue a 0 |
| En Android no se abre el PDF en pestaña | PWA con popups limitados | Usa **Abrir con otra app** o **Descargar** en el visor integrado |
| Sigue apareciendo la versión antigua | Service worker previo activo | Recarga una vez (`Ctrl+F5`) o cierra y reabre la PWA |

---

## 11. Verificación realizada

Cuatro suites automatizadas en Chromium real (Playwright) sobre PC y emulación Android Pixel 7 contra una API simulada fiel de Dropbox v2 (`rev`, `409`, `move_v2`, PKCE), todas con **0 errores JavaScript**:

1. **Sincronización E2E (10 escenarios / 23 comprobaciones):** arranque en frío Android, bajo demanda, binario antes que TXT, papelera entre equipos, aplicación remota limpia, conflicto con respaldo, cola offline y retorno PKCE S256 aunque se pierda `sessionStorage`.
2. **Escala real y PWA offline:** 199 registros reales + 12 backups + 4 extras cotejados en ~150 ms con una única llamada recursiva; recarga PWA con red totalmente cortada; subcarpeta `/GEMAO/` vacía.
3. **UI del TXT simplificada:** en local y nube, PC y Android, restauración TXT/JSON/CSV segura y desvinculación limpia.
4. **Copia `.zip` de 89 MB:** escrita en **31 llamadas `write()`**, supera `zipfile.testzip()` de Python y todos los SHA-256; multiparte Android, aborto por parte ausente o byte corrupto sin tocar datos, restauración atómica byte a byte y compatibilidad DEFLATE + ZIP64.

Los scripts están en [`../e2e_tests/`](../e2e_tests/).
