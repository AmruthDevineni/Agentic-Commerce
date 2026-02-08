import { Progress } from "@/components/ui/progress";
import { CheckCircle2, AlertTriangle, Store } from "lucide-react";

interface RetailerDiversityProps {
  uniqueRetailers: number;
  goal?: number;
  retailers?: string[];
}

export function RetailerDiversity({ uniqueRetailers, goal = 3, retailers = [] }: RetailerDiversityProps) {
  return (
    <div className="p-5 rounded-xl border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10">
      <div className="flex items-start gap-4">
        <div className="icon-container icon-container-primary">
          <Store className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-semibold text-foreground">Retailer Diversity</h3>
            <CheckCircle2 className="w-5 h-5 text-primary" />
          </div>
          <p className="text-sm text-muted-foreground mb-3">
            Items from {uniqueRetailers} retailer{uniqueRetailers !== 1 ? "s" : ""}
          </p>

          {retailers.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {retailers.map((r, i) => (
                <span 
                  key={i} 
                  className="text-xs px-2.5 py-1 rounded-full bg-background/80 text-foreground font-medium border border-border/50"
                >
                  {r}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
