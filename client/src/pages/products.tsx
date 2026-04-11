import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RefreshCw, Package, Repeat, Hash } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Plan } from "@shared/schema";

const CATEGORY_LABELS: Record<string, string> = {
  drop_in: "Drop-In",
  small_group: "Small Group",
  semi_private: "Semi-Private",
  private: "Private Training",
};

const CATEGORY_COLORS: Record<string, string> = {
  drop_in: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  small_group: "bg-green-500/10 text-green-400 border-green-500/20",
  semi_private: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  private: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};

function formatPrice(cents: number) {
  return `$${(cents / 100).toFixed(2).replace(/\.00$/, "")}`;
}

export default function Products() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: plans = [], isLoading } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const syncMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/plans/sync"),
    onSuccess: async (res) => {
      const data = await res.json();
      await queryClient.invalidateQueries({ queryKey: ["/api/plans"] });
      toast({ title: "Synced from Stripe", description: `${data.count} plans updated` });
    },
    onError: () => toast({ title: "Sync failed", variant: "destructive" }),
  });

  const grouped = plans.reduce<Record<string, Plan[]>>((acc, plan) => {
    const cat = plan.category ?? "drop_in";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(plan);
    return acc;
  }, {});

  const categoryOrder = ["drop_in", "small_group", "semi_private", "private"];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tight uppercase italic">Products</h1>
          <p className="text-muted-foreground mt-1">Membership plans synced from your Stripe account</p>
        </div>
        <Button
          data-testid="button-sync-stripe"
          onClick={() => syncMutation.mutate()}
          disabled={syncMutation.isPending}
          variant="outline"
          className="gap-2"
        >
          <RefreshCw className={`h-4 w-4 ${syncMutation.isPending ? "animate-spin" : ""}`} />
          Sync from Stripe
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="animate-pulse bg-card/50 h-36" />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Package className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <p className="text-muted-foreground font-medium">No products found</p>
            <p className="text-sm text-muted-foreground/60 mt-1">Click "Sync from Stripe" to import your plans</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {categoryOrder.filter(cat => grouped[cat]?.length).map((category) => (
            <div key={category} data-testid={`section-category-${category}`}>
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-lg font-bold tracking-tight">{CATEGORY_LABELS[category]}</h2>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                  {grouped[category].length} plan{grouped[category].length !== 1 ? "s" : ""}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {grouped[category]
                  .sort((a, b) => a.price - b.price)
                  .map((plan) => (
                    <Card
                      key={plan.id}
                      data-testid={`card-plan-${plan.id}`}
                      className="border-border/50 hover:border-primary/30 transition-colors bg-card/80"
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="text-base font-semibold leading-tight">{plan.name}</CardTitle>
                          <Badge
                            variant="outline"
                            className={`text-xs shrink-0 ${CATEGORY_COLORS[category]}`}
                          >
                            {CATEGORY_LABELS[category]}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <div className="text-3xl font-black tracking-tight text-primary">
                          {formatPrice(plan.price)}
                        </div>
                        <div className="flex items-center gap-3 mt-3 text-sm text-muted-foreground">
                          {plan.sessions != null && (
                            <span
                              data-testid={`text-sessions-${plan.id}`}
                              className="flex items-center gap-1"
                            >
                              <Hash className="h-3.5 w-3.5" />
                              {plan.sessions} sessions
                            </span>
                          )}
                          {plan.isRecurring && (
                            <span
                              data-testid={`text-recurring-${plan.id}`}
                              className="flex items-center gap-1 text-green-400"
                            >
                              <Repeat className="h-3.5 w-3.5" />
                              Recurring
                            </span>
                          )}
                          {!plan.sessions && !plan.isRecurring && (
                            <span className="text-muted-foreground/60">One-time payment</span>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground/50 text-center pt-4">
        Plans are read from your Stripe account. To add or modify plans, update them in Stripe then click Sync.
      </p>
    </div>
  );
}
