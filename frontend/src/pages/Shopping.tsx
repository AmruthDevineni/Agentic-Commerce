import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAppState } from "@/context/AppContext";
import { api, type Product, type ShopResponse, type TopProductResult } from "@/utils/api";
import { ProductCard } from "@/components/ProductCard";
import { ScoreBreakdown } from "@/components/ScoreBreakdown";
import { AlternativesGrid } from "@/components/AlternativesGrid";
import { ProductCardSkeleton, EmptySearch } from "@/components/LoadingState";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { ShoppingCart, ChevronDown, ArrowLeft, ArrowRight, Sparkles, CheckCircle2, AlertTriangle } from "lucide-react";
import { formatPrice } from "@/utils/formatters";

export default function Shopping() {
  const { intent, sessionId, cartId, setCart, addShopResult, shopResults, cart, refreshCart } = useAppState();
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [currentResult, setCurrentResult] = useState<ShopResponse | null>(null);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [topResult, setTopResult] = useState<TopProductResult | null>(null);
  const [currentViewProduct, setCurrentViewProduct] = useState<Product | null>(null);
  const [addingToCart, setAddingToCart] = useState<string | null>(null); // Track which product URL is being added

  const items = intent?.items_needed ?? [];
  const cartCount = cart?.items.length ?? 0;

  // Helper to get current cart ID from localStorage (always up-to-date)
  const getCurrentCartId = useCallback(() => {
    const id = localStorage.getItem("agentic_cart_id") || cartId;
    console.log("getCurrentCartId returning:", id);
    return id;
  }, [cartId]);

  // Ensure we're using the latest cart ID when component mounts or intent changes
  useEffect(() => {
    if (intent) {
      const latestCartId = localStorage.getItem("agentic_cart_id");
      if (latestCartId && latestCartId !== cartId) {
        console.log("Cart ID mismatch detected, refreshing cart with latest ID:", latestCartId);
        // Refresh cart with the latest ID
        api.getCart(latestCartId).then(c => {
          setCart(c);
        }).catch(() => {
          setCart(null);
        });
      } else if (!latestCartId) {
        // No cart ID in localStorage, clear cart
        console.log("No cart ID in localStorage, clearing cart");
        setCart(null);
      }
    }
  }, [intent, cartId, setCart]);

  // Get cart item for a product (if it exists in cart)
  // Sum quantities if same product appears multiple times (shouldn't happen, but handle it)
  const getCartItemForProduct = useCallback((productUrl: string) => {
    if (!cart?.items) return null;
    const matchingItems = cart.items.filter(item => item.product?.url === productUrl);
    if (matchingItems.length === 0) return null;
    
    // If multiple entries exist, sum their quantities (this shouldn't happen but handle it)
    const totalQuantity = matchingItems.reduce((sum, item) => sum + (item.quantity || 1), 0);
    return {
      ...matchingItems[0],
      quantity: totalQuantity
    };
  }, [cart]);

  // Add or update product in cart with quantity
  const handleAddToCart = useCallback(async (product: Product, quantity: number) => {
    console.log("handleAddToCart called:", product.title, "quantity:", quantity);
    if (!items[currentIndex]) {
      console.warn("No item at currentIndex:", currentIndex);
      return;
    }
    const item = items[currentIndex];
    console.log("Current item category:", item.category);
    
    setAddingToCart(product.url);
    try {
      // Always add as new item (no duplicate checking)
      const currentCartId = getCurrentCartId();
      console.log("Adding to cart with ID:", currentCartId);
      const currentResult = shopResults.get(item.category);
      let newCart = await api.addToCart(currentCartId, {
        product,
        category: item.category,
        priority: item.priority,
        alternatives: currentResult?.alternatives?.slice(0, 10) || [],
        quantity: quantity,  // Pass quantity when adding
      });
      console.log("Added to cart, response:", newCart);
      console.log("Items in response:", newCart?.items?.length || 0);
      setCart(newCart);
      
      // Refresh cart to ensure we have the latest state (using current cart ID)
      const latestCartId = localStorage.getItem("agentic_cart_id") || cartId;
      const latestCart = await api.getCart(latestCartId);
      setCart(latestCart);
      console.log("Refreshed cart with ID:", latestCartId, "items:", latestCart?.items?.length || 0);
      
      toast({ title: `Added ${quantity} ${quantity === 1 ? 'item' : 'items'} to cart` });
    } catch (err) {
      console.error("Error adding to cart:", err);
      console.error("Product:", product);
      console.error("Quantity:", quantity);
      toast({ title: "Failed to add to cart", description: String(err), variant: "destructive" });
    } finally {
      setAddingToCart(null);
    }
  }, [cartId, setCart, items, currentIndex, shopResults, getCurrentCartId]);

  // Create a stable callback for adding the currently viewed product
  const handleAddCurrentProduct = useCallback((quantity: number) => {
    if (currentViewProduct) {
      console.log("handleAddCurrentProduct - using currentViewProduct:", currentViewProduct.title);
      handleAddToCart(currentViewProduct, quantity);
    } else {
      console.error("currentViewProduct is null in handleAddCurrentProduct!");
    }
  }, [currentViewProduct, handleAddToCart]);

  const loadItem = useCallback(async (index: number) => {
    if (!items[index]) return;
    const item = items[index];
    const categoryKey = item.category;
    const cached = shopResults.get(categoryKey);
    
    if (cached) {
      setCurrentResult(cached);
      setTopResult(cached.top_product);
      setCurrentViewProduct(cached.top_product.product);
      return;
    }
    
    setLoading(true);
    setCurrentResult(null);
    setCurrentViewProduct(null);
    setTopResult(null);
    try {
      const result = await api.shop({
        category: item.category,
        constraints: {
          budget: item.budget_allocation,
          deadline_days: intent?.deadline_days,
          preferences: {
            size: intent?.size,
            colors: intent?.color_preferences,
            must_haves: intent?.must_haves,
            nice_to_haves: intent?.nice_to_haves,
          },
          ...item.constraints,
        },
        session_id: sessionId,
        max_results: 30,
      });
      setCurrentResult(result);
      setTopResult(result.top_product);
      setCurrentViewProduct(result.top_product.product);
      addShopResult(item.category, result);
    } catch (err) {
      toast({ title: "Failed to search products", description: String(err), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [items, sessionId, shopResults, addShopResult, intent]);

  useEffect(() => {
    if (!intent) {
      navigate("/");
      return;
    }
    loadItem(currentIndex);
  }, [currentIndex, intent, navigate, loadItem]);

  // Navigate to next category or cart
  const handleNext = () => {
    if (currentIndex < items.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setShowAlternatives(false);
    } else {
      // Last item - navigate to cart
      navigate("/cart");
    }
  };

  // View a product in the main panel
  const handleViewProduct = (product: Product) => {
    setCurrentViewProduct(product);
    setShowAlternatives(false);
  };

  // Navigate between categories
  const handleCategoryClick = (index: number) => {
    if (index !== currentIndex) {
      setCurrentIndex(index);
      setShowAlternatives(false);
    }
  };

  const allCategoriesComplete = currentIndex >= items.length - 1 && cartCount >= items.length;

  return (
    <div className="min-h-screen bg-background pb-8">
      {/* Progress Header */}
      <div className="sticky top-14 z-30 bg-background/95 backdrop-blur-sm border-b border-border">
        <div className="container mx-auto px-4 py-4 max-w-4xl">
          <div className="flex items-center justify-between mb-3">
            <button onClick={() => navigate("/review")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors group">
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Back
            </button>
            <div className="flex items-center gap-2">
              {cartCount > 0 && (
                <Button variant="outline" size="sm" onClick={() => navigate("/cart")} className="gap-2">
                  <ShoppingCart className="w-4 h-4" />
                  {cartCount} in cart
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-foreground">
                      Finding: {items[currentIndex]?.category}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Item {currentIndex + 1} of {items.length}
                    </p>
                  </div>
                </div>
                {currentResult && (
                  <Badge className={`${currentResult.meets_requirement ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'} border-0`}>
                    {currentResult.meets_requirement ? (
                      <><CheckCircle2 className="w-3 h-3 mr-1" /> Meets Requirements</>
                    ) : (
                      <><AlertTriangle className="w-3 h-3 mr-1" /> Partial Match</>
                    )}
                  </Badge>
                )}
              </div>
              <Progress value={((currentIndex + 1) / items.length) * 100} className="h-2" />
            </div>
          </div>

          {/* Step indicators - clickable for navigation */}
          <div className="flex items-center gap-2 mt-4 overflow-x-auto pb-1">
            {items.map((item, i) => (
              <button
                key={i}
                onClick={() => handleCategoryClick(i)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  i < currentIndex
                    ? "bg-success/10 text-success hover:bg-success/20"
                    : i === currentIndex
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {i < currentIndex && <CheckCircle2 className="w-3 h-3" />}
                {item.category}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Product */}
        {loading ? (
          <ProductCardSkeleton />
        ) : currentViewProduct ? (
          <div className="space-y-6">
            <div className="relative">
              <ProductCard 
                product={currentViewProduct} 
                reasoning={topResult?.product?.url === currentViewProduct?.url ? topResult?.reasoning : undefined}
                onAddToCart={handleAddCurrentProduct}
                cartItem={getCartItemForProduct(currentViewProduct?.url || "")}
                loading={addingToCart === currentViewProduct?.url}
              />
            </div>
            
            {/* Score Breakdown */}
            {topResult && currentViewProduct?.url === topResult?.product?.url && (
              <ScoreBreakdown 
                score={topResult.score} 
                breakdown={topResult.score_breakdown} 
              />
            )}
          </div>
        ) : (
          <EmptySearch />
        )}

        {/* Stats Bar */}
        {currentResult && (
          <div className="mt-6 flex items-center gap-4 text-sm text-muted-foreground">
            <span>Found {currentResult.total_found} products</span>
            <span>•</span>
            <span>{currentResult.unique_retailers} retailers: {currentResult.retailers.join(", ")}</span>
          </div>
        )}

        {/* Alternatives Toggle */}
        {currentResult && currentResult?.alternatives?.length > 0 && (
          <div className="mt-8">
            <button
              onClick={() => setShowAlternatives(!showAlternatives)}
              className="flex items-center gap-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors group"
            >
              <div className={`w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center transition-transform ${showAlternatives ? "rotate-180" : ""}`}>
                <ChevronDown className="w-4 h-4" />
              </div>
              {showAlternatives ? "Hide" : "View"} {currentResult.alternatives.length} Alternatives
            </button>
            {showAlternatives && (
              <div className="mt-6 animate-fade-in">
                <AlternativesGrid 
                  alternatives={currentResult?.alternatives || []} 
                  onSelect={(product) => {
                    handleViewProduct(product);
                  }}
                  onAddToCart={(product, quantity) => handleAddToCart(product, quantity)}
                  getCartItem={getCartItemForProduct}
                  addingToCart={addingToCart}
                  selectedProduct={currentViewProduct}
                  actionLabel="View"
                />
              </div>
            )}
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="mt-8 flex gap-3">
          {currentIndex < items.length - 1 ? (
            <Button 
              onClick={handleNext} 
              size="lg" 
              className="flex-1 h-12 text-base font-semibold hover-lift"
            >
              Next Category
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          ) : (
            <Button 
              onClick={handleNext} 
              size="lg" 
              className="flex-1 h-12 text-base font-semibold hover-lift"
            >
              View Cart
              <ShoppingCart className="w-5 h-5 ml-2" />
            </Button>
          )}
        </div>

        {/* View Cart CTA */}
        {allCategoriesComplete && (
          <div className="mt-12 text-center animate-bounce-in">
            <div className="inline-flex flex-col items-center p-8 rounded-2xl gradient-hero-subtle border border-primary/10">
              <div className="w-16 h-16 rounded-2xl bg-success/10 flex items-center justify-center mb-4">
                <CheckCircle2 className="w-8 h-8 text-success" />
              </div>
              <h3 className="text-xl font-display font-bold text-foreground mb-2">All Items Found!</h3>
              <p className="text-muted-foreground mb-6">Ready to review your cart and checkout.</p>
              <Button onClick={() => navigate("/cart")} size="lg" className="h-12 px-8 text-base font-semibold hover-lift">
                <ShoppingCart className="w-5 h-5 mr-2" />
                View Cart ({cartCount} items)
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
