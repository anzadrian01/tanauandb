/**
 * TANAUAN CITY - INITIAL BUSINESS ASSESSMENT FORM (Google Apps Script web app)
 * Bind to the "Initial Business Assessment + Daily Inspection" workbook (tab "Data"):
 * open the workbook > Extensions > Apps Script > paste this file.
 * Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.
 * Paste the /exec URL over REPLACE_WITH_TANAUAN_ASSESSMENT_FORM_URL in initial-business-assessment/index.html.
 *
 * Writes columns A-V of "Data". Columns X (Assigned Inspector), Y (Date), Z (Map Link) and
 * AA (Date Inspected) belong to the daily dashboard script and are never written here.
 * Run setupHeaders() once to add the missing W-AA headers.
 */
const FORM_CONFIG = Object.freeze({
  SHEET_NAME: 'Data',
  TIME_ZONE: 'Asia/Manila',
  OFFICE_NAME: 'BPLO - City Government of Tanauan'
});

const HEADERS_A_V = ['Timestamp','Transaction Type','Transaction Details','Application Date','Business Account Number','Business Name','Owner Name','Address','Barangay','Contact','Email','Business Lines','Area','Capitalization','Remarks','For Compliance','Subsequent Action','Scheduled Date','Action Details','ID','Assessed By.','Google Maps URL'];
const HEADERS_W_AA = ['', 'Assigned Inspector', 'Date', 'Map Link', 'Date Inspected'];

function doGet() {
  return HtmlService.createHtmlOutput(formHtml_())
    .setTitle('Initial Business Assessment')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Called from the form with google.script.run. Returns { ok, id } or throws a readable error. */
function submitAssessment(f) {
  f = f || {};
  const c = function (k) { return String(f[k] == null ? '' : f[k]).trim(); };
  if (!c('businessName')) throw new Error('Business Name is required.');
  if (!c('ownerName')) throw new Error('Owner Name is required.');
  if (!c('transactionType')) throw new Error('Transaction Type is required.');
  const email = c('email');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Email address looks invalid.');

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FORM_CONFIG.SHEET_NAME);
    if (!sheet) throw new Error('Tab "' + FORM_CONFIG.SHEET_NAME + '" not found.');
    const now = new Date();
    const id = 'IBA-' + Utilities.formatDate(now, FORM_CONFIG.TIME_ZONE, 'yyyyMMdd') + '-' + Utilities.getUuid().slice(0, 6).toUpperCase();
    const row = [
      now, c('transactionType'), c('transactionDetails'), c('applicationDate'), c('accountNumber'),
      c('businessName'), c('ownerName'), c('address'), c('barangay'), c('contact'), email,
      c('businessLines'), c('area'), c('capitalization'), c('remarks'), c('forCompliance'),
      c('subsequentAction'), c('scheduledDate'), c('actionDetails'), id, c('assessedBy'), c('mapUrl')
    ];
    const target = sheet.getLastRow() + 1;
    sheet.getRange(target, 1, 1, row.length).setValues([row]); // only A-V
    return { ok: true, id: id, row: target };
  } finally { lock.releaseLock(); }
}

/** Run once from the editor: adds the missing headers in W-AA (does not touch A-V if already set). */
function setupHeaders() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FORM_CONFIG.SHEET_NAME);
  if (!sheet) throw new Error('Tab "' + FORM_CONFIG.SHEET_NAME + '" not found.');
  const a = sheet.getRange(1, 1, 1, HEADERS_A_V.length);
  if (!a.getValues()[0].some(String)) a.setValues([HEADERS_A_V]);
  sheet.getRange(1, 23, 1, HEADERS_W_AA.length).setValues([HEADERS_W_AA]); // W blank, X, Y, Z, AA
  sheet.setFrozenRows(1);
}

