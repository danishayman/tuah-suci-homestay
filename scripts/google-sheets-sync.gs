// Add the Google Sheets advanced service in Apps Script before running this file.
function installBookingSync() {
  const properties = PropertiesService.getScriptProperties();
  properties.setProperty('BOOKING_SPREADSHEET_ID', SpreadsheetApp.getActiveSpreadsheet().getId());
  syncBookingReport();

  if (!ScriptApp.getProjectTriggers().some(trigger => trigger.getHandlerFunction() === 'syncBookingReport')) {
    ScriptApp.newTrigger('syncBookingReport').timeBased().everyMinutes(5).create();
  }
}

function syncBookingReport() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const properties = PropertiesService.getScriptProperties();
    const url = properties.getProperty('BOOKING_REPORT_URL');
    const secret = properties.getProperty('BOOKING_REPORT_SECRET');
    const spreadsheetId = properties.getProperty('BOOKING_SPREADSHEET_ID');
    if (!url || !url.startsWith('https://') || !secret || !spreadsheetId) {
      throw new Error('Set the HTTPS report URL and report secret in Script properties, then run installBookingSync.');
    }

    const response = UrlFetchApp.fetch(url, {
      headers: { Authorization: 'Bearer ' + secret },
      followRedirects: false,
      muteHttpExceptions: true,
    });
    if (response.getResponseCode() !== 200) {
      throw new Error('Booking report returned HTTP ' + response.getResponseCode());
    }
    const report = JSON.parse(response.getContentText());
    updateBookingTabs(spreadsheetId, report);
  } finally {
    lock.releaseLock();
  }
}

function updateBookingTabs(spreadsheetId, report) {
  const tabs = [
    { title: 'Summary', rows: report.summary, widths: [315, 315], money: [7, 11, 1, 2] },
    { title: 'Bookings', rows: report.bookings, widths: [200, 105, 105, 88, 80, 135, 130, 130, 175, 175, 190, 180, 270], money: [1, null, 7, 11] },
    { title: 'Payments', rows: report.payments, widths: [162, 172, 105, 116, 130, 130, 135, 270], money: [1, null, 3, 4] },
  ];
  const { sheets } = Sheets.Spreadsheets.get(spreadsheetId, {
    fields: 'sheets(properties(sheetId,title,gridProperties))',
  });
  const existing = new Map(sheets.map(sheet => [sheet.properties.title, sheet.properties]));
  const takenIds = new Set(sheets.map(sheet => sheet.properties.sheetId));
  const requests = [];
  let nextId = 1;

  for (const tab of tabs) {
    const columns = tab.widths.length;
    if (!Array.isArray(tab.rows) || !tab.rows.length || tab.rows.some(row => !Array.isArray(row) || row.length !== columns)) {
      throw new Error('Unexpected report columns for ' + tab.title);
    }
    const current = existing.get(tab.title);
    while (takenIds.has(nextId)) nextId += 1;
    const sheetId = current ? current.sheetId : nextId++;
    const rowCount = Math.max(tab.rows.length, current ? current.gridProperties.rowCount : 100);
    const columnCount = Math.max(columns, current ? current.gridProperties.columnCount : columns);

    if (!current) {
      requests.push({ addSheet: { properties: {
        sheetId, title: tab.title, gridProperties: { rowCount, columnCount, frozenRowCount: 1 },
      } } });
      tab.widths.forEach((pixelSize, index) => requests.push({ updateDimensionProperties: {
        range: { sheetId, dimension: 'COLUMNS', startIndex: index, endIndex: index + 1 },
        properties: { pixelSize }, fields: 'pixelSize',
      } }));
      requests.push({ repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: columns },
        cell: { userEnteredFormat: {
          backgroundColor: { red: 0.10, green: 0.27, blue: 0.22 },
          textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } },
        } },
        fields: 'userEnteredFormat',
      } });
    } else if (rowCount !== current.gridProperties.rowCount || columnCount !== current.gridProperties.columnCount) {
      requests.push({ updateSheetProperties: {
        properties: { sheetId, gridProperties: { rowCount, columnCount } },
        fields: 'gridProperties.rowCount,gridProperties.columnCount',
      } });
    }

    // Fill the managed range and clear stale rows in the same atomic batch.
    // Explicit string values keep guest-supplied text from becoming a formula.
    requests.push({ updateCells: {
      range: { sheetId, startRowIndex: 0, endRowIndex: rowCount, startColumnIndex: 0, endColumnIndex: columns },
      rows: tab.rows.map(row => ({ values: row.map(value => ({
        userEnteredValue: typeof value === 'number' ? { numberValue: value } : { stringValue: value },
      })) })),
      fields: 'userEnteredValue',
    } });
    const [startRowIndex, endRowIndex, startColumnIndex, endColumnIndex] = tab.money;
    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex, endRowIndex: endRowIndex ?? rowCount, startColumnIndex, endColumnIndex },
      cell: { userEnteredFormat: { numberFormat: { type: 'CURRENCY', pattern: '"RM "#,##0.00' } } },
      fields: 'userEnteredFormat.numberFormat',
    } });
  }

  Sheets.Spreadsheets.batchUpdate({ requests }, spreadsheetId);
}
