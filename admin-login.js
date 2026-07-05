const { sign } = require('./lib/auth');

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

  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Set an ADMIN_PASSWORD environment variable in Netlify to enable admin login.' }),
    };
  }
  if (payload.password !== expected) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Incorrect password.' }) };
  }

  const token = sign({ role: 'admin', exp: Date.now() + 12 * 60 * 60 * 1000 });
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  };
};
