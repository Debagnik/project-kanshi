const { google } = require('googleapis');
const { getAuthClient } = require('./googleAuth');
const { hashPassword } = require('./adminAuth');
const logger = require('./logger');

function getSheetsClient() {
  return google.sheets({ version: 'v4', auth: getAuthClient() });
}

function getSpreadsheetId() {
  const id = process.env.SPREADSHEET_ID;
  if (!id) throw new Error('Missing SPREADSHEET_ID in environment variables');
  return id;
}

async function getSheetIdByName(sheets, spreadsheetId, title) {
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const sheet = (meta.data.sheets || []).find((s) => s.properties.title === title);
  return sheet ? sheet.properties.sheetId : null;
}

async function deleteRowByIndex(sheets, spreadsheetId, sheetTitle, rowIndexZeroBased) {
  const sheetId = await getSheetIdByName(sheets, spreadsheetId, sheetTitle);
  if (sheetId === null) throw new Error(`Sheet "${sheetTitle}" not found`);
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowIndexZeroBased,
              endIndex: rowIndexZeroBased + 1,
            },
          },
        },
      ],
    },
  });
}

function isSecretFlagKey(key) {
  return key === 'ADMIN_PASSWORD_HASH' || key.endsWith('_SECRET') || key.endsWith('_API_KEY');
}

function inferFlagType(value) {
  const v = String(value ?? '').trim().toLowerCase();
  if (v === 'true' || v === 'false') return 'boolean';
  if (v !== '' && !Number.isNaN(Number(v))) return 'number';
  return 'string';
}

function normalizeFlagType(type, fallbackVal = '') {
  const t = String(type || '').trim().toLowerCase();
  if (t === 'boolean' || t === 'number' || t === 'string') return t;
  return inferFlagType(fallbackVal);
}

function columnIndexToLetter(idx) {
  let n = idx + 1;
  let s = '';
  while (n > 0) {
    const mod = (n - 1) % 26;
    s = String.fromCharCode(65 + mod) + s;
    n = Math.floor((n - mod) / 26);
  }
  return s;
}

async function ensureFeatureFlagHeaders(sheets, spreadsheetId, rows) {
  const rawHeaders = (rows[0] || []).map((h) => String(h).trim());
  if (rawHeaders.length === 0) {
    const defaults = ['key', 'value', 'comment', 'DataType'];
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: 'FeatureFlags!A1:D1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [defaults] },
    });
    return defaults;
  }

  const hasDataType = rawHeaders.some((h) => h.toLowerCase() === 'datatype');
  if (!hasDataType) {
    const colLetter = columnIndexToLetter(rawHeaders.length);
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `FeatureFlags!${colLetter}1`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [['DataType']] },
    });
    return [...rawHeaders, 'DataType'];
  }

  return rawHeaders;
}

function rowToHeaderMap(headers, row) {
  const obj = {};
  headers.forEach((h, i) => {
    const norm = h.toLowerCase();
    obj[norm] = row[i] !== undefined ? String(row[i]) : '';
  });
  return obj;
}

function buildFeatureFlagRowValues(headers, { key, value, comment, dataType }) {
  return headers.map((h) => {
    const norm = h.toLowerCase();
    if (norm === 'key') return key;
    if (norm === 'value') return value;
    if (norm === 'comment' || norm === 'description') return comment;
    if (norm === 'datatype') return dataType;
    return '';
  });
}

/**
 * Fetches raw Services, FeatureFlags (with type), BCC, and Incidents for /admin.
 */
