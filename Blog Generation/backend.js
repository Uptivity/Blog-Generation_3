import fs from 'fs/promises';
import path from 'path';
import axios from 'axios';
import sharp from 'sharp';
import * as cheerio from 'cheerio';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import os from 'os';
import { 
  supabase, 
  BUCKETS, 
  uploadFile, 
  downloadFile,
  getProducts as getProductsFromDB,
  createProduct as createProductInDB,
  updateProduct as updateProductInDB,
  deleteProduct as deleteProductFromDB,
  getLinkedKeywords as getKeywordsFromDB,
  createLinkedKeyword as createKeywordInDB,
  updateLinkedKeyword as updateKeywordInDB,
  deleteLinkedKeyword as deleteKeywordFromDB,
  initializeSupabase
} from './supabase.js';

// Get current directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Initialize Supabase on module load
initializeSupabase().catch(console.error);

// Check if we should use Supabase
const USE_SUPABASE = process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY;

// Fallback file paths for local development without Supabase
const DATA_DIR = process.env.VERCEL ? os.tmpdir() : __dirname;
const PRODUCTS_FILE = path.join(DATA_DIR, 'products_database.json');
const LINKED_KEYWORDS_FILE = path.join(DATA_DIR, 'linked_keywords_database.json');

// Initialize API clients
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

