# Waypoint

A mobile-friendly trip itinerary and planner. Plan trips day by day, keep an Ideas list, and see everything live on every device. Share individual trips with travel companions as view-only or editors.

Plain HTML/CSS/JS, so there's no build step. Data and sign-in run on [Supabase](https://supabase.com).

## Files

| File | What it is |
|---|---|
| `index.html` | Page layout |
| `styles.css` | Look and feel |
| `app.js` | App logic: trips, items, sharing, live sync |
| `config.js` | Your Supabase URL and anon key |
| `supabase/schema.sql` | Database tables, security rules and live sync |
| `manifest.webmanifest`, `icon.svg` | Lets you add it to your phone's home screen |

## Setup

### 1. Create the database
1. In Supabase, create a new project (or use an existing one).
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and click **Run**.

### 1b. Passenger accounts
Also run `supabase/02-passengers.sql`. Then in **Authentication → Sign In / Providers → Email**, turn **off "Confirm email"** so passengers can create an account and sign in right away (Supabase's built-in email only reaches your own Supabase team unless you add custom SMTP).

### 1c. Map + distances
Run `ALTER TABLE` lines from `supabase/03-map.sql` (adds `lat`/`lng` to items). New places are located automatically with OpenStreetMap when you save them.

### 1d. More features
Run the numbered files in `supabase/` that you haven't run yet (`04`–`10`): trip settings, photos, bookings, album, profile pictures and lists. Each is safe to re-run.

### 2. Connect the app
1. In Supabase, go to **Project Settings → API**.
2. Copy the **Project URL** and the **Publishable key** (`sb_publishable_...`, or the legacy anon key) into `config.js`.
3. Commit and push.

The anon key is meant to be public. Row level security in `schema.sql` decides who can see or change each trip.

### 3. Deploy on Netlify
1. In Netlify: **Add new site → Import an existing project → GitHub →** choose `waypoint`.
2. Leave the build command empty and set the publish directory to `/` (the repo root).
3. Deploy. Every push to `main` redeploys automatically.

### 4. Allow sign-in links back to your site
In Supabase go to **Authentication → URL Configuration**:
- **Site URL:** your Netlify URL, e.g. `https://waypoint-yourname.netlify.app`
- **Redirect URLs:** add the same URL. Add `http://localhost:8000` too if you test locally.

Sign-in uses email magic links, so there are no passwords. Supabase's built-in email sender is rate-limited, which is fine for personal use. For heavier use, add your own SMTP under **Authentication → Emails**.

### 5. Put it on your phone
Open the site on your phone and choose **Share → Add to Home Screen** (iPhone) or **⋮ → Add to Home screen** (Android).

## Sharing a trip
Open a trip you own, tap **Edit & share**, enter someone's email and choose **Can view** or **Can edit**. They sign in to Waypoint with that email and the trip appears in their list. Sharing is per trip, so your other trips stay private.

## Run locally
```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Offline
`sw.js` keeps the app itself on each device. The app saves a copy of your trips after every sync and shows it when there's no connection (a dark bar says so). Changes made offline (checking off, edits, calendar moves, day titles) queue up and sync automatically when you're back online. Every booking's ticket files are downloaded to the device in the background, so QR codes and PDFs open with no signal. New photo uploads and album photos you haven't opened need a connection.
