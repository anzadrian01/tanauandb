/**
 * DAILY BUSINESS INSPECTION DASHBOARD — Google Apps Script backend
 *
 * Spreadsheet: the Tanauan workbook this script is bound to (Extensions > Apps Script)
 * Tab: Data
 *
 * READ-ONLY SOURCE COLUMNS:
 * A:V (including R as the eligibility date and T as the record/duplicate ID)
 * Z is also read-only (Map Link).
 *
 * THE ONLY COLUMNS THIS SCRIPT WRITES:
 * X  Assigned Inspector  — Head Inspector only
 * Y  Date / Scheduled Date — Head Inspector only
 * AA Date Inspected       — any Inspector may update through the Inspector View
 *
 * DEVELOPMENT MODE: no PINs or access controls are enabled yet.
 * No row is inserted, deleted, sorted, or moved by this script.
 * Records are matched by column T (ID), never by Business Name.
 */

const APP_CONFIG = Object.freeze({
  SPREADSHEET_ID: '', // leave blank when the script is bound to the workbook; otherwise paste the Tanauan workbook ID here
  SHEET_NAME: 'Data',
  HEADER_ROW: 1,
  FIRST_DATA_ROW: 2,
  REQUIRED_LAST_COLUMN: 27, // AA
  COLUMNS: Object.freeze({
    TIMESTAMP: 1,             // A
    TRANSACTION_TYPE: 2,      // B
    TRANSACTION_DETAILS: 3,   // C
    APPLICATION_DATE: 4,     // D
    ACCOUNT_NUMBER: 5,        // E
    BUSINESS_NAME: 6,         // F
    OWNER_NAME: 7,            // G
    ADDRESS: 8,               // H
    BARANGAY: 9,              // I
    CONTACT: 10,              // J
    EMAIL: 11,                // K
    BUSINESS_LINES: 12,       // L
    AREA: 13,                 // M
    CAPITALIZATION: 14,      // N
    REMARKS: 15,              // O
    FOR_COMPLIANCE: 16,       // P
    SUBSEQUENT_ACTION: 17,    // Q
    ELIGIBILITY_DATE: 18,     // R — source eligibility date
    ACTION_DETAILS: 19,       // S
    RECORD_ID: 20,            // T — duplicate/record key only
    ASSESSED_BY: 21,          // U
    GOOGLE_MAPS_URL: 22,      // V
    ASSIGNED_INSPECTOR: 24,   // X — writable by Head Inspector
    SCHEDULED_DATE: 25,       // Y — writable by Head Inspector
    MAP_LINK: 26,             // Z — read only
    ACTUAL_INSPECTION_DATE: 27 // AA — writable by assigned Inspector
  }),
  DATE_FORMAT: 'yyyy-MM-dd'
});

