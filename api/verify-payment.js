// POST /api/verify-payment  { razorpay_order_id, razorpay_payment_id, razorpay_signature }  →  { ok }
// Checks Razorpay's signature so the "You're in" message only shows for a genuine payment.
const crypto = require('crypto');
const { config, send, readBody } = require('./_razorpay');
const { logToSheet } = require('./_sheet');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });

  let body;
  try { body = await readBody(req); } catch { return send(res, 400, { ok: false }); }
  const orderId = String(body.razorpay_order_id || '');
  const paymentId = String(body.razorpay_payment_id || '');
  const signature = String(body.razorpay_signature || '');
  if (!orderId || !paymentId || !/^[a-f0-9]{64}$/.test(signature)) return send(res, 400, { ok: false });

  let cfg;
  try { cfg = config(); } catch (e) { console.error(e.message); return send(res, 500, { ok: false }); }

  const expected = crypto.createHmac('sha256', cfg.keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  const ok = crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
  if (ok) await logToSheet({ action: 'paid', orderId, paymentId });
  return send(res, ok ? 200 : 400, { ok });
};
