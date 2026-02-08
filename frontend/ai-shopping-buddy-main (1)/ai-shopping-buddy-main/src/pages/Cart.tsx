import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAppState } from "@/context/AppContext";
import { api, type Product } from "@/utils/api";
import { CartItemRow } from "@/components/CartItem";
import { RetailerDiversity } from "@/components/RetailerDiversity";
import { AlternativesModal } from "@/components/AlternativesModal";
import { CartSkeleton, EmptyCart } from "@/components/LoadingState";
import { AddressModal, type Address } from "@/components/AddressModal";
import { AddressSummary } from "@/components/AddressSummary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { formatPrice } from "@/utils/formatters";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, CreditCard, Loader2, Target, ShoppingBag, Sparkles, Trash2, DollarSign } from "lucide-react";

interface LastReplaced {
  index: number;
  product: Product;
  category: string;
}

export default function CartPage() {
  const { cartId, cart, setCart, intent, refreshCart, address, saveAddress } = useAppState();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [validation, setValidation] = useState<{ can_checkout: boolean; unique_retailers: number; retailers: string[]; message: string } | null>(null);
  const [altModal, setAltModal] = useState<{ open: boolean; index: number; alternatives: Product[]; loading: boolean; currentProduct: Product | null }>({
    open: false, index: -1, alternatives: [], loading: false, currentProduct: null,
  });
  const [optimizing, setOptimizing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [targetBudget, setTargetBudget] = useState("");
  const [lastReplaced, setLastReplaced] = useState<LastReplaced | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cartData, val] = await Promise.all([
        api.getCart(cartId),
        api.validateCart(cartId),
      ]);
      setCart(cartData);
      setValidation(val);
    } catch (err) {
      toast({ title: "Failed to load cart", description: String(err), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [cartId, setCart]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRemove = async (index: number) => {
    try {
      const c = await api.removeItem(cartId, index);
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
      const c = await api.updateQuantity(cartId, index, quantity);
      setCart(c);
      const val = await api.validateCart(cartId);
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
      for (let i = cart.items.length - 1; i >= 0; i--) {
        await api.removeItem(cartId, i);
      }
      setCart({ ...cart, items: [], total_cost: 0 });
      const val = await api.validateCart(cartId);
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
      const res = await api.getAlternatives(cartId, index);
      setAltModal(prev => ({ ...prev, alternatives: res.alternatives, loading: false }));
    } catch (err) {
      toast({ title: "Failed to load alternatives", description: String(err), variant: "destructive" });
      setAltModal(prev => ({ ...prev, loading: false, open: false }));
    }
  };

  const handleReplace = async (product: Product) => {
    const currentProduct = cart?.items[altModal.index]?.product;
    const category = cart?.items[altModal.index]?.category ?? "";
    
    try {
      const c = await api.replaceItem(cartId, altModal.index, {
        alternative_product: product,
        category,
      });
      setCart(c);
      
      // Store for undo
      if (currentProduct) {
        setLastReplaced({ index: altModal.index, product: currentProduct, category });
      }
      
      const val = await api.validateCart(cartId);
      setValidation(val);
      toast({ 
        title: `Replaced with "${product.title}"`,
        action: lastReplaced ? undefined : (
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
      const c = await api.replaceItem(cartId, lastReplaced.index, {
        alternative_product: lastReplaced.product,
        category: lastReplaced.category,
      });
      setCart(c);
      const val = await api.validateCart(cartId);
      setValidation(val);
      setLastReplaced(null);
      toast({ title: "Replacement undone" });
    } catch (err) {
      toast({ title: "Failed to undo", description: String(err), variant: "destructive" });
    }
  };

  const handleOptimize = async (budget: number) => {
    setOptimizing(true);
    setBudgetModalOpen(false);
    try {
      const c = await api.optimizeBudget(cartId, budget);
      setCart(c);
      const val = await api.validateCart(cartId);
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

  const totalCost = cart?.items.reduce((sum, item) => sum + item.product.price * (item.quantity ?? 1), 0) ?? 0;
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
                {cart.items.map((item, i) => (
                  <CartItemRow
                    key={i}
                    item={item}
                    index={i}
                    onRemove={handleRemove}
                    onViewAlternatives={handleViewAlternatives}
                    onUpdateQuantity={handleUpdateQuantity}
                  />
                ))}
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
              <div className="flex gap-2">
                {overBudget && (
                  <Button onClick={() => handleOptimize(intent!.budget_usd)} variant="outline" disabled={optimizing} className="flex-1 h-11">
                    {optimizing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Target className="w-4 h-4 mr-2" />}
                    Optimize to {formatPrice(intent!.budget_usd)}
                  </Button>
                )}
                <Button onClick={() => setBudgetModalOpen(true)} variant="outline" disabled={optimizing} className="flex-1 h-11">
                  <DollarSign className="w-4 h-4 mr-2" />
                  Custom Budget
                </Button>
              </div>

              {validation && !validation.can_checkout ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div>
                      <Button disabled className="w-full h-12 text-base font-semibold">
                        <CreditCard className="w-5 h-5 mr-2" />
                        Proceed to Checkout
                      </Button>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{validation.message}</p>
                  </TooltipContent>
                </Tooltip>
              ) : (
                <Button onClick={() => navigate("/checkout")} className="w-full h-12 text-base font-semibold hover-lift">
                  <CreditCard className="w-5 h-5 mr-2" />
                  Proceed to Checkout
                </Button>
              )}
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

        {/* Budget Input Modal */}
        <Dialog open={budgetModalOpen} onOpenChange={setBudgetModalOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="font-display">Set Target Budget</DialogTitle>
              <DialogDescription>
                Enter your desired budget and we'll optimize your cart to match it.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="number"
                  placeholder="100.00"
                  value={targetBudget}
                  onChange={(e) => setTargetBudget(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setBudgetModalOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={() => {
                  const budget = parseFloat(targetBudget);
                  if (budget > 0) {
                    handleOptimize(budget);
                  }
                }} 
                disabled={!targetBudget || parseFloat(targetBudget) <= 0}
              >
                Optimize Cart
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