/**
 * GET endpoint.
 * Examples:
 *   .../exec?action=health
 *   .../exec?action=dashboard
 *   .../exec?action=head
 *   .../exec?action=inspectors
 *   .../exec?action=inspector&inspectorName=Jane%20Doe
 *   .../exec?action=record&recordId=12345
 *   .../exec?action=inspectors
 *
 * JSONP is supported with &callback=someFunction for browser-based read requests.
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = String(params.action || 'health').toLowerCase();
    let result;

    switch (action) {
      case 'health':
        result = healthCheck();
        break;
      case 'dashboard':
        result = getDashboardData(params);
        break;
      case 'inspectors':
        result = getInspectorOptions();
        break;
      case 'inspector':
        // Inspector selector is intentionally public: all inspectors can view
        // every inspector's assignments, or filter to one inspector.
        result = getInspectorData(params.inspectorName || '', params);
        break;
      case 'record':
        result = getRecordById(params.recordId);
        break;
      case 'head':
      case 'headinspector':
        result = getHeadInspectorData(params);
        break;
      default:
        result = { ok: false, error: 'Unknown action: ' + action };
    }

    return output_(result, params.callback || '');
  } catch (error) {
    return output_({ ok: false, error: safeErrorMessage_(error) }, '');
  }
}

/**
 * POST endpoint for browser/API clients.
 * Development mode: no PIN/security checks are applied.
 * Payload examples:
 * {"action":"saveAssignment","recordId":"...","assignedInspector":"...","scheduledDate":"2026-11-20"}
 * {"action":"saveActualInspectionDate","recordId":"...","actualInspectionDate":"2026-11-20"}
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return output_({ ok: false, error: 'Request body is empty. Send a JSON payload.' }, '');
    }

    const payload = JSON.parse(e.postData.contents);
    const action = String(payload.action || '').toLowerCase();
    let result;

    if (action === 'getheaddata' || action === 'headdata') {
      result = getHeadInspectorData({
        search: payload.search,
        barangay: payload.barangay,
        assignedInspector: payload.assignedInspector,
        dateFrom: payload.dateFrom,
        dateTo: payload.dateTo
      });
    } else if (action === 'saveassignment' || action === 'updateassignment') {
      result = saveAssignment(payload);
    } else if (action === 'saveactualinspectiondate' || action === 'saveinspectiondate') {
      result = saveActualInspectionDate(payload);
    } else {
      result = { ok: false, error: 'Unsupported POST action.' };
    }

    return output_(result, '');
  } catch (error) {
    return output_({ ok: false, error: safeErrorMessage_(error) }, '');
  }
}

/** Quick health check. Safe to call from the script editor or the web app. */
function healthCheck() {
  const ss = openSpreadsheet_();
  const sheet = ss.getSheetByName(APP_CONFIG.SHEET_NAME);
  if (!sheet) {
    throw new Error('The tab "' + APP_CONFIG.SHEET_NAME + '" was not found.');
  }
  validateSheetLayout_(sheet);

  return {
    ok: true,
    service: 'Daily Business Inspection Dashboard API',
    spreadsheetId: APP_CONFIG.SPREADSHEET_ID,
    sheetName: APP_CONFIG.SHEET_NAME,
    lastRow: sheet.getLastRow(),
    timeZone: ss.getSpreadsheetTimeZone(),
    checkedAt: new Date().toISOString(),
    writableColumns: ['X (Assigned Inspector)', 'Y (Date)', 'AA (Date Inspected)']
  };
}

/** Public dashboard data. The eligibility rule always uses column R. */
function getDashboardData(filters) {
  const response = buildDashboardResponse_(filters || {});
  // Public dashboard response includes the business Owner (column G) as requested,
  // but excludes phone, email, account number, and other contact details.
  response.records = response.records.map(function (record) {
    return {
      recordId: record.recordId,
      businessName: record.businessName,
      ownerName: record.ownerName,
      address: record.address,
      barangay: record.barangay,
      businessLines: record.businessLines,
      sourceInspectionDate: record.sourceInspectionDate,
      assignedInspector: record.assignedInspector,
      scheduledDate: record.scheduledDate,
      mapLink: record.mapLink,
      actualInspectionDate: record.actualInspectionDate,
      status: record.status,
      editable: record.editable
    };
  });
  return response;
}

/**
 * Head Inspector view: full operational record details.
 * Development mode: open access; security will be added after the workflow is finalized.
 */
function getHeadInspectorData(filters) {
  filters = filters || {};
  return buildDashboardResponse_(filters);
}

/**
 * Inspector view — no individual inspector PINs.
 * All inspectors can see the full inspector list and all eligible assignments. No PIN required.
 * Passing inspectorName filters the view to that inspector; leaving it blank
 * shows assignments for everyone.
 */
function getInspectorData(inspectorName, filters) {
  filters = filters || {};
  const requestedName = cleanString_(inspectorName || filters.inspectorName);
  const query = Object.assign({}, filters);
  delete query.pin;
  if (requestedName) query.assignedInspector = requestedName;
  else delete query.assignedInspector;

  const response = buildDashboardResponse_(query);
  response.inspectorName = requestedName || 'All Inspectors';
  response.canUpdateActualInspectionDate = true;
  return response;
}

