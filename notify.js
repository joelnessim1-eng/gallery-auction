const OUTBID_MESSAGE =
  'Your bid has been outbid. Return to the auction to place a higher bid if you wish to continue participating.';

async function sendEmail(to, message) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !to) return { sent: false, reason: 'email not configured' };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM_EMAIL || 'auction@resend.dev',
        to,
        subject: 'You have been outbid',
        text: message,
      }),
    });
    return { sent: res.ok };
  } catch (e) {
    return { sent: false, reason: e.message };
  }
}

async function sendSMS(to, message) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from || !to) return { sent: false, reason: 'sms not configured' };
  try {
    const body = new URLSearchParams({ To: to, From: from, Body: message });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    return { sent: res.ok };
  } catch (e) {
    return { sent: false, reason: e.message };
  }
}

async function notifyOutbid(bidder) {
  const results = {};
  if (bidder.email) results.email = await sendEmail(bidder.email, OUTBID_MESSAGE);
  if (bidder.phone) results.sms = await sendSMS(bidder.phone, OUTBID_MESSAGE);
  return results;
}

module.exports = { notifyOutbid, OUTBID_MESSAGE };
