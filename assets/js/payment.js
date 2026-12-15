// Join form → Razorpay Checkout.
// 1. POST the details to /api/create-order (server sets the amount and creates the order)
// 2. Open the Razorpay popup (UPI, cards, netbanking, wallets)
// 3. POST Razorpay's response to /api/verify-payment; only a verified payment shows "You're in"
(function () {
  const form = document.getElementById('joinForm');
  if (!form) return;
  const btn = document.getElementById('joinBtn');
  const errorEl = document.getElementById('joinError');
  const thanks = document.getElementById('thanks');

  // "What to expect" panel slides open once the visitor starts filling the card
  const expect = document.getElementById('joinExpect');
  form.addEventListener('focusin', () => {
    if (form.classList.contains('is-open')) return;
    form.classList.add('is-open');
    expect.setAttribute('aria-hidden', 'false');
    // the card changes size: let scroll-based animations re-measure afterwards
    if (window.ScrollTrigger) setTimeout(() => ScrollTrigger.refresh(), 950);
  });

  const showError = msg => { errorEl.textContent = msg; errorEl.hidden = !msg; };
  const busy = on => { btn.classList.toggle('is-busy', on); btn.disabled = on; btn.setAttribute('aria-busy', on); };

  async function post(url, data) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    let body = {};
    try { body = await r.json(); } catch { /* non-JSON (e.g. no server running) */ }
    if (!r.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
    return body;
  }

  function done(paymentId) {
    form.style.display = 'none';
    document.getElementById('thanksRef').textContent = 'Reference: ' + paymentId;
    thanks.style.display = 'block';
    thanks.focus({ preventScroll: true });
    if (window.gsap) gsap.from(thanks, { y: 30, opacity: 0, duration: .8, ease: 'expo.out' });
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    showError('');
    const f = form.elements;
    const name = f.name.value.trim();
    const phone = f.phone.value.replace(/[^\d+]/g, '');
    const age = Number(f.age.value);
    const size = f.size.value;
    if (name.length < 2) { showError('Please enter your name.'); f.name.focus(); return; }
    if (!/^\+?\d{10,13}$/.test(phone)) { showError('Please enter a valid phone number.'); f.phone.focus(); return; }
    if (!Number.isInteger(age) || age < 5 || age > 99) { showError('Please enter your age.'); f.age.focus(); return; }
    if (!size) { showError('Please choose a T-shirt size.'); f.size.focus(); return; }
    if (window.OTC_STATIC_PREVIEW) {
      showError('Payments need the server functions: they work on the Vercel site, or locally with "npx vercel dev".');
      return;
    }
    if (!window.Razorpay) { showError('The payment window could not load. Check your connection and try again.'); return; }

    busy(true);
    let order;
    try {
      order = await post('/api/create-order', { name, phone, age, size });
    } catch (err) {
      busy(false); showError(err.message); return;
    }

    const rzp = new Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: 'OFF THE COUCH',
      description: 'Run club joining fee',
      image: new URL('assets/images/brand/logo.png', location.href).href,
      prefill: { name, contact: phone },
      notes: { age: String(age), size },
      theme: { color: '#7A1E2A' },
      handler: async response => {
        try {
          await post('/api/verify-payment', response);
          done(response.razorpay_payment_id);
        } catch {
          busy(false);
          showError('We could not confirm your payment. If money was taken, message us with payment ID ' + response.razorpay_payment_id + '.');
        }
      },
      modal: { ondismiss: () => busy(false) }
    });
    rzp.on('payment.failed', r => {
      busy(false);
      showError('Payment failed: ' + ((r.error && r.error.description) || 'please try again.'));
    });
    rzp.open();
  });
})();
