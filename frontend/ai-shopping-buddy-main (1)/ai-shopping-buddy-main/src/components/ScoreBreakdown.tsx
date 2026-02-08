import { type ScoreBreakdown as ScoreBreakdownType } from "@/utils/api";
import { Progress } from "@/components/ui/progress";
import { DollarSign, Truck, Star, Heart, Zap } from "lucide-react";

interface ScoreBreakdownProps {
  score: number;
  breakdown: ScoreBreakdownType;
}

const SCORE_LABELS: Record<string, { label: string; icon: React.ReactNode; max: number }> = {
  price_score: { label: "Price", icon: <DollarSign className="w-4 h-4" />, max: 40 },
  delivery_score: { label: "Delivery", icon: <Truck className="w-4 h-4" />, max: 35 },
  rating_score: { label: "Rating", icon: <Star className="w-4 h-4" />, max: 30 },
  preference_score: { label: "Preferences", icon: <Heart className="w-4 h-4" />, max: 30 },
};

export function ScoreBreakdown({ score, breakdown }: ScoreBreakdownProps) {
  const entries = Object.entries(breakdown).filter(([_, v]) => v !== undefined);

  if (entries.length === 0) return null;

  return (
    <div className="card-interactive p-6 animate-fade-in">
      <div className="flex items-center gap-3 mb-4">
        <div className="icon-container-sm bg-primary/10">
          <Zap className="w-4 h-4 text-primary" />
        </div>
        <div>
          <h3 className="font-display font-bold text-card-foreground">AI Score Breakdown</h3>
          <p className="text-sm text-muted-foreground">Total Score: {score}/135</p>
        </div>
      </div>

      <div className="space-y-3">
        {entries.map(([key, value]) => {
          const config = SCORE_LABELS[key] || { label: key.replace(/_/g, " "), icon: <Zap className="w-4 h-4" />, max: 35 };
          const percentage = ((value as number) / config.max) * 100;

          return (
            <div key={key} className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-muted-foreground flex-shrink-0">
                {config.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-card-foreground capitalize">{config.label}</span>
                  <span className="text-sm text-muted-foreground">{value}/{config.max}</span>
                </div>
                <Progress value={percentage} className="h-2" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
