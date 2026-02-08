import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlternativesGrid } from "@/components/AlternativesGrid";
import { AlternativesSkeleton } from "@/components/LoadingState";
import { formatPrice, formatDelivery } from "@/utils/formatters";
import { type Product } from "@/utils/api";
import { ArrowRight, ArrowDown, ArrowUp, Package, CheckCircle2, X } from "lucide-react";

interface AlternativesModalProps {
  open: boolean;
  onClose: () => void;
  alternatives: Product[];
  loading: boolean;
  onReplace: (product: Product) => void;
  currentProduct?: Product | null;
}

export function AlternativesModal({ open, onClose, alternatives, loading, onReplace, currentProduct }: AlternativesModalProps) {
  const [selectedAlternative, setSelectedAlternative] = useState<Product | null>(null);

  const handleClose = () => {
    setSelectedAlternative(null);
    onClose();
  };

  const handleConfirmReplace = () => {
    if (selectedAlternative) {
      onReplace(selectedAlternative);
      handleClose();
    }
  };

  const priceDelta = selectedAlternative && currentProduct 
    ? selectedAlternative.price - currentProduct.price 
    : 0;

  const deliveryDelta = selectedAlternative && currentProduct
    ? selectedAlternative.delivery_days - currentProduct.delivery_days
    : 0;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="font-display">
            Replace Item
          </DialogTitle>
          <DialogDescription>
            Select an alternative product to replace the current item in your cart.
          </DialogDescription>
        </DialogHeader>
        
        {loading ? (
          <AlternativesSkeleton />
        ) : (
          <div className="flex-1 overflow-y-auto space-y-6">
            {/* Current Item */}
            {currentProduct && (
              <div className="p-4 rounded-xl bg-muted/50 border border-border">
                <p className="text-xs font-medium text-muted-foreground mb-2">CURRENT ITEM</p>
                <div className="flex gap-4">
                  <div className="w-16 h-16 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                    <img
                      src={currentProduct.image_url}
                      alt={currentProduct.title}
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).src = "/placeholder.svg"; }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-card-foreground line-clamp-1">{currentProduct.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary" className="text-xs">{currentProduct.retailer}</Badge>
                      <span className="text-sm text-muted-foreground flex items-center gap-1">
                        <Package className="w-3 h-3" />
                        {formatDelivery(currentProduct.delivery_days)}
                      </span>
                    </div>
                  </div>
                  <p className="text-lg font-bold text-success">{formatPrice(currentProduct.price)}</p>
                </div>
              </div>
            )}

            {/* Comparison Panel */}
            {selectedAlternative && currentProduct && (
              <div className="p-4 rounded-xl gradient-hero-subtle border border-primary/20 animate-fade-in">
                <p className="text-xs font-medium text-primary mb-3">COMPARISON</p>
                <div className="grid grid-cols-3 gap-4 mb-4">
                  {/* Price Change */}
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-1">Price</p>
                    <div className={`flex items-center justify-center gap-1 font-semibold ${
                      priceDelta < 0 ? "text-success" : priceDelta > 0 ? "text-destructive" : "text-foreground"
                    }`}>
                      {priceDelta < 0 ? <ArrowDown className="w-4 h-4" /> : priceDelta > 0 ? <ArrowUp className="w-4 h-4" /> : null}
                      {priceDelta === 0 ? "Same" : `${priceDelta > 0 ? "+" : ""}${formatPrice(priceDelta)}`}
                    </div>
                  </div>
                  
                  {/* Retailer Change */}
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-1">Retailer</p>
                    <p className={`font-semibold ${
                      selectedAlternative.retailer !== currentProduct.retailer ? "text-primary" : "text-foreground"
                    }`}>
                      {selectedAlternative.retailer !== currentProduct.retailer ? (
                        <span className="flex items-center justify-center gap-1">
                          {currentProduct.retailer} <ArrowRight className="w-3 h-3" /> {selectedAlternative.retailer}
                        </span>
                      ) : "Same"}
                    </p>
                  </div>
                  
                  {/* Delivery Change */}
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-1">Delivery</p>
                    <div className={`flex items-center justify-center gap-1 font-semibold ${
                      deliveryDelta < 0 ? "text-success" : deliveryDelta > 0 ? "text-warning" : "text-foreground"
                    }`}>
                      {deliveryDelta < 0 ? <ArrowDown className="w-4 h-4" /> : deliveryDelta > 0 ? <ArrowUp className="w-4 h-4" /> : null}
                      {deliveryDelta === 0 ? "Same" : `${deliveryDelta > 0 ? "+" : ""}${deliveryDelta} days`}
                    </div>
                  </div>
                </div>

                {/* Selected Alternative Preview */}
                <div className="flex gap-4 p-3 bg-background/50 rounded-lg">
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                    <img
                      src={selectedAlternative.image_url}
                      alt={selectedAlternative.title}
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).src = "/placeholder.svg"; }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-card-foreground line-clamp-1 text-sm">{selectedAlternative.title}</p>
                    <p className="text-sm text-success font-bold">{formatPrice(selectedAlternative.price)}</p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2 mt-4">
                  <Button variant="outline" onClick={() => setSelectedAlternative(null)} className="flex-1">
                    <X className="w-4 h-4 mr-2" />
                    Cancel
                  </Button>
                  <Button onClick={handleConfirmReplace} className="flex-1">
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Confirm Replace
                  </Button>
                </div>
              </div>
            )}

            {/* Alternatives Grid */}
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-3">
                {selectedAlternative ? "SELECT A DIFFERENT ALTERNATIVE" : "SELECT AN ALTERNATIVE"}
              </p>
              <AlternativesGrid
                alternatives={alternatives}
                onSelect={(p) => setSelectedAlternative(p)}
                selectedProduct={selectedAlternative}
                actionLabel="Select"
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
