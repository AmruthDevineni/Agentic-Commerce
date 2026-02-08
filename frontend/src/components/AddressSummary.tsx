import { MapPin, Edit2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Address } from "./AddressModal";

interface AddressSummaryProps {
  address: Address | null;
  onEdit: () => void;
  variant?: "pill" | "card";
}

export function AddressSummary({ address, onEdit, variant = "pill" }: AddressSummaryProps) {
  if (!address) {
    return (
      <button
        onClick={onEdit}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary/80 hover:bg-secondary text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <MapPin className="w-3.5 h-3.5" />
        Add delivery address
      </button>
    );
  }

  if (variant === "card") {
    return (
      <div className="p-4 rounded-xl bg-card shadow-card">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <MapPin className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-card-foreground">Delivering to</p>
              <p className="text-sm text-muted-foreground">{address.street}</p>
              <p className="text-sm text-muted-foreground">
                {address.city}, {address.state} {address.zip}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onEdit} className="text-xs">
            <Edit2 className="w-3 h-3 mr-1" />
            Edit
          </Button>
        </div>
      </div>
    );
  }

  // Pill variant
  return (
    <button
      onClick={onEdit}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary/80 hover:bg-secondary text-sm transition-colors group"
    >
      <MapPin className="w-3.5 h-3.5 text-primary" />
      <span className="text-foreground">
        {address.city}, {address.state} {address.zip}
      </span>
      <Edit2 className="w-3 h-3 text-muted-foreground group-hover:text-foreground transition-colors" />
    </button>
  );
}
