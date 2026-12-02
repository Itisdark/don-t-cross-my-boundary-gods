const checkout = document.querySelector('#checkout');
const status = document.querySelector('#status');
const restore = document.querySelector('#restore');

async function request(action, body = {}) {
  const response = await fetch('/unlock/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function showAccess(result) {
  if (!result.code) {
    location.reload();
    return;
  }
  document.querySelector('#recovery').value = result.code;
  document.querySelector('#purchased').hidden = false;
  checkout.hidden = true;
  status.textContent = 'Your full comic access is unlocked.';
}

checkout.addEventListener('click', async () => {
  checkout.disabled = true;
  status.textContent = '';
  try {
    const result = await request('order');
    if (result.unlocked) return showAccess(result);
    if (!window.Razorpay) throw new Error('Checkout could not load. Please try again.');
    const payment = new window.Razorpay({
      key: result.key, order_id: result.order_id, amount: result.amount, currency: result.currency,
      name: 'Don’t Cross My Boundary, Gods!', description: 'Full comic access',
      modal: {
        ondismiss: () => {
          checkout.disabled = false;
          status.textContent = 'Checkout closed. You can try again.';
        },
      },
      handler: async (details) => {
        status.textContent = 'Checking your payment…';
        try {
          showAccess(await request('verify', details));
        } catch (error) {
          status.textContent = error.message;
          checkout.disabled = false;
        }
      },
    });
    payment.on('payment.failed', () => { status.textContent = 'The payment did not go through. You can retry in checkout.'; });
    payment.open();
  } catch (error) {
    status.textContent = error.message;
    checkout.disabled = false;
  }
});
restore.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    showAccess(await request('restore', { code: document.querySelector('#code').value.trim() }));
  } catch (error) {
    status.textContent = error.message;
  }
});

if (location.hash === "#restore") {
  restore.closest("details").open = true;
  restore.querySelector("input").focus();
}
