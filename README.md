# Miss You Button ♡ (persistent database version)

A two-person iPhone-friendly web app. Each person adds the deployed HTTPS site to their Home Screen, connects using the same private shared code, and taps the button to send the other person a push notification.

## Services
- Render: runs the Node.js web app.
- Neon: stores phone notification subscriptions in a persistent hosted Postgres database.
- Web Push: sends the notifications.

Free hosting/database plans can have usage limits, sleep, or pause. Check each provider's current terms before relying on it.

## 1. Create a Neon database
Create a project at https://neon.com/ and copy its Postgres connection string from the Connect dialog. Keep the connection string private; it contains a database password.

## 2. Generate VAPID keys
On a computer with Node.js installed, run:
```bash
npm install
npx web-push generate-vapid-keys
```
Keep the private key secret. You will receive a public key and private key.

## 3. Deploy on Render
Create a Web Service from this GitHub repository:
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Instance: Free is okay for a small test; it can spin down when idle, so the first request after idle may take around a minute.

Add these environment variables in Render:
- `DATABASE_URL`: the Neon connection string
- `VAPID_PUBLIC_KEY`: generated public key
- `VAPID_PRIVATE_KEY`: generated private key
- `VAPID_SUBJECT`: `mailto:your-email@example.com`

Do not put any of these secrets in GitHub files or share them in chat. Render's environment variable settings are where they belong.

## 4. Pair the iPhones
1. Open the deployed HTTPS URL in Safari on each iPhone.
2. Tap Share → Add to Home Screen.
3. Open the new Home Screen icon (not the Safari tab).
4. Both people enter their own display name and the exact same private shared code. Use a long, hard-to-guess phrase and share it privately.
5. Tap Connect this iPhone and allow notifications.
6. Once both phones are connected, either person can press the big button.

## iPhone requirements
Web push on iPhone/iPad requires iOS/iPadOS 16.4 or later, the site added to the Home Screen, and notification permission granted from the installed web app. The site must use HTTPS.

## Privacy
Keep the shared pairing code, Neon connection string, and VAPID private key secret. Do not commit secrets to GitHub. This starter project is intended for a private two-person test.
