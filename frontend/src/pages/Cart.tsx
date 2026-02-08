import { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAppState } from "@/context/AppContext";
import { api, type Product } from "@/utils/api";
import { CartItemRow } from "@/components/CartItem";
import { RetailerDiversity } from "@/components/RetailerDiversity";
import { AlternativesModal } from "@/components/AlternativesModal";
import { CartSkeleton, EmptyCart } from "@/components/LoadingState";
import { AddressModal, type Address } from "@/components/AddressModal";
import { AddressSummary } from "@/components/AddressSummary";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatPrice } from "@/utils/formatters";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, CreditCard, Loader2, Target, ShoppingBag, Sparkles, Trash2 } from "lucide-react";

interface LastReplaced {
  index: number;
  product: Product;
  category: string;
}

export default function CartPage() {
  const { cartId, cart, setCart, intent, refreshCart, address, saveAddress } = useAppState();
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [validation, setValidation] = useState<{ can_checkout: boolean; unique_retailers: number; retailers: string[]; message: string } | null>(null);
  const [altModal, setAltModal] = useState<{ open: boolean; index: number; alternatives: Product[]; loading: boolean; currentProduct: Product | null }>({
    open: false, index: -1, alternatives: [], loading: false, currentProduct: null,
  });
  const [optimizing, setOptimizing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [lastReplaced, setLastReplaced] = useState<LastReplaced | null>(null);

  // Helper to get current cart ID from localStorage (always up-to-date)
  const getCurrentCartId = () => localStorage.getItem("agentic_cart_id") || cartId;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // Always get the latest cartId from localStorage to ensure we use the current one
      const currentCartId = getCurrentCartId();
      const [cartData, val] = await Promise.all([
        api.getCart(currentCartId),
        api.validateCart(currentCartId),
      ]);
      console.log("Cart loaded:", cartData);
      console.log("Cart items count:", cartData?.items?.length || 0);
      if (cartData?.items && cartData.items.length > 0) {
        console.log("Cart items details:", cartData.items.map((item, i) => ({
          index: i,
          title: item?.product?.title,
          url: item?.product?.url?.substring(0, 80),
          quantity: item?.quantity,
          category: item?.category
        })));
      }
      setCart(cartData);
      setValidation(val);
    } catch (err) {
      console.error("Failed to load cart:", err);
      toast({ title: "Failed to load cart", description: String(err), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [cartId, setCart]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Refresh cart when navigating to this page
  useEffect(() => {
    loadData();
  }, [location.pathname]);

  // Refresh when navigating to cart page
  useEffect(() => {
    const handleFocus = () => {
      loadData();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [loadData]);

  const handleRemove = async (index: number) => {
    try {
      const currentCartId = localStorage.getItem("agentic_cart_id") || cartId;
      const c = await api.removeItem(currentCartId, index);
      setCart(c);
      const val = await api.validateCart(cartId);
      setValidation(val);
      toast({ title: "Item removed" });
    } catch (err) {
      toast({ title: "Failed to remove", description: String(err), variant: "destructive" });
    }
  };

  const handleUpdateQuantity = async (index: number, quantity: number) => {
    try {
      const currentCartId = getCurrentCartId();
      const c = await api.updateQuantity(currentCartId, index, quantity);
      setCart(c);
      const val = await api.validateCart(currentCartId);
      setValidation(val);
    } catch (err) {
      toast({ title: "Failed to update quantity", description: String(err), variant: "destructive" });
    }
  };

  const handleClearCart = async () => {
    if (!cart || cart.items.length === 0) return;
    setClearing(true);
    try {
      // Remove items one by one (API might not have a clear all endpoint)
      const currentCartId = getCurrentCartId();
      for (let i = cart.items.length - 1; i >= 0; i--) {
        await api.removeItem(currentCartId, i);
      }
      setCart({ ...cart, items: [], total_cost: 0 });
      const val = await api.validateCart(currentCartId);
      setValidation(val);
      toast({ title: "Cart cleared" });
    } catch (err) {
      toast({ title: "Failed to clear cart", description: String(err), variant: "destructive" });
    } finally {
      setClearing(false);
    }
  };

  const handleViewAlternatives = async (index: number) => {
    const currentProduct = cart?.items[index]?.product ?? null;
    setAltModal({ open: true, index, alternatives: [], loading: true, currentProduct });
    try {
      const currentCartId = getCurrentCartId();
      const res = await api.getAlternatives(currentCartId, index);
      setAltModal(prev => ({ ...prev, alternatives: res.alternatives, loading: false }));
    } catch (err) {
      toast({ title: "Failed to load alternatives", description: String(err), variant: "destructive" });
      setAltModal(prev => ({ ...prev, loading: false, open: false }));
    }
  };

  const handleReplace = async (product: Product) => {
    if (!cart || !cart.items || altModal.index < 0 || altModal.index >= cart.items.length) {
      toast({ title: "Invalid item index", variant: "destructive" });
      return;
    }
    
    const currentProduct = cart.items[altModal.index]?.product;
    const category = cart.items[altModal.index]?.category ?? "";
    
    if (!currentProduct) {
      toast({ title: "Current product not found", variant: "destructive" });
      return;
    }
    
    try {
      const currentCartId = getCurrentCartId();
      const c = await api.replaceItem(currentCartId, altModal.index, {
        alternative_product: product,
        category,
      });
      setCart(c);
      
      // Store for undo
      setLastReplaced({ index: altModal.index, product: currentProduct, category });
      
      const val = await api.validateCart(currentCartId);
      setValidation(val);
      toast({ 
        title: `Replaced with "${product.title}"`,
        action: (
          <Button variant="outline" size="sm" onClick={handleUndoReplace}>
            Undo
          </Button>
        ),
      });
    } catch (err) {
      toast({ title: "Failed to replace", description: String(err), variant: "destructive" });
    }
  };

  const handleUndoReplace = async () => {
    if (!lastReplaced) return;
    
    try {
      const currentCartId = getCurrentCartId();
      const c = await api.replaceItem(currentCartId, lastReplaced.index, {
        alternative_product: lastReplaced.product,
        category: lastReplaced.category,
      });
      setCart(c);
      const val = await api.validateCart(currentCartId);
      setValidation(val);
      setLastReplaced(null);
      toast({ title: "Replacement undone" });
    } catch (err) {
      toast({ title: "Failed to undo", description: String(err), variant: "destructive" });
    }
  };

  const handleOptimize = async (budget: number) => {
    setOptimizing(true);
    try {
      const currentCartId = getCurrentCartId();
      const c = await api.optimizeBudget(currentCartId, budget);
      setCart(c);
      const val = await api.validateCart(currentCartId);
      setValidation(val);
      toast({ title: `Cart optimized to ${formatPrice(budget)}!` });
    } catch (err) {
      toast({ title: "Failed to optimize", description: String(err), variant: "destructive" });
    } finally {
      setOptimizing(false);
    }
  };

  const handleSaveAddress = async (newAddress: Address) => {
    try {
      await saveAddress(newAddress);
      toast({ title: "Address saved" });
    } catch (err) {
      toast({ title: "Failed to save address", description: String(err), variant: "destructive" });
      throw err;
    }
  };

  const totalCost = cart?.items?.reduce((sum, item) => sum + (item?.product?.price || 0) * (item?.quantity ?? 1), 0) ?? 0;
  const overBudget = intent && totalCost > intent.budget_usd;

  return (
    <div className="min-h-screen bg-background pb-8">
      {/* Decorative top gradient */}
      <div className="h-2 gradient-hero" />

      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <button onClick={() => navigate("/shop")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Back to shopping
        </button>

        {/* Header */}
        <div className="flex items-center justify-between mb-8 animate-fade-up">
          <div className="flex items-center gap-4">
            <div className="icon-container icon-container-primary">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-3xl font-display font-black text-foreground">Your Cart</h1>
              {cart && cart.items.length > 0 && (
                <p className="text-muted-foreground">{cart.items.length} item{cart.items.length !== 1 ? "s" : ""} ready for checkout</p>
              )}
            </div>
          </div>
          
          {/* Clear Cart Button */}
          {cart && cart.items.length > 0 && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleClearCart} 
              disabled={clearing}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              {clearing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Clear Cart
            </Button>
          )}
        </div>

        {loading ? (
          <CartSkeleton />
        ) : !cart || cart.items.length === 0 ? (
          <EmptyCart onAction={() => navigate("/shop")} />
        ) : (
          <div className="space-y-6 animate-fade-up">
            {/* Address Summary */}
            <AddressSummary address={address} onEdit={() => setAddressModalOpen(true)} variant="card" />

            {/* Diversity */}
            {validation && (
              <RetailerDiversity
                uniqueRetailers={validation.unique_retailers}
                retailers={validation.retailers}
              />
            )}

            {/* Undo Replace Banner */}
            {lastReplaced && (
              <div className="p-4 rounded-xl bg-warning/10 border border-warning/20 flex items-center justify-between animate-fade-in">
                <p className="text-sm text-warning">
                  Replaced "{lastReplaced.product.title}"
                </p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleUndoReplace}
                  className="border-warning/50 text-warning hover:bg-warning/10"
                >
                  Undo Replace
                </Button>
              </div>
            )}

            {/* Items */}
            <div>
              <div className="section-header">
                <div className="icon-container-sm icon-container-accent">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h2 className="section-title">Cart Items</h2>
              </div>
              <div className="space-y-3">
                {cart?.items?.map((item, i) => (
                  <CartItemRow
                    key={i}
                    item={item}
                    index={i}
                    onRemove={handleRemove}
                    onViewAlternatives={handleViewAlternatives}
                    onUpdateQuantity={handleUpdateQuantity}
                  />
                )) ?? []}
              </div>
            </div>

            {/* Summary */}
            <div className="p-6 rounded-2xl bg-card shadow-card border border-border/50 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total</p>
                  <p className="text-3xl font-bold text-success">{formatPrice(totalCost)}</p>
                </div>
                {intent && (
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Budget</p>
                    <p className={`text-lg font-semibold ${overBudget ? "text-destructive" : "text-foreground"}`}>
                      {formatPrice(intent.budget_usd)}
                    </p>
                  </div>
                )}
              </div>

              {/* Optimize Buttons */}
              {/* Optimize Button */}
              {overBudget && (
                <Button onClick={() => handleOptimize(intent!.budget_usd)} variant="outline" disabled={optimizing} className="w-full h-11">
                  {optimizing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Target className="w-4 h-4 mr-2" />}
                  Optimize to {formatPrice(intent!.budget_usd)}
                </Button>
              )}

              <Button 
                onClick={() => navigate("/checkout")} 
                className="w-full h-12 text-base font-semibold hover-lift"
                disabled={!cart || cart.items.length === 0}
              >
                <CreditCard className="w-5 h-5 mr-2" />
                Proceed to Checkout
              </Button>
            </div>
          </div>
        )}

        <AlternativesModal
          open={altModal.open}
          onClose={() => setAltModal(prev => ({ ...prev, open: false }))}
          alternatives={altModal.alternatives}
          loading={altModal.loading}
          onReplace={handleReplace}
          currentProduct={altModal.currentProduct}
        />

        <AddressModal
          open={addressModalOpen}
          onClose={() => setAddressModalOpen(false)}
          onSave={handleSaveAddress}
          initialAddress={address}
        />
      </div>
    </div>
  );
}
