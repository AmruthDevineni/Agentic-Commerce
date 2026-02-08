import { type Product } from "@/utils/api";
import { formatPrice, formatDelivery } from "@/utils/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, Check } from "lucide-react";

interface AlternativesGridProps {
  alternatives: Product[];
  onSelect: (product: Product) => void;
  actionLabel?: string;
  selectedProduct?: Product | null;
}

export function AlternativesGrid({ alternatives, onSelect, actionLabel = "Choose This", selectedProduct }: AlternativesGridProps) {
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
        return (
        <div
          key={i}
          className={`group card-interactive overflow-hidden animate-slide-up ${isSelected ? 'ring-2 ring-primary' : ''}`}
          style={{ animationDelay: `${i * 50}ms` }}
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

            <Button
              onClick={() => onSelect(product)}
              variant={isSelected ? "default" : "secondary"}
              size="sm"
              className={`w-full text-xs h-8 transition-colors ${!isSelected ? 'group-hover:bg-primary group-hover:text-primary-foreground' : ''}`}
            >
              <Check className="w-3 h-3 mr-1" />
              {isSelected ? "Selected" : actionLabel}
            </Button>
          </div>
        </div>
      )})}
    </div>
  );
}
