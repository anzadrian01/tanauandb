const API = '/api/daily-api';
const API_TIMEOUT_MS = 30000;
const DASHBOARD_CACHE_KEY = 'tanauan_daily_dashboard_cache_v1';
const DASHBOARD_CACHE_TTL = 10 * 60 * 1000;
const state = {
  dashboard: [], inspectors: [], head: [],
  selectedRecord: null,
  barangays: [],
  isBusy: false
};

const $ = (id) => document.getElementById(id);
function setText(id, value) { const el = $(id); if (el) el.textContent = value; return el; }
const today = new Date();
const localToday = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
setText('today-label', today.toLocaleDateString('en-PH',{year:'numeric',month:'short',day:'2-digit'}));

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function safeUrl(value) {
  try { const u = new URL(String(value || '')); return ['http:','https:'].includes(u.protocol) ? u.href : ''; }
  catch { return ''; }
}
function fmtDate(value) {
  if (!value) return '—';
  const d = new Date(`${value}T12:00:00`);
  return Number.isNaN(d.getTime()) ? esc(value) : d.toLocaleDateString('en-PH',{year:'numeric',month:'short',day:'2-digit'});
}
function statusBadge(record) {
  if (record.status === 'Inspected') return '<span class="badge badge-inspected">● Inspected</span>';
  if (record.status === 'Needs date review') return '<span class="badge badge-review">● Date review</span>';
  return '<span class="badge badge-pending">● Pending</span>';
}
function mapCell(record) {
  const href = safeUrl(record.mapLink || record.googleMapsUrl);
  return href ? `<a class="map-link" href="${esc(href)}" target="_blank" rel="noopener">Open map ↗</a>` : '<span class="muted">No map link</span>';
}
function businessCell(record) {
  const owner = record.ownerName ? `Owner: ${record.ownerName}` : 'Owner not listed';
  return `<div class="business-cell"><span class="business-name">${esc(record.businessName || 'Unnamed business')}</span><span class="business-meta">${esc(owner)}</span></div>`;
}
function emptyRow(cols, message='No eligible records found.') {
  return `<tr><td colspan="${cols}"><div class="empty-state">${esc(message)}</div></td></tr>`;
}

/**
 * Call the Cloudflare Pages API bridge.
 * The existing Netlify/Apps Script backend remains untouched.
 * Responses are parsed as text first so an upstream HTML/error response
 * cannot make the dashboard fail with an opaque JSON parse error.
 */
