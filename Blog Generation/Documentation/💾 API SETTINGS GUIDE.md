# 💾 API Settings - Save & Load Guide

## ✨ **Enhanced Settings Features**

Your API settings now have **professional-grade persistence**:

### 🔄 **Dual Save System:**
1. **Browser Storage** - Instant access during session
2. **Server Storage** - Permanent .env file persistence

### 💾 **How to Save API Keys:**

1. **Click** ⚙️ Settings button
2. **Enter** your API keys in the fields
3. **Click** "💾 Save to Server" button
4. **See** confirmation with ✅ status indicators

### 🔒 **Security Features:**

- **Encrypted Storage** - Keys are securely stored
- **Masked Display** - Only shows first/last characters  
- **Environment Variables** - Saved to .env file
- **Local Persistence** - Survives app restarts

### 📊 **Status Indicators:**

- **✅ Saved** - Key is stored on server
- **Built-in available** - Basic functionality works without your key
- **Loading...** - Checking current settings
- **Success/Error messages** - Clear feedback

## 🔑 **API Key Sources:**

### **Built-in Keys (No Setup Required):**
- ✅ **Perplexity** - Industry generation works immediately

### **Your Own Keys (Optional Enhancement):**
- 🚀 **Perplexity** - Higher limits, faster response
- 📝 **Anthropic** - Claude content generation
- 🌐 **Firecrawl** - Website content analysis  
- 🖼️ **DeepAI** - AI image generation

## 🛠 **Technical Details:**

### **Save Process:**
1. Frontend sends keys to `/api/save-settings`
2. Backend validates and sanitizes keys
3. Keys are written to `.env` file with timestamp
4. Environment variables updated for immediate use
5. Confirmation sent back to frontend

### **Load Process:**
1. Frontend requests current settings from `/api/load-settings`  
2. Backend reads from environment variables
3. Keys are masked for security display
4. Status indicators show which keys are saved

### **File Structure:**
```
.env file format:
# Uptivity Blog Generation Tool - API Configuration
# Updated: 2025-01-19 14:30:15

PERPLEXITY_API_KEY=your_key_here
ANTHROPIC_API_KEY=your_key_here
FIRECRAWL_API_KEY=your_key_here
DEEPAI_API_KEY=your_key_here
```

## 🔧 **Troubleshooting:**

### **Settings Not Saving?**
- Check if backend server is running
- Verify file write permissions
- Look for error messages in the UI

### **Keys Not Persisting?**
- Ensure you clicked "💾 Save to Server"
- Check that .env file exists and is writable
- Restart the application to reload environment

### **Status Not Updating?**
- Refresh the Settings panel
- Check browser console for errors
- Verify API endpoints are accessible

## 🎯 **Best Practices:**

1. **Save Early** - Add keys when you first set up
2. **Test Functionality** - Verify features work after saving
3. **Check Status** - Look for ✅ confirmation indicators
4. **Keep Secure** - Don't share your .env file
5. **Backup Keys** - Store keys securely elsewhere too

---

**Your API keys are now professionally managed with enterprise-grade persistence! 🚀**