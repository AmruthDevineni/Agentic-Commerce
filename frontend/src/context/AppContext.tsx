import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import { api, type IntakeResponse, type Cart, type ShopResponse } from "@/utils/api";
import type { Address } from "@/components/AddressModal";

const SESSION_KEY = "agentic_session_id";
const CART_KEY = "agentic_cart_id";
const ADDRESS_KEY_PREFIX = "agentic_address_";

function getOrCreateSessionId(): string {
  const existing = localStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const newId = crypto.randomUUID();
  localStorage.setItem(SESSION_KEY, newId);
  return newId;
}

function getOrCreateCartId(): string {
  const existing = localStorage.getItem(CART_KEY);
  if (existing) return existing;
  const newId = Math.random().toString(36).substring(2, 15);
  localStorage.setItem(CART_KEY, newId);
  return newId;
}

function getStoredAddress(sessionId: string): Address | null {
  try {
    const raw = localStorage.getItem(ADDRESS_KEY_PREFIX + sessionId);
    if (raw) return JSON.parse(raw) as Address;
  } catch {
    // ignore parse errors
  }
  return null;
}

function saveStoredAddress(sessionId: string, address: Address): void {
  localStorage.setItem(ADDRESS_KEY_PREFIX + sessionId, JSON.stringify(address));
}

interface AppState {
  sessionId: string;
  cartId: string;
  intent: IntakeResponse | null;
  cart: Cart | null;
  shopResults: Map<string, ShopResponse>;
  address: Address | null;
  setIntent: (intent: IntakeResponse) => void;
  setCart: (cart: Cart) => void;
  addShopResult: (category: string, result: ShopResponse) => void;
  refreshCart: () => Promise<void>;
  saveAddress: (address: Address) => Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [sessionId] = useState(() => getOrCreateSessionId());
  const [cartId, setCartId] = useState(() => getOrCreateCartId());
  const [intent, setIntentState] = useState<IntakeResponse | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [shopResults, setShopResults] = useState<Map<string, ShopResponse>>(new Map());
  const [address, setAddress] = useState<Address | null>(() => getStoredAddress(getOrCreateSessionId()));

  // On mount, try to sync with backend location
  useEffect(() => {
    const loadBackendLocation = async () => {
      try {
        const loc = await api.getLocation(sessionId);
        // If we have backend data but no local address, create a partial address
        if (loc.zip_code && !address) {
          const partialAddress: Address = {
            street: "",
            city: "",
            state: "",
            zip: loc.zip_code,
            country: loc.country || "US",
          };
          setAddress(partialAddress);
        }
      } catch {
        // Location not set yet, that's fine
      }
    };
    loadBackendLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const addShopResult = useCallback((category: string, result: ShopResponse) => {
    setShopResults(prev => new Map(prev).set(category, result));
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      // Always get the current cartId from localStorage to ensure we use the latest one
      const currentCartId = localStorage.getItem(CART_KEY) || cartId;
      const c = await api.getCart(currentCartId);
      setCart(c);
    } catch {
      // Cart might not exist yet - set to null
      setCart(null);
    }
  }, [cartId]);

  const saveAddress = useCallback(async (newAddress: Address) => {
    // Save full address locally
    saveStoredAddress(sessionId, newAddress);
    setAddress(newAddress);

    // Send ZIP to backend
    await api.saveLocation(sessionId, {
      zip_code: newAddress.zip,
      country: newAddress.country,
    });
  }, [sessionId]);

  // Set intent and clear cart/shop results when starting a new shopping session
  const setIntent = useCallback((newIntent: IntakeResponse) => {
    // If there was a previous intent, this is a new shopping session - clear everything
    if (intent !== null) {
      console.log("Starting new shopping session - clearing old cart");
      // Generate new cart ID
      const newCartId = Math.random().toString(36).substring(2, 15);
      console.log("New cart ID:", newCartId);
      localStorage.setItem(CART_KEY, newCartId);
      
      // Clear cart and shop results IMMEDIATELY
      setCart(null);
      setShopResults(new Map());
      
      // Update cart ID state
      setCartId(newCartId);
      
      console.log("Cart cleared, new cart ID set:", newCartId);
    }
    
    // Set the new intent
    setIntentState(newIntent);
  }, [intent]);

  return (
    <AppContext.Provider
      value={{
        sessionId,
        cartId,
        intent,
        cart,
        shopResults,
        address,
        setIntent,
        setCart,
        addShopResult,
        refreshCart,
        saveAddress,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppState must be used within AppProvider");
  return ctx;
}