async function apiRequest(method, paramsOrPayload={}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    let url = new URL(API, window.location.origin);
    const options = {
      method,
      cache: 'no-store',
      credentials: 'same-origin',
      signal: controller.signal,
      headers: { 'Accept': 'application/json' }
    };

    if (method === 'GET') {
      Object.entries(paramsOrPayload).forEach(([k,v]) => {
        if (v !== undefined && v !== null && v !== '') url.searchParams.set(k,v);
      });
    } else {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(paramsOrPayload);
    }

    const res = await fetch(url.toString(), options);
    const raw = await res.text();
    let data;
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      const snippet = raw.replace(/\\s+/g,' ').slice(0,220);
      throw new Error(`Daily Inspection API returned an invalid response (HTTP ${res.status}). ${snippet || 'No response body.'}`);
    }

    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `Daily Inspection API request failed (HTTP ${res.status}).`);
    }
    return data;
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('Daily Inspection API timed out after 30 seconds. The existing data service may be slow or temporarily unavailable.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

const apiGet = (params={}) => apiRequest('GET', params);
const apiPost = (payload) => apiRequest('POST', payload);

function showToast(message, isError=false) {
  const el=$('toast'); if (!el) return; el.textContent=message; el.style.background=isError?'#8d3f39':'#1b402d'; el.classList.add('show');
  clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>el.classList.remove('show'),3400);
}
function setConnection(ok, label) {
  setText('connection-label', label);
  const dot=document.querySelector('.state-dot');
  if (dot) {
    dot.classList.toggle('online',!!ok);
    dot.classList.toggle('offline',!ok);
  }
}
function fillSelect(select, values, firstLabel) {
  const current=select.value;
  select.innerHTML=`<option value="">${esc(firstLabel)}</option>`+values.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
  if (values.includes(current)) select.value=current;
}
function updateFilterOptions(records) {
  const barangays=[...new Set(records.map(r=>r.barangay).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const inspectors=[...new Set([...state.inspectors,...records.map(r=>r.assignedInspector).filter(Boolean)])].sort((a,b)=>a.localeCompare(b));
  state.barangays=barangays;
  ['dash-barangay','inspector-barangay','head-barangay'].forEach(id=>fillSelect($(id),barangays,'All barangays'));
  ['dash-inspector','head-inspector'].forEach(id=>fillSelect($(id),inspectors,'All inspectors'));
  const inspectorSelect=$('inspector-select');
  const current=inspectorSelect.value;
  inspectorSelect.innerHTML='<option value="">All inspectors</option>'+inspectors.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
  if (inspectors.includes(current)) inspectorSelect.value=current;
  $('inspector-options-list').innerHTML=inspectors.map(v=>`<option value="${esc(v)}"></option>`).join('');
}
function renderDashboard(records) {
  state.dashboard=records;
  updateFilterOptions(records);
  setText('dashboard-count', `${records.length} records`);
  const body=records.map(r=>`<tr>
    <td>${businessCell(r)}</td><td>${esc(r.barangay||'—')}</td><td class="address-cell">${esc(r.address||'—')}</td>
    <td>${fmtDate(r.sourceInspectionDate)}</td><td>${esc(r.assignedInspector||'Unassigned')}</td><td>${fmtDate(r.scheduledDate)}</td>
    <td>${statusBadge(r)}</td><td>${mapCell(r)}</td></tr>`).join('');
  $('dashboard-table').innerHTML=`<table class="data-table"><thead><tr><th>Business name</th><th>Barangay</th><th>Complete address</th><th>Inspection date (R)</th><th>Assigned inspector</th><th>Scheduled date</th><th>Status</th><th>Location</th></tr></thead><tbody>${body||emptyRow(8)}</tbody></table>`;
}
function renderInspector(records) {
  setText('inspector-count', `${records.length} records`);
  const body=records.map(r=>`<tr>
    <td>${businessCell(r)}</td><td>${esc(r.barangay||'—')}</td><td class="address-cell">${esc(r.address||'—')}</td>
    <td>${fmtDate(r.sourceInspectionDate)}</td><td>${esc(r.assignedInspector||'Unassigned')}</td><td>${fmtDate(r.scheduledDate)}</td>
    <td>${statusBadge(r)}</td><td>${mapCell(r)}</td>
    <td><div class="save-date"><input class="date-entry" type="date" value="${esc(r.actualInspectionDate||'')}" max="${localToday}" aria-label="Actual inspection date for ${esc(r.businessName)}" data-date-id="${esc(r.recordId||'')}"><button data-save-actual="${esc(r.recordId||'')}" ${r.recordId?'':'disabled'}>Save</button></div></td>
    </tr>`).join('');
  $('inspector-table').innerHTML=`<table class="data-table"><thead><tr><th>Business name</th><th>Barangay</th><th>Complete address</th><th>Inspection date (R)</th><th>Assigned inspector</th><th>Scheduled date (Y)</th><th>Status</th><th>Map</th><th>Actual date (AA)</th></tr></thead><tbody>${body||emptyRow(9)}</tbody></table>`;
}
function renderHead(records) {
  state.head=records;
  setText('head-count', `${records.length} records`);
  const body=records.map(r=>`<tr>
    <td>${businessCell(r)}</td><td>${esc(r.barangay||'—')}</td><td>${esc(r.assignedInspector||'Unassigned')}</td><td>${fmtDate(r.scheduledDate)}</td><td>${fmtDate(r.actualInspectionDate)}</td><td>${statusBadge(r)}</td><td><button class="row-action" data-edit-record="${esc(r.recordId||'')}" ${r.recordId?'':'disabled'}>Manage</button></td>
    </tr>`).join('');
  $('head-table').innerHTML=`<table class="data-table"><thead><tr><th>Business name</th><th>Barangay</th><th>Assigned inspector</th><th>Scheduled date</th><th>Date inspected</th><th>Status</th><th>Action</th></tr></thead><tbody>${body||emptyRow(7)}</tbody></table>`;
}
function setMetrics(summary={}) {
  setText('metric-total', summary.totalEligible ?? '0');
  setText('metric-upcoming', summary.totalUpcoming ?? '0');
  setText('metric-pending', summary.pendingInspections ?? '0');
  setText('metric-completed', summary.completedInspections ?? '0');
  setText('metric-inspectors', summary.assignedInspectorCount ?? '0');
}
async function loadHealth() {
  try { const h=await apiGet({action:'health'}); setConnection(true,`Connected · ${h.sheetName||'Data'}`); }
  catch(e) { setConnection(false,'Connection unavailable'); console.error(e); }
}
function readDashboardCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(DASHBOARD_CACHE_KEY) || 'null');
    if (!cached || !Array.isArray(cached.records)) return null;
    return cached;
  } catch { return null; }
}
function writeDashboardCache(data) {
  try {
    localStorage.setItem(DASHBOARD_CACHE_KEY, JSON.stringify({
      savedAt: Date.now(),
      records: data.records || [],
      summary: data.summary || {}
    }));
  } catch {}
}
async function loadDashboard({background=false}={}) {
  const cached = readDashboardCache();
  if (!background && cached) {
    renderDashboard(cached.records);
    setMetrics(cached.summary);
    $('dashboard-table').insertAdjacentHTML('afterbegin','<div class="cache-note">Showing recently loaded records while the latest data is being refreshed…</div>');
  } else if (!background) {
    $('dashboard-table').innerHTML='<div class="loading-state"><span class="loading-spinner"></span><span>Connecting to inspection records…</span></div>';
  }
  const params={action:'dashboard',search:$('dash-search').value,barangay:$('dash-barangay').value,assignedInspector:$('dash-inspector').value,dateFrom:$('dash-date').value};
  try { const data=await apiGet(params); renderDashboard(data.records||[]); setMetrics(data.summary||{}); updateFilterOptions(data.records||[]); writeDashboardCache(data); setConnection(true,`Connected · ${data.records?.length ?? 0} records`); }
  catch(e) { $('dashboard-table').innerHTML=`<div class="error-state">${esc(e.message)}</div>`; showToast(e.message,true); }
}
async function loadInspectorView() {
  $('inspector-table').innerHTML='<div class="loading-state">Loading inspector assignments…</div>';
  const params={action:'inspector',inspectorName:$('inspector-select').value,search:$('inspector-search').value,barangay:$('inspector-barangay').value};
  try { const data=await apiGet(params); renderInspector(data.records||[]); }
  catch(e) { $('inspector-table').innerHTML=`<div class="error-state">${esc(e.message)}</div>`; showToast(e.message,true); }
}
async function loadHeadView() {
  $('head-table').innerHTML='<div class="loading-state">Loading assignment records…</div>';
  const params={action:'head',search:$('head-search').value,barangay:$('head-barangay').value,assignedInspector:$('head-inspector').value,dateFrom:$('head-date').value};
  try { const data=await apiGet(params); renderHead(data.records||[]); updateFilterOptions(data.records||[]); }
  catch(e) { $('head-table').innerHTML=`<div class="error-state">${esc(e.message)}</div>`; showToast(e.message,true); }
}
async function loadInspectorNames() {
  try { const data=await apiGet({action:'inspectors'}); state.inspectors=data.inspectors||[]; updateFilterOptions(state.dashboard.concat(state.head)); }
  catch(e) { console.warn('Inspector list unavailable',e); }
}
function openEditor(id) {
  const record=state.head.find(r=>String(r.recordId)===String(id));
  if (!record) return;
  state.selectedRecord=record;
  $('editor-record-id').value=record.recordId||'';
  setText('editor-business', record.businessName||'Unnamed business');
  setText('editor-address', [record.address,record.barangay].filter(Boolean).join(' · ')||'No address provided');
  $('editor-inspector').value=record.assignedInspector||'';
  $('editor-date').value=record.scheduledDate||'';
  $('assignment-save').disabled=!record.recordId;
  const assignmentMessage=$('assignment-message'); if(assignmentMessage){ assignmentMessage.textContent=''; assignmentMessage.className='form-message'; }
  $('assignment-editor').scrollIntoView({behavior:'smooth',block:'nearest'});
}
async function saveAssignment(event) {
  event.preventDefault();
  const recordId=$('editor-record-id').value;
  const assignedInspector=$('editor-inspector').value.trim();
  const scheduledDate=$('editor-date').value;
  const msg=$('assignment-message');
  if (!recordId) return;
  if (!assignedInspector || !scheduledDate) { msg.textContent='Please provide both an inspector and a scheduled date.'; msg.className='form-message error'; return; }
  const btn=$('assignment-save'); btn.disabled=true; btn.textContent='Saving…'; msg.textContent='';
  try {
    const result=await apiPost({action:'saveAssignment',recordId,assignedInspector,scheduledDate});
    msg.textContent=result.message||'Assignment saved.'; msg.className='form-message success'; showToast('Assignment saved successfully.');
    await Promise.all([loadHeadView(),loadDashboard(),loadInspectorView()]);
    const updated=state.head.find(r=>String(r.recordId)===String(recordId)); if(updated) openEditor(recordId);
  } catch(e) { msg.textContent=e.message; msg.className='form-message error'; showToast(e.message,true); }
  finally { btn.disabled=false; btn.textContent='Save assignment'; }
}
async function saveActualDate(id) {
  const input=document.querySelector(`[data-date-id="${CSS.escape(String(id))}"]`);
  if (!input || !id) return;
  const date=input.value;
  const btn=document.querySelector(`[data-save-actual="${CSS.escape(String(id))}"]`);
  if (btn) {btn.disabled=true;btn.textContent='…';}
  try {
    const result=await apiPost({action:'saveActualInspectionDate',recordId:id,actualInspectionDate:date});
    showToast(result.message||'Actual inspection date saved.');
    await Promise.all([loadInspectorView(),loadDashboard(),loadHeadView()]);
  } catch(e) { showToast(e.message,true); }
  finally { if(btn){btn.disabled=false;btn.textContent='Save';} }
}
function switchView(name) {
  document.querySelectorAll('.page-view').forEach(v=>v.classList.toggle('active',v.id===`view-${name}`));
  document.querySelectorAll('.nav-item').forEach(v=>v.classList.toggle('active',v.dataset.view===name));
  setText('crumb-current', ({dashboard:'DAILY DASHBOARD',inspectors:'INSPECTOR VIEW',head:'HEAD INSPECTOR'})[name]||'DAILY DASHBOARD');
  if(name==='dashboard') loadDashboard({background:false});
  if(name==='inspectors') loadInspectorView();
  if(name==='head') loadHeadView();
}
function debounce(fn,delay=300){let t;return(...args)=>{clearTimeout(t);t=setTimeout(()=>fn(...args),delay);};}

