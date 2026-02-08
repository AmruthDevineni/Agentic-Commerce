import { Progress } from "@/components/ui/progress";
import { CheckCircle2, AlertTriangle, Store } from "lucide-react";

interface RetailerDiversityProps {
  uniqueRetailers: number;
  goal?: number;
  retailers?: string[];
}

export function RetailerDiversity({ uniqueRetailers, goal = 3, retailers = [] }: RetailerDiversityProps) {
  const ready = uniqueRetailers >= goal;
  const percent = Math.min((uniqueRetailers / goal) * 100, 100);

  return (
    <div className={`p-5 rounded-xl border-2 transition-colors ${
      ready 
        ? "border-success/30 bg-gradient-to-br from-success/5 to-success/10" 
        : "border-warning/30 bg-gradient-to-br from-warning/5 to-warning/10"
    }`}>
      <div className="flex items-start gap-4">
        <div className={`icon-container ${ready ? "icon-container-success" : "icon-container-warning"}`}>
          <Store className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-semibold text-foreground">Retailer Diversity</h3>
            {ready ? (
              <CheckCircle2 className="w-5 h-5 text-success" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-warning" />
            )}
          </div>
          <p className="text-sm text-muted-foreground mb-3">
            {uniqueRetailers} of {goal} retailers • {ready ? "Ready to checkout!" : `Need ${goal - uniqueRetailers} more`}
          </p>
          
          <div className="relative mb-3">
            <Progress 
              value={percent} 
              className={`h-2.5 ${ready ? "[&>div]:bg-success" : "[&>div]:bg-warning"}`} 
            />
            {/* Goal markers */}
            <div className="absolute top-0 left-0 right-0 h-full flex justify-between pointer-events-none">
              {Array.from({ length: goal }).map((_, i) => (
                <div 
                  key={i} 
                  className={`w-0.5 h-full ${i <= uniqueRetailers - 1 ? "bg-transparent" : "bg-border"}`}
                  style={{ marginLeft: i === 0 ? 0 : undefined }}
                />
              ))}
            </div>
          </div>

          {ready ? (
            <p className="text-sm text-success font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              All requirements met! Proceed to checkout.
            </p>
          ) : (
            <p className="text-sm text-warning font-medium">
              Add items from {goal - uniqueRetailers} more retailer{goal - uniqueRetailers !== 1 ? "s" : ""} to checkout
            </p>
          )}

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
