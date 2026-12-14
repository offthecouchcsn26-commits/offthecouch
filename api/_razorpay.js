// Shared helpers for the payment functions. Files starting with "_" are not exposed as routes by Vercel.
// Settings come from environment variables set in Vercel (Project → Settings → Environment Variables):
//   RAZORPAY_KEY_ID      rzp_test_... while testing, rzp_live_... when going live
//   RAZORPAY_KEY_SECRET  the matching secret (never put this in the front-end code)
//   JOIN_FEE_INR         joining fee in rupees, e.g. 199

function config() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const feeInr = Number(process.env.JOIN_FEE_INR || 199); // PLACEHOLDER default: set JOIN_FEE_INR in Vercel
  if (!keyId || !keySecret) throw new Error('Razorpay keys are not set');
  if (!Number.isFinite(feeInr) || feeInr < 1) throw new Error('JOIN_FEE_INR is not a valid amount');
  return { keyId, keySecret, amount: Math.round(feeInr * 100) }; // Razorpay works in paise
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

// Vercel parses JSON bodies; fall back to reading the stream when running elsewhere
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

module.exports = { config, send, readBody };
