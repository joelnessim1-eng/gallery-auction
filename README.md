# Venezuela Relief Auction — Online Viewing Room

A single-lot fine-art auction site styled as an online viewing room, with a
Netlify Functions backend (state stored in Netlify Blobs — no external
database required).

## Deploying

1. Push this folder to a new GitHub repo (or drag-and-drop the folder into
   Netlify's "Deploy manually" screen).
2. In Netlify: **Site settings → Build & deploy**, confirm publish directory
   is `.` and functions directory is `netlify/functions` (already set in
   `netlify.toml`).
3. In Netlify: **Site settings → Environment variables**, add:

   | Variable | Required | Purpose |
   |---|---|---|
   | `ADMIN_PASSWORD` | Yes | Password to sign in at `/admin` |
   | `SESSION_SECRET` | Recommended | Random long string used to sign admin session tokens |
   | `RESEND_API_KEY` | Optional | Enables outbid **email** notifications via [Resend](https://resend.com) |
   | `NOTIFY_FROM_EMAIL` | Optional | "From" address for outbid emails (must be a verified Resend sender) |
   | `TWILIO_ACCOUNT_SID` | Optional | Enables outbid **SMS** via Twilio |
   | `TWILIO_AUTH_TOKEN` | Optional | — |
   | `TWILIO_FROM_NUMBER` | Optional | Your Twilio phone number |

   If the email/SMS variables are left unset, bidding still works normally —
   notifications are simply skipped (logged, not sent).
4. Deploy. Netlify Blobs works automatically on Netlify's own infrastructure,
   no extra setup needed.

## Admin access

Go to `/admin` directly — it is not linked anywhere in the public site or
its HTML/sitemap. Sign in with `ADMIN_PASSWORD`. From there you can edit
every artwork field, upload images, change the auction end time and current
bid, edit the honor-system note, view bidder contact info, and reset the
auction (clears bids, keeps the artwork content).

## What's preserved / unchanged in behavior

- **Bid history** — every bid is stored permanently and shown publicly
  (name + amount + time only; email/phone stay private to the admin view).
- **Countdown timer** — computed client-side from `auction.endsAt`.
- **Current highest bid** — enforced server-side; a bid is rejected if it's
  not strictly higher than the current bid.
- **Auction ending logic** — once `endsAt` passes, new bids are rejected and
  the page shows "Auction ended."
- **Winner determination** — the highest entry in the bid ledger at the time
  the auction ends is the winner; the honor-system note explains what
  happens next.

## Notification behavior

A bidder is notified only once, at the moment someone else's bid surpasses
theirs — never on every bid placed. Message sent (email and/or SMS,
whichever contact info they provided):

> Your bid has been outbid. Return to the auction to place a higher bid if
> you wish to continue participating.

## File structure

```
index.html            Public online viewing room
admin/index.html       Hidden admin dashboard (/admin)
admin/admin.js
css/main.css            Design tokens + public page styles
css/admin.css           Admin dashboard styles
js/app.js               Public page logic (gallery, lightbox, bidding)
netlify/functions/      Serverless API (state, bid, admin-*, media)
```
