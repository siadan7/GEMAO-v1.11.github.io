/* GEMAO · Conexión y sincronización Dropbox mediante OAuth 2.0 Authorization Code + PKCE.
   No contiene App Secret. El App Key es público y pertenece a la aplicación GEMAO.
   v1.11: preparado para Android y PC (PKCE resistente a recargas de pestaña al volver de Dropbox,
   subida con control de revisión `rev`, descarga bajo demanda, papelera mediante move_v2 y reintentos). */
(() => {
  'use strict';
  const DEFAULT_APP_KEY = 'z70yuvo0105k3cb';
  const CONFIG_KEY = window.GEMAO_OPERATOR_MODE ? 'gemao_unica_operario_app_key_v1' : 'gemao_dropbox_custom_app_key_v1';
  const appKey = () => { try { return localStorage.getItem(CONFIG_KEY) || DEFAULT_APP_KEY; } catch (_) { return DEFAULT_APP_KEY; } };
  const tokenKey = () => appKey() === DEFAULT_APP_KEY ? TOKEN_KEY : TOKEN_KEY + ':' + appKey();
  const pendingKey = () => appKey() === DEFAULT_APP_KEY ? PENDING_KEY : PENDING_KEY + ':' + appKey();
  const DEFAULT_REDIRECT = 'https://siadan7.github.io/GEMAO-v1.11.github.io/';
  const TOKEN_KEY = window.GEMAO_OPERATOR_MODE ? 'gemao_unica_operario_refresh_token_v1' : 'gemao_dropbox_refresh_token_v1';
  const PENDING_KEY = window.GEMAO_OPERATOR_MODE ? 'gemao_unica_operario_pkce_pending_v1' : 'gemao_dropbox_pkce_pending_v1';
  // Claves antiguas (se leen como respaldo si había una conexión a mitad al actualizar).
  const LEGACY_VERIFIER_KEY = window.GEMAO_OPERATOR_MODE ? 'gemao_unica_operario_pkce_verifier' : 'gemao_dropbox_pkce_verifier';
  const LEGACY_STATE_KEY = window.GEMAO_OPERATOR_MODE ? 'gemao_unica_operario_oauth_state' : 'gemao_dropbox_oauth_state';
  const SCOPES = ['account_info.read', 'files.metadata.read', 'files.metadata.write', 'files.content.read', 'files.content.write'];
  const OAUTH_TTL_MS = 15 * 60 * 1000;

  let accessToken = '';
  let accessTokenExpires = 0;
  let account = null;
  let baseCache = { at: 0, base: '', entries: [] };

  const enc = (s) => new TextEncoder().encode(s);
  const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function challenge(verifier) {
    return b64url(await crypto.subtle.digest('SHA-256', enc(verifier)));
  }
  function randomString(bytes = 48) {
    const data = new Uint8Array(bytes);
    crypto.getRandomValues(data);
    return b64url(data);
  }
  function redirectUri() {
    if (/^https?:$/.test(location.protocol)) {
      let path = location.pathname.replace(/index\.html?$/i, '');
      if (!path.endsWith('/')) path += '/';
      return location.origin + path;
    }
    return DEFAULT_REDIRECT;
  }
  function cleanReturnUrl(hash = '') {
    const base = redirectUri();
    return base + (hash && hash.startsWith('#') ? hash : '');
  }
  function status(message, kind = 'info') {
    const node = document.getElementById('startupDropboxInfo');
    if (node) node.textContent = message;
    document.dispatchEvent(new CustomEvent('gemao:dropbox-status', { detail: { message, kind } }));
  }
  function button(label, disabled = false) {
    const node = document.getElementById('startupDropboxBtn');
    if (node) { node.textContent = label; node.disabled = disabled; }
    const disc = document.getElementById('startupDropboxDisconnectBtn');
    if (disc) disc.hidden = !getRefreshToken();
  }
  function saveRefreshToken(token) {
    if (token) localStorage.setItem(tokenKey(), token);
  }
  function getRefreshToken() {
    try { return localStorage.getItem(tokenKey()) || ''; } catch (_) { return ''; }
  }
  function invalidateCache() {
    baseCache = { at: 0, base: '', entries: [] };
  }

  function savePendingOAuth(data) {
    try {
      localStorage.setItem(pendingKey(), JSON.stringify(data));
      // El respaldo antiguo solo se usa para la App Key predeterminada.
      if (appKey() === DEFAULT_APP_KEY) { sessionStorage.setItem(LEGACY_VERIFIER_KEY, data.verifier); sessionStorage.setItem(LEGACY_STATE_KEY, data.state); }
    } catch (_) { /* si el navegador bloquea el almacenamiento, connect() avisará */ }
  }
  function readPendingOAuth() {
    try {
      const raw = localStorage.getItem(pendingKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.verifier && parsed.state && Date.now() - Number(parsed.at || 0) < OAUTH_TTL_MS) return parsed;
      }
    } catch (_) { /* ignorar JSON dañado */ }
    try {
      if (appKey() !== DEFAULT_APP_KEY) return null;
      const verifier = sessionStorage.getItem(LEGACY_VERIFIER_KEY);
      const state = sessionStorage.getItem(LEGACY_STATE_KEY);
      if (verifier && state) return { verifier, state, redirectUri: redirectUri(), returnHash: '', at: Date.now() };
    } catch (_) { /* sin sessionStorage */ }
    return null;
  }
  function clearPendingOAuth() {
    try { localStorage.removeItem(pendingKey()); } catch (_) {}
    try { sessionStorage.removeItem(LEGACY_VERIFIER_KEY); sessionStorage.removeItem(LEGACY_STATE_KEY); } catch (_) {}
  }

  function makeError(message, statusCode = 0, summary = '') {
    const err = new Error(message);
    err.status = statusCode;
    err.summary = summary;
    const s = String(summary || message || '').toLowerCase();
    if (statusCode === 401) err.code = 'unauthorized';
    else if (statusCode === 429) err.code = 'rate_limited';
    else if (statusCode === 409) {
      if (s.includes('not_found')) err.code = 'not_found';
      else if (s.includes('conflict') || s.includes('incorrect_revision') || s.includes('too_many_write_operations')) err.code = 'conflict';
      else err.code = 'path_error';
    } else if (statusCode === 507 || s.includes('insufficient_space')) err.code = 'quota';
    else err.code = 'dropbox_error';
    return err;
  }

  async function parseResponseError(response, label) {
    const text = await response.text().catch(() => '');
    let summary = text.slice(0, 400);
    try {
      const data = JSON.parse(text);
      summary = data.error_summary || data.error_description || (typeof data.error === 'string' ? data.error : summary);
    } catch (_) { /* respuesta no JSON */ }
    return makeError(`Dropbox ${label}: HTTP ${response.status}${summary ? ' · ' + summary : ''}`, response.status, summary);
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 60000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (e) {
      if (e && e.name === 'AbortError') throw makeError('La conexión con Dropbox ha tardado demasiado. Comprueba la cobertura y vuelve a intentarlo.', 0, 'timeout');
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  async function exchangeToken(params) {
    const response = await fetchWithTimeout('https://api.dropboxapi.com/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params)
    }, 30000);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 400 || response.status === 401) {
        // Refresh token revocado o caducado: limpiar para permitir reconectar.
        if (params.grant_type === 'refresh_token') localStorage.removeItem(tokenKey());
      }
      throw makeError(data.error_description || data.error || `Dropbox OAuth: HTTP ${response.status}`, response.status, data.error || '');
    }
    accessToken = data.access_token;
    accessTokenExpires = Date.now() + Math.max(60, Number(data.expires_in || 14400) - 120) * 1000;
    if (data.refresh_token) saveRefreshToken(data.refresh_token);
    return accessToken;
  }

  async function token(force = false) {
    if (!force && accessToken && Date.now() < accessTokenExpires) return accessToken;
    const refresh = getRefreshToken();
    if (!refresh) throw makeError('Dropbox no está conectado. Pulsa «Conectar Dropbox».', 401, 'no_refresh_token');
    return exchangeToken({ grant_type: 'refresh_token', refresh_token: refresh, client_id: appKey() });
  }

  async function handleOAuthReturn() {
    const url = new URL(location.href);
    const code = url.searchParams.get('code');
    const error = url.searchParams.get('error_description') || url.searchParams.get('error');
    if (!code && !error) return false;
    const pending = readPendingOAuth();
    const returnHash = pending?.returnHash || '';
    history.replaceState({}, document.title, cleanReturnUrl(returnHash));
    clearPendingOAuth();
    if (error) throw new Error(decodeURIComponent(String(error).replace(/\+/g, ' ')));
    const received = url.searchParams.get('state');
    if (!pending || !received || pending.state !== received || !pending.verifier) {
      throw new Error('No se pudo validar la respuesta de Dropbox (sesión caducada o distinta). Pulsa «Conectar Dropbox» de nuevo.');
    }
    await exchangeToken({
      grant_type: 'authorization_code',
      code,
      client_id: appKey(),
      redirect_uri: pending.redirectUri || redirectUri(),
      code_verifier: pending.verifier
    });
    return true;
  }

  async function connect() {
    if (!window.crypto?.subtle) throw new Error('Este navegador no permite la conexión segura. Abre GEMAO mediante HTTPS en Chrome o Edge.');
    const verifier = randomString(64);
    const state = randomString(24);
    const uri = redirectUri();
    savePendingOAuth({ verifier, state, redirectUri: uri, returnHash: location.hash || '', at: Date.now() });
    const params = new URLSearchParams({
      client_id: appKey(),
      response_type: 'code',
      redirect_uri: uri,
      code_challenge: await challenge(verifier),
      code_challenge_method: 'S256',
      token_access_type: 'offline',
      scope: SCOPES.join(' '),
      state
    });
    location.assign('https://www.dropbox.com/oauth2/authorize?' + params.toString());
  }

  /* Petición genérica con renovación automática en 401 y espera breve en 429 (límite de Dropbox). */
  async function request(url, buildOptions, label, parseJson = true, timeoutMs = 60000) {
    let retriedAuth = false;
    let retries429 = 0;
    for (;;) {
      const bearer = await token(retriedAuth);
      const response = await fetchWithTimeout(url, buildOptions(bearer), timeoutMs);
      if (response.ok) {
        if (!parseJson) return response;
        return response.status === 204 ? null : response.json();
      }
      if (response.status === 401 && !retriedAuth && getRefreshToken()) {
        retriedAuth = true;
        accessToken = '';
        continue;
      }
      if (response.status === 429 && retries429 < 2) {
        retries429++;
        const wait = Math.min(5, Math.max(1, Number(response.headers.get('Retry-After')) || 2));
        await response.text().catch(() => '');
        await sleep(wait * 1000);
        continue;
      }
      throw await parseResponseError(response, label);
    }
  }

  async function api(path, args = {}, options = {}) {
    return request(`https://api.dropboxapi.com/2/${path}`, (bearer) => {
      const headers = { 'Authorization': `Bearer ${bearer}`, ...(options.headers || {}) };
      let body;
      if (options.body !== undefined) body = options.body;
      else if (args === null) body = null;
      else { headers['Content-Type'] = 'application/json'; body = JSON.stringify(args); }
      return { method: options.method || 'POST', headers, body };
    }, path, true, options.timeoutMs || 60000);
  }

  async function currentAccount() {
    // users/get_current_account exige cuerpo vacío (null), no un objeto JSON.
    account = await api('users/get_current_account', null);
    return account;
  }

  async function listFolder(path = '', recursive = false) {
    let page = await api('files/list_folder', {
      path,
      recursive: Boolean(recursive),
      include_deleted: false,
      include_non_downloadable_files: false,
      limit: 2000
    });
    const entries = [...(page.entries || [])];
    while (page.has_more) {
      page = await api('files/list_folder/continue', { cursor: page.cursor });
      entries.push(...(page.entries || []));
    }
    return entries;
  }

  /* Localiza la carpeta base de la app (raíz de la carpeta de aplicaciones o subcarpeta /GEMAO)
     y devuelve sus elementos. Se cachea 5 segundos para no repetir listados al arrancar. */
  async function rootInfo(force = false) {
    if (!force && baseCache.at && Date.now() - baseCache.at < 5000) return baseCache;
    const rootEntries = await listFolder('', false);
    const hasGemao = (list) => list.some((x) =>
      (x['.tag'] === 'file' && String(x.name || '').toLowerCase() === 'gemao_mantenimiento.txt') ||
      (x['.tag'] === 'folder' && String(x.name || '').toLowerCase() === 'gemao_documentos'));
    if (hasGemao(rootEntries)) {
      baseCache = { at: Date.now(), base: '', entries: rootEntries };
      return baseCache;
    }
    const sub = rootEntries.find((x) => x['.tag'] === 'folder' && String(x.name || '').toLowerCase() === 'gemao');
    if (sub) {
      const subEntries = await listFolder(sub.path_lower || sub.path_display, false);
      if (hasGemao(subEntries)) {
        baseCache = { at: Date.now(), base: sub.path_display || sub.path_lower || '', entries: subEntries };
        return baseCache;
      }
    }
    baseCache = { at: Date.now(), base: '', entries: rootEntries };
    return baseCache;
  }
  function joinPath(base, name) {
    const cleanBase = String(base || '').replace(/\/+$/, '');
    return `${cleanBase}/${String(name || '').replace(/^\/+/, '')}` || `/${name}`;
  }
  async function findTxt(force = false) {
    const info = await rootInfo(force);
    const file = info.entries.find((x) => x['.tag'] === 'file' && String(x.name || '').toLowerCase() === 'gemao_mantenimiento.txt');
    return file ? { ...file, base: info.base } : null;
  }
  async function findDocsFolder(create = false, force = false) {
    const info = await rootInfo(force);
    const existing = info.entries.find((x) => x['.tag'] === 'folder' && String(x.name || '').toLowerCase() === 'gemao_documentos');
    if (existing) return { ...existing, base: info.base };
    if (!create) return null;
    const path = joinPath(info.base, 'GEMAO_documentos');
    await ensureFolder(path);
    invalidateCache();
    const next = await rootInfo(true);
    return next.entries.find((x) => x['.tag'] === 'folder' && String(x.name || '').toLowerCase() === 'gemao_documentos') || { name: 'GEMAO_documentos', path_display: path, path_lower: path.toLowerCase(), base: info.base };
  }

  async function getMetadata(path) {
    try {
      return await api('files/get_metadata', { path, include_deleted: false });
    } catch (e) {
      if (e.code === 'not_found') return null;
      throw e;
    }
  }

  async function download(path) {
    const response = await request('https://content.dropboxapi.com/2/files/download', (bearer) => ({
      method: 'POST',
      headers: { 'Authorization': `Bearer ${bearer}`, 'Dropbox-API-Arg': JSON.stringify({ path }) }
    }), 'descarga', false, 180000);
    const blob = await response.blob();
    let metadata = {};
    try { metadata = JSON.parse(response.headers.get('Dropbox-API-Result') || '{}'); } catch (_) {}
    return { blob, metadata };
  }

  /* Acepta upload(path, blob, 'overwrite') o upload(path, blob, { rev, mode, autorename }). */
  async function upload(path, blob, options = 'overwrite') {
    const opts = typeof options === 'string' ? { mode: options } : (options || {});
    let mode = opts.mode || 'overwrite';
    if (opts.rev) mode = { '.tag': 'update', update: opts.rev };
    const arg = {
      path,
      mode,
      autorename: Boolean(opts.autorename),
      mute: opts.mute !== false,
      strict_conflict: false
    };
    const data = await request('https://content.dropboxapi.com/2/files/upload', (bearer) => ({
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${bearer}`,
        'Content-Type': 'application/octet-stream',
        'Dropbox-API-Arg': JSON.stringify(arg)
      },
      body: blob
    }), 'subida', true, 240000);
    invalidateCache();
    return data;
  }

  async function createFolder(path) {
    try {
      const result = await api('files/create_folder_v2', { path, autorename: false });
      invalidateCache();
      return result;
    } catch (e) {
      if (e.code === 'conflict') return null; // la carpeta ya existe
      throw e;
    }
  }

  async function ensureFolder(path) {
    const parts = String(path || '').split('/').filter(Boolean);
    let current = '';
    for (const part of parts) {
      current += '/' + part;
      await createFolder(current);
    }
    return current;
  }

  async function move(fromPath, toPath, autorename = true) {
    const parent = String(toPath || '').split('/').slice(0, -1).join('/');
    if (parent) await ensureFolder(parent);
    const result = await api('files/move_v2', {
      from_path: fromPath,
      to_path: toPath,
      autorename: Boolean(autorename),
      allow_ownership_transfer: false
    });
    invalidateCache();
    return result;
  }

  async function deleteFile(path) {
    const result = await api('files/delete_v2', { path });
    invalidateCache();
    return result;
  }

  async function readTestFile() {
    const file = await findTxt(true);
    if (!file) throw new Error('No encuentro GEMAO_mantenimiento.txt en la carpeta de aplicaciones de GEMAO.');
    const result = await download(file.path_lower || file.path_display || file.id);
    const content = await result.blob.text();
    const preview = content.length > 700 ? content.slice(0, 700) + '\n… (vista previa limitada)' : content;
    const output = document.getElementById('startupDropboxReadResult');
    if (output) {
      output.hidden = false;
      output.textContent = `Archivo encontrado: ${result.metadata.name || file.name}\n` +
        `Tamaño: ${Number(result.metadata.size ?? file.size ?? result.blob.size).toLocaleString('es-ES')} bytes\n` +
        `Modificado: ${result.metadata.server_modified || file.server_modified || 'fecha no disponible'}\n\n${preview}`;
    }
    return { metadata: result.metadata, size: result.blob.size, preview };
  }

  async function disconnect() {
    const bearer = accessToken;
    localStorage.removeItem(tokenKey());
    clearPendingOAuth();
    accessToken = ''; accessTokenExpires = 0; account = null;
    invalidateCache();
    if (bearer) fetch('https://api.dropboxapi.com/2/auth/token/revoke', { method: 'POST', headers: { Authorization: `Bearer ${bearer}` } }).catch(() => {});
    status('Dropbox desconectado de este navegador. Tus datos locales y los archivos de Dropbox se conservan.');
    updateUI();
    document.dispatchEvent(new CustomEvent('gemao:dropbox-disconnected'));
  }

  function updateUI() {
    const connected = Boolean(getRefreshToken());
    button(connected ? 'Comprobar Dropbox' : 'Conectar Dropbox');
    const readBtn = document.getElementById('startupDropboxReadBtn');
    if (readBtn) readBtn.disabled = !connected;
    if (!connected) status('Conecta tu cuenta Dropbox para sincronizar el TXT y los documentos entre PC, tablet y móvil Android.');
  }

  async function verify() {
    button('Comprobando…', true);
    try {
      const info = await currentAccount();
      const name = info.name?.display_name || info.email || 'tu cuenta';
      status(`Dropbox conectado: ${name}. Preparando sincronización…`, 'success');
      button('Abrir Dropbox');
      const readBtn = document.getElementById('startupDropboxReadBtn');
      if (readBtn) readBtn.disabled = false;
      document.dispatchEvent(new CustomEvent('gemao:dropbox-ready', { detail: { account: info } }));
      return info;
    } catch (e) {
      status(e.message, 'error');
      button(getRefreshToken() ? 'Reintentar Dropbox' : 'Conectar Dropbox');
      throw e;
    }
  }

  async function init() {
    const btn = document.getElementById('startupDropboxBtn');
    if (btn) btn.addEventListener('click', async () => {
      try {
        if (getRefreshToken()) {
          document.dispatchEvent(new CustomEvent('gemao:dropbox-open-panel'));
        } else { button('Abriendo Dropbox…', true); await connect(); }
      } catch (e) { status(e.message, 'error'); button('Conectar Dropbox'); }
    });
    const disc = document.getElementById('startupDropboxDisconnectBtn');
    if (disc) disc.addEventListener('click', () => { disconnect(); });
    updateUI();
    try {
      const returned = await handleOAuthReturn();
      if (returned) await verify();
      else if (getRefreshToken()) {
        button('Abrir Dropbox');
        // app.js ya detecta las credenciales al arrancar; verify() confirma la cuenta en segundo plano.
        setTimeout(() => { verify().catch(() => {}); }, 0);
      }
    } catch (e) {
      status(e.message, 'error');
      button('Conectar Dropbox');
    }
  }

  window.GEMAODropbox = {
    connect,
    get appKey() { return appKey(); },
    get defaultAppKey() { return DEFAULT_APP_KEY; },
    get redirectUrl() { return redirectUri(); },
    setAppKey(value) {
      if (getRefreshToken()) throw new Error('Desconecta Dropbox antes de cambiar la App Key.');
      const key = String(value || '').trim() || DEFAULT_APP_KEY;
      if (!/^[A-Za-z0-9_-]{3,100}$/.test(key)) throw new Error('Introduce una App Key válida, sin espacios.');
      localStorage.setItem(CONFIG_KEY, key);
    },
    token,
    api,
    currentAccount,
    listFolder,
    rootInfo,
    findTxt,
    findDocsFolder,
    getMetadata,
    download,
    readTestFile,
    upload,
    createFolder,
    ensureFolder,
    move,
    deleteFile,
    disconnect,
    verify,
    invalidateCache,
    get connected() { return Boolean(getRefreshToken()); },
    get account() { return account; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
