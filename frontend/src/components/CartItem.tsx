import { type CartItem as CartItemType } from "@/utils/api";
import { formatPrice, formatDelivery } from "@/utils/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, RefreshCw, Package, Plus, Minus } from "lucide-react";

interface CartItemProps {
  item: CartItemType;
  index: number;
  onRemove: (index: number) => void;
  onViewAlternatives: (index: number) => void;
  onUpdateQuantity?: (index: number, quantity: number) => void;
}

export function CartItemRow({ item, index, onRemove, onViewAlternatives, onUpdateQuantity }: CartItemProps) {
  const quantity = item.quantity ?? 1;
  const itemTotal = item.product.price * quantity;

  return (
    <div className="card-interactive p-4 animate-slide-up" style={{ animationDelay: `${index * 50}ms` }}>
      <div className="flex gap-4">
        {/* Image */}
        <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-muted flex-shrink-0 group">
          <img
            src={item.product.image_url}
            alt={item.product.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
            loading="lazy"
            onError={(e) => {
              (e.target as HTMLImageElement).src = "/placeholder.svg";
            }}
          />
        </div>

        {/* Details */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h4 className="font-semibold text-card-foreground line-clamp-2 leading-tight mb-1">
                {item.product.title}
              </h4>
              <Badge variant="secondary" className="text-xs mb-2">
                {item.product.retailer}
              </Badge>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-xl font-bold text-success">{formatPrice(itemTotal)}</p>
              {quantity > 1 && (
                <p className="text-xs text-muted-foreground">{formatPrice(item.product.price)} each</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
            <div className="flex items-center gap-1">
              <Package className="w-3.5 h-3.5" />
              <span>{formatDelivery(item.product.delivery_days)}</span>
            </div>
            <Badge variant="outline" className="text-xs capitalize">
              {item.priority} priority
            </Badge>
          </div>

          {/* Quantity Controls & Actions */}
          <div className="flex items-center justify-between">
            {/* Quantity Bar */}
            <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 rounded-md hover:bg-background"
                onClick={() => onUpdateQuantity?.(index, Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
              >
                <Minus className="w-3.5 h-3.5" />
              </Button>
              <span className="w-8 text-center font-semibold text-sm">{quantity}</span>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 rounded-md hover:bg-background"
                onClick={() => onUpdateQuantity?.(index, quantity + 1)}
              >
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <Button 
                size="sm" 
                variant="outline" 
                onClick={() => onViewAlternatives(index)}
                className="text-xs h-8 hover:bg-primary/5"
              >
                <RefreshCw className="w-3 h-3 mr-1.5" />
                Alternatives
              </Button>
              <Button 
                size="sm" 
                variant="ghost" 
                onClick={() => onRemove(index)}
                className="text-xs h-8 text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="w-3 h-3 mr-1.5" />
                Remove
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
