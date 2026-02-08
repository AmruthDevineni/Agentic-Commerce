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
import { ShoppingCart, ChevronDown, ArrowLeft, ArrowRight, Sparkles, CheckCircle2, AlertTriangle, Package, X } from "lucide-react";
import { formatPrice } from "@/utils/formatters";

interface SelectedItem {
  product: Product;
  reasoning?: string;
}

export default function Shopping() {
  const { intent, sessionId, cartId, setCart, addShopResult, shopResults, cart } = useAppState();
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [currentResult, setCurrentResult] = useState<ShopResponse | null>(null);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [topResult, setTopResult] = useState<TopProductResult | null>(null);
  
  // Multi-select state for current category
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([]);
  const [currentViewProduct, setCurrentViewProduct] = useState<Product | null>(null);

  const items = intent?.items_needed ?? [];
  const cartCount = cart?.items.length ?? 0;

  const loadItem = useCallback(async (index: number) => {
    if (!items[index]) return;
    const item = items[index];
    const cached = shopResults.get(item.category);
    if (cached) {
      setCurrentResult(cached);
      setTopResult(cached.top_product);
      setCurrentViewProduct(cached.top_product.product);
      setSelectedItems([]); // Reset selections for new category
      return;
    }
    setLoading(true);
    setCurrentResult(null);
    setCurrentViewProduct(null);
    setTopResult(null);
    setSelectedItems([]);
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

  // Toggle item in selection
  const toggleItemSelection = (product: Product, reasoning?: string) => {
    const isSelected = selectedItems.some(item => item.product.url === product.url);
    if (isSelected) {
      setSelectedItems(prev => prev.filter(item => item.product.url !== product.url));
      toast({ title: `Removed "${product.title}" from selection` });
    } else {
      setSelectedItems(prev => [...prev, { product, reasoning }]);
      toast({ title: `Added "${product.title}" to selection` });
    }
  };

  // Add single item to cart (quick add)
  const handleAddSingleToCart = async (product: Product) => {
    if (!currentResult || !items[currentIndex]) return;
    setAddingToCart(true);
    try {
      const newCart = await api.addToCart(cartId, {
        product,
        category: items[currentIndex].category,
        priority: items[currentIndex].priority,
        alternatives: currentResult.alternatives.slice(0, 10),
      });
      setCart(newCart);
      toast({ title: `Added "${product.title}" to cart` });
    } catch (err) {
      toast({ title: "Failed to add to cart", description: String(err), variant: "destructive" });
    } finally {
      setAddingToCart(false);
    }
  };

  // Add all selected items and move to next category
  const handleConfirmAndNext = async () => {
    if (!currentResult || !items[currentIndex]) return;
    
    // If no items selected, use the current view product
    const itemsToAdd = selectedItems.length > 0 ? selectedItems : currentViewProduct ? [{ product: currentViewProduct }] : [];
    
    if (itemsToAdd.length === 0) {
      toast({ title: "Please select at least one item", variant: "destructive" });
      return;
    }

    setAddingToCart(true);
    try {
      let newCart = cart;
      for (const item of itemsToAdd) {
        newCart = await api.addToCart(cartId, {
          product: item.product,
          category: items[currentIndex].category,
          priority: items[currentIndex].priority,
          alternatives: currentResult.alternatives.slice(0, 10),
        });
      }
      if (newCart) setCart(newCart);
      toast({ title: `Added ${itemsToAdd.length} item${itemsToAdd.length > 1 ? 's' : ''} to cart` });
      
      // Move to next category or finish
      if (currentIndex < items.length - 1) {
        setCurrentIndex(prev => prev + 1);
        setShowAlternatives(false);
        setSelectedItems([]);
      }
    } catch (err) {
      toast({ title: "Failed to add to cart", description: String(err), variant: "destructive" });
    } finally {
      setAddingToCart(false);
    }
  };

  // View a product in the main panel
  const handleViewProduct = (product: Product) => {
    setCurrentViewProduct(product);
    setShowAlternatives(false);
  };

  // Check if a product is selected
  const isProductSelected = (product: Product) => {
    return selectedItems.some(item => item.product.url === product.url);
  };

  // Navigate between categories
  const handleCategoryClick = (index: number) => {
    if (index !== currentIndex) {
      setCurrentIndex(index);
      setSelectedItems([]);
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
        {/* Selected Items Bar */}
        {selectedItems.length > 0 && (
          <div className="mb-6 p-4 rounded-xl bg-primary/5 border border-primary/20 animate-fade-in">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-primary" />
                <span className="font-medium text-sm">
                  {selectedItems.length} item{selectedItems.length > 1 ? 's' : ''} selected for this category
                </span>
              </div>
              <span className="text-sm text-muted-foreground">
                Total: {formatPrice(selectedItems.reduce((sum, item) => sum + item.product.price, 0))}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedItems.map((item, i) => (
                <div key={i} className="flex items-center gap-2 bg-background rounded-lg px-3 py-1.5 text-sm">
                  <img 
                    src={item.product.image_url} 
                    alt="" 
                    className="w-6 h-6 rounded object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).src = "/placeholder.svg"; }}
                  />
                  <span className="max-w-[120px] truncate">{item.product.title}</span>
                  <span className="text-success font-medium">{formatPrice(item.product.price)}</span>
                  <button 
                    onClick={() => toggleItemSelection(item.product)}
                    className="text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Product */}
        {loading ? (
          <ProductCardSkeleton />
        ) : currentViewProduct ? (
          <div className="space-y-6">
            <div className="relative">
              <ProductCard 
                product={currentViewProduct} 
                reasoning={topResult?.product.url === currentViewProduct.url ? topResult?.reasoning : undefined}
              />
              
              {/* Action buttons overlay */}
              <div className="mt-4 flex gap-3">
                <Button
                  variant={isProductSelected(currentViewProduct) ? "secondary" : "outline"}
                  onClick={() => toggleItemSelection(currentViewProduct, topResult?.reasoning)}
                  className="flex-1 h-11"
                >
                  {isProductSelected(currentViewProduct) ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Selected
                    </>
                  ) : (
                    <>
                      <Package className="w-4 h-4 mr-2" />
                      Select Item
                    </>
                  )}
                </Button>
                <Button
                  onClick={() => handleAddSingleToCart(currentViewProduct)}
                  disabled={addingToCart}
                  className="flex-1 h-11"
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  Quick Add to Cart
                </Button>
              </div>
            </div>
            
            {/* Score Breakdown */}
            {topResult && currentViewProduct.url === topResult.product.url && (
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
        {currentResult && currentResult.alternatives.length > 0 && (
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
                  alternatives={currentResult.alternatives} 
                  onSelect={handleViewProduct}
                  selectedProduct={currentViewProduct}
                  actionLabel="View"
                />
              </div>
            )}
          </div>
        )}

        {/* Next Category / Confirm Button */}
        <div className="mt-8 flex gap-3">
          {currentIndex < items.length - 1 ? (
            <Button 
              onClick={handleConfirmAndNext} 
              disabled={addingToCart}
              size="lg" 
              className="flex-1 h-12 text-base font-semibold hover-lift"
            >
              {addingToCart ? (
                "Adding..."
              ) : (
                <>
                  {selectedItems.length > 0 
                    ? `Add ${selectedItems.length} Item${selectedItems.length > 1 ? 's' : ''} & Next Category`
                    : "Add & Next Category"
                  }
                  <ArrowRight className="w-5 h-5 ml-2" />
                </>
              )}
            </Button>
          ) : (
            <Button 
              onClick={handleConfirmAndNext} 
              disabled={addingToCart}
              size="lg" 
              className="flex-1 h-12 text-base font-semibold hover-lift"
            >
              {addingToCart ? (
                "Adding..."
              ) : (
                <>
                  {selectedItems.length > 0 
                    ? `Add ${selectedItems.length} Item${selectedItems.length > 1 ? 's' : ''} & Finish`
                    : "Add & Finish"
                  }
                  <CheckCircle2 className="w-5 h-5 ml-2" />
                </>
              )}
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
