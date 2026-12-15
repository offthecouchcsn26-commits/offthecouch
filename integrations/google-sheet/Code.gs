/**
 * OFF THE COUCH: join form → Google Sheet.
 *
 * Paste this into the sheet's Apps Script editor (Extensions → Apps Script), set SECRET below,
 * then Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 * Put the web app URL in Vercel as GOOGLE_SHEET_WEBHOOK_URL and the same secret as GOOGLE_SHEET_SECRET.
 * Full steps: integrations/google-sheet/README.md
 *
 * The site's server sends two kinds of message:
 *   { action: "start", orderId, name, phone, age, size, amount }  → adds a row with status "Started"
 *   { action: "paid",  orderId, paymentId }                       → marks that row "Paid"
 */

const SECRET = 'CHANGE-ME-to-a-long-random-string'; // must match GOOGLE_SHEET_SECRET in Vercel
const SHEET_NAME = 'Sign-ups';
const HEADERS = ['Submitted at', 'Name', 'Phone', 'Age', 'T-shirt size', 'Amount (₹)', 'Status', 'Order ID', 'Payment ID', 'Paid at'];
const COL = { status: 7, orderId: 8, paymentId: 9, paidAt: 10 };

function doPost(e) {
  let data;
  try { data = JSON.parse(e.postData.contents); } catch (err) { return reply({ ok: false, error: 'bad json' }); }
  if (data.secret !== SECRET) return reply({ ok: false, error: 'unauthorised' });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet();
    if (data.action === 'start') {
      sheet.appendRow([
        new Date(), safe(data.name), "'" + String(data.phone || ''), Number(data.age) || '',
        safe(data.size), Number(data.amount) || '', 'Started', safe(data.orderId), '', ''
      ]);
      return reply({ ok: true });
    }
    if (data.action === 'paid') {
      const row = findRow(sheet, String(data.orderId || ''));
      if (row) {
        sheet.getRange(row, COL.status).setValue('Paid');
        sheet.getRange(row, COL.paymentId).setValue(safe(data.paymentId));
        sheet.getRange(row, COL.paidAt).setValue(new Date());
      } else {
        // no "start" row (e.g. it failed earlier): still record the payment
        sheet.appendRow([new Date(), '', '', '', '', '', 'Paid', safe(data.orderId), safe(data.paymentId), new Date()]);
      }
      return reply({ ok: true });
    }
    return reply({ ok: false, error: 'unknown action' });
  } finally {
    lock.releaseLock();
  }
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function findRow(sheet, orderId) {
  if (!orderId || sheet.getLastRow() < 2) return 0;
  const ids = sheet.getRange(2, COL.orderId, sheet.getLastRow() - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (ids[i][0] === orderId) return i + 2;
  return 0;
}

// Stop typed text from being treated as a spreadsheet formula (e.g. a name starting with "=")
function safe(v) {
  const s = String(v == null ? '' : v).slice(0, 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
