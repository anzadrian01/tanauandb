/**
 * TANAUAN CITY - GAS PRICE INSPECTION backend (Google Apps Script)
 * Bind to the "Gas Price" workbook (keep a tab named "Gas Price Template"): Extensions > Apps Script.
 * Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.
 *
 * Columns: A Timestamp, B Station / Business Name, C Brand / Owner, D Inspector, E Nature / Type,
 * F Address, G Latitude, H Longitude, I Map Link, J Remarks, K Status, L Source, M Photo Link,
 * N Diesel (Before), O Diesel, P Gasoline 91 (Before), Q Gasoline 91, R Gasoline 95 (Before),
 * S Gasoline 95, T Gasoline 97 (Before), U Gasoline 97, V Kerosene (Before), W Kerosene, X Confirmation Email
 *
 * Client contract (gas-price-inspection/inspection.html and index.html):
 *   POST text/plain JSON { action: "uploadPhoto", base64, filename, mimeType } -> { ok, url, secure_url }
 *   POST text/plain JSON { businessName, owner, inspector, natureType, address, latitude,
 *        longitude, mapLink, remarks, email, status, source, photoLink, timestamp } -> { ok }
 *   GET ?action=csv[&sheet=Gas Price December] -> tab as CSV text (default: current month);  ?action=rows -> { ok, rows };  ?action=health
 */
const CONFIG = Object.freeze({
  TAB_PREFIX: 'Gas Price ',        // monthly tab = prefix + month name, e.g. "Gas Price December"
  TEMPLATE_TAB: 'Gas Price Template', // copied automatically when a new month starts
  TIME_ZONE: 'Asia/Manila',
  // Paste your Tanauan photo folder ID here in the Apps Script editor (the part after /folders/).
  // Do not commit the real ID to a public repo.
  PHOTO_FOLDER_ID: 'REPLACE_WITH_TANAUAN_PHOTO_FOLDER_ID',
  OFFICE_NAME: 'Business Permits and Licensing Office, City Government of Tanauan',
  OFFICE_COPY_EMAIL: '', // optional: office address that gets a copy of each receipt
  MAX_PHOTO_BYTES: 8 * 1024 * 1024
});

function doGet(e) {
  try {
    const action = String((e && e.parameter && e.parameter.action) || 'health').toLowerCase();
    if (action === 'csv') return ContentService.createTextOutput(toCsv_(readRows_(e.parameter.sheet))).setMimeType(ContentService.MimeType.CSV);
    if (action === 'rows') return json_({ ok: true, rows: readRows_(e.parameter.sheet) });
    return json_({ ok: true, service: 'Tanauan Gas Price Inspection API', sheet: monthTab_(), checkedAt: new Date().toISOString() });
  } catch (err) { return json_({ ok: false, error: String(err && err.message || err) }); }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return json_({ ok: false, error: 'Empty request body.' });
    const p = JSON.parse(e.postData.contents);
    if (String(p.action || '').toLowerCase() === 'uploadphoto') return json_(uploadPhoto_(p));
    return json_(saveRecord_(p));
  } catch (err) { return json_({ ok: false, error: String(err && err.message || err) }); }
}

function saveRecord_(p) {
  const name = clean_(p.businessName);
  if (!name) throw new Error('Business Name is required.');
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const sheet = getSheet_(monthTab_());
    const row = [
      p.timestamp ? new Date(p.timestamp) : new Date(), name, clean_(p.owner), clean_(p.inspector),
      clean_(p.natureType) || 'Gas Station', clean_(p.address), clean_(p.latitude), clean_(p.longitude),
      clean_(p.mapLink), clean_(p.remarks), clean_(p.status) || 'Inspected', clean_(p.source) || 'Mobile App Entry',
      clean_(p.photoLink || (p.photoUrls || []).join(' | ')),
      price_(p.dieselBefore), price_(p.diesel), price_(p.gasoline91Before), price_(p.gasoline91),
      price_(p.gasoline95Before), price_(p.gasoline95), price_(p.gasoline97Before), price_(p.gasoline97),
      price_(p.keroseneBefore), price_(p.kerosene), clean_(p.email)
    ];
    sheet.appendRow(row);
    SpreadsheetApp.flush();
    const email = clean_(p.email);
    let emailed = false;
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) emailed = sendReceipt_(email, row);
    return { ok: true, row: sheet.getLastRow(), tab: sheet.getName(), emailed: emailed };
  } finally { lock.releaseLock(); }
}

