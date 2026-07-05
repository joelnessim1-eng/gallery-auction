const { getState, setState, seedState } = require('./lib/store');
const { requireAdmin } = require('./lib/auth');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }
  if (!requireAdmin(event)) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Not authorized.' }) };
  }

  let payload = {};
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    /* no body provided, that's fine */
  }

  const current = await getState();
  const fresh = seedState();

  fresh.artwork = current.artwork;
  fresh.honorSystemText = current.honorSystemText;
  fresh.auction.currentBid = current.artwork.startingBid;
  fresh.auction.endsAt = payload.endsAt || fresh.auction.endsAt;
  fresh.bids = [];

  await setState(fresh);

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, state: fresh }),
  };
};