/** List of distinct assigned inspector names from eligible records. */
function getInspectorOptions() {
  const records = getEligibleRecords_();
  const names = {};
  records.forEach(function (record) {
    if (record.assignedInspector) names[record.assignedInspector] = true;
  });

  return {
    ok: true,
    inspectors: Object.keys(names).sort(function (a, b) {
      return a.localeCompare(b);
    })
  };
}

/** Retrieve one record by T (ID). Inspector record reads are not PIN protected. */
function getRecordById(recordId) {
  const id = cleanString_(recordId);
  if (!id) return { ok: false, error: 'Record ID is required.' };

  const records = getAllUniqueRecords_();
  const match = records.filter(function (record) { return record.recordId === id; })[0];
  if (!match) return { ok: false, error: 'No record was found for ID: ' + id };

  return { ok: true, record: match };
}

/**
 * Head Inspector save.
 * Development mode: open access; writes ONLY X and Y. T (ID) finds the row(s).
 * payload: { recordId, assignedInspector, scheduledDate }
 */
function saveAssignment(payload) {
  payload = payload || {};

  const recordId = cleanString_(payload.recordId);
  if (!recordId) throw new Error('Record ID is required. The record cannot be saved by business name.');

  const assignedInspector = cleanString_(payload.assignedInspector);
  const scheduledDate = parseInputDate_(payload.scheduledDate, 'Scheduled Date', true);

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = getDataSheet_();
    const rows = findRowsByRecordId_(sheet, recordId);
    if (!rows.length) throw new Error('No row found for Record ID: ' + recordId);

    // Duplicate IDs are treated as one business record. Keep their writable values consistent.
    rows.forEach(function (rowNumber) {
      sheet.getRange(rowNumber, APP_CONFIG.COLUMNS.ASSIGNED_INSPECTOR).setValue(assignedInspector);
      const dateCell = sheet.getRange(rowNumber, APP_CONFIG.COLUMNS.SCHEDULED_DATE);
      dateCell.setValue(scheduledDate || '');
      if (scheduledDate) dateCell.setNumberFormat(APP_CONFIG.DATE_FORMAT);
    });
    SpreadsheetApp.flush();

    return {
      ok: true,
      message: 'Assignment saved successfully.',
      recordId: recordId,
      assignedInspector: assignedInspector,
      scheduledDate: scheduledDate ? formatDateOnly_(scheduledDate) : '',
      rowsUpdated: rows.length,
      updatedColumns: ['X', 'Y']
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Inspector completion save.
 * Development mode has no PIN checks. All inspectors can update the
 * actual inspection date for a record they can see in the Inspector View.
 * Writes ONLY AA; X (Assigned Inspector) and Y (Scheduled Date) are untouched.
 * payload: { recordId, actualInspectionDate }
 * Send an empty actualInspectionDate only when intentionally clearing a mistaken date.
 */
function saveActualInspectionDate(payload) {
  payload = payload || {};
  const recordId = cleanString_(payload.recordId);
  if (!recordId) throw new Error('Record ID is required.');
  const actualDate = parseInputDate_(payload.actualInspectionDate, 'Actual Inspection Date', true);

  if (actualDate) {
    const today = todayIso_();
    if (formatDateOnly_(actualDate) > today) {
      throw new Error('Actual Inspection Date cannot be in the future.');
    }
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = getDataSheet_();
    const rows = findRowsByRecordId_(sheet, recordId);
    if (!rows.length) throw new Error('No row found for Record ID: ' + recordId);

    // Keep duplicate-ID rows consistent while touching AA only.
    rows.forEach(function (rowNumber) {
      const dateCell = sheet.getRange(rowNumber, APP_CONFIG.COLUMNS.ACTUAL_INSPECTION_DATE);
      dateCell.setValue(actualDate || '');
      if (actualDate) dateCell.setNumberFormat(APP_CONFIG.DATE_FORMAT);
    });
    SpreadsheetApp.flush();

    return {
      ok: true,
      message: actualDate ? 'Actual inspection date saved successfully.' : 'Actual inspection date cleared.',
      recordId: recordId,
      actualInspectionDate: actualDate ? formatDateOnly_(actualDate) : '',
      rowsUpdated: rows.length,
      updatedColumns: ['AA']
    };
  } finally {
    lock.releaseLock();
  }
}

/** Build records, apply filters, calculate status and return dashboard counters. */
function buildDashboardResponse_(filters) {
  const allEligible = getEligibleRecords_();
  const filtered = applyFilters_(allEligible, filters || {});
  sortRecords_(filtered);

  const inspectorSet = {};
  let pending = 0;
  let completed = 0;
  let invalidDates = 0;
  let upcoming = 0;
  const today = todayIso_();

  filtered.forEach(function (record) {
    if (record.assignedInspector) inspectorSet[record.assignedInspector] = true;
    if (record.status === 'Pending') pending++;
    else if (record.status === 'Inspected') completed++;
    else if (record.status === 'Needs date review') invalidDates++;

    if (record.status !== 'Inspected' && record.scheduledDate && record.scheduledDate >= today) {
      upcoming++;
    }
  });

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    eligibilityRule: 'Column R must contain a valid date yesterday, today, or later.',
    records: filtered,
    summary: {
      totalEligible: filtered.length,
      totalUpcoming: upcoming,
      pendingInspections: pending,
      completedInspections: completed,
      assignedInspectorCount: Object.keys(inspectorSet).length,
      recordsNeedingDateReview: invalidDates
    },
    inspectors: Object.keys(inspectorSet).sort(function (a, b) { return a.localeCompare(b); })
  };
}

/**
 * Read the Data tab and return one display record per Record ID.
 * Duplicate ID policy: choose the duplicate row with the most populated X/Y/AA values;
 * ties go to the earliest row. Rows without an ID remain visible but are read-only.
 */
function getAllUniqueRecords_() {
  const sheet = getDataSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < APP_CONFIG.FIRST_DATA_ROW) return [];

  const rowCount = lastRow - APP_CONFIG.HEADER_ROW;
  const values = sheet.getRange(APP_CONFIG.FIRST_DATA_ROW, 1, rowCount, APP_CONFIG.REQUIRED_LAST_COLUMN).getValues();
  const display = sheet.getRange(APP_CONFIG.FIRST_DATA_ROW, 1, rowCount, APP_CONFIG.REQUIRED_LAST_COLUMN).getDisplayValues();
  const timeZone = sheet.getParent().getSpreadsheetTimeZone();
  const chosen = {};
  const noIdRecords = [];

  for (let i = 0; i < rowCount; i++) {
    const rowNumber = APP_CONFIG.FIRST_DATA_ROW + i;
    const row = values[i];
    const shown = display[i];
    const recordId = cleanString_(shown[APP_CONFIG.COLUMNS.RECORD_ID - 1]);
    const record = makeRecord_(row, shown, rowNumber, timeZone);

    if (!recordId) {
      noIdRecords.push(record);
      continue;
    }

    if (!chosen[recordId]) {
      chosen[recordId] = { record: record, score: assignmentCompleteness_(record) };
    } else {
      chosen[recordId].record.duplicateCount++;
      const score = assignmentCompleteness_(record);
      if (score > chosen[recordId].score) {
        record.duplicateCount = chosen[recordId].record.duplicateCount;
        chosen[recordId] = { record: record, score: score };
      }
    }
  }

  const records = Object.keys(chosen).map(function (id) { return chosen[id].record; });
  return records.concat(noIdRecords);
}

