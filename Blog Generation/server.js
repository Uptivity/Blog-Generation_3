import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs/promises';
import os from 'os';

// Import backend modules
import {
  loadProductsDatabase,
  saveProductsDatabase,
  loadLinkedKeywordsDatabase,
  saveLinkedKeywordsDatabase,
  addLinkedKeyword,
  getContextualLinkedKeywords,
  updateKeywordUsage,
  getUptivityProducts,
  generateHtmlWithClaude,
  generateImageWithDeepAI,
  generateContentWithClaude,
  scrapeUrlWithFirecrawl,
  generateIndustriesWithClaude,
  generateKeywordsWithClaude,
  getKeywordStatistics,
  checkApiStatus
} from './backend.js';

import { 
  downloadFile, 
  listFiles, 
  BUCKETS 
} from './supabase.js';

// Get current directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config();

// Use /tmp directory for Vercel compatibility
const IS_VERCEL = process.env.VERCEL || process.env.NOW_REGION;
const DATA_DIR = IS_VERCEL ? os.tmpdir() : __dirname;

// Create Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files
app.use(express.static(__dirname));
app.use('/content', express.static(join(DATA_DIR, 'content')));
app.use('/generated_images', express.static(join(DATA_DIR, 'generated_images')));

// API Routes

// Get products
app.get('/api/products', async (req, res) => {
  try {
    const uptivity = getUptivityProducts();
    const custom = loadProductsDatabase();
    const allProducts = { ...uptivity };
    
    custom.forEach(product => {
      allProducts[product.name] = product.description;
    });
    
    res.json({ products: allProducts });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Generate industries
app.post('/api/industries', async (req, res) => {
  try {
    const { product, product_desc, num_industries } = req.body;
    const result = await generateIndustriesWithClaude(product, product_desc, num_industries);
    res.json(result);
  } catch (error) {
    console.error('Error generating industries:', error);
    res.status(500).json({ error: error.message });
  }
});

// Generate keywords
app.post('/api/keywords', async (req, res) => {
  try {
    const { product, product_desc, industry, num_keywords } = req.body;
    const result = await generateKeywordsWithClaude(product, product_desc, industry, num_keywords);
    res.json(result);
  } catch (error) {
    console.error('Error generating keywords:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get keyword statistics
app.post('/api/keyword-statistics', async (req, res) => {
  try {
    const { industry } = req.body;
    const result = await getKeywordStatistics(industry);
    res.json(result);
  } catch (error) {
    console.error('Error getting keyword statistics:', error);
    res.status(500).json({ error: error.message });
  }
});

// Scrape URL
app.post('/api/scrape-url', async (req, res) => {
  try {
    const { url } = req.body;
    const result = await scrapeUrlWithFirecrawl(url);
    res.json(result);
  } catch (error) {
    console.error('Error scraping URL:', error);
    res.status(500).json({ error: error.message });
  }
});

// Generate image
app.post('/api/generate-image', async (req, res) => {
  try {
    const { prompt, style } = req.body;
    const result = await generateImageWithDeepAI(prompt, style);
    res.json(result);
  } catch (error) {
    console.error('Error generating image:', error);
    res.status(500).json({ error: error.message });
  }
});

// Generate content
app.post('/api/generate-content', async (req, res) => {
  try {
    const { product, industry, keywords, scraped_data, linked_keywords } = req.body;
    const result = await generateContentWithClaude(product, industry, keywords, scraped_data, linked_keywords);
    res.json(result);
  } catch (error) {
    console.error('Error generating content:', error);
    res.status(500).json({ error: error.message });
  }
});

// Generate HTML blog
app.post('/api/generate-html-blog', async (req, res) => {
  try {
    const { product, industry, keywords, scraped_data, linked_keywords } = req.body;
    const result = await generateHtmlWithClaude(product, industry, keywords, linked_keywords, scraped_data);
    res.json(result);
  } catch (error) {
    console.error('Error generating HTML blog:', error);
    res.status(500).json({ error: error.message });
  }
});

// Serve content files
app.get('/content/:filename', async (req, res) => {
  try {
    const { filename } = req.params;
    const USE_SUPABASE = process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY;
    
    let content;
    if (USE_SUPABASE) {
      // For Supabase, redirect to the public URL
      const publicUrl = `${process.env.SUPABASE_URL}/storage/v1/object/public/${BUCKETS.CONTENT}/${filename}`;
      return res.redirect(publicUrl);
    } else {
      const filePath = join(DATA_DIR, 'content', filename);
      content = await fs.readFile(filePath, 'utf-8');
      res.type('html').send(content);
    }
  } catch (error) {
    console.error('Error serving content:', error);
    res.status(404).json({ error: 'Content not found' });
  }
});

// List generated content
app.get('/api/list-generated-content', async (req, res) => {
  try {
    const USE_SUPABASE = process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY;
    let htmlFiles = [];
    const contentList = [];
    
    if (USE_SUPABASE) {
      // List files from Supabase storage
      const files = await listFiles(BUCKETS.CONTENT);
      htmlFiles = files.filter(f => f.name.endsWith('.html')).map(f => ({ 
        name: f.name, 
        created_at: f.created_at,
        metadata: f.metadata 
      }));
      
      for (const file of htmlFiles) {
        // Parse filename for metadata
        const parts = file.name.replace('.html', '').split('_');
        const product = parts[0] || 'Unknown';
        const industry = parts[1] || 'Unknown';
        
        contentList.push({
          filename: file.name,
          product: product.charAt(0).toUpperCase() + product.slice(1),
          industry: industry.replace(/-/g, ' '),
          created: file.created_at,
          size: file.metadata?.size || 0,
          url: `/content/${file.name}`
        });
      }
    } else {
      const contentDir = join(DATA_DIR, 'content');
      const files = await fs.readdir(contentDir);
      
      const localHtmlFiles = files.filter(f => f.endsWith('.html'));
      
      for (const file of localHtmlFiles) {
        const filePath = join(contentDir, file);
        const stats = await fs.stat(filePath);
      
      // Parse filename for metadata
      const parts = file.replace('.html', '').split('_');
      const product = parts[0] || 'Unknown';
      const industry = parts[1] || 'Unknown';
      const dateStr = parts[2] || '';
      const timeStr = parts[3] || '';
      
      contentList.push({
        filename: file,
        product: product.charAt(0).toUpperCase() + product.slice(1),
        industry: industry.replace(/-/g, ' '),
        created: stats.mtime,
        size: stats.size,
        url: `/content/${file}`
      });
    }
    
    // Sort by creation date (newest first)
    contentList.sort((a, b) => new Date(b.created) - new Date(a.created));
    
    res.json({ files: contentList });
  } catch (error) {
    console.error('Error listing content:', error);
    res.status(500).json({ error: 'Failed to list content' });
  }
});

// Save settings
app.post('/api/save-settings', async (req, res) => {
  try {
    const settings = req.body;
    const settingsPath = join(DATA_DIR, 'settings.json');
    
    await fs.writeFile(settingsPath, JSON.stringify(settings, null, 2));
    res.json({ success: true, message: 'Settings saved successfully' });
  } catch (error) {
    console.error('Error saving settings:', error);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

// Load settings
app.get('/api/load-settings', async (req, res) => {
  try {
    const settingsPath = join(DATA_DIR, 'settings.json');
    
    try {
      const settings = await fs.readFile(settingsPath, 'utf-8');
      res.json(JSON.parse(settings));
    } catch {
      // Return default settings if file doesn't exist
      res.json({
        scraperType: 'basic',
        contentLength: 'medium',
        imageGeneration: true,
        imageStyle: 'modern'
      });
    }
  } catch (error) {
    console.error('Error loading settings:', error);
    res.status(500).json({ error: 'Failed to load settings' });
  }
});

// Product management
app.get('/api/products/manage', async (req, res) => {
  try {
    const products = loadProductsDatabase();
    res.json({ products });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

app.post('/api/products/create', async (req, res) => {
  try {
    const { name, description } = req.body;
    
    if (!name || !description) {
      return res.status(400).json({ error: 'Name and description are required' });
    }
    
    const products = loadProductsDatabase();
    
    // Check if product already exists
    if (products.some(p => p.name.toLowerCase() === name.toLowerCase())) {
      return res.status(400).json({ error: 'Product already exists' });
    }
    
    const newProduct = {
      id: Date.now().toString(),
      name,
      description,
      created_at: new Date().toISOString()
    };
    
    products.push(newProduct);
    saveProductsDatabase(products);
    
    res.json({ success: true, product: newProduct });
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

app.post('/api/products/update', async (req, res) => {
  try {
    const { id, name, description } = req.body;
    
    if (!id || !name || !description) {
      return res.status(400).json({ error: 'ID, name and description are required' });
    }
    
    const products = loadProductsDatabase();
    const productIndex = products.findIndex(p => p.id === id);
    
    if (productIndex === -1) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    products[productIndex] = {
      ...products[productIndex],
      name,
      description,
      updated_at: new Date().toISOString()
    };
    
    saveProductsDatabase(products);
    
    res.json({ success: true, product: products[productIndex] });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

app.post('/api/products/delete', async (req, res) => {
  try {
    const { id } = req.body;
    
    if (!id) {
      return res.status(400).json({ error: 'ID is required' });
    }
    
    const products = loadProductsDatabase();
    const filteredProducts = products.filter(p => p.id !== id);
    
    if (products.length === filteredProducts.length) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    saveProductsDatabase(filteredProducts);
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

app.post('/api/products/launch', async (req, res) => {
  try {
    const { product } = req.body;
    
    if (!product) {
      return res.status(400).json({ error: 'Product name is required' });
    }
    
    // Set environment variables for the product
    process.env.SELECTED_PRODUCT = product.name;
    process.env.SELECTED_PRODUCT_DESCRIPTION = product.description;
    
    res.json({ 
      success: true, 
      message: `Launching with ${product.name}`,
      env: {
        SELECTED_PRODUCT: product.name,
        SELECTED_PRODUCT_DESCRIPTION: product.description
      }
    });
  } catch (error) {
    console.error('Error launching product:', error);
    res.status(500).json({ error: 'Failed to launch product' });
  }
});

// Check API status
app.get('/api/check-api-status', async (req, res) => {
  try {
    const status = await checkApiStatus();
    res.json(status);
  } catch (error) {
    console.error('Error checking API status:', error);
    res.status(500).json({ error: 'Failed to check API status' });
  }
});

// Test endpoint
app.get('/api/test', (req, res) => {
  res.json({ 
    message: 'Blog Generation API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Linked keywords management
app.get('/api/linked-keywords', async (req, res) => {
  try {
    const keywords = loadLinkedKeywordsDatabase();
    res.json({ keywords });
  } catch (error) {
    console.error('Error fetching linked keywords:', error);
    res.status(500).json({ error: 'Failed to fetch linked keywords' });
  }
});

app.post('/api/linked-keywords', async (req, res) => {
  try {
    const { keyword, url, relevance, industry, product, category } = req.body;
    
    if (!keyword || !url) {
      return res.status(400).json({ error: 'Keyword and URL are required' });
    }
    
    const success = addLinkedKeyword(keyword, url, relevance, industry, product, category);
    
    if (success) {
      res.json({ success: true, message: 'Keyword added successfully' });
    } else {
      res.status(500).json({ error: 'Failed to add keyword' });
    }
  } catch (error) {
    console.error('Error adding linked keyword:', error);
    res.status(500).json({ error: 'Failed to add linked keyword' });
  }
});

app.delete('/api/linked-keywords/:keyword', async (req, res) => {
  try {
    const { keyword } = req.params;
    const keywords = loadLinkedKeywordsDatabase();
    
    delete keywords[keyword.toLowerCase()];
    
    const success = saveLinkedKeywordsDatabase(keywords);
    
    if (success) {
      res.json({ success: true, message: 'Keyword deleted successfully' });
    } else {
      res.status(500).json({ error: 'Failed to delete keyword' });
    }
  } catch (error) {
    console.error('Error deleting linked keyword:', error);
    res.status(500).json({ error: 'Failed to delete linked keyword' });
  }
});

app.post('/api/contextual-keywords', async (req, res) => {
  try {
    const { content, industry, product, limit } = req.body;
    const keywords = getContextualLinkedKeywords(content, industry, product, limit);
    res.json({ keywords });
  } catch (error) {
    console.error('Error getting contextual keywords:', error);
    res.status(500).json({ error: 'Failed to get contextual keywords' });
  }
});

// Serve the main HTML file
app.get('/', (req, res) => {
  res.sendFile(join(__dirname, 'index.html'));
});

// Export the app for Vercel
export default app;