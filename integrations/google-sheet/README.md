# Join form → Google Sheet

Every join creates a row in your sheet:

| When | What happens |
| --- | --- |
| Someone taps "Count me in" | a row is added with **Status: Started** (name, phone, age, T-shirt size, amount) |
| Their payment is verified | the same row changes to **Status: Paid**, with the payment ID and time |

Rows that stay "Started" are people who filled the form but didn't finish paying.

## Setup (about 5 minutes)

1. Create a Google Sheet (any name), e.g. "OFF THE COUCH sign-ups".
2. In the sheet: **Extensions → Apps Script**. Delete what's there and paste all of `Code.gs` from this folder.
3. On the `SECRET` line, replace `CHANGE-ME-...` with a long random string (30+ letters and numbers). Save.
4. **Deploy → New deployment** → gear icon → **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy**, allow the permissions Google asks for, and copy the **Web app URL** (ends in `/exec`).
5. In Vercel → Project → Settings → Environment Variables, add:
   - `GOOGLE_SHEET_WEBHOOK_URL` = the Web app URL
   - `GOOGLE_SHEET_SECRET` = the same random string as in step 3
6. Redeploy the site on Vercel.

The "Sign-ups" tab and its header row are created automatically on the first sign-up.

## Notes

- "Anyone" access only lets someone *send* to the script; without the secret it rejects everything, and nobody can read the sheet through it.
- If you edit `Code.gs` later, use **Deploy → Manage deployments → Edit → New version** so the same URL keeps working.
- If the sheet is ever unreachable, payments still go through; the details are always in the Razorpay dashboard too.
