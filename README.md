# Agentic Commerce

An AI-powered shopping assistant that helps users find the best products across multiple retailers. Simply describe what you need, and the system will extract your shopping intent, search for products, rank them using AI, and help you build a cart optimized for your budget and preferences.

## Features

- **Natural Language Intent Extraction**: Describe your shopping needs in plain English (e.g., "I need a full skiing outfit for a trip, budget $500, by next Friday")
- **AI-Powered Product Ranking**: Uses Ollama LLM to intelligently rank products based on your preferences, budget, and requirements
- **Multi-Retailer Search**: Searches across multiple retailers using SerpAPI to find the best options
- **Smart Cart Management**: Add products with quantities, view alternatives, and manage your cart
- **Budget Optimization**: Automatically optimizes your cart to fit your budget
- **Multi-Retailer Checkout Simulation**: Simulates checkout across different retailers

## Tech Stack

### Backend
- **FastAPI**: Python web framework for the API
- **Ollama**: Local LLM for intent extraction and product ranking
- **SerpAPI**: Google Shopping search integration
- **Pydantic**: Data validation and settings management
- **Uvicorn**: ASGI server

### Frontend
- **React**: UI framework
- **TypeScript**: Type-safe JavaScript
- **Vite**: Build tool and dev server
- **React Router**: Client-side routing
- **Tailwind CSS**: Utility-first CSS framework
- **shadcn/ui**: UI component library

## Prerequisites

- Python 3.8+
- Node.js 18+
- Ollama installed and running (default: http://localhost:11434)
- SerpAPI API key

## Installation

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Create a virtual environment (recommended):
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

3. Install Python dependencies:
```bash
pip install -r ../requirements.txt
```

4. Create a `.env` file in the backend directory:
```env
SERPAPI_API_KEY=your_serpapi_key_here
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3
```

5. Start the backend server:
```bash
uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will be available at `http://localhost:8080` (or the port shown in the terminal)

## Usage

1. **Start the Application**:
   - Start the backend server (port 8000)
   - Start the frontend dev server (port 8080)

2. **Enter Your Shopping Intent**:
   - On the home page, describe what you need in natural language
   - Example: "I need a full skiing outfit for a trip to Colorado. Budget is $500 and I need it by next Friday. I prefer waterproof and insulated items."

3. **Review Your Intent**:
   - The system will extract your requirements and show you a summary
   - Review and confirm the extracted intent

4. **Shop for Products**:
   - Browse recommended products for each category
   - View alternatives and compare options
   - Add products to your cart with desired quantities

5. **Manage Your Cart**:
   - Review all items in your cart
   - Adjust quantities
   - Replace items with alternatives if needed
   - Optimize your cart to fit your budget

6. **Checkout**:
   - Review the checkout simulation
   - See how items are grouped by retailer
   - Complete your purchase

## API Endpoints

### Core Endpoints

- `POST /api/intake` - Extract shopping intent from natural language
- `POST /api/shop` - Search and rank products for a category
- `GET /api/cart/{cart_id}` - Get cart contents
- `POST /api/cart/{cart_id}/add` - Add item to cart
- `PUT /api/cart/{cart_id}/quantity/{index}` - Update item quantity
- `DELETE /api/cart/{cart_id}/remove/{index}` - Remove item from cart
- `POST /api/cart/{cart_id}/replace/{index}` - Replace item with alternative
- `POST /api/cart/{cart_id}/optimize` - Optimize cart for budget
- `POST /api/checkout/simulate/{cart_id}` - Simulate multi-retailer checkout

### Location Endpoints

- `POST /api/location/{session_id}` - Save user location (ZIP code)
- `GET /api/location/{session_id}` - Get user location

### Address Endpoints

- `POST /api/address/{session_id}` - Save full address
- `GET /api/address/{session_id}` - Get full address

## Environment Variables

### Backend (.env)

```env
SERPAPI_API_KEY=your_serpapi_api_key
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3
```

### Frontend

The frontend connects to the backend at `http://localhost:8000` by default. Update `frontend/src/utils/api.ts` if your backend runs on a different port.

## Project Structure

```
agentic-commerce-ski/
├── backend/
│   ├── main.py              # Main FastAPI application
│   ├── adapters/
│   │   └── serpapi.py       # SerpAPI integration
│   └── schemas.py           # Data schemas
├── frontend/
│   ├── src/
│   │   ├── pages/          # Page components
│   │   ├── components/     # Reusable components
│   │   ├── context/        # React context providers
│   │   └── utils/          # Utility functions
│   └── package.json
├── requirements.txt        # Python dependencies
└── README.md              # This file
```

## Development

### Backend Development

- The backend uses FastAPI with automatic API documentation
- Visit `http://localhost:8000/docs` for interactive API docs
- Logs are output to the console with INFO level

### Frontend Development

- Hot module replacement is enabled
- TypeScript strict mode is enabled
- ESLint is configured for code quality

## Troubleshooting

### Backend Issues

- **Ollama not responding**: Ensure Ollama is running at the configured URL
- **SerpAPI errors**: Verify your API key is correct and you have remaining credits
- **CORS errors**: Check that the frontend URL is in the CORS allowed origins list

### Frontend Issues

- **API connection errors**: Verify the backend is running and the API_BASE URL is correct
- **Cart not updating**: Check browser console for errors and ensure localStorage is enabled

## License

This project was created for the Hack-Nation Hackathon.

## Contributing

This is a hackathon project. For questions or issues, please refer to the project documentation or contact the development team.