async function fetchAdminData() {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const res = await sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges: ['Services!A:L', 'FeatureFlags!A:Z', 'BCC!A:A', 'Incidents!A:G'],
  });

  const ranges = res.data.valueRanges || [];
  const svcRows = ranges[0]?.values || [];
  const flagRows = ranges[1]?.values || [];
  const bccRows = ranges[2]?.values || [];
  const incRows = ranges[3]?.values || [];

  const svcHeaders = (svcRows[0] || []).map((h) => String(h).trim());
  const services = svcRows.slice(1).filter((r) => r[0]).map((row) => {
    const obj = {};
    svcHeaders.forEach((h, i) => {
      obj[h] = row[i] !== undefined ? String(row[i]).trim() : '';
    });
    return {
      id: obj.id || '',
      checkUrl: obj.checkUrl || '',
      method: obj.method || 'GET',
      intervalMinutes: Number(obj.intervalMinutes) || 5,
      timeoutMs: Number(obj.timeoutMs) || 5000,
      expectedStatus: Number(obj.expectedStatus) || 200,
      expectedResponse: obj.expectedResponse || obj.expectedJson || '',
      displayName: obj.displayName || obj.id || '',
      publicUrl: obj.publicUrl || obj.checkUrl || '',
      recipients: obj.recipients || '',
      description: obj.description || '',
      isActive: obj.isActive === '' || obj.isActive === undefined ? true : obj.isActive.toLowerCase() === 'true',
    };
  });

  const flagHeaders = await ensureFeatureFlagHeaders(sheets, spreadsheetId, flagRows);

  const featureFlags = flagRows.slice(1).map((row) => rowToHeaderMap(flagHeaders, row)).filter((obj) => String(obj.key || '').trim()).map((obj) => {
    const key = String(obj.key || '').trim();
    const rawValue = obj.value !== undefined ? String(obj.value) : '';
    const value = isSecretFlagKey(key) && rawValue ? '********' : rawValue;
    const comment = obj.comment !== undefined ? String(obj.comment) : (obj.description !== undefined ? String(obj.description) : '');
    const explicitType = obj.datatype ? String(obj.datatype).trim().toLowerCase() : '';
    const type = ['boolean', 'number', 'string'].includes(explicitType)
      ? explicitType
      : inferFlagType(rawValue);
    return { key, value, comment, type };
  });

  const bccList = bccRows
    .slice(1)
    .map((r) => (r[0] ? String(r[0]).trim() : ''))
    .filter((e) => e.includes('@'));

  const incidents = incRows.slice(1).filter((r) => r[0]).map((row) => ({
    incidentId: row[0] || '',
    serviceId: row[1] || '',
    displayName: row[2] || '',
    downAt: row[3] || '',
    upAt: row[4] || '',
    durationMinutes: row[5] ? Number(row[5]) : null,
    reason: row[6] || '',
  }));

  return { services, featureFlags, bccList, incidents };
}

async function upsertService(svc, isEdit) {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: 'Services!A:Z' });
  const rows = res.data.values || [];
  const headers = (rows[0] || []).map((h) => String(h).trim());

  const fieldMap = {
    id: svc.id,
    checkUrl: svc.checkUrl,
    method: (svc.method || 'GET').toUpperCase(),
    intervalMinutes: Number(svc.intervalMinutes) || 5,
    timeoutMs: Number(svc.timeoutMs) || 5000,
    expectedStatus: Number(svc.expectedStatus) || 200,
    expectedResponse: svc.expectedResponse || '',
    expectedJson: svc.expectedResponse || '',
    displayName: svc.displayName || svc.id,
    publicUrl: svc.publicUrl || svc.checkUrl,
    recipients: svc.recipients || '',
    description: svc.description || '',
    isActive: svc.isActive === false ? 'false' : 'true',
  };

  const rowValues = headers.map((h) => (h in fieldMap ? fieldMap[h] : ''));
  const idx = rows.findIndex((r, i) => i > 0 && r[0] === svc.id);

  if (isEdit && idx !== -1) {
    const rowNum = idx + 1;
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `Services!A${rowNum}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [rowValues] },
    });
  } else {
    if (!isEdit && idx !== -1) throw new Error(`Service "${svc.id}" already exists`);
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'Services!A1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [rowValues] },
    });
  }
  logger.info('SheetsAdmin', `${isEdit ? 'Updated' : 'Added'} service "${svc.id}"`);
}

async function deleteService(id) {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: 'Services!A:A' });
  const rows = res.data.values || [];
  const idx = rows.findIndex((r, i) => i > 0 && r[0] === id);
  if (idx === -1) throw new Error(`Service "${id}" not found`);
  await deleteRowByIndex(sheets, spreadsheetId, 'Services', idx);
  logger.info('SheetsAdmin', `Deleted service "${id}"`);
}

async function addBccEmails(emails) {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: 'BCC!A:A' });
  const existing = new Set((res.data.values || []).slice(1).map((r) => String(r[0] || '').trim().toLowerCase()));

  const toAdd = [...new Set(emails.map((e) => e.trim()).filter((e) => e.includes('@')))]
    .filter((e) => !existing.has(e.toLowerCase()));

  if (toAdd.length === 0) return 0;

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: 'BCC!A:A',
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: toAdd.map((e) => [e]) },
  });
  logger.info('SheetsAdmin', `Added ${toAdd.length} BCC email(s)`);
  return toAdd.length;
}

async function deleteBccEmail(email) {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: 'BCC!A:A' });
  const rows = res.data.values || [];
  const idx = rows.findIndex((r, i) => i > 0 && String(r[0] || '').trim().toLowerCase() === email.toLowerCase());
  if (idx === -1) throw new Error(`BCC email "${email}" not found`);
  await deleteRowByIndex(sheets, spreadsheetId, 'BCC', idx);
  logger.info('SheetsAdmin', `Deleted BCC email "${email}"`);
}

async function upsertFeatureFlag(flag, isEdit) {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: 'FeatureFlags!A:Z' });
  const rows = res.data.values || [];
  const headers = await ensureFeatureFlagHeaders(sheets, spreadsheetId, rows);
  const keyColIdx = headers.findIndex((h) => h.toLowerCase() === 'key');
  const idx = rows.findIndex((r, i) => i > 0 && String(r[keyColIdx] || '').trim() === flag.key);

  const existingObj = idx !== -1 ? rowToHeaderMap(headers, rows[idx]) : {};
  const existingRawValue = existingObj.value !== undefined ? String(existingObj.value) : '';
  let valueToSave;
  if (flag.key === 'ADMIN_PASSWORD_HASH') {
    valueToSave = flag.value === '********' && isEdit ? existingRawValue : hashPassword(flag.value);
  } else if (isSecretFlagKey(flag.key) && isEdit && flag.value === '********') {
    valueToSave = existingRawValue;
  } else {
    valueToSave = String(flag.value ?? '');
  }

  // DataType is immutable once created; only set at creation time
  const dataTypeToSave =
    isEdit && idx !== -1
      ? normalizeFlagType(existingObj.datatype, existingRawValue)
      : normalizeFlagType(flag.type, valueToSave);
  const rowValues = buildFeatureFlagRowValues(headers, {
    key: flag.key,
    value: valueToSave,
    comment: flag.comment || '',
    dataType: dataTypeToSave,
  });

  if (isEdit && idx !== -1) {
    const rowNum = idx + 1;
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `FeatureFlags!A${rowNum}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [rowValues] },
    });
  } else {
    if (!isEdit && idx !== -1) throw new Error(`FeatureFlag "${flag.key}" already exists`);
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'FeatureFlags!A1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [rowValues] },
    });
  }
  logger.info('SheetsAdmin', `${isEdit ? 'Updated' : 'Added'} feature flag "${flag.key}"`);
}

