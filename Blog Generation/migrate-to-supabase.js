#!/usr/bin/env node

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import dotenv from 'dotenv';
import {
  uploadFile,
  createProduct,
  createLinkedKeyword,
  BUCKETS,
  initializeSupabase
} from './supabase.js';

// Load environment variables
dotenv.config();

// Get current directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function migrateProducts() {
  console.log('📦 Migrating products...');
  
  try {
    const productsFile = path.join(__dirname, 'products_database.json');
    const data = await fs.readFile(productsFile, 'utf-8');
    const parsed = JSON.parse(data);
    const products = parsed.products || [];
    
    for (const product of products) {
      try {
        await createProduct({
          name: product.name,
          description: product.description,
          created_at: product.created_at || new Date().toISOString()
        });
        console.log(`  ✅ Migrated product: ${product.name}`);
      } catch (error) {
        console.error(`  ❌ Failed to migrate product ${product.name}:`, error.message);
      }
    }
  } catch (error) {
    console.log('  ℹ️  No products database found or error reading:', error.message);
  }
}

async function migrateLinkedKeywords() {
  console.log('🔗 Migrating linked keywords...');
  
  try {
    const keywordsFile = path.join(__dirname, 'linked_keywords_database.json');
    const data = await fs.readFile(keywordsFile, 'utf-8');
    const parsed = JSON.parse(data);
    const keywords = parsed.linked_keywords || {};
    
    for (const [keyword, keywordData] of Object.entries(keywords)) {
      try {
        await createLinkedKeyword(keyword, {
          url: keywordData.url,
          relevance: keywordData.relevance,
          industry: keywordData.industry,
          product: keywordData.product,
          category: keywordData.category,
          usage_count: keywordData.usage_count || 0
        });
        console.log(`  ✅ Migrated keyword: ${keyword}`);
      } catch (error) {
        console.error(`  ❌ Failed to migrate keyword ${keyword}:`, error.message);
      }
    }
  } catch (error) {
    console.log('  ℹ️  No keywords database found or error reading:', error.message);
  }
}

async function migrateContent() {
  console.log('📄 Migrating content files...');
  
  try {
    const contentDir = path.join(__dirname, 'content');
    const files = await fs.readdir(contentDir);
    const htmlFiles = files.filter(f => f.endsWith('.html'));
    
    for (const file of htmlFiles) {
      try {
        const filePath = path.join(contentDir, file);
        const content = await fs.readFile(filePath, 'utf-8');
        
        await uploadFile(BUCKETS.CONTENT, file, content, 'text/html');
        console.log(`  ✅ Migrated content: ${file}`);
      } catch (error) {
        console.error(`  ❌ Failed to migrate content ${file}:`, error.message);
      }
    }
  } catch (error) {
    console.log('  ℹ️  No content directory found or error reading:', error.message);
  }
}

async function migrateImages() {
  console.log('🖼️  Migrating images...');
  
  try {
    const imagesDir = path.join(__dirname, 'generated_images');
    const files = await fs.readdir(imagesDir);
    const imageFiles = files.filter(f => f.endsWith('.jpg') || f.endsWith('.webp'));
    
    for (const file of imageFiles) {
      try {
        const filePath = path.join(imagesDir, file);
        const imageBuffer = await fs.readFile(filePath);
        const contentType = file.endsWith('.jpg') ? 'image/jpeg' : 'image/webp';
        
        await uploadFile(BUCKETS.IMAGES, file, imageBuffer, contentType);
        console.log(`  ✅ Migrated image: ${file}`);
      } catch (error) {
        console.error(`  ❌ Failed to migrate image ${file}:`, error.message);
      }
    }
  } catch (error) {
    console.log('  ℹ️  No images directory found or error reading:', error.message);
  }
}

async function migrateScrapedData() {
  console.log('📋 Migrating scraped data...');
  
  try {
    const scrapedDir = path.join(__dirname, 'scraped_data');
    const files = await fs.readdir(scrapedDir);
    const jsonFiles = files.filter(f => f.endsWith('.json'));
    
    for (const file of jsonFiles) {
      try {
        const filePath = path.join(scrapedDir, file);
        const content = await fs.readFile(filePath, 'utf-8');
        
        await uploadFile(BUCKETS.SCRAPED, file, content, 'application/json');
        console.log(`  ✅ Migrated scraped data: ${file}`);
      } catch (error) {
        console.error(`  ❌ Failed to migrate scraped data ${file}:`, error.message);
      }
    }
  } catch (error) {
    console.log('  ℹ️  No scraped data directory found or error reading:', error.message);
  }
}

async function main() {
  console.log('🚀 Starting migration to Supabase...\n');
  
  // Check if Supabase is configured
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
    console.error('❌ Supabase credentials not found in environment variables!');
    console.log('   Please set SUPABASE_URL and SUPABASE_ANON_KEY in your .env file');
    process.exit(1);
  }
  
  // Initialize Supabase
  await initializeSupabase();
  
  // Run migrations
  await migrateProducts();
  console.log();
  
  await migrateLinkedKeywords();
  console.log();
  
  await migrateContent();
  console.log();
  
  await migrateImages();
  console.log();
  
  await migrateScrapedData();
  console.log();
  
  console.log('✨ Migration complete!');
  console.log('   Your data is now available in Supabase.');
  console.log('   The app will automatically use Supabase when deployed.');
}

// Run migration
main().catch(error => {
  console.error('Migration failed:', error);
  process.exit(1);
});