function getEligibleRecords_() {
  const earliestEligibleDate = shiftIsoDate_(todayIso_(), -1);
  return getAllUniqueRecords_().filter(function (record) {
    // Mandatory source eligibility gate: column R only. Include yesterday, today, and future dates.
    return !!record.sourceInspectionDate && record.sourceInspectionDate >= earliestEligibleDate;
  });
}

function makeRecord_(row, shown, rowNumber, timeZone) {
  const col = APP_CONFIG.COLUMNS;
  const sourceDate = dateOnlyFromCell_(row[col.ELIGIBILITY_DATE - 1], shown[col.ELIGIBILITY_DATE - 1], timeZone);
  const scheduledDate = dateOnlyFromCell_(row[col.SCHEDULED_DATE - 1], shown[col.SCHEDULED_DATE - 1], timeZone);
  const actualRaw = row[col.ACTUAL_INSPECTION_DATE - 1];
  const actualDisplay = shown[col.ACTUAL_INSPECTION_DATE - 1];
  const actualDate = dateOnlyFromCell_(actualRaw, actualDisplay, timeZone);
  const actualHasValue = cleanString_(actualDisplay) !== '' || (actualRaw !== '' && actualRaw !== null);

  let status = 'Pending';
  if (actualHasValue && actualDate) status = 'Inspected';
  else if (actualHasValue) status = 'Needs date review';

  const mapFromZ = cleanString_(shown[col.MAP_LINK - 1]);
  const mapFromV = cleanString_(shown[col.GOOGLE_MAPS_URL - 1]);

  return {
    rowNumber: rowNumber,
    timestamp: cleanString_(shown[col.TIMESTAMP - 1]),
    transactionType: cleanString_(shown[col.TRANSACTION_TYPE - 1]),
    transactionDetails: cleanString_(shown[col.TRANSACTION_DETAILS - 1]),
    applicationDate: cleanString_(shown[col.APPLICATION_DATE - 1]),
    businessAccountNumber: cleanString_(shown[col.ACCOUNT_NUMBER - 1]),
    businessName: cleanString_(shown[col.BUSINESS_NAME - 1]),
    ownerName: cleanString_(shown[col.OWNER_NAME - 1]),
    address: cleanString_(shown[col.ADDRESS - 1]),
    barangay: cleanString_(shown[col.BARANGAY - 1]),
    contact: cleanString_(shown[col.CONTACT - 1]),
    email: cleanString_(shown[col.EMAIL - 1]),
    businessLines: cleanString_(shown[col.BUSINESS_LINES - 1]),
    area: cleanString_(shown[col.AREA - 1]),
    capitalization: cleanString_(shown[col.CAPITALIZATION - 1]),
    remarks: cleanString_(shown[col.REMARKS - 1]),
    forCompliance: cleanString_(shown[col.FOR_COMPLIANCE - 1]),
    subsequentAction: cleanString_(shown[col.SUBSEQUENT_ACTION - 1]),
    sourceInspectionDate: sourceDate,
    actionDetails: cleanString_(shown[col.ACTION_DETAILS - 1]),
    recordId: cleanString_(shown[col.RECORD_ID - 1]),
    assessedBy: cleanString_(shown[col.ASSESSED_BY - 1]),
    googleMapsUrl: mapFromV,
    assignedInspector: cleanString_(shown[col.ASSIGNED_INSPECTOR - 1]),
    scheduledDate: scheduledDate,
    mapLink: mapFromZ || mapFromV,
    actualInspectionDate: actualDate,
    status: status,
    editable: !!cleanString_(shown[col.RECORD_ID - 1]),
    duplicateCount: 1
  };
}

