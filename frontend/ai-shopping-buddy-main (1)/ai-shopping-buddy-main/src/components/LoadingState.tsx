import { Skeleton } from "@/components/ui/skeleton";
import { ShoppingBag, Package, Search } from "lucide-react";

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col md:flex-row gap-6 p-6 rounded-xl bg-card shadow-card">
      <div className="w-full md:w-[300px] h-[300px] rounded-lg overflow-hidden flex-shrink-0">
        <div className="w-full h-full shimmer rounded-lg" />
      </div>
      <div className="flex-1 space-y-4">
        <div className="shimmer h-7 w-3/4 rounded-md" />
        <div className="shimmer h-5 w-1/3 rounded-md" />
        <div className="shimmer h-10 w-1/4 rounded-md" />
        <div className="flex items-center gap-2">
          <div className="shimmer h-5 w-5 rounded" />
          <div className="shimmer h-5 w-24 rounded-md" />
        </div>
        <div className="shimmer h-6 w-20 rounded-full" />
        <div className="shimmer h-24 w-full rounded-lg" />
        <div className="shimmer h-10 w-32 rounded-md" />
      </div>
    </div>
  );
}

export function AlternativesSkeleton() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="rounded-xl bg-card shadow-card overflow-hidden" style={{ animationDelay: `${i * 50}ms` }}>
          <div className="aspect-square shimmer" />
          <div className="p-3 space-y-2">
            <div className="shimmer h-4 w-full rounded" />
            <div className="shimmer h-3 w-2/3 rounded" />
            <div className="shimmer h-5 w-1/2 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CartSkeleton() {
  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-card shadow-card">
        <div className="flex items-center gap-3 mb-3">
          <div className="shimmer w-10 h-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="shimmer h-4 w-1/2 rounded" />
            <div className="shimmer h-3 w-1/3 rounded" />
          </div>
        </div>
        <div className="shimmer h-2 w-full rounded-full" />
      </div>
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex gap-4 p-4 rounded-xl bg-card shadow-card" style={{ animationDelay: `${i * 100}ms` }}>
          <div className="shimmer w-20 h-20 rounded-lg flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="shimmer h-5 w-3/4 rounded" />
            <div className="shimmer h-4 w-1/3 rounded" />
            <div className="shimmer h-6 w-1/4 rounded" />
          </div>
          <div className="flex flex-col gap-2">
            <div className="shimmer h-8 w-24 rounded-md" />
            <div className="shimmer h-8 w-24 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function IntentSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="text-center space-y-4">
        <div className="shimmer h-8 w-48 rounded-full mx-auto" />
        <div className="shimmer h-10 w-3/4 rounded-lg mx-auto" />
        <div className="flex justify-center gap-3">
          <div className="shimmer h-8 w-32 rounded-full" />
          <div className="shimmer h-8 w-32 rounded-full" />
        </div>
      </div>
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="p-4 rounded-xl bg-card shadow-card flex items-center justify-between">
            <div className="space-y-2">
              <div className="shimmer h-5 w-40 rounded" />
              <div className="shimmer h-4 w-24 rounded" />
            </div>
            <div className="shimmer h-7 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

// Empty States
interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center animate-fade-up">
      {icon && (
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mb-6 animate-bounce-in">
          {icon}
        </div>
      )}
      <h3 className="text-xl font-display font-bold text-foreground mb-2">{title}</h3>
      <p className="text-muted-foreground max-w-sm mb-6">{description}</p>
      {action}
    </div>
  );
}

export function EmptyCart({ onAction }: { onAction: () => void }) {
  return (
    <EmptyState
      icon={<ShoppingBag className="w-10 h-10 text-primary" />}
      title="Your cart is empty"
      description="Start shopping to add items to your cart. We'll help you find the best deals across multiple retailers."
      action={
        <button
          onClick={onAction}
          className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors hover-lift"
        >
          Start Shopping
        </button>
      }
    />
  );
}

export function EmptySearch() {
  return (
    <EmptyState
      icon={<Search className="w-10 h-10 text-primary" />}
      title="No products found"
      description="We couldn't find any products matching your criteria. Try adjusting your search or budget."
    />
  );
}

export function NoAlternatives() {
  return (
    <EmptyState
      icon={<Package className="w-10 h-10 text-muted-foreground" />}
      title="No alternatives available"
      description="This is the best match we found for your requirements."
    />
  );
}

// Loading spinner with text
export function LoadingSpinner({ text = "Loading..." }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-4">
      <div className="relative w-12 h-12">
        <div className="absolute inset-0 rounded-full border-4 border-muted" />
        <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
      <p className="text-sm text-muted-foreground animate-pulse-slow">{text}</p>
    </div>
  );
}

// Page loading overlay
export function PageLoader() {
  return (
    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="flex flex-col items-center gap-4 animate-fade-in">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-4 border-muted" />
          <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          <div className="absolute inset-2 rounded-full border-4 border-accent border-b-transparent animate-spin" style={{ animationDirection: 'reverse', animationDuration: '0.8s' }} />
        </div>
        <p className="text-sm font-medium text-foreground">Loading...</p>
      </div>
    </div>
  );
}
