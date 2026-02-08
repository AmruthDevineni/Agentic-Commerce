import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, MapPin } from "lucide-react";

export interface Address {
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

interface AddressModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (address: Address) => Promise<void>;
  initialAddress?: Address | null;
}

const DEFAULT_ADDRESS: Address = {
  street: "",
  city: "",
  state: "",
  zip: "",
  country: "US",
};

export function AddressModal({ open, onClose, onSave, initialAddress }: AddressModalProps) {
  const [address, setAddress] = useState<Address>(initialAddress ?? DEFAULT_ADDRESS);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof Address, string>>>({});

  useEffect(() => {
    if (open && initialAddress) {
      setAddress(initialAddress);
    } else if (open && !initialAddress) {
      setAddress(DEFAULT_ADDRESS);
    }
  }, [open, initialAddress]);

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof Address, string>> = {};

    if (!address.street.trim()) {
      newErrors.street = "Street address is required";
    }

    if (!address.city.trim()) {
      newErrors.city = "City is required";
    }

    if (!address.state.trim()) {
      newErrors.state = "State is required";
    } else if (!/^[A-Za-z]{2}$/.test(address.state.trim())) {
      newErrors.state = "State must be 2 letters";
    }

    if (!address.zip.trim()) {
      newErrors.zip = "ZIP code is required";
    } else if (!/^\d{5}$/.test(address.zip.trim())) {
      newErrors.zip = "ZIP must be 5 digits";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (field: keyof Address, value: string) => {
    let processedValue = value;
    
    if (field === "state") {
      processedValue = value.toUpperCase().slice(0, 2);
    } else if (field === "zip") {
      processedValue = value.replace(/\D/g, "").slice(0, 5);
    }

    setAddress(prev => ({ ...prev, [field]: processedValue }));
    
    // Clear error on change
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      await onSave({
        ...address,
        state: address.state.toUpperCase().trim(),
        zip: address.zip.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const isValid =
    address.street.trim() &&
    address.city.trim() &&
    /^[A-Za-z]{2}$/.test(address.state.trim()) &&
    /^\d{5}$/.test(address.zip.trim());

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-primary" />
            Shipping Address
          </DialogTitle>
          <DialogDescription>
            Enter your delivery address for personalized shipping estimates.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label htmlFor="street">Street Address</Label>
            <Input
              id="street"
              placeholder="123 Main Street, Apt 4B"
              value={address.street}
              onChange={(e) => handleChange("street", e.target.value)}
              className={errors.street ? "border-destructive" : ""}
            />
            {errors.street && <p className="text-xs text-destructive">{errors.street}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                placeholder="Boston"
                value={address.city}
                onChange={(e) => handleChange("city", e.target.value)}
                className={errors.city ? "border-destructive" : ""}
              />
              {errors.city && <p className="text-xs text-destructive">{errors.city}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="state">State</Label>
              <Input
                id="state"
                placeholder="MA"
                value={address.state}
                onChange={(e) => handleChange("state", e.target.value)}
                maxLength={2}
                className={errors.state ? "border-destructive" : ""}
              />
              {errors.state && <p className="text-xs text-destructive">{errors.state}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="zip">ZIP Code</Label>
              <Input
                id="zip"
                placeholder="02115"
                value={address.zip}
                onChange={(e) => handleChange("zip", e.target.value)}
                maxLength={5}
                className={errors.zip ? "border-destructive" : ""}
              />
              {errors.zip && <p className="text-xs text-destructive">{errors.zip}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Input
                id="country"
                value={address.country}
                onChange={(e) => handleChange("country", e.target.value.toUpperCase())}
                placeholder="US"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={!isValid || saving} className="flex-1">
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Address
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