function assignmentCompleteness_(record) {
  let score = 0;
  if (record.assignedInspector) score++;
  if (record.scheduledDate) score++;
  if (record.actualInspectionDate) score++;
  return score;
}

function applyFilters_(records, filters) {
  const search = cleanString_(filters.search || filters.businessName).toLowerCase();
  const barangay = cleanString_(filters.barangay).toLowerCase();
  const inspector = cleanString_(filters.assignedInspector || filters.inspectorName).toLowerCase();
  const dateFrom = cleanString_(filters.dateFrom || filters.inspectionDateFrom);
  const dateTo = cleanString_(filters.dateTo || filters.inspectionDateTo);

  return records.filter(function (record) {
    if (search && record.businessName.toLowerCase().indexOf(search) === -1) return false;
    if (barangay && record.barangay.toLowerCase() !== barangay) return false;
    if (inspector && record.assignedInspector.toLowerCase() !== inspector) return false;

    // The date-range filter uses Y when set; otherwise it uses the original eligible date in R.
    const filterDate = record.scheduledDate || record.sourceInspectionDate;
    if (dateFrom && (!filterDate || filterDate < dateFrom)) return false;
    if (dateTo && (!filterDate || filterDate > dateTo)) return false;
    return true;
  });
}

function sortRecords_(records) {
  records.sort(function (a, b) {
    const aDate = a.scheduledDate || a.sourceInspectionDate || '9999-12-31';
    const bDate = b.scheduledDate || b.sourceInspectionDate || '9999-12-31';
    if (aDate !== bDate) return aDate.localeCompare(bDate);
    return a.businessName.localeCompare(b.businessName);
  });
}

