import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL || 'https://iadgumagqplqagsdiqki.supabase.co';
const supabaseKey = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlhZGd1bWFncXBscWFnc2RpcWtpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTczMzU1MzcsImV4cCI6MjA3MjkxMTUzN30.XRkm-qoAs5EosxITqChYIgNs2tvl5ozuM9UXS4ZQasY';

export const supabase = createClient(supabaseUrl, supabaseKey);

// Storage bucket names
export const BUCKETS = {
  CONTENT: 'blog-content',
  IMAGES: 'generated-images',
  SCRAPED: 'scraped-data'
};

// Database table names
export const TABLES = {
  PRODUCTS: 'products',
  LINKED_KEYWORDS: 'linked_keywords',
  SETTINGS: 'settings'
};

// Initialize storage buckets
export async function initializeStorage() {
  try {
    // Create buckets if they don't exist
    const buckets = [
      { name: BUCKETS.CONTENT, public: true },
      { name: BUCKETS.IMAGES, public: true },
      { name: BUCKETS.SCRAPED, public: false }
    ];

    for (const bucket of buckets) {
      const { data, error } = await supabase.storage.createBucket(bucket.name, {
        public: bucket.public
      });
      
      if (error && error.message !== 'Bucket already exists') {
        console.error(`Error creating bucket ${bucket.name}:`, error);
      }
    }

    console.log('Storage buckets initialized');
  } catch (error) {
    console.error('Error initializing storage:', error);
  }
}

// Upload file to storage
export async function uploadFile(bucketName, fileName, fileContent, contentType = 'text/html') {
  try {
    // Convert string content to Blob if necessary
    let fileBlob;
    if (typeof fileContent === 'string') {
      fileBlob = new Blob([fileContent], { type: contentType });
    } else if (Buffer.isBuffer(fileContent)) {
      fileBlob = fileContent;
    } else {
      fileBlob = fileContent;
    }

    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(fileName, fileBlob, {
        contentType,
        upsert: true
      });

    if (error) throw error;

    // Get public URL if bucket is public
    if (bucketName !== BUCKETS.SCRAPED) {
      const { data: { publicUrl } } = supabase.storage
        .from(bucketName)
        .getPublicUrl(fileName);
      
      return { path: data.path, url: publicUrl };
    }

    return { path: data.path };
  } catch (error) {
    console.error('Error uploading file:', error);
    throw error;
  }
}

// Download file from storage
export async function downloadFile(bucketName, fileName) {
  try {
    const { data, error } = await supabase.storage
      .from(bucketName)
      .download(fileName);

    if (error) throw error;

    // Convert blob to text for HTML/JSON files
    const text = await data.text();
    return text;
  } catch (error) {
    console.error('Error downloading file:', error);
    throw error;
  }
}

// List files in bucket
export async function listFiles(bucketName, path = '') {
  try {
    const { data, error } = await supabase.storage
      .from(bucketName)
      .list(path, {
        limit: 100,
        offset: 0
      });

    if (error) throw error;

    return data || [];
  } catch (error) {
    console.error('Error listing files:', error);
    return [];
  }
}

// Database operations

// Products
export async function getProducts() {
  try {
    const { data, error } = await supabase
      .from(TABLES.PRODUCTS)
      .select('*')
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error fetching products:', error);
    return [];
  }
}

export async function createProduct(product) {
  try {
    const { data, error } = await supabase
      .from(TABLES.PRODUCTS)
      .insert([product])
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error creating product:', error);
    throw error;
  }
}

export async function updateProduct(id, updates) {
  try {
    const { data, error } = await supabase
      .from(TABLES.PRODUCTS)
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error updating product:', error);
    throw error;
  }
}

export async function deleteProduct(id) {
  try {
    const { error } = await supabase
      .from(TABLES.PRODUCTS)
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error deleting product:', error);
    throw error;
  }
}

// Linked Keywords
export async function getLinkedKeywords() {
  try {
    const { data, error } = await supabase
      .from(TABLES.LINKED_KEYWORDS)
      .select('*')
      .order('keyword', { ascending: true });

    if (error) throw error;
    
    // Convert array to object format for compatibility
    const keywordsObj = {};
    (data || []).forEach(item => {
      keywordsObj[item.keyword.toLowerCase()] = {
        url: item.url,
        relevance: item.relevance || [],
        industry: item.industry || ['all'],
        product: item.product || '',
        category: item.category || 'custom',
        created_at: item.created_at,
        usage_count: item.usage_count || 0
      };
    });
    
    return keywordsObj;
  } catch (error) {
    console.error('Error fetching linked keywords:', error);
    return {};
  }
}

export async function createLinkedKeyword(keyword, data) {
  try {
    const { error } = await supabase
      .from(TABLES.LINKED_KEYWORDS)
      .insert([{
        keyword: keyword.toLowerCase(),
        url: data.url,
        relevance: data.relevance,
        industry: data.industry,
        product: data.product,
        category: data.category,
        usage_count: 0
      }]);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error creating linked keyword:', error);
    throw error;
  }
}

export async function updateLinkedKeyword(keyword, updates) {
  try {
    const { error } = await supabase
      .from(TABLES.LINKED_KEYWORDS)
      .update(updates)
      .eq('keyword', keyword.toLowerCase());

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error updating linked keyword:', error);
    throw error;
  }
}

export async function deleteLinkedKeyword(keyword) {
  try {
    const { error } = await supabase
      .from(TABLES.LINKED_KEYWORDS)
      .delete()
      .eq('keyword', keyword.toLowerCase());

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error deleting linked keyword:', error);
    throw error;
  }
}

// Settings
export async function getSettings() {
  try {
    const { data, error } = await supabase
      .from(TABLES.SETTINGS)
      .select('*')
      .single();

    if (error && error.code === 'PGRST116') {
      // No settings found, return defaults
      return {
        scraperType: 'basic',
        contentLength: 'medium',
        imageGeneration: true,
        imageStyle: 'modern'
      };
    }

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error fetching settings:', error);
    return {
      scraperType: 'basic',
      contentLength: 'medium',
      imageGeneration: true,
      imageStyle: 'modern'
    };
  }
}

export async function saveSettings(settings) {
  try {
    const { error } = await supabase
      .from(TABLES.SETTINGS)
      .upsert([{ id: 1, ...settings }]);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error saving settings:', error);
    throw error;
  }
}

// Initialize database tables
export async function initializeDatabase() {
  try {
    // This would normally be done via Supabase migrations
    // For now, we'll assume tables are created via Supabase dashboard
    console.log('Database tables should be created via Supabase dashboard');
    console.log('Required tables:');
    console.log('- products (id, name, description, created_at, updated_at)');
    console.log('- linked_keywords (id, keyword, url, relevance, industry, product, category, usage_count, created_at)');
    console.log('- settings (id, scraperType, contentLength, imageGeneration, imageStyle, updated_at)');
  } catch (error) {
    console.error('Error initializing database:', error);
  }
}

// Initialize everything
export async function initializeSupabase() {
  await initializeStorage();
  await initializeDatabase();
}