// Product Database Functions
export async function loadProductsDatabase() {
  try {
    if (USE_SUPABASE) {
      return await getProductsFromDB();
    }
    
    // Fallback to file system
    const data = await fs.readFile(PRODUCTS_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    return parsed.products || [];
  } catch (error) {
    console.log('No products database found, returning empty array');
    return [];
  }
}

export async function saveProductsDatabase(productsList) {
  try {
    if (USE_SUPABASE) {
      // Supabase handles individual operations, not bulk save
      // This function is mainly for compatibility
      return true;
    }
    
    // Fallback to file system
    const data = {
      products: productsList,
      last_updated: new Date().toISOString()
    };
    await fs.writeFile(PRODUCTS_FILE, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error('Error saving products database:', error);
    return false;
  }
}

// Linked Keywords Database Functions
export async function loadLinkedKeywordsDatabase() {
  try {
    if (USE_SUPABASE) {
      return await getKeywordsFromDB();
    }
    
    // Fallback to file system
    const data = await fs.readFile(LINKED_KEYWORDS_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    return parsed.linked_keywords || {};
  } catch (error) {
    console.log('No linked keywords database found, returning empty object');
    return {};
  }
}

export async function saveLinkedKeywordsDatabase(keywordsDict) {
  try {
    if (USE_SUPABASE) {
      // Supabase handles individual operations
      return true;
    }
    
    // Fallback to file system
    let existingData = {};
    try {
      const existing = await fs.readFile(LINKED_KEYWORDS_FILE, 'utf-8');
      existingData = JSON.parse(existing);
    } catch {}
    
    const data = {
      linked_keywords: keywordsDict,
      categories: existingData.categories || {},
      last_updated: new Date().toISOString()
    };
    
    await fs.writeFile(LINKED_KEYWORDS_FILE, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error('Error saving linked keywords database:', error);
    return false;
  }
}

export async function addLinkedKeyword(keyword, url, relevance = null, industry = null, product = null, category = 'custom') {
  try {
    if (USE_SUPABASE) {
      const keywordData = {
        url,
        relevance: relevance || [],
        industry: industry || ['all'],
        product: product || '',
        category,
        created_at: new Date().toISOString(),
        usage_count: 0
      };
      
      return await createKeywordInDB(keyword, keywordData);
    }
    
    // Fallback to file system
    const keywordsDb = await loadLinkedKeywordsDatabase();
    
    const keywordData = {
      url,
      relevance: relevance || [],
      industry: industry || ['all'],
      product: product || '',
      category,
      created_at: new Date().toISOString(),
      usage_count: 0
    };
    
    keywordsDb[keyword.toLowerCase()] = keywordData;
    
    return await saveLinkedKeywordsDatabase(keywordsDb);
  } catch (error) {
    console.error('Error adding linked keyword:', error);
    return false;
  }
}

export function getContextualLinkedKeywords(content, industry = null, product = null, limit = 10) {
  try {
    const keywordsDb = loadLinkedKeywordsDatabase();
    if (Object.keys(keywordsDb).length === 0) {
      return {};
    }
    
    const contentLower = content?.toLowerCase() || '';
    const industryLower = industry?.toLowerCase() || '';
    const productLower = product?.toLowerCase() || '';
    
    const scoredKeywords = [];
    
    for (const [keyword, data] of Object.entries(keywordsDb)) {
      let score = 0;
      
      if (contentLower.includes(keyword)) {
        score += 10;
      }
      
      for (const relevanceTerm of (data.relevance || [])) {
        if (contentLower.includes(relevanceTerm.toLowerCase())) {
          score += 3;
        }
      }
      
      const keywordIndustries = (data.industry || []).map(ind => ind.toLowerCase());
      if (industryLower && (keywordIndustries.includes(industryLower) || keywordIndustries.includes('all'))) {
        score += 5;
      }
      
      if (productLower && (data.product || '').toLowerCase().includes(productLower)) {
        score += 7;
      }
      
      const usageCount = data.usage_count || 0;
      score += Math.min(usageCount * 0.1, 2);
      
      if (score > 0) {
        scoredKeywords.push({ keyword, url: data.url, score });
      }
    }
    
    scoredKeywords.sort((a, b) => b.score - a.score);
    
    const result = {};
    for (const item of scoredKeywords.slice(0, limit)) {
      result[item.keyword] = item.url;
    }
    
    return result;
  } catch (error) {
    console.error('Error getting contextual keywords:', error);
    return {};
  }
}

export async function updateKeywordUsage(keyword) {
  try {
    if (USE_SUPABASE) {
      await updateKeywordInDB(keyword, { 
        usage_count: { increment: 1 } 
      });
    } else {
      const keywordsDb = await loadLinkedKeywordsDatabase();
      const keywordLower = keyword.toLowerCase();
      
      if (keywordsDb[keywordLower]) {
        keywordsDb[keywordLower].usage_count = (keywordsDb[keywordLower].usage_count || 0) + 1;
        await saveLinkedKeywordsDatabase(keywordsDb);
      }
    }
  } catch (error) {
    console.error('Error updating keyword usage:', error);
  }
}

// Default Uptivity Products
export function getUptivityProducts() {
  return {
    "JustSell": "JustSell is a complete e-commerce platform built for both B2B and B2C businesses. It supports online retail shops, wholesale portals, integrated EPOS, hire & rental systems, and mobile ordering apps. Designed to simplify sales, it handles product listings, customer accounts, discount rules, memberships, and payment processing.",
    "MaintainPad": "MaintainPad is a CMMS (Computerised Maintenance Management System) for asset-heavy businesses. It helps track equipment, schedule preventive maintenance, assign work orders, log inspections, and manage contractors. Ideal for reducing downtime and extending the life of machinery, vehicles, and facilities.",
    "Attendance Rota": "Attendance Rota is a workforce scheduling and attendance tool. It makes it easy to plan staff shifts, log clock-ins/outs, manage holidays, and track overtime. The system improves team organisation, prevents rota clashes, and gives managers visibility into staffing costs.",
    "BeHeard": "BeHeard is a feedback and reporting tool that gives employees or customers a simple way to raise issues, share ideas, or report incidents. Managers can collect insights in real-time, act on suggestions, and track resolution, improving communication and workplace culture.",
    "Chekki": "Chekki is a digital checklist platform to standardise and track daily tasks, safety inspections, and compliance routines. It replaces paper checklists with mobile-friendly forms, timestamps, and completion history, ensuring nothing is missed and compliance records are always audit-ready.",
    "Delivity": "Delivity is a delivery management system for businesses handling their own logistics. It helps plan routes, track drivers in real-time, capture proof of delivery, and send customer notifications. Perfect for retailers, wholesalers, or service businesses managing their own fleet.",
    "Field Service": "Field Service is a job management tool for companies with mobile workforces. It schedules appointments, tracks engineers, manages job sheets, and handles invoicing. Built for service industries like HVAC, plumbing, and maintenance contractors to streamline field operations.",
    "YourBrand": "YourBrand is a white-label platform builder that lets businesses create custom-branded apps and portals. It provides the technical infrastructure while allowing full brand customisation, user management, and feature selection. Ideal for companies wanting their own software without development costs.",
    "YouDo": "YouDo is a task and project management platform designed for service-based businesses. It helps manage client projects, track time, handle approvals, and generate invoices. Perfect for agencies, consultancies, and professional service firms needing to organise client work and billable hours."
  };
}

// API Functions

// Scrape URL with basic scraping (simplified version)
export async function scrapeUrlWithFirecrawl(url) {
  try {
    console.log(`Scraping URL: ${url}`);
    
    // Basic web scraping using axios and cheerio
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 30000
    });
    
    const $ = cheerio.load(response.data);
    
    // Extract text content
    const title = $('title').text() || 'No title';
    const description = $('meta[name="description"]').attr('content') || '';
    
    // Remove script and style elements
    $('script, style').remove();
    
    // Extract main content
    let content = '';
    const contentSelectors = ['main', 'article', '[role="main"]', '#content', '.content'];
    
    for (const selector of contentSelectors) {
      const element = $(selector);
      if (element.length) {
        content = element.text();
        break;
      }
    }
    
    // Fallback to body if no content found
    if (!content) {
      content = $('body').text();
    }
    
    // Clean and truncate content
    content = content.replace(/\s+/g, ' ').trim();
    const maxLength = 5000;
    if (content.length > maxLength) {
      content = content.substring(0, maxLength) + '...';
    }
    
    const result = {
      title,
      description,
      content,
      url,
      timestamp: new Date().toISOString()
    };
    
    // Save scraped data
    const filename = `scraped_${url.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.json`;
    
    if (USE_SUPABASE) {
      await uploadFile(BUCKETS.SCRAPED, filename, JSON.stringify(result, null, 2), 'application/json');
    } else {
      const scrapedDir = path.join(DATA_DIR, 'scraped_data');
      await fs.mkdir(scrapedDir, { recursive: true });
      const filepath = path.join(scrapedDir, filename);
      await fs.writeFile(filepath, JSON.stringify(result, null, 2));
    }
    
    return {
      success: true,
      data: result,
      filename
    };
  } catch (error) {
    console.error('Error scraping URL:', error);
    return {
      success: false,
      error: error.message,
      data: {
        title: 'Error scraping',
        description: 'Failed to scrape the URL',
        content: `Error: ${error.message}`,
        url
      }
    };
  }
}

// Generate image with DeepAI API
export async function generateImageWithDeepAI(prompt, style = 'modern') {
  try {
    console.log(`Generating image with prompt: ${prompt}`);
    
    const response = await axios.post('https://api.deepai.org/api/text2img', 
      {
        text: prompt,
        style: style
      },
      {
        headers: {
          'api-key': process.env.DEEPAI_API_KEY
        }
      }
    );
    
    if (response.data && response.data.output_url) {
      // Download the image
      const imageResponse = await axios.get(response.data.output_url, {
        responseType: 'arraybuffer'
      });
      
      const imageBuffer = Buffer.from(imageResponse.data);
      
      // Save original and WebP versions
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const baseFilename = `deepai_${timestamp}`;
      
      let jpgPath, webpPath;
      
      if (USE_SUPABASE) {
        // Upload to Supabase
        const jpgResult = await uploadFile(BUCKETS.IMAGES, `${baseFilename}.jpg`, imageBuffer, 'image/jpeg');
        jpgPath = jpgResult.url;
        
        // Convert to WebP
        const webpBuffer = await sharp(imageBuffer).webp({ quality: 80 }).toBuffer();
        const webpResult = await uploadFile(BUCKETS.IMAGES, `${baseFilename}.webp`, webpBuffer, 'image/webp');
        webpPath = webpResult.url;
      } else {
        // Save to file system
        const imagesDir = path.join(DATA_DIR, 'generated_images');
        await fs.mkdir(imagesDir, { recursive: true });
        
        jpgPath = path.join(imagesDir, `${baseFilename}.jpg`);
        await fs.writeFile(jpgPath, imageBuffer);
        
        webpPath = path.join(imagesDir, `${baseFilename}.webp`);
        await sharp(imageBuffer)
          .webp({ quality: 80 })
          .toFile(webpPath);
      }
      
      return {
        success: true,
        image_url: response.data.output_url,
        local_path: jpgPath,
        webp_path: webpPath,
        filename: `${baseFilename}.jpg`
      };
    }
    
    throw new Error('No image URL in response');
  } catch (error) {
    console.error('Error generating image:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Generate content with Claude
export async function generateContentWithClaude(product, industry, keywords, scrapedData, linkedKeywords = {}) {
  try {
    const message = await anthropic.messages.create({
      model: 'claude-3-haiku-20240307',
      max_tokens: 4000,
      temperature: 0.7,
      system: `You are a professional content writer creating engaging blog posts for businesses. 
Write in a conversational yet professional tone. Focus on practical value and real-world applications.`,
      messages: [{
        role: 'user',
        content: `Create a blog post about ${product} for the ${industry} industry.

Keywords to include naturally: ${keywords.join(', ')}

Reference content:
${scrapedData}

Please write an engaging blog post (1500-2000 words) that:
1. Addresses real pain points in the ${industry} industry
2. Shows how ${product} provides solutions
3. Includes practical examples and benefits
4. Uses keywords naturally throughout
5. Has a compelling introduction and conclusion`
      }]
    });
    
    return {
      success: true,
      content: message.content[0].text,
      model: 'claude-3-haiku',
      tokens: message.usage?.output_tokens || 0
    };
  } catch (error) {
    console.error('Error generating content with Claude:', error);
    
    // Fallback to OpenAI
    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [{
          role: 'system',
          content: 'You are a professional content writer creating engaging blog posts for businesses.'
        }, {
          role: 'user',
          content: `Create a blog post about ${product} for the ${industry} industry. Include these keywords: ${keywords.join(', ')}`
        }],
        max_tokens: 2000,
        temperature: 0.7
      });
      
      return {
        success: true,
        content: completion.choices[0].message.content,
        model: 'gpt-3.5-turbo',
        tokens: completion.usage?.total_tokens || 0
      };
    } catch (openaiError) {
      console.error('Error with OpenAI fallback:', openaiError);
      throw openaiError;
    }
  }
}

// Generate HTML blog with Claude
export async function generateHtmlWithClaude(productName, industry, keywordsList, linkedKeywords = {}, scrapedData = '') {
  try {
    console.log(`Generating HTML blog for ${productName} in ${industry}`);
    
    // Get product description
    const uptivityProducts = getUptivityProducts();
    const customProducts = await loadProductsDatabase();
    
    let productDesc = uptivityProducts[productName];
    if (!productDesc) {
      const customProduct = customProducts.find(p => p.name === productName);
      productDesc = customProduct?.description || productName;
    }
    
    // Get contextual keywords
    const contextualKeywords = getContextualLinkedKeywords(
      `${productName} ${industry} ${keywordsList.join(' ')} ${scrapedData}`,
      industry,
      productName,
      15
    );
    
    // Merge keywords
    const allLinkedKeywords = { ...contextualKeywords, ...linkedKeywords };
    
    // Generate content
    const contentResult = await generateContentWithClaude(
      productName,
      industry,
      keywordsList,
      scrapedData,
      allLinkedKeywords
    );
    
    if (!contentResult.success) {
      throw new Error(contentResult.error || 'Failed to generate content');
    }
    
    // Create HTML structure
    const htmlContent = createHtmlBlog(
      productName,
      industry,
      contentResult.content,
      keywordsList,
      allLinkedKeywords
    );
    
    // Save the HTML file
    const timestamp = new Date().toISOString().replace(/[:.]/g, '').split('T')[0];
    const timeStr = new Date().toTimeString().split(' ')[0].replace(/:/g, '');
    const filename = `${productName.toLowerCase().replace(/\s+/g, '_')}_${industry.toLowerCase().replace(/\s+/g, '_')}_${timestamp}_${timeStr}.html`;
    
    let filepath;
    if (USE_SUPABASE) {
      const uploadResult = await uploadFile(BUCKETS.CONTENT, filename, htmlContent, 'text/html');
      filepath = uploadResult.url;
    } else {
      const contentDir = path.join(DATA_DIR, 'content');
      await fs.mkdir(contentDir, { recursive: true });
      filepath = path.join(contentDir, filename);
      await fs.writeFile(filepath, htmlContent);
    }
    
    // Update keyword usage
    for (const keyword of Object.keys(allLinkedKeywords)) {
      await updateKeywordUsage(keyword);
    }
    
    const stats = await fs.stat(filepath);
    
    return {
      success: true,
      filename,
      filepath,
      file_size: stats.size,
      content_preview: contentResult.content.substring(0, 200) + '...',
      linked_keywords_used: Object.keys(allLinkedKeywords).length,
      contextual_keywords: Object.keys(contextualKeywords).length,
      model_used: contentResult.model
    };
  } catch (error) {
    console.error('Error generating HTML blog:', error);
    throw error;
  }
}

// Helper function to create HTML blog structure
function createHtmlBlog(productName, industry, content, keywords, linkedKeywords) {
  // Process content to add linked keywords
  let processedContent = content;
  
  for (const [keyword, url] of Object.entries(linkedKeywords)) {
    const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
    processedContent = processedContent.replace(regex, `<a href="${url}" target="_blank" rel="noopener" class="linked-keyword">${keyword}</a>`);
  }
  
  // Convert markdown-style content to HTML
  processedContent = processedContent
    .split('\n\n')
    .map(paragraph => {
      if (paragraph.startsWith('#')) {
        const level = paragraph.match(/^#+/)[0].length;
        const text = paragraph.replace(/^#+\s*/, '');
        return `<h${level}>${text}</h${level}>`;
      } else if (paragraph.trim()) {
        return `<p>${paragraph}</p>`;
      }
      return '';
    })
    .join('\n');
  
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${productName} for ${industry} - Uptivity Solutions</title>
    <meta name="description" content="Discover how ${productName} can transform your ${industry} operations. Learn about best practices, implementation strategies, and real-world benefits.">
    <meta name="keywords" content="${keywords.join(', ')}">
    
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f5f5f5;
        }
        
        .container {
            background-color: white;
            padding: 40px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        
        h1 {
            color: #2EA3F2;
            font-size: 2.5em;
            margin-bottom: 0.5em;
        }
        
        h2 {
            color: #1e7bb8;
            margin-top: 1.5em;
        }
        
        h3 {
            color: #333;
            margin-top: 1.2em;
        }
        
        p {
            margin-bottom: 1em;
        }
        
        a {
            color: #2EA3F2;
            text-decoration: none;
        }
        
        a:hover {
            text-decoration: underline;
        }
        
        .linked-keyword {
            font-weight: 600;
            color: #2693d9;
        }
        
        .meta {
            color: #666;
            font-size: 0.9em;
            margin-bottom: 2em;
            padding-bottom: 1em;
            border-bottom: 1px solid #eee;
        }
        
        .cta {
            background-color: #2EA3F2;
            color: white;
            padding: 15px 30px;
            border-radius: 5px;
            display: inline-block;
            margin-top: 2em;
            text-decoration: none;
            font-weight: bold;
        }
        
        .cta:hover {
            background-color: #2693d9;
            text-decoration: none;
        }
        
        @media (max-width: 768px) {
            .container {
                padding: 20px;
            }
            
            h1 {
                font-size: 2em;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>${productName} Solutions for the ${industry} Industry</h1>
        <div class="meta">
            Published on ${new Date().toLocaleDateString()} | ${Math.ceil(content.split(' ').length / 200)} min read
        </div>
        
        ${processedContent}
        
        <a href="https://uptivity.co.uk" class="cta">Learn More About ${productName}</a>
    </div>
</body>
</html>`;
}

// Generate industries with Claude
export async function generateIndustriesWithClaude(product, productDesc, numIndustries = 5) {
  try {
    const message = await anthropic.messages.create({
      model: 'claude-3-haiku-20240307',
      max_tokens: 1000,
      temperature: 0.8,
      system: 'You are a business analyst identifying relevant industries for software products.',
      messages: [{
        role: 'user',
        content: `For the product "${product}" with description: "${productDesc}"
        
Generate ${numIndustries} relevant industries that would benefit from this product.
Format your response as a simple list, one industry per line.
Be specific and realistic.`
      }]
    });
    
    const industries = message.content[0].text
      .split('\n')
      .filter(line => line.trim())
      .map(line => line.replace(/^[-*•]\s*/, '').trim())
      .filter(industry => industry.length > 0);
    
    return {
      success: true,
      industries: industries.slice(0, numIndustries)
    };
  } catch (error) {
    console.error('Error generating industries:', error);
    
    // Fallback industries
    return {
      success: true,
      industries: ['Manufacturing', 'Retail', 'Healthcare', 'Logistics', 'Professional Services']
    };
  }
}

// Generate keywords with Claude
export async function generateKeywordsWithClaude(product, productDesc, industry, numKeywords = 10) {
  try {
    const message = await anthropic.messages.create({
      model: 'claude-3-haiku-20240307',
      max_tokens: 1000,
      temperature: 0.7,
      system: 'You are an SEO expert generating relevant keywords for content marketing.',
      messages: [{
        role: 'user',
        content: `For the product "${product}" in the "${industry}" industry:
Product description: "${productDesc}"

Generate ${numKeywords} relevant SEO keywords that would be valuable for blog content.
Include a mix of:
- Industry-specific terms
- Problem/solution keywords
- Feature-related keywords
- Long-tail keywords

Format as a simple list, one keyword per line.`
      }]
    });
    
    const keywords = message.content[0].text
      .split('\n')
      .filter(line => line.trim())
      .map(line => line.replace(/^[-*•]\s*/, '').trim())
      .filter(keyword => keyword.length > 0);
    
    return {
      success: true,
      keywords: keywords.slice(0, numKeywords)
    };
  } catch (error) {
    console.error('Error generating keywords:', error);
    
    // Fallback keywords
    return {
      success: true,
      keywords: [
        `${product} ${industry}`,
        `${industry} management software`,
        `${industry} automation`,
        `${industry} efficiency`,
        'digital transformation'
      ]
    };
  }
}

// Get keyword statistics
export async function getKeywordStatistics(industry = null) {
  try {
    const keywordsDb = await loadLinkedKeywordsDatabase();
    
    let relevantKeywords = Object.entries(keywordsDb);
    
    if (industry) {
      relevantKeywords = relevantKeywords.filter(([_, data]) => {
        const industries = (data.industry || []).map(i => i.toLowerCase());
        return industries.includes('all') || industries.includes(industry.toLowerCase());
      });
    }
    
    const stats = {
      total_keywords: relevantKeywords.length,
      by_category: {},
      most_used: [],
      by_industry: {}
    };
    
    // Calculate statistics
    for (const [keyword, data] of relevantKeywords) {
      // By category
      const category = data.category || 'uncategorized';
      stats.by_category[category] = (stats.by_category[category] || 0) + 1;
      
      // By industry
      for (const ind of (data.industry || [])) {
        stats.by_industry[ind] = (stats.by_industry[ind] || 0) + 1;
      }
      
      // Most used
      stats.most_used.push({
        keyword,
        usage_count: data.usage_count || 0,
        url: data.url
      });
    }
    
    // Sort most used
    stats.most_used.sort((a, b) => b.usage_count - a.usage_count);
    stats.most_used = stats.most_used.slice(0, 10);
    
    return {
      success: true,
      statistics: stats
    };
  } catch (error) {
    console.error('Error getting keyword statistics:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Check API status
export async function checkApiStatus() {
  const status = {
    openai: false,
    anthropic: false,
    deepai: false,
    timestamp: new Date().toISOString()
  };
  
  // Check OpenAI
  if (process.env.OPENAI_API_KEY) {
    try {
      await openai.models.list();
      status.openai = true;
    } catch (error) {
      console.error('OpenAI API check failed:', error.message);
    }
  }
  
  // Check Anthropic
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      // Simple test message
      await anthropic.messages.create({
        model: 'claude-3-haiku-20240307',
        max_tokens: 10,
        messages: [{ role: 'user', content: 'Hi' }]
      });
      status.anthropic = true;
    } catch (error) {
      console.error('Anthropic API check failed:', error.message);
    }
  }
  
  // Check DeepAI
  if (process.env.DEEPAI_API_KEY) {
    try {
      const response = await axios.get('https://api.deepai.org/api_status', {
        headers: { 'api-key': process.env.DEEPAI_API_KEY }
      });
      status.deepai = response.status === 200;
    } catch (error) {
      console.error('DeepAI API check failed:', error.message);
    }
  }
  
  return status;
}