function getDataSheet_() {
  const ss = openSpreadsheet_();
  const sheet = ss.getSheetByName(APP_CONFIG.SHEET_NAME);
  if (!sheet) throw new Error('The tab "' + APP_CONFIG.SHEET_NAME + '" was not found.');
  validateSheetLayout_(sheet);
  return sheet;
}

/** Fail safely if the expected headers are not in the configured columns. */
function validateSheetLayout_(sheet) {
  if (sheet.getMaxColumns() < APP_CONFIG.REQUIRED_LAST_COLUMN) {
    throw new Error('The Data tab must have at least 27 columns (through AA).');
  }

  const lastCol = APP_CONFIG.REQUIRED_LAST_COLUMN;
  const headers = sheet.getRange(APP_CONFIG.HEADER_ROW, 1, 1, lastCol).getDisplayValues()[0];
  const expected = [
    { col: APP_CONFIG.COLUMNS.BUSINESS_NAME, names: ['businessname'], label: 'F (Business Name)' },
    { col: APP_CONFIG.COLUMNS.ELIGIBILITY_DATE, names: ['scheduleddate'], label: 'R (Scheduled Date / eligibility date)' },
    { col: APP_CONFIG.COLUMNS.RECORD_ID, names: ['id', 'recordid'], label: 'T (ID)' },
    { col: APP_CONFIG.COLUMNS.ASSIGNED_INSPECTOR, names: ['assignedinspector'], label: 'X (Assigned Inspector)' },
    { col: APP_CONFIG.COLUMNS.SCHEDULED_DATE, names: ['date', 'scheduleddate'], label: 'Y (Date)' },
    { col: APP_CONFIG.COLUMNS.ACTUAL_INSPECTION_DATE, names: ['dateinspected', 'actualinspectiondate'], label: 'AA (Date Inspected)' }
  ];

  expected.forEach(function (item) {
    const actual = normalizeHeader_(headers[item.col - 1]);
    if (item.names.indexOf(actual) === -1) {
      throw new Error('Column ' + item.label + ' does not match the expected header. Found: "' + headers[item.col - 1] + '". No data was changed.');
    }
  });
}

function findRowsByRecordId_(sheet, recordId) {
  const lastRow = sheet.getLastRow();
  if (lastRow < APP_CONFIG.FIRST_DATA_ROW) return [];

  const count = lastRow - APP_CONFIG.HEADER_ROW;
  const ids = sheet.getRange(APP_CONFIG.FIRST_DATA_ROW, APP_CONFIG.COLUMNS.RECORD_ID, count, 1).getDisplayValues();
  const rows = [];
  for (let i = 0; i < ids.length; i++) {
    if (cleanString_(ids[i][0]) === recordId) rows.push(APP_CONFIG.FIRST_DATA_ROW + i);
  }
  return rows;
}

