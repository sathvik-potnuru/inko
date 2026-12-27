# Run Inko on your iPhone

This runs Inko from your Mac and opens it on an iPhone with **Expo Go**, a free
app. You don't need to build or install Inko itself. For Android, Supabase and
putting Inko online, see [LAUNCH.md](../../LAUNCH.md).

## How it works

Two servers run on your Mac, and the iPhone connects to both over Wi-Fi.

| Server | Port | Job |
|---|---|---|
| App server (Expo) | 8081 | Sends the app to the iPhone |
| Voice server (Hono) | 8790 | Keeps the Sarvam key and talks to Sarvam |

Workouts are saved on the iPhone, so there is no database server to start.

## Set up once

**On the Mac**

1. Install Node.js 22.19 or newer.
2. Get the code:

   ```bash
   git clone https://github.com/sathvik-potnuru/inko.git
   cd inko
   git switch voice-app
   npm install
   ```

3. Create the file for your Sarvam key:

   ```bash
   cp -n apps/api/.env.example apps/api/.env
   ```

   Open `apps/api/.env` and add your key after `SARVAM_API_KEY=`. Never commit
   this file or share the key.
4. Create a free account at [expo.dev](https://expo.dev/signup), then sign in:

   ```bash
   npx expo login
   ```

   `npx expo whoami` should now print your username.

**On the iPhone**

1. Install **Expo Go** from the App Store.
2. Open it and sign in with the **same Expo account** as the Mac. A real iPhone
   won't open the project without this.

## Run it each time

1. Connect the iPhone and the Mac to the **same Wi-Fi**, or connect the Mac to the
   iPhone's hotspot. Don't use public Wi-Fi: others on it could use your voice
   server and spend your Sarvam credits.
2. In one terminal, start the voice server:

   ```bash
   npm run dev:api:phone
   ```

   Don't use `npm run dev:api` here. Only the Mac can reach that one.
3. In a second terminal, start the app server:

   ```bash
   npm run dev:mobile
   ```

   It shows a QR code and an address, such as `exp://192.168.1.20:8081`. The
   numbers in the middle are your Mac's address.
4. If the Mac asks whether to accept incoming connections, click **Allow**.
5. Check the voice server. In Safari on the iPhone, open your Mac's address with
   port 8790, such as `http://192.168.1.20:8790/health`. It should show
   `{"ok":true}`.
6. Scan the QR code with the iPhone's **Camera** app, and open it in Expo Go. If
   the iPhone asks about devices on your local network, tap **Allow**. The first
   load can take a minute.

Use Inko in Expo Go, not in Safari. Safari needs a secure `https` page for the mic.

## Check that it works

Turn the volume up, start a workout and allow the microphone when asked.

| Do this | You should get |
|---|---|
| Tap the mic, say "Bench 60 kilo, 8 reps", tap again | The set is ticked, and Inko says it back |
| Say "Squat 80 kilo" | Inko asks how many reps |
| Say "8 reps" | The squat is ticked |
| Tap Undo | The last change is reversed |
| Close the app, then open it again | The workout is still there |

## Stop it

1. Press **Ctrl+C** in both terminals.
2. If you allowed `node` and `workerd` in the firewall by hand, set them back to
   **Block incoming connections**.

## If something goes wrong

| Problem | What to do |
|---|---|
| Expo Go says you need to sign in | Use the same account on the Mac and the iPhone. Then restart `npm run dev:mobile`, and scan the new QR code |
| `/health` doesn't open on the iPhone, or the app keeps loading | Check that both are on the same Wi-Fi and turn off any VPN. Then open **System Settings → Network → Firewall → Options** on the Mac, and set `node` and `workerd` to **Allow incoming connections**. On a company Mac, check that you're allowed to change this |
| The app opens but says "Can't reach Inko" | Start the voice server with `npm run dev:api:phone`, then tap **Retry** |
| "Port 8081 is in use", or 8790 | Inko is already running in another terminal. Stop it there first |
| Expo Go says the project is incompatible | Update Expo Go in the App Store. Inko uses Expo SDK 58 |
| It worked yesterday but not today | The Mac's address may have changed. Scan the new QR code |
| Inko replies on screen but makes no sound | Turn up the volume, and check that no Bluetooth headset is connected |
