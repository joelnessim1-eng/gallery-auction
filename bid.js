const { getState, setState } = require('./lib/store');
const { notifyOutbid } = require('./lib/notify');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid request.' }) };
  }

  const name = (payload.name || '').trim();
  const email = (payload.email || '').trim();
  const phone = (payload.phone || '').trim();
  const amount = Number(payload.amount);

  if (!name) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Please enter your name.' }) };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Please enter a valid bid amount.' }) };
  }

  const state = await getState();

  if (new Date(state.auction.endsAt).getTime() < Date.now()) {
    return { statusCode: 400, body: JSON.stringify({ error: 'This auction has ended.' }) };
  }
  if (amount <= state.auction.currentBid) {
    return {
      statusCode: 400,
      body: JSON.stringify({
        error: `Your bid must be higher than the current bid of $${state.auction.currentBid.toLocaleString()}.`,
      }),
    };
  }

  const identityKey = (email || phone || name).toLowerCase();

  // whoever currently holds the top bid is about to be outbid
  const sorted = [...state.bids].sort((a, b) => b.amount - a.amount);
  const previousLeader = sorted[0] || null;

  const newBid = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    name,
    amount,
    email: email || null,
    phone: phone || null,
    identityKey,
    timestamp: new Date().toISOString(),
  };

  state.bids.push(newBid);
  state.auction.currentBid = amount;
  await setState(state);

  if (previousLeader && previousLeader.identityKey !== identityKey && (previousLeader.email || previousLeader.phone)) {
    notifyOutbid(previousLeader).catch(() => {});
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, currentBid: state.auction.currentBid }),
  };
};