async function deleteFeatureFlag(key) {
  if (key === 'ADMIN_PASSWORD_HASH') {
    throw new Error('Deleting ADMIN_PASSWORD_HASH is not allowed');
  }
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: 'FeatureFlags!A:Z' });
  const rows = res.data.values || [];
  const headers = (rows[0] || []).map((h) => String(h).trim().toLowerCase());
  const keyColIdx = headers.indexOf('key') !== -1 ? headers.indexOf('key') : 0;
  const idx = rows.findIndex((r, i) => i > 0 && String(r[keyColIdx] || '').trim() === key);
  if (idx === -1) throw new Error(`FeatureFlag "${key}" not found`);
  await deleteRowByIndex(sheets, spreadsheetId, 'FeatureFlags', idx);
  logger.info('SheetsAdmin', `Deleted feature flag "${key}"`);
}

async function batchUpsertFeatureFlags(flags) {
  if (!Array.isArray(flags) || flags.length === 0) return;
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: 'FeatureFlags!A:Z' });
  const rows = res.data.values || [];
  const headers = await ensureFeatureFlagHeaders(sheets, spreadsheetId, rows);
  const keyColIdx = headers.findIndex((h) => h.toLowerCase() === 'key');

  const updateData = [];
  const appendRows = [];

  for (const flag of flags) {
    const idx = rows.findIndex((r, i) => i > 0 && String(r[keyColIdx] || '').trim() === flag.key);
    const existingObj = idx !== -1 ? rowToHeaderMap(headers, rows[idx]) : {};
    const existingRawValue = existingObj.value !== undefined ? String(existingObj.value) : '';
    let valueToSave;
    if (flag.key === 'ADMIN_PASSWORD_HASH') {
      valueToSave = flag.value === '********' && idx !== -1 ? existingRawValue : hashPassword(flag.value);
    } else if (isSecretFlagKey(flag.key) && idx !== -1 && flag.value === '********') {
      valueToSave = existingRawValue;
    } else {
      valueToSave = String(flag.value ?? '');
    }

    const existingComment = existingObj.comment !== undefined ? String(existingObj.comment) : (existingObj.description !== undefined ? String(existingObj.description) : '');
    const dataTypeToSave =
      idx !== -1
        ? normalizeFlagType(existingObj.datatype, existingRawValue)
        : normalizeFlagType(flag.type, valueToSave);
    const rowValues = buildFeatureFlagRowValues(headers, {
      key: flag.key,
      value: valueToSave,
      comment: flag.comment !== undefined ? flag.comment : existingComment,
      dataType: dataTypeToSave,
    });

    if (idx !== -1) {
      const rowNum = idx + 1;
      updateData.push({
        range: `FeatureFlags!A${rowNum}`,
        values: [rowValues],
      });
    } else {
      appendRows.push(rowValues);
    }
  }

  if (updateData.length > 0) {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      requestBody: {
        valueInputOption: 'USER_ENTERED',
        data: updateData,
      },
    });
  }

  if (appendRows.length > 0) {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'FeatureFlags!A1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: appendRows },
    });
  }

  logger.info('SheetsAdmin', `Batch upserted ${flags.length} feature flag(s)`);
}

module.exports = {
  fetchAdminData,
  upsertService,
  deleteService,
  addBccEmails,
  deleteBccEmail,
  upsertFeatureFlag,
  batchUpsertFeatureFlags,
  deleteFeatureFlag,
};
