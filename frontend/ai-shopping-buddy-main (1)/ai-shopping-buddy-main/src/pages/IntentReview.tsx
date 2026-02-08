import { useNavigate } from "react-router-dom";
import { useAppState } from "@/context/AppContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/utils/formatters";
import { ArrowRight, DollarSign, Clock, ShoppingBag, ArrowLeft, Sparkles, CheckCircle2, Calendar, Ruler, Palette, Star, Heart, Edit2 } from "lucide-react";

export default function IntentReview() {
  const { intent } = useAppState();
  const navigate = useNavigate();

  if (!intent) {
    navigate("/");
    return null;
  }

  const totalAllocated = intent.items_needed.reduce((sum, item) => sum + item.budget_allocation, 0);

  return (
    <div className="min-h-screen bg-background">
      {/* Decorative top gradient */}
      <div className="h-2 gradient-hero" />

      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <button onClick={() => navigate("/")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Back
        </button>

        <div className="animate-fade-up">
          {/* Header Card */}
          <div className="relative p-8 rounded-2xl gradient-hero-subtle border border-primary/10 mb-8 overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
            <div className="relative">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
                <Sparkles className="w-4 h-4" />
                AI Analysis Complete
              </div>
              <h1 className="text-3xl md:text-4xl font-display font-black text-foreground mb-4">
                {intent.scenario}
              </h1>
              <div className="flex flex-wrap items-center gap-3">
                <Badge className="badge-with-icon bg-success/10 text-success border-0 hover:bg-success/15">
                  <DollarSign className="w-3.5 h-3.5" />
                  {formatPrice(intent.budget_usd)} Budget
                </Badge>
                <Badge className="badge-with-icon bg-primary/10 text-primary border-0 hover:bg-primary/15">
                  <Clock className="w-3.5 h-3.5" />
                  {intent.deadline_days} day{intent.deadline_days !== 1 ? "s" : ""} deadline
                </Badge>
                {intent.delivery_deadline_date && (
                  <Badge className="badge-with-icon bg-warning/10 text-warning border-0 hover:bg-warning/15">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(intent.delivery_deadline_date).toLocaleDateString()}
                  </Badge>
                )}
                {intent.size && (
                  <Badge className="badge-with-icon bg-secondary text-secondary-foreground border-0">
                    <Ruler className="w-3.5 h-3.5" />
                    Size {intent.size}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Preferences Section */}
          {(intent.color_preferences?.length || intent.must_haves?.length || intent.nice_to_haves?.length) && (
            <div className="mb-8 space-y-4">
              {intent.color_preferences && intent.color_preferences.length > 0 && (
                <div className="p-4 rounded-xl bg-card shadow-card border border-border/50">
                  <div className="flex items-center gap-2 mb-3">
                    <Palette className="w-4 h-4 text-primary" />
                    <span className="font-semibold text-card-foreground">Color Preferences</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {intent.color_preferences.map((color, i) => (
                      <Badge key={i} variant="secondary" className="capitalize">
                        {color}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {intent.must_haves && intent.must_haves.length > 0 && (
                <div className="p-4 rounded-xl bg-card shadow-card border border-border/50">
                  <div className="flex items-center gap-2 mb-3">
                    <Star className="w-4 h-4 text-warning fill-warning" />
                    <span className="font-semibold text-card-foreground">Must-Haves</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {intent.must_haves.map((item, i) => (
                      <Badge key={i} className="bg-warning/10 text-warning border-0">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {intent.nice_to_haves && intent.nice_to_haves.length > 0 && (
                <div className="p-4 rounded-xl bg-card shadow-card border border-border/50">
                  <div className="flex items-center gap-2 mb-3">
                    <Heart className="w-4 h-4 text-primary" />
                    <span className="font-semibold text-card-foreground">Nice-to-Haves</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {intent.nice_to_haves.map((item, i) => (
                      <Badge key={i} variant="secondary">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Items Section */}
          <div className="mb-8">
            <div className="section-header">
              <div className="icon-container icon-container-primary">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <h2 className="section-title">Items to Find ({intent.items_needed.length})</h2>
            </div>

            <div className="space-y-3">
              {intent.items_needed.map((item, i) => (
                <div
                  key={i}
                  className="card-interactive p-5 flex items-center justify-between animate-slide-up"
                  style={{ animationDelay: `${i * 100}ms` }}
                >
                  <div className="flex items-center gap-4">
                    <div className={`icon-container-sm ${
                      item.priority === "high" || item.priority === "must-have" ? "bg-destructive/10 text-destructive" :
                      item.priority === "medium" ? "bg-warning/10 text-warning" :
                      "bg-muted text-muted-foreground"
                    }`}>
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-semibold text-card-foreground">{item.category}</p>
                      <p className="text-sm text-muted-foreground capitalize flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          item.priority === "high" || item.priority === "must-have" ? "bg-destructive" :
                          item.priority === "medium" ? "bg-warning" :
                          "bg-muted-foreground"
                        }`} />
                        {item.priority}
                      </p>
                    </div>
                  </div>
                  <Badge className="bg-success/10 text-success border-0 font-bold text-base px-3 py-1">
                    {formatPrice(item.budget_allocation)}
                  </Badge>
                </div>
              ))}
            </div>
          </div>

          {/* Summary & Action */}
          <div className="p-6 rounded-xl bg-card shadow-card border border-border/50">
            <div className="flex items-center justify-between mb-4">
              <span className="text-muted-foreground">Total Budget Allocated</span>
              <span className="text-2xl font-bold text-success">{formatPrice(totalAllocated)}</span>
            </div>
            <div className="flex gap-3">
              <Button onClick={() => navigate("/")} variant="outline" className="flex-1 h-12 text-base font-semibold">
                <Edit2 className="w-4 h-4 mr-2" />
                Edit Request
              </Button>
              <Button onClick={() => navigate("/shop")} className="flex-1 h-12 text-base font-semibold group">
                Start Shopping
                <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
