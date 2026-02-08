const API_BASE = "http://localhost:8000";

export interface IntakeRequest {
  user_message: string;
  session_id?: string;
}

export interface IntakeResponse {
  scenario: string;
  budget_usd: number;
  deadline_days: number;
  delivery_deadline_date?: string;
  size?: string;
  color_preferences?: string[];
  must_haves?: string[];
  nice_to_haves?: string[];
  items_needed: ItemNeeded[];
  zip_code?: string;
  session_id: string;
}

export interface ItemNeeded {
  category: string;
  priority: string;
  budget_allocation: number;
  constraints: Record<string, unknown>;
}

export interface ScoreBreakdown {
  price_score?: number;
  delivery_score?: number;
  rating_score?: number;
  preference_score?: number;
  [key: string]: number | undefined;
}

export interface TopProductResult {
  product: Product;
  score: number;
  score_breakdown: ScoreBreakdown;
  reasoning: string;
}

export interface Product {
  title: string;
  price: number;
  image_url: string;
  retailer: string;
  delivery_days: number;
  score: number;
  url: string;
  reasoning?: string;
}

export interface ShopRequest {
  category: string;
  constraints: Record<string, unknown>;
  session_id?: string;
  max_results?: number;
}

export interface ShopResponse {
  category: string;
  top_product: TopProductResult;
  alternatives: Product[];
  total_found: number;
  unique_retailers: number;
  retailers: string[];
  meets_requirement: boolean;
}

export interface CartItem {
  product: Product;
  category: string;
  priority: string;
  alternatives: Product[];
  quantity: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  total_cost: number;
}

export interface ValidationResponse {
  can_checkout: boolean;
  unique_retailers: number;
  retailers: string[];
  message: string;
}

export interface AlternativesResponse {
  current_item: CartItem;
  alternatives: Product[];
  total_alternatives: number;
}

export interface CheckoutStep {
  retailer: string;
  items: CartItem[];
  subtotal: number;
  estimated_delivery: string;
  status: string;
}

export interface CheckoutResponse {
  steps: CheckoutStep[];
  total_cost: number;
  payment_info: { type: string; last_four: string; status: string };
  shipping_address: { zip_code: string; status: string };
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "Unknown error");
    throw new Error(`API Error ${res.status}: ${error}`);
  }
  return res.json();
}

export const api = {
  intake: (body: IntakeRequest) =>
    request<IntakeResponse>("/api/intake", { method: "POST", body: JSON.stringify(body) }),

  shop: (body: ShopRequest) =>
    request<ShopResponse>("/api/shop", { method: "POST", body: JSON.stringify(body) }),

  addToCart: (cartId: string, body: { product: Product; category: string; priority: string; alternatives: Product[]; quantity?: number }) =>
    request<Cart>(`/api/cart/${cartId}/add`, { method: "POST", body: JSON.stringify(body) }),

  getCart: (cartId: string) =>
    request<Cart>(`/api/cart/${cartId}`),

  validateCart: (cartId: string) =>
    request<ValidationResponse>(`/api/cart/${cartId}/validate`),

  getAlternatives: (cartId: string, index: number) =>
    request<AlternativesResponse>(`/api/cart/${cartId}/alternatives/${index}`),

  replaceItem: (cartId: string, index: number, body: { alternative_product: Product; category: string }) =>
    request<Cart>(`/api/cart/${cartId}/replace/${index}`, { method: "POST", body: JSON.stringify(body) }),

  removeItem: (cartId: string, index: number) =>
    request<Cart>(`/api/cart/${cartId}/remove/${index}`, { method: "DELETE" }),

  updateQuantity: (cartId: string, index: number, quantity: number) =>
    request<Cart>(`/api/cart/${cartId}/quantity/${index}`, { method: "PUT", body: JSON.stringify({ quantity }) }),

  optimizeBudget: (cartId: string, targetBudget: number) =>
    request<Cart>(`/api/cart/${cartId}/optimize?target_budget=${targetBudget}`, { method: "POST" }),

  simulateCheckout: (cartId: string) =>
    request<CheckoutResponse>(`/api/checkout/simulate/${cartId}`, { method: "POST" }),

  saveLocation: (sessionId: string, body: { zip_code: string; country: string }) =>
    request<{ zip_code: string; country: string }>(`/api/location/${sessionId}`, { method: "POST", body: JSON.stringify(body) }),

  getLocation: (sessionId: string) =>
    request<{ zip_code: string; country: string }>(`/api/location/${sessionId}`),
};
