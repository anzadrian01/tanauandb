/**
 * TANAUAN CITY - FIELD INSPECTION backend (Google Apps Script)
 * Bind to the "Field Inspection DB" workbook: Extensions > Apps Script.
 * Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.
 *
 * Columns (row 1 headers): A Timestamp, B Business Name, C Owner, D Inspector,
 * E Nature / Type, F Address, G Latitude, H Longitude, I Map Link, J Remarks,
 * K Status, L Source, M Photo Link, N Confirmation Email
 *
 * Client contract (field-inspection/inspection.html and index.html):
 *   POST text/plain JSON { action: "uploadPhoto", base64, filename, mimeType } -> { ok, url, secure_url }
 *   POST text/plain JSON { businessName, owner, inspector, natureType, address, latitude,
 *        longitude, mapLink, remarks, email, status, source, photoLink, timestamp } -> { ok }
 *   GET ?action=csv   -> sheet as CSV text;  ?action=rows -> { ok, rows };  ?action=health
 */
const CONFIG = Object.freeze({
  SHEET_NAME: 'Sheet1',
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
    if (action === 'csv') return ContentService.createTextOutput(toCsv_(readRows_())).setMimeType(ContentService.MimeType.CSV);
    if (action === 'rows') return json_({ ok: true, rows: readRows_() });
    return json_({ ok: true, service: 'Tanauan Field Inspection API', sheet: CONFIG.SHEET_NAME, checkedAt: new Date().toISOString() });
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
    const sheet = getSheet_();
    const row = [
      p.timestamp ? new Date(p.timestamp) : new Date(), name, clean_(p.owner), clean_(p.inspector),
      clean_(p.natureType) || 'Field Inspection', clean_(p.address), clean_(p.latitude), clean_(p.longitude),
      clean_(p.mapLink), clean_(p.remarks), clean_(p.status) || 'Pending', clean_(p.source) || 'Mobile App Entry',
      clean_(p.photoLink || (p.photoUrls || []).join(' | ')), clean_(p.email)
    ];
    sheet.appendRow(row);
    SpreadsheetApp.flush();
    const email = clean_(p.email);
    let emailed = false;
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) emailed = sendReceipt_(email, row);
    return { ok: true, row: sheet.getLastRow(), emailed: emailed };
  } finally { lock.releaseLock(); }
}

function sendReceipt_(to, row) {
  try {
    const body = 'Field inspection recorded\n\nBusiness: ' + row[1] + '\nOwner: ' + row[2] + '\nInspector: ' + row[3] +
      '\nAddress: ' + row[5] + '\nRemarks: ' + row[9] + '\nMap: ' + row[8] + '\nPhotos: ' + row[12] + '\n\n' + CONFIG.OFFICE_NAME;
    const opts = CONFIG.OFFICE_COPY_EMAIL ? { cc: CONFIG.OFFICE_COPY_EMAIL, name: CONFIG.OFFICE_NAME } : { name: CONFIG.OFFICE_NAME };
    MailApp.sendEmail(to, 'Inspection receipt - ' + row[1], body, opts);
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

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) throw new Error('Tab "' + CONFIG.SHEET_NAME + '" not found.');
  return sheet;
}
function readRows_() { return getSheet_().getDataRange().getDisplayValues(); }
function toCsv_(rows) {
  return rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
}
function clean_(v) { return v === null || v === undefined ? '' : String(v).trim(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Run once from the editor to grant Drive, Sheets and Mail permissions. */
function authorize() { DriveApp.getFolderById(CONFIG.PHOTO_FOLDER_ID); getSheet_(); MailApp.getRemainingDailyQuota(); }
