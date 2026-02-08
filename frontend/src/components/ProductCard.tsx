import { useState } from "react";
import { type Product, type CartItem } from "@/utils/api";
import { formatPrice, formatDelivery } from "@/utils/formatters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Package, Star, ShoppingCart, ExternalLink, Loader2, Plus, Minus } from "lucide-react";

interface ProductCardProps {
  product: Product;
  reasoning?: string;
  onAddToCart?: (quantity: number) => void;
  loading?: boolean;
  cartItem?: CartItem | null;
}

export function ProductCard({ product, reasoning, onAddToCart, loading, cartItem }: ProductCardProps) {
  const displayReasoning = reasoning || product.reasoning;
  const currentQuantity = cartItem?.quantity || 0;
  const [localQuantity, setLocalQuantity] = useState(1);

  const handleQuantityChange = (delta: number) => {
    const newQuantity = Math.max(1, localQuantity + delta);
    setLocalQuantity(newQuantity);
  };

  const handleAdd = () => {
    console.log("ProductCard handleAdd called, quantity:", localQuantity);
    console.log("Product:", product.title);
    if (onAddToCart) {
      console.log("Calling onAddToCart with quantity:", localQuantity);
      onAddToCart(localQuantity);
    } else {
      console.warn("onAddToCart is not defined!");
    }
  };

  return (
    <div className="card-interactive p-6 animate-scale-in overflow-hidden">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Image */}
        <div className="relative w-full lg:w-[320px] flex-shrink-0">
          <div className="aspect-square rounded-xl overflow-hidden bg-muted group">
            <img
              src={product.image_url}
              alt={product.title}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "/placeholder.svg";
              }}
            />
          </div>
          {/* Score badge overlay */}
          <div className="absolute top-3 right-3">
            <Badge className="bg-background/90 backdrop-blur-sm text-foreground border-0 shadow-md font-bold">
              <Star className="w-3.5 h-3.5 mr-1 text-warning fill-warning" />
              {product.score}/135
            </Badge>
          </div>
        </div>

        {/* Details */}
        <div className="flex-1 flex flex-col">
          {/* Retailer */}
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="secondary" className="text-xs font-medium">
              {product.retailer}
            </Badge>
            <a
              href={product.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
            >
              View on site <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Title */}
          <h3 className="text-xl lg:text-2xl font-display font-bold text-card-foreground mb-3 leading-tight">
            {product.title}
          </h3>

          {/* Price */}
          <p className="price-tag-lg mb-4">{formatPrice(product.price)}</p>

          {/* Delivery */}
          <div className="flex items-center gap-2 text-muted-foreground mb-4">
            <div className="icon-container-sm bg-primary/10">
              <Package className="w-4 h-4 text-primary" />
            </div>
            <span className="font-medium">{formatDelivery(product.delivery_days)}</span>
          </div>

          {/* AI Reasoning */}
          {displayReasoning && (
            <div className="p-4 rounded-xl gradient-hero-subtle border border-primary/10 mb-4 flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">🤖</span>
                <p className="text-sm font-semibold text-foreground">AI Recommendation</p>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">{displayReasoning}</p>
            </div>
          )}

          {/* Action - Quantity Selector */}
          {onAddToCart && (
            <div className="mt-auto">
              {currentQuantity > 0 ? (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 border rounded-lg px-3 py-2 bg-background">
                    <button
                      onClick={() => handleQuantityChange(-1)}
                      disabled={localQuantity <= 1 || loading}
                      className="p-1 hover:bg-muted rounded transition-colors disabled:opacity-50"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center font-semibold">{localQuantity}</span>
                    <button
                      onClick={() => handleQuantityChange(1)}
                      disabled={loading}
                      className="p-1 hover:bg-muted rounded transition-colors disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <Button 
                    onClick={handleAdd} 
                    disabled={loading} 
                    className="flex-1 h-12 text-base font-semibold hover-lift"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    ) : (
                      <ShoppingCart className="w-5 h-5 mr-2" />
                    )}
                    {loading ? "Updating..." : `Add ${localQuantity} More (${currentQuantity} in cart)`}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 border rounded-lg px-3 py-2 bg-background">
                    <button
                      onClick={() => handleQuantityChange(-1)}
                      disabled={localQuantity <= 1 || loading}
                      className="p-1 hover:bg-muted rounded transition-colors disabled:opacity-50"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center font-semibold">{localQuantity}</span>
                    <button
                      onClick={() => handleQuantityChange(1)}
                      disabled={loading}
                      className="p-1 hover:bg-muted rounded transition-colors disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <Button 
                    onClick={handleAdd} 
                    disabled={loading} 
                    className="flex-1 h-12 text-base font-semibold hover-lift"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    ) : (
                      <ShoppingCart className="w-5 h-5 mr-2" />
                    )}
                    {loading ? "Adding..." : `Add ${localQuantity} to Cart`}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
