# Debugging 500 Errors - Frontend-Backend Connection

## What Was Fixed

I've added comprehensive error handling and logging to help debug 500 errors. Here's what changed:

### 1. Enhanced Error Handling in `/api/shop` Endpoint

- Added try-catch blocks around search and ranking operations
- Added detailed logging at each step
- Returns graceful fallbacks instead of crashing
- Logs full stack traces for debugging

### 2. Frontend-Backend Field Compatibility

The frontend expects these fields on Product objects:
- `image_url` (string, required)
- `delivery_days` (number, required) 
- `score` (number, required)
- `reasoning` (string, optional)

The backend now:
- Extracts `delivery_days` from `delivery_estimate` strings
- Adds `score` and `reasoning` from ranking results
- Ensures `image_url` is always a string (empty string if missing)

### 3. Better Error Messages

Errors now include:
- What operation failed (search vs ranking)
- The actual error message
- Stack traces in logs

## How to Debug 500 Errors

### Step 1: Check Backend Logs

When you get a 500 error, check the backend terminal output. You should see logs like:

```
INFO: Shop request: category='ski jacket', max_results=30
INFO: Search returned 15 products
ERROR: Ranking error: <error message>
```

### Step 2: Common Issues

#### Issue: "SERPAPI_API_KEY not configured"
**Solution**: Add to `.env` file:
```env
SERPAPI_API_KEY=your_key_here
```

#### Issue: "Search failed: Connection timeout"
**Solution**: 
- Check your internet connection
- Verify SerpAPI key is valid
- Check SerpAPI service status

#### Issue: "Ranking failed: Ollama connection error"
**Solution**:
- Make sure Ollama is running: `ollama serve`
- Check `OLLAMA_BASE_URL` in `.env` (default: `http://localhost:11434`)
- Verify the model exists: `ollama list`

#### Issue: Field mismatch errors
**Solution**: The code now handles this automatically, but if you see field errors:
- Check that products have `image_url`, `delivery_days`, `score` fields
- These are now added automatically in the `/api/shop` endpoint

### Step 3: Test Individual Endpoints

Use the FastAPI docs at **http://localhost:8000/docs** to test endpoints individually:

1. Test `/api/intake` - Should work without external services
2. Test `/api/search` - Requires SerpAPI
3. Test `/api/shop` - Requires both SerpAPI and Ollama

### Step 4: Check Browser Console

Open browser DevTools (F12) → Console tab:
- Look for CORS errors (means backend not running or CORS misconfigured)
- Look for network errors (means connection issue)
- Look for API error responses (check the error detail)

### Step 5: Check Network Tab

Open browser DevTools (F12) → Network tab:
- Find the failed request
- Click on it to see:
  - Request URL
  - Request payload
  - Response status
  - Response body (error message)

## Testing the Fix

1. **Start backend**:
   ```bash
   cd backend
   python main.py
   ```

2. **Check logs** - You should see:
   ```
   INFO:     Started server process
   INFO:     Waiting for application startup.
   INFO:     Application startup complete.
   INFO:     Uvicorn running on http://0.0.0.0:8000
   ```

3. **Test from frontend** - Make a request and watch backend logs

4. **If you see errors**, the logs will now show:
   - What operation failed
   - The error message
   - Full stack trace

## What to Look For in Logs

### Good Logs (Success):
```
INFO: Shop request: category='ski jacket', max_results=30
INFO: SerpAPI query: 'ski jacket' (requesting 30 results)
INFO: SerpAPI returned 25 raw results for 'ski jacket'
INFO: Search returned 25 products
INFO: Ranking returned 25 ranked products
INFO: Smart shop for 'ski jacket': Top product $149.99, 10 alternatives
```

### Bad Logs (Error):
```
ERROR: Search error: SERPAPI_API_KEY not configured
ERROR: Ranking error: Connection refused
ERROR: Unexpected error in smart_shop: <error>
```

## Next Steps if Still Getting 500 Errors

1. **Check environment variables**:
   ```bash
   # In backend directory
   python -c "import os; from dotenv import load_dotenv; load_dotenv(); print('SERPAPI_KEY:', bool(os.getenv('SERPAPI_API_KEY')))"
   ```

2. **Test SerpAPI directly**:
   ```python
   import requests
   import os
   from dotenv import load_dotenv
   load_dotenv()
   
   key = os.getenv("SERPAPI_API_KEY")
   response = requests.get("https://serpapi.com/search", params={
       "engine": "google_shopping",
       "q": "ski jacket",
       "api_key": key
   })
   print(response.status_code)
   print(response.json().get("shopping_results", []))
   ```

3. **Test Ollama**:
   ```bash
   curl http://localhost:11434/api/tags
   ```

4. **Check backend health**:
   ```bash
   curl http://localhost:8000/health
   ```

## Summary

The main improvements:
- ✅ Better error messages
- ✅ Graceful fallbacks (returns partial results instead of crashing)
- ✅ Frontend field compatibility
- ✅ Detailed logging at each step
- ✅ Stack traces for debugging

If you're still getting 500 errors, check the backend logs - they will now tell you exactly what's failing!

