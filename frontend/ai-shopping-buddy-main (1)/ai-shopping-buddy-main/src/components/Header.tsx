import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAppState } from "@/context/AppContext";
import { AddressModal, type Address } from "@/components/AddressModal";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { MapPin, ShoppingCart } from "lucide-react";

export function Header() {
  const { address, saveAddress, cart } = useAppState();
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const location = useLocation();

  const handleSaveAddress = async (newAddress: Address) => {
    try {
      await saveAddress(newAddress);
      toast({ title: "Address saved" });
    } catch (err) {
      toast({ title: "Failed to save address", description: String(err), variant: "destructive" });
      throw err;
    }
  };

  const isHome = location.pathname === "/";
  const cartCount = cart?.items.length ?? 0;

  return (
    <>
      <header className={`sticky top-0 z-40 backdrop-blur-md border-b ${isHome ? "bg-primary/80 border-primary-foreground/10" : "bg-background/80 border-border"}`}>
        <div className="container mx-auto px-4 h-14 flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2">
            <span className={`font-display font-bold text-lg ${isHome ? "text-primary-foreground" : "text-foreground"}`}>
              Agentic Commerce
            </span>
          </Link>

          {/* Right side */}
          <div className="flex items-center gap-2">
            {/* Location button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setAddressModalOpen(true)}
              className={`gap-1.5 ${isHome ? "text-primary-foreground/90 hover:text-primary-foreground hover:bg-primary-foreground/10" : ""}`}
            >
              <MapPin className="w-4 h-4" />
              {address ? (
                <span className="hidden sm:inline text-sm">
                  {address.city ? `${address.city}, ${address.state}` : `ZIP ${address.zip}`}
                </span>
              ) : (
                <span className="text-sm">Set Location</span>
              )}
            </Button>

            {/* Cart button (show if not on home) */}
            {!isHome && cartCount > 0 && (
              <Link to="/cart">
                <Button variant="ghost" size="sm" className="gap-1.5 relative">
                  <ShoppingCart className="w-4 h-4" />
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center font-medium">
                    {cartCount}
                  </span>
                </Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      <AddressModal
        open={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        onSave={handleSaveAddress}
        initialAddress={address}
      />
    </>
  );
}
