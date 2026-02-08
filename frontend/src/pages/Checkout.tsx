import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAppState } from "@/context/AppContext";
import { api, type CheckoutResponse } from "@/utils/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AddressModal, type Address } from "@/components/AddressModal";
import { LoadingSpinner } from "@/components/LoadingState";
import { formatPrice } from "@/utils/formatters";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, CreditCard, MapPin, CheckCircle2, Package, Edit2, ShoppingBag, Sparkles, PartyPopper } from "lucide-react";

export default function Checkout() {
  const { cartId, address, saveAddress } = useAppState();
  const navigate = useNavigate();
  const [checkout, setCheckout] = useState<CheckoutResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.simulateCheckout(cartId);
        setCheckout(res);
      } catch (err) {
        toast({ title: "Failed to load checkout", description: String(err), variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [cartId]);

  const handleComplete = async () => {
    setCompleting(true);
    // Simulate completion delay
    await new Promise(r => setTimeout(r, 2000));
    setCompleted(true);
    setCompleting(false);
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

  if (completed) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center animate-bounce-in max-w-md">
          <div className="relative w-24 h-24 mx-auto mb-6">
            <div className="absolute inset-0 rounded-full gradient-success opacity-20 animate-pulse-slow" />
            <div className="absolute inset-2 rounded-full bg-success/10 flex items-center justify-center">
              <PartyPopper className="w-10 h-10 text-success" />
            </div>
          </div>
          <h1 className="text-4xl font-display font-black text-foreground mb-3">Order Confirmed!</h1>
          <p className="text-muted-foreground mb-8 text-lg">
            (Simulated) Your order has been placed successfully across {checkout?.steps.length} retailers.
          </p>
          <div className="p-6 rounded-2xl bg-card shadow-card border border-border/50 mb-8">
            <p className="text-sm text-muted-foreground mb-1">Total Charged</p>
            <p className="text-4xl font-bold text-success">{checkout && formatPrice(checkout.total_cost)}</p>
          </div>
          <Button onClick={() => navigate("/")} variant="outline" size="lg" className="h-12 px-8">
            Start New Shopping Session
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-8">
      {/* Decorative top gradient */}
      <div className="h-2 gradient-hero" />

      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <button onClick={() => navigate("/cart")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Back to cart
        </button>

        {/* Header */}
        <div className="flex items-center gap-4 mb-8 animate-fade-up">
          <div className="icon-container icon-container-primary">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-black text-foreground">Checkout</h1>
            <p className="text-muted-foreground">Review and complete your order</p>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading checkout..." />
        ) : checkout ? (
          <div className="space-y-6 animate-fade-up">
            {/* Retailer Groups */}
            {checkout.steps?.map((step, i) => (
              <div 
                key={i} 
                className="card-interactive overflow-hidden animate-slide-up" 
                style={{ animationDelay: `${i * 100}ms` }}
              >
                <div className="p-4 border-b border-border bg-gradient-to-r from-secondary/50 to-secondary/30">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="icon-container-sm bg-primary/10">
                        <Sparkles className="w-4 h-4 text-primary" />
                      </div>
                      <h3 className="font-display font-bold text-card-foreground">{step?.retailer || "Unknown Retailer"}</h3>
                    </div>
                    <Badge className="bg-primary/10 text-primary border-0">
                      <Package className="w-3 h-3 mr-1" />
                      {step?.estimated_delivery || "N/A"}
                    </Badge>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  {step?.items?.map((item, j) => (
                    <div key={j} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="w-14 h-14 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                        <img
                          src={item?.product?.image_url || "/placeholder.svg"}
                          alt={item?.product?.title || "Product"}
                          className="w-full h-full object-cover"
                          onError={(e) => { (e.target as HTMLImageElement).src = "/placeholder.svg"; }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-card-foreground line-clamp-1">{item?.product?.title || "Unknown Product"}</p>
                        <p className="text-xs text-muted-foreground capitalize">{item?.category || ""}</p>
                      </div>
                      <p className="text-base font-bold text-success">{formatPrice(item?.product?.price || 0)}</p>
                    </div>
                  ))}
                  <div className="pt-3 border-t border-border flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Subtotal</span>
                    <span className="text-lg font-bold text-foreground">{formatPrice(step?.subtotal || 0)}</span>
                  </div>
                </div>
              </div>
            ))}

            {/* Payment & Shipping */}
            <div className="grid md:grid-cols-2 gap-4">
              <div className="card-interactive p-5">
                <div className="flex items-center gap-3 mb-3">
                  <div className="icon-container-sm bg-primary/10">
                    <CreditCard className="w-4 h-4 text-primary" />
                  </div>
                  <span className="font-semibold text-card-foreground">Payment</span>
                </div>
                <p className="text-muted-foreground mb-2">Credit Card ****{checkout.payment_info.last_four}</p>
                <Badge variant="secondary" className="bg-success/10 text-success border-0">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  {checkout.payment_info.status}
                </Badge>
              </div>

              {/* Shipping with full address */}
              <div className="card-interactive p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="icon-container-sm bg-primary/10">
                      <MapPin className="w-4 h-4 text-primary" />
                    </div>
                    <span className="font-semibold text-card-foreground">Shipping</span>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setAddressModalOpen(true)} className="h-7 px-2 text-xs">
                    <Edit2 className="w-3 h-3 mr-1" />
                    Edit
                  </Button>
                </div>
                {address && address.street ? (
                  <div className="text-sm text-muted-foreground space-y-0.5 mb-2">
                    <p>{address.street}</p>
                    <p>{address.city}, {address.state} {address.zip}</p>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground mb-2">
                    Delivering to ZIP: {address?.zip || checkout.shipping_address.zip_code}
                  </p>
                )}
                <Badge variant="secondary" className="bg-success/10 text-success border-0">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  {checkout.shipping_address.status}
                </Badge>
              </div>
            </div>

            {/* Total & Complete */}
            <div className="p-8 rounded-2xl gradient-hero-subtle border border-primary/10 text-center">
              <p className="text-sm text-muted-foreground mb-2">Order Total</p>
              <p className="text-4xl font-bold text-success mb-6">{formatPrice(checkout.total_cost)}</p>
              <Button 
                onClick={handleComplete} 
                disabled={completing} 
                size="lg"
                className="w-full max-w-sm h-14 text-lg font-semibold hover-lift hover-glow"
              >
                {completing ? (
                  <>
                    <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-2" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5 mr-2" />
                    Complete Purchase
                  </>
                )}
              </Button>
              <p className="text-xs text-muted-foreground mt-3">(Simulated checkout - no real charges)</p>
            </div>
          </div>
        ) : (
          <div className="text-center py-16">
            <p className="text-muted-foreground">Failed to load checkout data.</p>
            <Button onClick={() => navigate("/cart")} variant="outline" className="mt-4">
              Return to Cart
            </Button>
          </div>
        )}
      </div>

      <AddressModal
        open={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        onSave={handleSaveAddress}
        initialAddress={address}
      />
    </div>
  );
}
