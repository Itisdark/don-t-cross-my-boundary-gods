import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { access, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const PRICE = 9900;
const PRODUCT = 'comic-full-unlock-v1';
const MAX_AGE = 60 * 60 * 24 * 400;
import { fileURLToPath } from 'node:url';
import Razorpay from 'razorpay';

const root = join(dirname(fileURLToPath(import.meta.url)), 'episodes');

function digest(key, value) {
  return createHmac('sha256', key).update(value).digest('hex');
}
function equal(a, b) {
  return typeof a === 'string' && typeof b === 'string' &&
    a.length === b.length && Buffer.byteLength(a) === Buffer.byteLength(b) &&
    timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
function sign(value) {
  return value + '.' + digest(process.env.PREMIUM_ACCESS_SECRET, value);
}
function readToken(token) {
  if (typeof token !== 'string' || token.length > 200) return '';
  const [value] = token.split('.');
  return equal(token, sign(value)) ? value : '';
}
function cookie(req, name) {
  return (req.headers.cookie || '').split(/;\s*/).find(item => item.startsWith(name + '='))?.slice(name.length + 1);
}
function setCookie(res, name, value, lifetime) {
  res.setHeader('Set-Cookie', name + '=' + value + '; Path=/; Max-Age=' + lifetime + '; HttpOnly; Secure; SameSite=Lax');
}
function checkoutClient() {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}
function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  return res.end(JSON.stringify(body));
}
async function checkout(req, res, action) {
  if (req.method !== 'POST' || !['order', 'verify', 'restore'].includes(action))
    return json(res, 405, { error: 'Method not allowed.' });
  const keyPrefix = process.env.VERCEL_ENV === 'production' ? 'rzp_live_' : 'rzp_test_';
  if (!process.env.RAZORPAY_KEY_ID?.startsWith(keyPrefix) || !process.env.RAZORPAY_KEY_SECRET)
    return json(res, 503, { error: 'Checkout is currently unavailable.' });
  const razorpay = checkoutClient();
  if (action === 'restore') {
    const value = readToken(req.body?.code);
    if (!/^access:pay_[A-Za-z0-9]+$/.test(value))
      return json(res, 400, { error: 'Enter a valid recovery code.' });
    const payment = await razorpay.payments.fetch(value.slice('access:'.length));
    const order = await razorpay.orders.fetch(payment.order_id);
    return unlock(res, order, payment, false);
  }
  if (action === 'order') {
    if (readToken(cookie(req, 'comic_access')).startsWith('access:'))
      return json(res, 200, { unlocked: true });
    const pending = readToken(cookie(req, 'comic_order'));
    if (/^order_[A-Za-z0-9]+$/.test(pending)) {
      const existing = await razorpay.orders.fetch(pending);
      if (existing.status === 'paid') {
        const payments = await razorpay.orders.fetchPayments(pending);
        const payment = payments.items.find(item => item.status === 'captured');
        if (payment) return unlock(res, existing, payment);
        return json(res, 409, { error: 'Payment is still processing. Please try again shortly.' });
      }
      return json(res, 200, { key: process.env.RAZORPAY_KEY_ID, order_id: existing.id, amount: PRICE, currency: 'INR' });
    }
    const order = await razorpay.orders.create({
      amount: PRICE, currency: 'INR', receipt: 'comic_' + randomBytes(12).toString('hex'),
      notes: { product: PRODUCT },
    });
    setCookie(res, 'comic_order', sign(order.id), 60 * 60 * 24 * 30);
    return json(res, 200, { key: process.env.RAZORPAY_KEY_ID, order_id: order.id, amount: PRICE, currency: 'INR' });
  }
  const orderId = readToken(cookie(req, 'comic_order'));
  const { razorpay_order_id: returnedOrder, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body || {};
  if (!/^order_[A-Za-z0-9]+$/.test(orderId) || orderId !== returnedOrder ||
      typeof paymentId !== 'string' || !/^pay_[A-Za-z0-9]+$/.test(paymentId) ||
      !equal(digest(process.env.RAZORPAY_KEY_SECRET, orderId + '|' + paymentId), signature)) {
    return json(res, 400, { error: 'Payment verification failed.' });
  }
  const [order, payment] = await Promise.all([razorpay.orders.fetch(orderId), razorpay.payments.fetch(paymentId)]);
  return unlock(res, order, payment);
}
function unlock(res, order, payment, includeCode = true) {
  if (order.notes?.product !== PRODUCT || order.amount !== PRICE || order.currency !== 'INR' ||
      payment.order_id !== order.id || payment.amount !== PRICE || payment.currency !== 'INR' ||
      payment.status !== 'captured' || payment.amount_refunded !== 0) {
    return json(res, 409, { error: 'Payment has not been confirmed. Please try again shortly.' });
  }
  const code = sign('access:' + payment.id);
  setCookie(res, 'comic_access', code, MAX_AGE);
  return json(res, 200, includeCode ? { unlocked: true, code } : { unlocked: true });
}

const types = { html: 'text/html; charset=utf-8', webp: 'image/webp', png: 'image/png',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', avif: 'image/avif' };
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!process.env.PREMIUM_ACCESS_SECRET) return json(res, 503, { error: 'Premium reading is currently unavailable.' });
  try {
    if (req.query.action === 'status' && req.method === 'GET') {
      return json(res, 200, { unlocked: readToken(cookie(req, 'comic_access')).startsWith('access:') });
    }
    if (req.query.action) return await checkout(req, res, req.query.action);
    const { chapter } = req.query;
    const file = req.query.file || 'index.html';
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Method not allowed.' });
    if (typeof chapter !== 'string' || !/^(?:[6-9]|[1-9][0-9]+)$/.test(chapter) ||
        typeof file !== 'string' || !/^(?:[\w-]+\/)*[\w-]+\.(html|webp|png|jpe?g|avif)$/.test(file))
      return json(res, 404, { error: 'Chapter file not found.' });
    const path = join(root, chapter, file);
    if (!readToken(cookie(req, 'comic_access')).startsWith('access:')) {
      if (file !== 'index.html') return json(res, 403, { error: 'Full comic access required.' });
      await access(path);
      res.setHeader('Content-Type', types.html);
      return res.end(req.method === 'HEAD' ? undefined : lockedPage(chapter));
    }
    const original = await readFile(path);
    const content = file === 'index.html'
      ? original.toString().replace(/(<img[^>]+src=")(?![./]|https?:)([^"]+)"/g,
        (_, attribute, source) => attribute + '/episodes/' + chapter + '/' + source + '"')
      : original;
    res.setHeader('Content-Type', types[file.split('.').at(-1)]);
    return res.end(req.method === 'HEAD' ? undefined : content);
  } catch (error) {
    if (req.query.action) {
      if (error.statusCode === 401) return json(res, 401, { error: 'Checkout authentication failed. Please contact support.' });
      return json(res, 500, { error: 'Checkout is temporarily unavailable. Please try again.' });
    }
    if (error.code === 'ENOENT') return json(res, 404, { error: 'Chapter file not found.' });
    return json(res, 502, { error: 'We could not complete this request. Please try again.' });
  }
}
function lockedPage(chapter) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Unlock Chapter ${chapter} | Don’t Cross My Boundary, Gods!</title><link rel="stylesheet" href="/assets/premium.css"><script src="https://checkout.razorpay.com/v1/checkout.js" defer></script><script src="/assets/premium.js" defer></script></head><body><main><a href="/#read">All chapters</a><p>Chapter ${chapter}</p><h1>Unlock the full comic</h1><p>Pay ₹99 once for Chapter 6 onward, including future chapters. Chapters 1–5 are free.</p><button type="button" id="checkout">Pay ₹99 with Razorpay</button><p id="status" role="status" aria-live="polite"></p><div id="purchased" hidden><p>Save this recovery code to restore access on another device.</p><input id="recovery" readonly aria-label="Your recovery code"><p><a href="/episodes/${chapter}/">Continue reading</a></p></div><details id="restore-access"><summary>Already purchased?</summary><form id="restore"><label for="code">Recovery code</label><input id="code" required autocomplete="off" spellcheck="false"><button>Restore access</button></form></details><p><a href="/contact/">Payment support</a></p></main></body></html>`;
}