function parseInputDate_(value, label, allowBlank) {
  const text = cleanString_(value);
  if (!text) {
    if (allowBlank) return null;
    throw new Error(label + ' is required.');
  }

  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) throw new Error(label + ' must use YYYY-MM-DD format.');

  const timeZone = openSpreadsheet_().getSpreadsheetTimeZone();
  const date = Utilities.parseDate(text, timeZone, APP_CONFIG.DATE_FORMAT);
  if (Utilities.formatDate(date, timeZone, APP_CONFIG.DATE_FORMAT) !== text) {
    throw new Error(label + ' is not a valid calendar date.');
  }
  return date;
}

function dateOnlyFromCell_(rawValue, displayValue, timeZone) {
  if (rawValue instanceof Date && !isNaN(rawValue.getTime())) {
    return Utilities.formatDate(rawValue, timeZone, APP_CONFIG.DATE_FORMAT);
  }

  const text = cleanString_(displayValue || rawValue);
  if (!text) return '';

  let match = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (match) {
    return validDateString_(Number(match[1]), Number(match[2]), Number(match[3]));
  }

  // Handle text dates in either MM/DD/YYYY or DD/MM/YYYY form.
  // When ambiguous (both first and second values are <= 12), prefer DD/MM/YYYY.
  match = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) {
    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = Number(match[3]);
    const month = first > 12 ? second : (second > 12 ? first : second);
    const day = first > 12 ? first : (second > 12 ? second : first);
    return validDateString_(year, month, day);
  }

  // Fallback for text dates such as "Nov 19, 2026".
  const parsed = new Date(text);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, timeZone, APP_CONFIG.DATE_FORMAT);
  }
  return '';
}

function validDateString_(year, month, day) {
  const date = new Date(year, month - 1, day, 12, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
  return String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
}

function formatDateOnly_(date) {
  const ss = openSpreadsheet_();
  return Utilities.formatDate(date, ss.getSpreadsheetTimeZone(), APP_CONFIG.DATE_FORMAT);
}

function todayIso_() {
  const ss = openSpreadsheet_();
  return Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), APP_CONFIG.DATE_FORMAT);
}

/** Shift yyyy-MM-dd by whole calendar days without changing the spreadsheet-local date basis. */
function shiftIsoDate_(isoDate, dayOffset) {
  const parts = String(isoDate).split('-').map(Number);
  if (parts.length !== 3 || parts.some(function (part) { return !part; })) {
    throw new Error('Invalid ISO date supplied to date calculation: ' + isoDate);
  }
  const shifted = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + Number(dayOffset || 0), 12));
  return Utilities.formatString('%04d-%02d-%02d', shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

function normalizeHeader_(value) {
  return cleanString_(value).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function cleanString_(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

function output_(payload, callback) {
  const json = JSON.stringify(payload);
  if (callback) {
    if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(callback)) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Invalid JSONP callback name.' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(callback + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function safeErrorMessage_(error) {
  return error && error.message ? error.message : String(error || 'Unknown error');
}

/**
 * Optional one-time cleanup: removes leftover PIN properties from older versions.
 * No authentication is active during dashboard development.
 */
function disableSecurityForDevelopment() {
  const properties = PropertiesService.getScriptProperties();
  properties.deleteProperty('HEAD_INSPECTOR_PIN');
  properties.deleteProperty('INSPECTOR_PIN_MAP');
  return 'Development mode is open. Legacy PIN settings removed.';
}

/** Optional manual test from the script editor. */
function testBackend() {
  const result = healthCheck();
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


/** Uses the workbook this script is bound to, or SPREADSHEET_ID if one is set. */
function openSpreadsheet_() {
  if (APP_CONFIG.SPREADSHEET_ID) return SpreadsheetApp.openById(APP_CONFIG.SPREADSHEET_ID);
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) throw new Error('Open this script from the workbook (Extensions > Apps Script) or set SPREADSHEET_ID.');
  return active;
}
