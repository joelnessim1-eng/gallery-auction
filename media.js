const { getStore } = require('@netlify/blobs');
const { requireAdmin } = require('./lib/auth');

const STORE_NAME = 'gallery-media';

exports.handler = async (event) => {
  const store = getStore(STORE_NAME);

  if (event.httpMethod === 'GET') {
    const id = event.queryStringParameters && event.queryStringParameters.id;
    if (!id) return { statusCode: 400, body: 'Missing id' };
    const result = await store.getWithMetadata(id, { type: 'arrayBuffer' });
    if (!result) return { statusCode: 404, body: 'Not found' };
    const contentType = (result.metadata && result.metadata.contentType) || 'image/jpeg';
    return {
      statusCode: 200,
      headers: { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=31536000, immutable' },
      body: Buffer.from(result.data).toString('base64'),
      isBase64Encoded: true,
    };
  }

  if (event.httpMethod === 'POST') {
    if (!requireAdmin(event)) {
      return { statusCode: 401, body: JSON.stringify({ error: 'Not authorized.' }) };
    }
    let payload;
    try {
      payload = JSON.parse(event.body || '{}');
    } catch {
      return { statusCode: 400, body: JSON.stringify({ error: 'Invalid request.' }) };
    }
    const dataUrl = payload.dataUrl || '';
    const match = dataUrl.match(/^data:(.+);base64,(.*)$/);
    if (!match) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Invalid image data.' }) };
    }
    const contentType = match[1];
    const base64 = match[2];
    const id = 'img_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await store.set(id, Buffer.from(base64, 'base64'), { metadata: { contentType } });
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: `/.netlify/functions/media?id=${id}` }),
    };
  }

  return { statusCode: 405, body: 'Method not allowed' };
};
