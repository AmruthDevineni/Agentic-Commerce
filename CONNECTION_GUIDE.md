# Frontend-Backend Connection Guide

This guide explains how to connect and run the frontend and backend together.

## Quick Start

### 1. Start the Backend

```bash
# Navigate to project root
cd agentic-commerce-ski

# Install Python dependencies (if not already done)
pip install -r requirements.txt

# Start the backend server
cd backend
python main.py
```

The backend will run on **http://localhost:8000**

### 2. Start the Frontend

```bash
# In a new terminal, navigate to frontend directory
cd frontend

# Install dependencies (if not already done)
npm install

# Start the development server
npm run dev
```

The frontend will run on **http://localhost:8080**

## Configuration

### Backend CORS

The backend is already configured to accept requests from:
- `http://localhost:8080` (Vite dev server)
- `http://localhost:3000`
- `http://localhost:5173`
- `http://localhost:4173`

CORS is configured in `backend/main.py` lines 29-41.

### Frontend API Base URL

The frontend API base URL is configured in `frontend/src/utils/api.ts`:

```typescript
const API_BASE = "http://localhost:8000";
```

**To change the backend URL**, edit this line in `frontend/src/utils/api.ts`.

## API Endpoints Mapping

### ✅ Working Endpoints

| Frontend Call | Backend Endpoint | Status |
|--------------|------------------|--------|
| `api.intake()` | `POST /api/intake` | ✅ Working |
| `api.shop()` | `POST /api/shop` | ✅ Working |
| `api.addToCart()` | `POST /api/cart/{cartId}/add` | ✅ Working |
| `api.getCart()` | `GET /api/cart/{cartId}` | ✅ Working |
| `api.validateCart()` | `GET /api/cart/{cartId}/validate` | ✅ Working |
| `api.getAlternatives()` | `GET /api/cart/{cartId}/alternatives/{index}` | ✅ Working |
| `api.replaceItem()` | `POST /api/cart/{cartId}/replace/{index}` | ✅ Working |
| `api.removeItem()` | `DELETE /api/cart/{cartId}/remove/{index}` | ✅ Working |
| `api.optimizeBudget()` | `POST /api/cart/{cartId}/optimize` | ✅ Working |
| `api.simulateCheckout()` | `POST /api/checkout/simulate/{cartId}` | ✅ Working |
| `api.saveLocation()` | `POST /api/location/{sessionId}` | ✅ Working |
| `api.getLocation()` | `GET /api/location/{sessionId}` | ✅ Working |

## Testing the Connection

### 1. Health Check

Visit **http://localhost:8000/health** in your browser or:

```bash
curl http://localhost:8000/health
```

You should see:
```json
{
  "status": "ok",
  "timestamp": "...",
  "services": {
    "ollama": "configured at http://localhost:11434",
    "model": "llama3",
    "serpapi": "configured"
  }
}
```

### 2. Test from Frontend

1. Open **http://localhost:8080** in your browser
2. Open browser DevTools (F12) → Network tab
3. Try using the app - you should see API calls to `http://localhost:8000`

### 3. Check for CORS Errors

If you see CORS errors in the browser console:
- Make sure the backend is running
- Check that the frontend URL matches one in the CORS `allow_origins` list
- Verify the backend CORS configuration in `backend/main.py`

## Environment Variables

### Backend (.env file in project root)

```env
# Required
SERPAPI_API_KEY=your_serpapi_key_here

# Optional (defaults shown)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3
PORT=8000
```

### Frontend

No environment variables needed for basic connection. The API base URL is hardcoded in `api.ts`.

## Troubleshooting

### Backend won't start

1. Check Python version: `python --version` (should be 3.8+)
2. Install dependencies: `pip install -r requirements.txt`
3. Check if port 8000 is in use: `netstat -an | findstr 8000` (Windows) or `lsof -i :8000` (Mac/Linux)

### Frontend can't connect to backend

1. **Check backend is running**: Visit http://localhost:8000/health
2. **Check CORS**: Make sure frontend URL (http://localhost:8080) is in backend CORS list
3. **Check API base URL**: Verify `API_BASE` in `frontend/src/utils/api.ts` is `http://localhost:8000`
4. **Check browser console**: Look for CORS or network errors

### API calls return 404

- Verify the endpoint exists in `backend/main.py`
- Check the HTTP method (GET vs POST)
- Verify the URL path matches exactly

### API calls return 500

- Check backend logs for error messages
- Verify environment variables are set (especially `SERPAPI_API_KEY`)
- Check that Ollama is running if using AI features

## Production Deployment

### Backend

1. Set `PORT` environment variable or use default 8000
2. Use a production ASGI server:
   ```bash
   uvicorn main:app --host 0.0.0.0 --port 8000
   ```

### Frontend

1. Build the frontend:
   ```bash
   cd frontend
   npm run build
   ```

2. Update `API_BASE` in `frontend/src/utils/api.ts` to your production backend URL

3. Serve the `frontend/dist` folder with a web server (nginx, Apache, etc.)

### CORS for Production

Update `backend/main.py` CORS configuration to include your production frontend URL:

```python
allow_origins=[
    "http://localhost:8080",
    "https://your-production-frontend.com",
    # ... other origins
]
```

## Development Workflow

1. **Start backend**: `cd backend && python main.py`
2. **Start frontend**: `cd frontend && npm run dev`
3. **Make changes**: Edit files, both servers auto-reload
4. **Test**: Use the app at http://localhost:8080

## Additional Notes

- The backend uses FastAPI with automatic API documentation at **http://localhost:8000/docs**
- The frontend uses React with TypeScript and Vite
- Session IDs are managed automatically by the frontend
- Cart IDs are generated client-side

