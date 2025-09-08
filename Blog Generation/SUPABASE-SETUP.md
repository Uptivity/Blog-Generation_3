# Supabase Setup Guide

Your project now supports Supabase for persistent storage! Here's how to set it up:

## Database Tables

Create the following tables in your Supabase project:

### 1. Products Table
```sql
CREATE TABLE products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Enable RLS
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Allow anonymous access
CREATE POLICY "Allow anonymous access" ON products
  FOR ALL USING (true);
```

### 2. Linked Keywords Table
```sql
CREATE TABLE linked_keywords (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  keyword VARCHAR(255) UNIQUE NOT NULL,
  url TEXT NOT NULL,
  relevance JSONB DEFAULT '[]',
  industry JSONB DEFAULT '["all"]',
  product VARCHAR(255) DEFAULT '',
  category VARCHAR(100) DEFAULT 'custom',
  usage_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Enable RLS
ALTER TABLE linked_keywords ENABLE ROW LEVEL SECURITY;

-- Allow anonymous access
CREATE POLICY "Allow anonymous access" ON linked_keywords
  FOR ALL USING (true);
```

### 3. Settings Table
```sql
CREATE TABLE settings (
  id INTEGER DEFAULT 1 PRIMARY KEY CHECK (id = 1),
  scraper_type VARCHAR(50) DEFAULT 'basic',
  content_length VARCHAR(50) DEFAULT 'medium',
  image_generation BOOLEAN DEFAULT true,
  image_style VARCHAR(50) DEFAULT 'modern',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Enable RLS
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

-- Allow anonymous access
CREATE POLICY "Allow anonymous access" ON settings
  FOR ALL USING (true);
```

## Storage Buckets

Create the following storage buckets in your Supabase project:

1. **blog-content** (Public)
   - For storing generated HTML blog files
   - Make this bucket PUBLIC so blogs can be accessed directly

2. **generated-images** (Public)
   - For storing AI-generated images
   - Make this bucket PUBLIC for image display

3. **scraped-data** (Private)
   - For storing scraped URL data
   - Keep this bucket PRIVATE

## Environment Variables

Your project is already configured with your Supabase credentials:
```
SUPABASE_URL=https://iadgumagqplqagsdiqki.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## Features

With Supabase integration:
- ✅ Persistent storage across deployments
- ✅ Direct URLs for content access
- ✅ Scalable file storage
- ✅ Real-time capabilities (if needed)
- ✅ Built-in CDN for files
- ✅ Automatic backups

## Migration

If you have existing data, you can migrate it using the provided script:
```bash
node migrate-to-supabase.js
```

## Fallback Mode

The system automatically detects if Supabase is configured:
- If Supabase credentials are present, it uses Supabase
- If not, it falls back to local file system storage

This means you can develop locally without Supabase if needed!