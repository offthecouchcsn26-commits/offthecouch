// Sends sign-up data to the Google Sheet's Apps Script web app (see integrations/google-sheet/).
// Optional: if GOOGLE_SHEET_WEBHOOK_URL / GOOGLE_SHEET_SECRET are not set, nothing is sent.
// A sheet problem never blocks a payment: errors are only logged in Vercel.
async function logToSheet(payload) {
  const url = process.env.GOOGLE_SHEET_WEBHOOK_URL;
  const secret = process.env.GOOGLE_SHEET_SECRET;
  if (!url || !secret) return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, secret }),
      redirect: 'follow',
      signal: ctrl.signal
    });
    const text = await r.text();
    if (!r.ok || !/"ok"\s*:\s*true/.test(text)) console.error('Google Sheet rejected the row', r.status, text.slice(0, 200));
  } catch (e) {
    console.error('Google Sheet request failed', e.name === 'AbortError' ? 'timeout' : e.message);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { logToSheet };
