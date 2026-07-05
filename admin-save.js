const { getState, setState } = require('./lib/store');
const { requireAdmin } = require('./lib/auth');

const ARTWORK_FIELDS = [
  'title',
  'artist',
  'year',
  'medium',
  'dimensions',
  'description',
  'images',
  'startingBid',
];

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }
  if (!requireAdmin(event)) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Not authorized.' }) };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid request.' }) };
  }

  const state = await getState();

  if (payload.artwork && typeof payload.artwork === 'object') {
    for (const field of ARTWORK_FIELDS) {
      if (field in payload.artwork) {
        state.artwork[field] = payload.artwork[field];
      }
    }
  }

  if (typeof payload.honorSystemText === 'string') {
    state.honorSystemText = payload.honorSystemText;
  }

  if (payload.auction && typeof payload.auction === 'object') {
    if (payload.auction.endsAt) state.auction.endsAt = payload.auction.endsAt;
    if (typeof payload.auction.currentBid === 'number') {
      state.auction.currentBid = payload.auction.currentBid;
    }
  }

  await setState(state);

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, state }),
  };
};