function formHtml_() {
  const opt = function (a) { return a.map(function (x) { return '<option>' + x + '</option>'; }).join(''); };
  return '<!doctype html><html><head><base target="_top"><meta charset="utf-8"><style>' +
    ':root{--ink:#102a44;--muted:#5b6b7e;--line:#cfd8e3;--bg:#f4f6fa;--card:#fff;--accent:#8f1725}' +
    '@media(prefers-color-scheme:dark){:root{--ink:#e8eef6;--muted:#9fb0c3;--line:#2c3d52;--bg:#0f1722;--card:#17212f;--accent:#d88a96}}' +
    'body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.4 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif}' +
    'form{max-width:760px;margin:0 auto;padding:16px}.brand{display:flex;align-items:center;gap:12px;margin:4px 0 18px;padding:12px 14px;background:var(--card);border:1px solid var(--line);border-left:5px solid var(--accent);border-radius:12px}.brand img{width:58px;height:58px;object-fit:contain;flex:0 0 auto}.brand h1{font-size:20px;margin:0 0 3px}.brand p.s{color:var(--muted);margin:0;font-size:13px}' +
    'fieldset{border:1px solid var(--line);background:var(--card);border-radius:12px;margin:0 0 14px;padding:12px 14px}' +
    'legend{font-weight:600;padding:0 6px}label{display:block;font-size:13px;color:var(--muted);margin:10px 0 4px}' +
    'input,select,textarea{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:inherit}' +
    '.g{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}@media(max-width:560px){.g{grid-template-columns:1fr}}' +
    'button{width:100%;padding:12px;border:0;border-radius:10px;background:var(--accent);color:#fff;font:600 16px system-ui;cursor:pointer}button[disabled]{opacity:.6}' +
    '#msg{margin:12px 0;padding:10px 12px;border-radius:8px;display:none}.ok{background:#e2f6e7;color:#14532d}.er{background:#fde4e4;color:#7f1d1d}' +
    '</style></head><body><form id="f" onsubmit="return go(event)">' +
    '<header class="brand"><img src="https://raw.githubusercontent.com/anzadrian01/tanauandb/main/logo.webp" alt="Tanauan City logo"><div><h1>Initial Business Assessment</h1><p class="s">City Government of Tanauan, Batangas · ' + FORM_CONFIG.OFFICE_NAME + '</p></div></header>' +
    '<fieldset><legend>Transaction</legend><div class="g">' +
    '<div><label>Transaction Type *</label><select name="transactionType" required><option value="">Select...</option>' + opt(['New','Renewal','Amendment','Retirement','Other']) + '</select></div>' +
    '<div><label>Application Date</label><input type="date" name="applicationDate"></div></div>' +
    '<label>Transaction Details</label><input name="transactionDetails"></fieldset>' +
    '<fieldset><legend>Business</legend><div class="g">' +
    '<div><label>Business Account Number</label><input name="accountNumber"></div>' +
    '<div><label>Business Name *</label><input name="businessName" required></div>' +
    '<div><label>Owner Name *</label><input name="ownerName" required></div>' +
    '<div><label>Barangay</label><input name="barangay"></div></div>' +
    '<label>Address</label><input name="address">' +
    '<div class="g"><div><label>Contact</label><input name="contact" inputmode="tel"></div>' +
    '<div><label>Email</label><input type="email" name="email"></div>' +
    '<div><label>Area (sqm)</label><input name="area" inputmode="decimal"></div>' +
    '<div><label>Capitalization</label><input name="capitalization" inputmode="decimal"></div></div>' +
    '<label>Business Lines</label><textarea name="businessLines" rows="2"></textarea>' +
    '<label>Google Maps URL</label><input type="url" name="mapUrl"></fieldset>' +
    '<fieldset><legend>Assessment</legend><div class="g">' +
    '<div><label>For Compliance</label><select name="forCompliance"><option value="">Select...</option>' + opt(['Yes','No']) + '</select></div>' +
    '<div><label>Subsequent Action</label><input name="subsequentAction"></div>' +
    '<div><label>Scheduled Date</label><input type="date" name="scheduledDate"></div>' +
    '<div><label>Assessed By</label><input name="assessedBy"></div></div>' +
    '<label>Action Details</label><textarea name="actionDetails" rows="2"></textarea>' +
    '<label>Remarks</label><textarea name="remarks" rows="2"></textarea></fieldset>' +
    '<div id="msg"></div><button id="b" type="submit">Submit assessment</button></form>' +
    '<script>function show(t,c){var m=document.getElementById("msg");m.className=c;m.textContent=t;m.style.display="block";}' +
    'function go(e){e.preventDefault();var b=document.getElementById("b"),f=document.getElementById("f"),d={};' +
    'new FormData(f).forEach(function(v,k){d[k]=v;});b.disabled=true;b.textContent="Saving...";' +
    'google.script.run.withSuccessHandler(function(r){show("Saved. Reference ID: "+r.id,"ok");f.reset();b.disabled=false;b.textContent="Submit assessment";window.scrollTo(0,0);})' +
    '.withFailureHandler(function(er){show(er.message||String(er),"er");b.disabled=false;b.textContent="Submit assessment";})' +
    '.submitAssessment(d);return false;}</script></body></html>';
}
