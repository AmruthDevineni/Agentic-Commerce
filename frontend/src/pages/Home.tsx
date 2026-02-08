import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAppState } from "@/context/AppContext";
import { api } from "@/utils/api";
import { toast } from "@/hooks/use-toast";
import { Sparkles, ShoppingBag, Loader2 } from "lucide-react";
import { AddressModal, type Address } from "@/components/AddressModal";
import { AddressSummary } from "@/components/AddressSummary";

const EXAMPLES = [
  { label: "Skiing Outfit", message: "Skiing outfit - jacket and pants, size M, $400, need in 5 days" },
  { label: "Super Bowl Party", message: "Super Bowl party supplies for 20 people, $200 budget, need by Sunday" },
  { label: "Hackathon Kit", message: "Hackathon survival kit - energy drinks, snacks, portable charger, $100 budget" },
];

const LOCATION_PROMPTED_KEY = "agentic_location_prompted";

export default function Home() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const navigate = useNavigate();
  const { sessionId, setIntent, address, saveAddress } = useAppState();

  // Auto-prompt for address on first visit
  useEffect(() => {
    const hasBeenPrompted = localStorage.getItem(LOCATION_PROMPTED_KEY);
    if (!address && !hasBeenPrompted) {
      // Small delay so the page renders first
      const timer = setTimeout(() => {
        setAddressModalOpen(true);
        localStorage.setItem(LOCATION_PROMPTED_KEY, "true");
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [address]);

  const handleSubmit = async () => {
    if (!message.trim()) {
      toast({ title: "Please describe what you need", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const response = await api.intake({ user_message: message, session_id: sessionId });
      // setIntent will automatically clear the cart and generate a new cart ID
      setIntent(response);
      navigate("/review");
    } catch (err) {
      toast({ title: "Failed to process request", description: String(err), variant: "destructive" });
    } finally {
      setLoading(false);
    }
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

  return (
    <div className="min-h-screen flex flex-col">
      {/* Hero */}
      <div className="gradient-hero relative overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-20 left-10 w-72 h-72 bg-primary-foreground/10 rounded-full blur-3xl" />
          <div className="absolute bottom-10 right-10 w-96 h-96 bg-primary-foreground/10 rounded-full blur-3xl" />
        </div>
        <div className="relative container mx-auto px-4 py-20 md:py-32 text-center">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-foreground/10 backdrop-blur-sm border border-primary-foreground/20 mb-8">
              <Sparkles className="w-4 h-4 text-primary-foreground" />
              <span className="text-sm font-medium text-primary-foreground">AI-Powered Shopping</span>
            </div>
            <h1 className="text-5xl md:text-7xl font-display font-black text-primary-foreground mb-4 tracking-tight">
              Agentic Commerce
            </h1>
            <p className="text-xl md:text-2xl text-primary-foreground/80 mb-12 max-w-2xl mx-auto">
              Your AI Shopping Assistant — describe what you need, we'll find the best products across retailers.
            </p>
          </div>

          <div className="max-w-2xl mx-auto animate-fade-up" style={{ animationDelay: "0.2s" }}>
            <div className="bg-card/95 backdrop-blur-xl rounded-2xl p-6 shadow-hero">
              {/* Address pill */}
              <div className="flex justify-end mb-3">
                <AddressSummary address={address} onEdit={() => setAddressModalOpen(true)} />
              </div>

              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="What do you need to buy? E.g., 'Skiing outfit - jacket and pants, size M, $400, need in 5 days'"
                className="h-32 resize-none text-base border-0 bg-secondary/50 focus-visible:ring-primary/30 rounded-xl mb-4"
              />
              <div className="flex flex-wrap gap-2 mb-4">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    onClick={() => setMessage(ex.message)}
                    className="text-sm px-3 py-1.5 rounded-full bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
              <Button onClick={handleSubmit} disabled={loading} className="w-full h-12 text-base font-semibold">
                {loading ? (
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                ) : (
                  <ShoppingBag className="w-5 h-5 mr-2" />
                )}
                {loading ? "Analyzing your request..." : "Find Products"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="container mx-auto px-4 py-16">
        <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
          {[
            { icon: "🤖", title: "AI-Powered", desc: "Smart intent extraction and product matching" },
            { icon: "🏪", title: "Multi-Retailer", desc: "Compare across multiple stores for best deals" },
            { icon: "⚡", title: "Instant", desc: "Get curated recommendations in seconds" },
          ].map((f, i) => (
            <div
              key={i}
              className="text-center p-6 rounded-xl bg-card shadow-card animate-fade-up"
              style={{ animationDelay: `${0.3 + i * 0.1}s` }}
            >
              <div className="text-4xl mb-3">{f.icon}</div>
              <h3 className="font-display font-bold text-foreground mb-1">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Address Modal */}
      <AddressModal
        open={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        onSave={handleSaveAddress}
        initialAddress={address}
      />
    </div>
  );
}
