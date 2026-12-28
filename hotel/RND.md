# Naamoq HMS R&D 0.5.0

Open **Naamoq R&D** on Android or the [browser demo](https://naamoq-rnd.adventurepoke2.workers.dev). Use fictional data only. The sample hotel opens without a password. Anyone with access to an unlocked device can read its records. The [signed-in staff hotel](https://naamoq-hotels.adventurepoke2.workers.dev) is separate and needs a connection.

## Try a stay

1. Open **More → Settings** to edit the sample hotel, PAN, address, contact details, logo, payment QR and bill footer. Use a test image. Uploading a QR does not verify payments.
2. Open an occupied room to review guests, meals, room service, amounts paid and the balance. In **Guest account**, change a room or date and close the form. Choose Save, Discard changes or Keep editing. Use an available room. In the sample, 301 is already occupied.
3. Add a drawn signature when entering or editing a guest. Use the separate recipient signature at checkout. Review the printed statement. These are internal records. Tax invoice approval and government filing are outside this pilot.

## Pair two practice devices

1. Start on the device with the practice records you want to share. Under **More → Settings → Offline & sync**, choose **Enable test sync**. Stay online until synced. Open **Device code**. Keep this code private. It grants full read and write access.
2. Open R&D on a second phone or computer. In the same settings section paste the code and choose **Link another hotel copy**. Confirm the property. Linking replaces the active local copy and keeps one previous local copy for recovery. Do not enable a new sync group on this second device.
3. Try a sample change offline. The app saves to IndexedDB first. Reconnect and keep both apps open. Sync checks on changes, focus, reconnection and every 12 seconds. Wait for confirmation before comparing devices.
4. If both copies changed independently, sync pauses. Review the changes before choosing. Disconnect to keep this device's version locally or select **Open cloud copy** to load the shared version. After disconnecting you can swap back to the one previous local copy. Reconcile charges manually to avoid omissions and duplicates. There is no automatic merge.

Sync is off by default. The Android application includes the UI and uses internet permission for optional encrypted practice sync. Load the browser demo once online before testing offline. Clearing storage, uninstalling or resetting the demo may remove records. Disconnecting does not erase the shared copy or revoke other devices. Keep separate backups. A device code is not a staff account.

## Rebuild

Use Node 24, run npm ci and then npm run package. Run node build-rnd.mjs to create cloud/rnd.mjs. The practice Worker uses nodejs_compat and a PRACTICE binding to the SQLite-backed Practice Durable Object, with practice1 as its initial migration. Keep it separate from the staff Worker. Run node build-site.mjs to generate the public site from site/ and the five sample previews.

Use python test_hotel.py to check the local mobile workflow. With Playwright and Edge installed, python test_rnd.py and python test_pair.py check the hosted R&D demo. The pairing test writes fictional data to a separate practice copy.

For Android run .\android\build.ps1 from this folder in PowerShell 7 on the build PC with JDK 17, Android platform 36 and Android build tools 35.0.0. The signed output is Naamoq-RnD.apk. Keep the signing material under %LOCALAPPDATA%\NaamoqHotels\AndroidSigning protected and outside the ZIP. In-place updates need the original signing key. The Android app identifier is com.naamoq.hms.rnd.