// Navigation and refresh
document.querySelectorAll('.nav-item').forEach(btn=>btn.addEventListener('click',()=>switchView(btn.dataset.view)));
$('refresh-all').addEventListener('click',()=>{loadHealth();const active=document.querySelector('.page-view.active')?.id;if(active==='view-inspectors')loadInspectorView();else if(active==='view-head')loadHeadView();else loadDashboard({background:false});});
$('head-refresh').addEventListener('click',()=>loadHeadView());
// Dashboard filters
$('dash-search').addEventListener('input',debounce(loadDashboard));
['dash-barangay','dash-inspector','dash-date'].forEach(id=>$(id).addEventListener('change',loadDashboard));
$('dash-clear').addEventListener('click',()=>{$('dash-search').value='';$('dash-barangay').value='';$('dash-inspector').value='';$('dash-date').value='';loadDashboard();});
// Inspector filters
$('inspector-select').addEventListener('change',loadInspectorView);
$('inspector-search').addEventListener('input',debounce(loadInspectorView));
$('inspector-barangay').addEventListener('change',loadInspectorView);
$('inspector-clear').addEventListener('click',()=>{$('inspector-select').value='';$('inspector-search').value='';$('inspector-barangay').value='';loadInspectorView();});
// Head filters
$('head-search').addEventListener('input',debounce(loadHeadView));
['head-barangay','head-inspector','head-date'].forEach(id=>$(id).addEventListener('change',loadHeadView));
$('head-clear').addEventListener('click',()=>{$('head-search').value='';$('head-barangay').value='';$('head-inspector').value='';$('head-date').value='';loadHeadView();});
$('assignment-form').addEventListener('submit',saveAssignment);
document.addEventListener('click',event=>{
  const edit=event.target.closest('[data-edit-record]'); if(edit){openEditor(edit.dataset.editRecord);return;}
  const save=event.target.closest('[data-save-actual]'); if(save){saveActualDate(save.dataset.saveActual);}
});

(async function init(){
  const cached = readDashboardCache();
  if (cached && (Date.now() - cached.savedAt) < DASHBOARD_CACHE_TTL) {
    renderDashboard(cached.records);
    setMetrics(cached.summary);
    setConnection(true,'Showing cached records · refreshing');
  }
  await Promise.allSettled([loadHealth(), loadDashboard({background:!!cached}), loadInspectorNames()]);
})();