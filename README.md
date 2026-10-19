# Smart Local Food Waste Tracker

A Progressive Web App (PWA) for tracking food waste in Lusaka, built with HTML, CSS, JavaScript, and Supabase for cloud storage and authentication.

## Features

- User authentication (Sign Up / Log In / password reset / Log Out)
- Cross-device data synchronization
- User-scoped food inventory with add, edit, and delete actions
- Food-specific storage suggestions that remain editable
- Date-only expiry tracking, urgency badges, and inventory statistics
- Search, category/status filters, sorting, and clear-filters action
- Inventory-derived charts and practical expiry reminders
- Responsive, keyboard-accessible layout
- PWA app-shell caching; inventory and authentication responses are not cached

## Setup Instructions

### 1. Supabase Setup

The existing project URL and publishable/anonymous browser key are already configured in `index.js`. Keep the publishable/anon key in the browser only with Row Level Security enabled; never put a Supabase `service_role` or secret key in frontend code.

In Supabase Authentication > URL Configuration, set the Site URL to the deployed HTTPS origin and add each deployed app URL to Redirect URLs. During local development, allow the exact local origin you use (for example, `http://localhost:8000`). This is needed for email confirmation and password-reset return links.

### 2. Database Setup

The web app expects the existing `public.food_items` table with these columns: `id`, `user_id`, `foodItem`, `quantity`, `expiryDate`, `category`, `storageNotes`, and optionally `created_at`.

**Do not run table-creation SQL against an existing project or database containing data.** First inspect the table and its policies in Supabase. Only for a brand-new database where the table is absent, create the compatible table and enable RLS:

```sql
CREATE TABLE public.food_items (
  id SERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  foodItem TEXT NOT NULL,
  quantity TEXT NOT NULL,
  expiryDate DATE NOT NULL,
  category TEXT NOT NULL,
  storageNotes TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can only access their own food items" ON public.food_items
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
```

The `FOR ALL` owner policy permits `SELECT`, `INSERT`, `UPDATE`, and `DELETE` only for rows whose `user_id` matches the signed-in user, so it already covers editing. If your actual database uses narrower policies, inspect them first and add a matching `UPDATE` policy only if one is missing; do not disable RLS or replace existing policies without reviewing them. The client also scopes its queries and writes by the authenticated user.

If (and only if) your existing policy set has no `UPDATE` or `ALL` policy for this table, run this once in the Supabase SQL Editor:

```sql
CREATE POLICY "Users can update their own food items"
  ON public.food_items
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
```

Do not run the policy creation again if a policy with that name already exists.

### 3. Run Locally

Serve the project over HTTP instead of opening `index.html` as a file. From the repository root, run:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000`. VS Code Live Server also works; use the same origin consistently when adding local Supabase redirect URLs. Service workers require localhost or HTTPS.

### 4. Deployment

Deploy the repository root as a static site to a host such as Netlify, Vercel, or GitHub Pages. Publish over HTTPS, verify that `index.html`, `index.js`, `style.css`, `manifest.json`, `service-worker.js`, and `assets/food-tracker-icon.svg` are served from the same site path, then add that production URL to Supabase Authentication's Site URL and Redirect URLs.

The service worker caches only the static application shell and falls back to the app page for offline navigation. It does not cache Supabase requests or inventory data. Saving and syncing inventory still require a working network connection.

## Manual Test Guide

1. Start the site over localhost or HTTPS and sign in with a test account.
2. Add a food item, confirm its row and dashboard update, then refresh to confirm it was persisted.
3. Edit an item and save; confirm the updated values remain after refresh. Delete a test item and confirm it disappears.
4. Try names such as `MILK`, `baby spinach`, and `chicken breast`. Confirm suggestions are case-insensitive and that manually edited notes are not replaced as the food name changes.
5. Check items expiring yesterday, today, in two days, and later. Confirm the status badges and counts reflect the local calendar date.
6. Search by name, filter by category and status, change sort order, and clear all filters.
7. Check the app at narrow and wide viewport sizes, use the keyboard to reach controls, and test offline navigation. Do not expect inventory changes to sync while offline.

The live Supabase CRUD flow requires a signed-in test account and an available Supabase project. Avoid test actions on real inventory records unless you intend to change them.

## Usage

1. Sign up or log in with your email
2. Add food items with quantity, expiry date, category, and optional storage notes
3. Search, filter, sort, edit, and delete your own records
4. Review the item counts, charts, and expiry reminder based on the saved inventory

## Development

- `index.html` - Main structure and PWA setup
- `style.css` - Styling and animations
- `index.js` - Tracker logic and Supabase integration
- `tracker-domain.js` - Tested expiry, storage suggestion, filtering, and inventory summary logic
- `tests/tracker-domain.spec.ts` - Focused regression tests (`npm test`)
- `manifest.json` - PWA manifest
- `service-worker.js` - Offline caching

Run the focused regression suite from the repository root with `npm test`.

## Technologies Used

- HTML5
- CSS3
- JavaScript ES6+
- Supabase (Backend & Auth)
- Service Worker API (PWA)
- Web App Manifest (PWA)