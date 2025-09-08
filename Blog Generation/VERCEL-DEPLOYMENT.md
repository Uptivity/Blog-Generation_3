# Vercel Deployment Guide

This project is now fully configured for Vercel deployment!

## What Changed:

1. **server.js**
   - Removed `app.listen()`
   - Now exports the Express app as default export
   - Uses `/tmp` directory for file storage on Vercel

2. **vercel.json**
   - Simplified configuration
   - Uses Node.js 20.x runtime
   - Routes all requests to server.js

3. **package.json**
   - Added `private: true`
   - Updated Express to 4.19.2
   - Simplified scripts

4. **File Storage**
   - All file operations now use `/tmp` on Vercel
   - Detects Vercel environment automatically
   - Falls back to local directory for development

## Deployment Steps:

1. **Push to GitHub**
   ```bash
   git add .
   git commit -m "Vercel-ready configuration"
   git push
   ```

2. **Import to Vercel**
   - Go to https://vercel.com
   - Click "Import Project"
   - Connect your GitHub repo
   - Framework Preset: **Other**
   - Build Command: (leave blank)
   - Output Directory: (leave blank)

3. **Add Environment Variables**
   In Vercel project settings, add:
   - `OPENAI_API_KEY`
   - `ANTHROPIC_API_KEY`
   - `DEEPAI_API_KEY`

4. **Deploy!**

## Important Notes:

- Files stored in `/tmp` are temporary on Vercel
- For production, consider using:
  - Supabase Storage for files
  - PostgreSQL/Supabase for data
  - Redis for caching

## Testing Locally:

```bash
npm install
npm start
```

Visit http://localhost:3000