function sendReceipt_(to, row) {
  try {
    const body = 'Gas price inspection recorded\n\nBusiness: ' + row[1] + '\nOwner: ' + row[2] + '\nInspector: ' + row[3] +
      '\nAddress: ' + row[5] + '\nRemarks: ' + row[9] + '\nMap: ' + row[8] + '\nPhotos: ' + row[12] + '\nDiesel: ' + row[14] + '  Gasoline 91: ' + row[16] + '  Gasoline 95: ' + row[18] + '  Gasoline 97: ' + row[20] + '  Kerosene: ' + row[22] + '\n\n' + CONFIG.OFFICE_NAME;
    const opts = CONFIG.OFFICE_COPY_EMAIL ? { cc: CONFIG.OFFICE_COPY_EMAIL, name: CONFIG.OFFICE_NAME } : { name: CONFIG.OFFICE_NAME };
    MailApp.sendEmail(to, 'Gas price inspection receipt - ' + row[1], body, opts);
    return true;
  } catch (err) { return false; }
}

function uploadPhoto_(p) {
  if (!p.base64) throw new Error('No photo data.');
  const bytes = Utilities.base64Decode(String(p.base64).replace(/^data:[^,]+,/, ''));
  if (bytes.length > CONFIG.MAX_PHOTO_BYTES) throw new Error('Photo is too large.');
  const mime = /^image\//.test(p.mimeType || '') ? p.mimeType : 'image/jpeg';
  const safeName = String(p.filename || ('inspection-' + Date.now() + '.jpg')).replace(/[^\w.\-]/g, '_');
  const folder = DriveApp.getFolderById(CONFIG.PHOTO_FOLDER_ID); // fixed folder; client folderId is ignored
  const file = folder.createFile(Utilities.newBlob(bytes, mime, safeName));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const url = 'https://drive.google.com/uc?export=view&id=' + file.getId();
  return { ok: true, url: url, secure_url: url, id: file.getId() };
}

function monthTab_(d) { return CONFIG.TAB_PREFIX + Utilities.formatDate(d || new Date(), CONFIG.TIME_ZONE, 'MMMM'); }

/** Returns the tab, creating it from the template the first time a month is used. */
function getSheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tabName = name || monthTab_();
  let sheet = ss.getSheetByName(tabName);
  if (sheet) return sheet;
  const tpl = ss.getSheetByName(CONFIG.TEMPLATE_TAB);
  if (!tpl) throw new Error('Tab "' + tabName + '" and the template tab "' + CONFIG.TEMPLATE_TAB + '" were not found.');
  sheet = tpl.copyTo(ss).setName(tabName);
  ss.setActiveSheet(sheet); ss.moveActiveSheet(ss.getNumSheets());
  return sheet;
}
function readRows_(name) { return getSheet_(name).getDataRange().getDisplayValues(); }
function toCsv_(rows) {
  return rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
}
function price_(v) { const n = parseFloat(String(v === null || v === undefined ? '' : v).replace(/[^\d.]/g, '')); return isNaN(n) ? '' : n; }
function clean_(v) { return v === null || v === undefined ? '' : String(v).trim(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Run once from the editor to grant Drive, Sheets and Mail permissions. */
function authorize() { DriveApp.getFolderById(CONFIG.PHOTO_FOLDER_ID); getSheet_(); MailApp.getRemainingDailyQuota(); }
