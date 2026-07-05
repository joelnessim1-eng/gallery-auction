const { getStore } = require('@netlify/blobs');

const STORE_NAME = 'gallery-auction';
const KEY = 'state';

function seedState() {
  const startingBid = 100;
  return {
    artwork: {
      title: 'Untitled (Study in Blue)',
      artist: 'Artist Name',
      year: new Date().getFullYear().toString(),
      medium: 'Oil on linen',
      dimensions: '40 × 30 in (101.6 × 76.2 cm)',
      description:
        'Describe the artwork here — its subject, materials, provenance, or the story behind it. Edit this text at any time from the admin panel.',
      images: [],
      startingBid,
    },
    auction: {
      currentBid: startingBid,
      endsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    },
    bids: [],
    honorSystemText:
      'This auction operates on an honor system. At the conclusion of the auction, I will personally contact the highest bidder using the email address or phone number they provided to arrange payment and delivery of the artwork.',
  };
}

async function getState() {
  const store = getStore(STORE_NAME);
  const data = await store.get(KEY, { type: 'json' });
  if (!data) {
    const seeded = seedState();
    await store.setJSON(KEY, seeded);
    return seeded;
  }
  // guard against older/partial records
  if (!Array.isArray(data.artwork.images)) data.artwork.images = [];
  if (!Array.isArray(data.bids)) data.bids = [];
  return data;
}

async function setState(state) {
  const store = getStore(STORE_NAME);
  await store.setJSON(KEY, state);
  return state;
}

module.exports = { getState, setState, seedState };
