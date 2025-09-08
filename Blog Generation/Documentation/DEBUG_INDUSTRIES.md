# 🔍 Industry Generation Debug Guide

## ✅ What's Been Fixed:

1. **Enhanced Perplexity Integration**: Better prompts for cleaner industry lists
2. **API Key Handling**: Proper environment variable management + runtime key injection
3. **Response Parsing**: Smart parsing to extract clean industry names from AI response
4. **Error Handling**: Clear error messages for missing API keys or connection issues
5. **UI Improvements**: Clickable industry buttons + better user feedback

## 🧪 How to Test:

1. **Start the app**: Double-click `🚀 Start App.command`
2. **Add API Key**: Click Settings ⚙️ and add your Perplexity API key
3. **Select Product**: Choose any Uptivity product (e.g., "JustSell")
4. **Generate Industries**: Click "Generate Industry Suggestions"
5. **Verify Results**: You should see clickable industry buttons

## 🔑 API Key Setup:

### Option 1: Settings Tab (Recommended)
- Click ⚙️ Settings in the app
- Add your Perplexity API key
- Click "Save Settings"

### Option 2: .env File
- Edit `.env` file in the project folder
- Add: `PERPLEXITY_API_KEY=your_actual_key_here`

## 🚨 Common Issues:

### "API key not found" Error:
- ✅ Add your Perplexity API key in Settings
- ✅ Make sure the key is valid (test on perplexity.ai)

### "Failed to connect" Error:
- ✅ Check internet connection
- ✅ Verify Perplexity API service status
- ✅ Check if API key has sufficient credits

### Empty Response:
- ✅ Try with a different product
- ✅ Check backend console for detailed error messages

## 🔧 Technical Details:

The industry generation now:
1. Sends API key securely with the request
2. Uses improved prompt for better formatting
3. Parses response to extract clean industry names
4. Shows industries as clickable buttons
5. Fallback to raw text if parsing fails

## 📞 Support:

If issues persist:
1. Check browser console (F12) for JavaScript errors
2. Check backend terminal for Python errors
3. Test the API directly: `http://localhost:5000/api/test`