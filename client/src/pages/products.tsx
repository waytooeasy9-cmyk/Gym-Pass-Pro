import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { RefreshCw, Package, Repeat, Hash, UserCog, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import type { Plan, Coach } from "@shared/schema";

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

interface CoachWithPrices extends Coach {
  prices: {
    id: string;
    nickname: string | null;
    unit_amount: number | null;
    currency: string;
    recurring: string | null;
  }[];
}

export default function Products() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: plans = [], isLoading: plansLoading } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const { data: coachProducts = [], isLoading: coachesLoading } = useQuery<CoachWithPrices[]>({
    queryKey: ["/api/coaches/products"],
  });

  const syncMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/plans/sync"),
    onSuccess: async (res) => {
      const data = await res.json();
      await queryClient.invalidateQueries({ queryKey: ["/api/plans"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/coaches/products"] });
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
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tight uppercase italic">Products</h1>
          <p className="text-muted-foreground mt-1">All membership plans and coach programs from Stripe</p>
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

      {/* Membership Plans Section */}
      <div>
        <div className="flex items-center gap-3 mb-5">
          <Package className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight">Membership Plans</h2>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{plans.length} plans</span>
        </div>

        {plansLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="animate-pulse bg-card/50 h-36" />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-10 text-center">
              <Package className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <p className="text-muted-foreground font-medium">No plans found</p>
              <p className="text-sm text-muted-foreground/60 mt-1">Click "Sync from Stripe" to import your plans</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-8">
            {categoryOrder.filter(cat => grouped[cat]?.length).map((category) => (
              <div key={category} data-testid={`section-category-${category}`}>
                <div className="flex items-center gap-2 mb-3">
                  <Badge variant="outline" className={`${CATEGORY_COLORS[category]}`}>
                    {CATEGORY_LABELS[category]}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{grouped[category].length} plan{grouped[category].length !== 1 ? "s" : ""}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {grouped[category]
                    .sort((a, b) => a.price - b.price)
                    .map((plan) => (
                      <Card key={plan.id} data-testid={`card-plan-${plan.id}`}
                        className="border-border/50 hover:border-primary/30 transition-colors bg-card/80">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-base font-semibold leading-tight">{plan.name}</CardTitle>
                        </CardHeader>
                        <CardContent className="pt-0">
                          <div className="text-2xl font-black tracking-tight text-primary">{formatPrice(plan.price)}</div>
                          <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
                            {plan.sessions != null && (
                              <span data-testid={`text-sessions-${plan.id}`} className="flex items-center gap-1">
                                <Hash className="h-3.5 w-3.5" />{plan.sessions} sessions
                              </span>
                            )}
                            {plan.isRecurring && (
                              <span data-testid={`text-recurring-${plan.id}`} className="flex items-center gap-1 text-green-400">
                                <Repeat className="h-3.5 w-3.5" />Monthly
                              </span>
                            )}
                            {!plan.sessions && !plan.isRecurring && (
                              <span className="text-muted-foreground/50">One-time</span>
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
      </div>

      <Separator />

      {/* Coach Programs Section */}
      <div>
        <div className="flex items-center gap-3 mb-5">
          <UserCog className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight">Coach Programs</h2>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{coachProducts.length} coaches</span>
        </div>

        {coachesLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="animate-pulse bg-card/50 h-64" />
            ))}
          </div>
        ) : coachProducts.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-10 text-center">
              <UserCog className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <p className="text-muted-foreground font-medium">No coach programs found</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {coachProducts.map((coach) => (
              <Card key={coach.id} data-testid={`card-coach-${coach.id}`}
                className="border-border/50 hover:border-primary/30 transition-colors bg-card/80 flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base font-bold">{coach.name}</CardTitle>
                      {coach.bio && <p className="text-xs text-muted-foreground mt-1">{coach.bio}</p>}
                    </div>
                    <Link href={`/c/${coach.slug}`}>
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" title="View signup page">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="pt-0 flex-1">
                  <div className="space-y-2">
                    {coach.prices.length === 0 ? (
                      <p className="text-xs text-muted-foreground/60">No active prices</p>
                    ) : (
                      coach.prices.map((price) => (
                        <div key={price.id} data-testid={`row-price-${price.id}`}
                          className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/40 hover:bg-muted/70 transition-colors">
                          <span className="text-sm text-muted-foreground truncate pr-2">
                            {price.nickname || "Price tier"}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm font-bold text-primary">
                              {formatPrice(price.unit_amount ?? 0)}
                            </span>
                            {price.recurring && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-green-400 border-green-500/20 bg-green-500/10">
                                /{price.recurring}
                              </Badge>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground/40 text-center pt-2">
        Products are pulled from your Stripe account. To add or modify, update them in Stripe then click Sync.
      </p>
    </div>
  );
}
