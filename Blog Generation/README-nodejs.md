# Blog Generation Tool - Node.js Version

This is the Node.js/Vercel-compatible version of the Blog Generation Tool, converted from the original Python implementation.

## Setup

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Environment Variables**
   Copy `.env.example` to `.env` and add your API keys:
   ```bash
   cp .env.example .env
   ```
   
   Required API keys:
   - `OPENAI_API_KEY` - OpenAI API key
   - `ANTHROPIC_API_KEY` - Anthropic Claude API key
   - `DEEPAI_API_KEY` - DeepAI API key for image generation

3. **Run Locally**
   ```bash
   npm start
   ```
   
   The server will start on http://localhost:3000

## Deployment to Vercel

1. **Install Vercel CLI** (if not already installed)
   ```bash
   npm i -g vercel
   ```

2. **Deploy**
   ```bash
   vercel
   ```
   
   Follow the prompts to:
   - Link to your Vercel account
   - Create a new project or link to existing
   - Configure environment variables

3. **Add Environment Variables in Vercel**
   - Go to your project settings in Vercel dashboard
   - Navigate to Environment Variables
   - Add the same API keys from your `.env` file

## Project Structure

- `server.js` - Main Express server with all API endpoints
- `backend.js` - Core business logic and API integrations
- `index.html` - React-based frontend application
- `generate-blog.js` - CLI tool for blog generation
- `package.json` - Node.js dependencies and scripts
- `vercel.json` - Vercel deployment configuration

## API Endpoints

All original Python endpoints have been preserved:

- `GET /api/products` - Get available products
- `POST /api/industries` - Generate industries for a product
- `POST /api/keywords` - Generate keywords for product/industry
- `POST /api/scrape-url` - Scrape content from URL
- `POST /api/generate-html-blog` - Generate complete blog
- `GET /api/list-generated-content` - List generated blogs
- `POST /api/linked-keywords` - Manage linked keywords
- And more...

## Features Maintained

- ✅ All API endpoints work identically
- ✅ Frontend remains unchanged
- ✅ Database files (JSON) are compatible
- ✅ Generated content format is identical
- ✅ All business logic preserved

## CLI Usage

Generate blogs from command line:

```bash
node generate-blog.js          # Interactive mode
node generate-blog.js --quick  # Generate sample blogs
node generate-blog.js --help   # Show help
```

## Notes

- File size limit for Vercel: 50MB per file
- Function timeout: 60 seconds (configured in vercel.json)
- Static files (images, content) are served directly
- All generated content is stored in `/content` directory

## Troubleshooting

1. **API Keys Not Working**
   - Ensure all API keys are correctly set in Vercel environment variables
   - Check API status at `/api/check-api-status`

2. **Deployment Issues**
   - Verify Node.js version is 18+ 
   - Check Vercel build logs for errors
   - Ensure all dependencies are in package.json

3. **Content Generation Fails**
   - Check API rate limits
   - Verify scraped content is valid
   - Check server logs for detailed errors