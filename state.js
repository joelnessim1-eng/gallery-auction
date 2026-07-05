const { getState } = require('./lib/store');

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, body: 'Method not allowed' };
  }
  const state = await getState();

  const publicState = {
    artwork: state.artwork,
    auction: state.auction,
    honorSystemText: state.honorSystemText,
    // never expose bidder contact details publicly
    bids: state.bids
      .map((b) => ({ name: b.name, amount: b.amount, timestamp: b.timestamp }))
      .sort((a, b) => b.amount - a.amount),
  };

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify(publicState),
  };
};
