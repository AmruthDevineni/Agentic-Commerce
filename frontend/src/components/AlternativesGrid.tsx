import { useState } from "react";
import { type Product, type CartItem } from "@/utils/api";
import { formatPrice, formatDelivery } from "@/utils/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, Check, Plus, Minus, ShoppingCart, Loader2 } from "lucide-react";

interface AlternativesGridProps {
  alternatives: Product[];
  onSelect: (product: Product) => void;
  onAddToCart?: (product: Product, quantity: number) => void;
  getCartItem?: (productUrl: string) => CartItem | null;
  addingToCart?: string | null;
  actionLabel?: string;
  selectedProduct?: Product | null;
}

export function AlternativesGrid({ alternatives, onSelect, onAddToCart, getCartItem, addingToCart, actionLabel = "Choose This", selectedProduct }: AlternativesGridProps) {
  if (!alternatives.length) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
          <Package className="w-8 h-8 text-muted-foreground" />
        </div>
        <p className="text-muted-foreground">No alternatives available</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {alternatives.map((product, i) => {
        const isSelected = selectedProduct && selectedProduct.url === product.url;
        const cartItem = getCartItem ? getCartItem(product.url) : null;
        const currentQuantity = cartItem?.quantity || 0;
        const isAdding = addingToCart === product.url;
        
        return (
          <ProductCardWithQuantity
            key={i}
            product={product}
            isSelected={isSelected}
            cartItem={cartItem}
            isAdding={isAdding}
            onSelect={() => onSelect(product)}
            onAddToCart={onAddToCart ? (qty) => onAddToCart(product, qty) : undefined}
            actionLabel={actionLabel}
            index={i}
          />
        );
      })}
    </div>
  );
}

function ProductCardWithQuantity({
  product,
  isSelected,
  cartItem,
  isAdding,
  onSelect,
  onAddToCart,
  actionLabel,
  index,
}: {
  product: Product;
  isSelected: boolean;
  cartItem: CartItem | null;
  isAdding: boolean;
  onSelect: () => void;
  onAddToCart?: (quantity: number) => void;
  actionLabel: string;
  index: number;
}) {
  const currentQuantity = cartItem?.quantity || 0;
  const [localQuantity, setLocalQuantity] = useState(1);

  const handleQuantityChange = (delta: number) => {
    const newQuantity = Math.max(1, localQuantity + delta);
    setLocalQuantity(newQuantity);
  };

  const handleAdd = () => {
    if (onAddToCart) {
      onAddToCart(localQuantity);
    }
  };

  return (
    <div
      className={`group card-interactive overflow-hidden animate-slide-up ${isSelected ? 'ring-2 ring-primary' : ''}`}
      style={{ animationDelay: `${index * 50}ms` }}
    >
      {/* Image */}
      <div className="relative aspect-square overflow-hidden bg-muted">
        <img
          src={product.image_url}
          alt={product.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          loading="lazy"
          onError={(e) => {
            (e.target as HTMLImageElement).src = "/placeholder.svg";
          }}
        />
        {/* Retailer badge */}
        <Badge className="absolute top-2 left-2 text-xs bg-background/90 backdrop-blur-sm text-foreground border-0">
          {product.retailer}
        </Badge>
      </div>

      {/* Content */}
      <div className="p-3 space-y-2">
        <p className="text-sm font-medium text-card-foreground line-clamp-2 leading-tight min-h-[2.5rem]">
          {product.title}
        </p>
        
        <div className="flex items-center justify-between">
          <p className="text-lg font-bold text-success">{formatPrice(product.price)}</p>
        </div>

        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Package className="w-3 h-3" />
          <span>{formatDelivery(product.delivery_days)}</span>
        </div>

        {/* Quantity Selector */}
        {onAddToCart ? (
          <div className="space-y-2">
            <div className="flex items-center gap-1 border rounded px-2 py-1 bg-background">
              <button
                onClick={() => handleQuantityChange(-1)}
                disabled={localQuantity <= 1 || isAdding}
                className="p-0.5 hover:bg-muted rounded transition-colors disabled:opacity-50"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-8 text-center text-xs font-semibold">{localQuantity}</span>
              <button
                onClick={() => handleQuantityChange(1)}
                disabled={isAdding}
                className="p-0.5 hover:bg-muted rounded transition-colors disabled:opacity-50"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
            <Button
              onClick={handleAdd}
              disabled={isAdding}
              variant={currentQuantity > 0 ? "default" : "secondary"}
              size="sm"
              className="w-full text-xs h-8 transition-colors"
            >
              {isAdding ? (
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
              ) : (
                <ShoppingCart className="w-3 h-3 mr-1" />
              )}
              {isAdding 
                ? "Adding..." 
                : currentQuantity > 0 
                  ? `Add ${localQuantity} More (${currentQuantity} in cart)`
                  : `Add ${localQuantity} to Cart`
              }
            </Button>
          </div>
        ) : (
          <Button
            onClick={onSelect}
            variant={isSelected ? "default" : "secondary"}
            size="sm"
            className={`w-full text-xs h-8 transition-colors ${!isSelected ? 'group-hover:bg-primary group-hover:text-primary-foreground' : ''}`}
          >
            <Check className="w-3 h-3 mr-1" />
            {isSelected ? "Selected" : actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
