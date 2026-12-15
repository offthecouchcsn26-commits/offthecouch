// POST /api/create-order  { name, phone, age, size }  →  { orderId, amount, currency, keyId }
// Creates a Razorpay order for the joining fee. The amount is decided here on the server,
// so nobody can change what they pay from the browser. The member's details are stored on the
// order as notes, so every sign-up is visible in the Razorpay dashboard next to its payment.
const { config, send, readBody } = require('./_razorpay');
const { logToSheet } = require('./_sheet');

const SIZES = ['S', 'M', 'L', 'XL'];

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });

  let body;
  try { body = await readBody(req); } catch { return send(res, 400, { error: 'Invalid request' }); }

  const name = String(body.name || '').trim().slice(0, 80);
  const phone = String(body.phone || '').replace(/[^\d+]/g, '');
  const age = Number(body.age);
  const size = String(body.size || '');
  if (name.length < 2) return send(res, 400, { error: 'Please enter your name.' });
  if (!/^\+?\d{10,13}$/.test(phone)) return send(res, 400, { error: 'Please enter a valid phone number.' });
  if (!Number.isInteger(age) || age < 5 || age > 99) return send(res, 400, { error: 'Please enter your age.' });
  if (!SIZES.includes(size)) return send(res, 400, { error: 'Please choose a T-shirt size.' });

  let cfg;
  try { cfg = config(); } catch (e) {
    console.error(e.message);
    return send(res, 500, { error: 'Payments are not set up yet. Please try again later.' });
  }

  try {
    const r = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Basic ' + Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')
      },
      body: JSON.stringify({
        amount: cfg.amount,
        currency: 'INR',
        receipt: `join_${Date.now()}`,
        notes: { name, phone, age: String(age), tshirt: size, purpose: 'OFF THE COUCH joining fee' }
      })
    });
    const order = await r.json();
    if (!r.ok) {
      console.error('Razorpay order failed', r.status, order && order.error);
      return send(res, 502, { error: 'Could not start the payment. Please try again.' });
    }
    await logToSheet({ action: 'start', orderId: order.id, name, phone, age, size, amount: order.amount / 100 });
    return send(res, 200, { orderId: order.id, amount: order.amount, currency: order.currency, keyId: cfg.keyId });
  } catch (e) {
    console.error('Razorpay order error', e);
    return send(res, 502, { error: 'Could not reach the payment service. Please try again.' });
  }
};
