#!/usr/bin/env node

import dotenv from 'dotenv';
import readline from 'readline';
import { 
  generateHtmlWithClaude, 
  getUptivityProducts,
  loadProductsDatabase 
} from './backend.js';

// Load environment variables
dotenv.config();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function generateBlogInteractive() {
  console.log('🚀 Blog Generation Tool');
  console.log('='.repeat(30));
  
  try {
    // Get user input
    console.log('\n📋 Enter blog details:');
    
    let product = await question('Product (e.g., MaintainPad, JustSell): ');
    product = product.trim() || 'MaintainPad';
    console.log(`Using: ${product}`);
    
    let industry = await question('Industry (e.g., Manufacturing, E-commerce): ');
    industry = industry.trim() || 'Manufacturing';
    console.log(`Using: ${industry}`);
    
    const keywordsInput = await question('Primary keywords (comma-separated): ');
    const keywordsList = keywordsInput 
      ? keywordsInput.split(',').map(k => k.trim())
      : ['maintenance', 'CMMS'];
    
    console.log(`\n🎯 Configuration:`);
    console.log(`   Product: ${product}`);
    console.log(`   Industry: ${industry}`);
    console.log(`   Keywords: ${keywordsList.join(', ')}`);
    
    // Sample content
    const scrapedData = `
# ${industry} Guide for ${product}

## Introduction
This comprehensive guide covers best practices for ${industry.toLowerCase()} operations.

## Key Benefits
- Improved efficiency
- Better organization
- Cost reduction
- Enhanced productivity

## Implementation Strategy
1. Assess current needs
2. Plan implementation
3. Train users
4. Monitor results

## Technology Solutions
Modern platforms provide comprehensive solutions for ${industry.toLowerCase()} challenges.

## Best Practices
Success requires combining the right tools with proper processes.

## Conclusion
Implementing the right solution can transform your ${industry.toLowerCase()} operations.
    `;
    
    // Generate blog
    console.log(`\n⏳ Generating blog...`);
    
    const result = await generateHtmlWithClaude(
      product,
      industry,
      keywordsList,
      {}, // Will use contextual keywords
      scrapedData
    );
    
    console.log(`✅ Blog generated successfully!`);
    console.log(`   📄 File: ${result.filename}`);
    console.log(`   📏 Size: ${result.file_size.toLocaleString()} bytes`);
    console.log(`   🔗 Keywords used: ${result.linked_keywords_used || 'N/A'}`);
    console.log(`   🎯 Contextual: ${result.contextual_keywords || 'N/A'}`);
    
    rl.close();
    return result;
    
  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
    rl.close();
    return null;
  }
}

async function generateBlogQuick() {
  console.log('🚀 Quick Blog Generation');
  
  const configs = [
    { product: 'MaintainPad', industry: 'Manufacturing', keywords: ['maintenance', 'CMMS', 'equipment tracking'] },
    { product: 'JustSell', industry: 'E-commerce', keywords: ['online sales', 'inventory', 'B2B platform'] },
    { product: 'Chekki', industry: 'Food Service', keywords: ['safety checks', 'compliance', 'digital checklists'] }
  ];
  
  for (const config of configs) {
    console.log(`\n📝 Generating: ${config.product} for ${config.industry}`);
    
    try {
      const result = await generateHtmlWithClaude(
        config.product,
        config.industry,
        config.keywords,
        {},
        `Industry-specific content for ${config.industry} using ${config.product}`
      );
      
      console.log(`   ✅ Success: ${result.filename}`);
    } catch (error) {
      console.error(`   ❌ Error: ${error.message}`);
    }
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--quick')) {
    await generateBlogQuick();
  } else if (args.includes('--help')) {
    console.log(`
Blog Generation Tool

Usage:
  node generate-blog.js          # Interactive mode
  node generate-blog.js --quick  # Generate sample blogs
  node generate-blog.js --help   # Show this help
    `);
  } else {
    await generateBlogInteractive();
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { generateBlogInteractive, generateBlogQuick };