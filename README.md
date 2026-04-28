# Smart Local Food Waste Tracker

A Progressive Web App (PWA) for tracking food waste in Lusaka, built with HTML, CSS, JavaScript, and Supabase for cloud storage and authentication.

## Features

- User authentication (Sign Up / Log In)
- Cross-device data synchronization
- Food item logging with categories
- Expiry date tracking with condition badges
- Storage notes with auto-fill suggestions
- PWA with offline capabilities
- Responsive design

## Setup Instructions

### 1. Supabase Setup

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Once your project is ready, go to Settings > API
3. Copy your Project URL and anon public key
4. In `index.js`, replace the placeholders:
   ```javascript
   const supabaseUrl = 'YOUR_SUPABASE_URL'; // Replace with your Supabase URL
   const supabaseKey = 'YOUR_SUPABASE_ANON_KEY'; // Replace with your Supabase anon key
   ```

### 2. Database Setup

In your Supabase dashboard:

1. Go to the SQL Editor
2. Run this SQL to create the food_items table:

```sql
CREATE TABLE food_items (
  id SERIAL PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  foodItem TEXT NOT NULL,
  quantity TEXT NOT NULL,
  expiryDate DATE NOT NULL,
  category TEXT NOT NULL,
  storageNotes TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE food_items ENABLE ROW LEVEL SECURITY;

-- Create policy to allow users to only access their own data
CREATE POLICY "Users can only access their own food items" ON food_items
  FOR ALL USING (auth.uid() = user_id);
```

### 3. PWA Icons

For full PWA functionality, you'll need to create and add icon files:
- `icon-180.png` (180x180px) - already referenced in HTML
- Additional sizes as needed for manifest.json

### 4. Deployment

The app can be deployed to any static hosting service like:
- Netlify
- Vercel
- GitHub Pages
- Firebase Hosting

## Usage

1. Sign up or log in with your email
2. Add food items with quantity, expiry date, category, and storage notes
3. View your items in the dashboard with expiry condition badges
4. Data syncs across devices automatically

## Development

- `index.html` - Main structure and PWA setup
- `style.css` - Styling and animations
- `index.js` - Tracker logic and Supabase integration
- `manifest.json` - PWA manifest
- `service-worker.js` - Offline caching

## Technologies Used

- HTML5
- CSS3
- JavaScript ES6+
- Supabase (Backend & Auth)
- Service Worker API (PWA)
- Web App Manifest (PWA)