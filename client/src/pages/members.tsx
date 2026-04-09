import { useState } from "react";
import { Search, Filter, MoreHorizontal, CreditCard, UserPlus, Smartphone, Loader2, QrCode, Eye, RefreshCw, Upload, DollarSign, CalendarClock, ExternalLink, UserCheck, UserX, Ban, Trash2, Mail } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import QRCode from "react-qr-code";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Member, Plan } from "@shared/schema";

type MemberWithPlan = Member & { plan: Plan | null };

export default function Members() {
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [createdMember, setCreatedMember] = useState<Member | null>(null);
  const [search, setSearch] = useState("");
  const [deleteMember, setDeleteMember] = useState<MemberWithPlan | null>(null);

  const { data: members = [], isLoading } = useQuery<MemberWithPlan[]>({
    queryKey: ["/api/members"],
  });

  const { data: plans = [] } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const { toast } = useToast();

  const { data: hlStatus } = useQuery<{ configured: boolean }>({
    queryKey: ["/api/highlevel/status"],
  });

  type StripeProduct = {
    id: string;
    name: string;
    prices: { id: string; unit_amount: number; currency: string }[];
  };

  const { data: stripeProducts = [] } = useQuery<StripeProduct[]>({
    queryKey: ["/api/stripe/products"],
  });

  const { data: emailStatus } = useQuery<{ configured: boolean }>({
    queryKey: ["/api/email/status"],
  });

  const sendPass = useMutation({
    mutationFn: async (memberId: string) => {
      const res = await apiRequest("POST", `/api/members/${memberId}/send-pass`, {});
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to send email");
      }
      return res.json();
    },
    onSuccess: (data: { sentTo: string }) => {
      toast({ title: "Pass Sent!", description: `Email with Apple Wallet pass sent to ${data.sentTo}` });
    },
    onError: (err: any) => {
      toast({ title: "Email Failed", description: err.message, variant: "destructive" });
    },
  });

  const sendPaymentLink = useMutation({
    mutationFn: async ({ memberId, priceId }: { memberId: string; priceId: string }) => {
      const res = await apiRequest("POST", "/api/stripe/send-payment-link", { memberId, priceId });
      return res.json();
    },
    onSuccess: (data: { checkoutUrl: string }) => {
      if (data.checkoutUrl) {
        navigator.clipboard.writeText(data.checkoutUrl);
        toast({ title: "Payment Link Created", description: "Checkout link copied to clipboard. Share it with the member." });
      }
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const changeStatus = useMutation({
    mutationFn: async ({ memberId, status }: { memberId: string; status: string }) => {
      const res = await apiRequest("PATCH", `/api/members/${memberId}`, { status });
      return res.json();
    },
    onSuccess: (_data: any, variables: { memberId: string; status: string }) => {
      const labelMap: Record<string, string> = { active: "Activated", inactive: "Set Inactive", paused: "Paused", grace: "Grace Period", past_due: "Past Due", cancelled: "Cancelled" };
      const label = labelMap[variables.status] ?? variables.status;
      toast({ title: `Member ${label}`, description: `Status changed to ${label.toLowerCase()}.` });
      queryClient.invalidateQueries({ queryKey: ["/api/members"] });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteMemberMutation = useMutation({
    mutationFn: async (memberId: string) => {
      const res = await apiRequest("DELETE", `/api/members/${memberId}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Member Deleted", description: "The member has been permanently removed." });
      queryClient.invalidateQueries({ queryKey: ["/api/members"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      setDeleteMember(null);
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const syncToHL = useMutation({
    mutationFn: async (memberId: string) => {
      const res = await apiRequest("POST", `/api/highlevel/sync/${memberId}`);
      return res.json();
    },
    onSuccess: (data: any) => {
      toast({ title: "Synced to HighLevel", description: data.message });
      queryClient.invalidateQueries({ queryKey: ["/api/members"] });
    },
    onError: (err: any) => {
      toast({ title: "Sync Failed", description: err.message, variant: "destructive" });
    },
  });

  const syncAllToHL = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/highlevel/sync-all");
      return res.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Bulk Sync Complete",
        description: `${data.synced} synced, ${data.failed} failed`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/members"] });
    },
    onError: (err: any) => {
      toast({ title: "Sync Failed", description: err.message, variant: "destructive" });
    },
  });

  const [paymentMember, setPaymentMember] = useState<MemberWithPlan | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);

  const recordPayment = useMutation({
    mutationFn: async (data: { memberId: string; amount: number; nextPaymentDate?: string }) => {
      const res = await apiRequest("POST", `/api/members/${data.memberId}/payment`, {
        amount: data.amount,
        nextPaymentDate: data.nextPaymentDate,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Payment Recorded", description: "Payment info updated and synced." });
      queryClient.invalidateQueries({ queryKey: ["/api/members"] });
      setIsPaymentOpen(false);
      setPaymentMember(null);
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const handleRecordPayment = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!paymentMember) return;
    const formData = new FormData(e.currentTarget);
    const amountDollars = parseFloat(formData.get("amount") as string);
    const nextDate = formData.get("nextPaymentDate") as string;
    recordPayment.mutate({
      memberId: paymentMember.id,
      amount: Math.round(amountDollars * 100),
      nextPaymentDate: nextDate || undefined,
    });
  };

  const createMember = useMutation({
    mutationFn: async (data: { firstName: string; lastName: string; email: string; phone: string; planId: string; status: string }) => {
      const res = await apiRequest("POST", "/api/members", data);
      return res.json();
    },
    onSuccess: (member: Member) => {
      setCreatedMember(member);
      setStep(2);
      queryClient.invalidateQueries({ queryKey: ["/api/members"] });
    },
  });

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createMember.mutate({
      firstName: formData.get("firstName") as string,
      lastName: formData.get("lastName") as string,
      email: formData.get("email") as string,
      phone: formData.get("phone") as string,
      planId: formData.get("planId") as string,
      status: "active",
    });
  };

  const resetForm = (open: boolean) => {
    setIsAddOpen(open);
    if (!open) {
      setTimeout(() => {
        setStep(1);
        setCreatedMember(null);
      }, 300);
    }
  };

  const filtered = members.filter((m) => {
    const q = search.toLowerCase();
    return (
      m.firstName.toLowerCase().includes(q) ||
      m.lastName.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.memberId.toLowerCase().includes(q)
    );
  });

  const plansByCategory = {
    "Drop In": plans.filter((p) => p.category === "drop_in"),
    "Small Group Packages": plans.filter((p) => p.category === "small_group"),
    "Semi Private Training": plans.filter((p) => p.category === "semi_private"),
    "Private Training": plans.filter((p) => p.category === "private"),
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-16 md:pb-0">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-black uppercase tracking-tight" data-testid="text-members-title">Members</h2>
          <p className="text-muted-foreground mt-1">Manage users, passes, and billing.</p>
        </div>
        
        <div className="flex items-center gap-2">
          {hlStatus?.configured && (
            <Button
              data-testid="button-sync-all-highlevel"
              variant="outline"
              className="rounded-xl h-10 px-4"
              onClick={() => syncAllToHL.mutate()}
              disabled={syncAllToHL.isPending}
            >
              {syncAllToHL.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
              Sync All to HighLevel
            </Button>
          )}
          <Dialog open={isAddOpen} onOpenChange={resetForm}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-member" className="bg-primary hover:bg-primary/90 text-white font-bold rounded-xl h-10 px-6">
              <UserPlus className="w-4 h-4 mr-2" />
              Add Member
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px] rounded-2xl">
            {step === 1 ? (
              <form onSubmit={handleCreate}>
                <DialogHeader>
                  <DialogTitle className="text-2xl font-black uppercase tracking-tight">New Member</DialogTitle>
                  <DialogDescription>
                    Enter member details to create their account and issue a digital club pass.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First Name</Label>
                      <Input data-testid="input-first-name" id="firstName" name="firstName" placeholder="John" required className="rounded-xl" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input data-testid="input-last-name" id="lastName" name="lastName" placeholder="Doe" required className="rounded-xl" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <Input data-testid="input-email" id="email" name="email" type="email" placeholder="john@example.com" required className="rounded-xl" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number (For HighLevel Sync)</Label>
                    <Input data-testid="input-phone" id="phone" name="phone" type="tel" placeholder="(555) 000-0000" required className="rounded-xl" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="planId">Membership Plan / Package</Label>
                    <Select name="planId" defaultValue={plans[0]?.id}>
                      <SelectTrigger data-testid="select-plan" className="rounded-xl">
                        <SelectValue placeholder="Select a plan" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(plansByCategory).map(([category, categoryPlans]) =>
                          categoryPlans.length > 0 ? (
                            <div key={category}>
                              <div className="px-2 py-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider mt-2">{category}</div>
                              {categoryPlans.map((plan) => (
                                <SelectItem key={plan.id} value={plan.id}>
                                  {plan.name} (${(plan.price / 100).toFixed(0)})
                                </SelectItem>
                              ))}
                            </div>
                          ) : null
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)} className="rounded-xl">
                    Cancel
                  </Button>
                  <Button data-testid="button-create-member" type="submit" className="rounded-xl bg-primary text-white hover:bg-primary/90" disabled={createMember.isPending}>
                    {createMember.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    Create & Issue Pass
                  </Button>
                </DialogFooter>
              </form>
            ) : (
              <div className="flex flex-col items-center py-6">
                <div className="w-16 h-16 bg-success/20 text-success rounded-full flex items-center justify-center mb-4">
                  <Smartphone className="w-8 h-8" />
                </div>
                <DialogTitle className="text-2xl font-black uppercase tracking-tight text-center mb-2">
                  Pass Issued!
                </DialogTitle>
                <DialogDescription className="text-center mb-4 px-4">
                  The member profile has been created. A digital pass has been generated.
                </DialogDescription>
                
                {createdMember && (
                  <div className="bg-white p-4 rounded-2xl shadow-sm border border-border/50 mb-3">
                    <QRCode 
                      value={createdMember.qrToken} 
                      size={160}
                      level="H"
                      fgColor="#000000"
                      bgColor="#ffffff"
                    />
                  </div>
                )}
                {createdMember && (
                  <p className="text-sm text-muted-foreground font-mono mb-4" data-testid="text-qr-token">{createdMember.qrToken}</p>
                )}

                {createdMember && (
                  <div className="w-full space-y-2 mb-4">
                    <button
                      data-testid="button-apple-wallet"
                      onClick={() => window.open(`/api/wallet/apple/${createdMember.qrToken}`, '_blank')}
                      className="w-full bg-black hover:bg-gray-900 text-white py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                    >
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M20.916 9.564a5.223 5.223 0 0 0-2.476 4.4c0 3.032 2.184 4.664 2.476 4.664-.032.128-.384 1.344-1.28 2.656-.768 1.152-1.568 2.304-2.816 2.304-1.248 0-1.632-.736-3.072-.736-1.408 0-1.888.736-3.072.768-1.216.032-2.112-1.248-2.912-2.4C6.112 18.86 4.64 15.068 6.336 12.5c.832-1.248 2.304-2.048 3.904-2.08 1.216-.032 2.336.832 3.072.832.736 0 2.112-1.024 3.552-.864.608.032 2.304.256 3.392 1.888a.113.113 0 0 0-.032.032l-.308.256zM15.776 2.4c.608-.768 1.024-1.824.896-2.88-.864.032-1.92.576-2.528 1.312-.544.64-1.024 1.696-.896 2.688.96.064 1.92-.48 2.528-1.12z"/>
                      </svg>
                      Add to Apple Wallet
                    </button>
                    <button
                      data-testid="button-google-wallet"
                      onClick={() => window.open(`/api/wallet/google/${createdMember.qrToken}`, '_blank')}
                      className="w-full bg-white hover:bg-gray-50 text-gray-900 py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] border border-border"
                    >
                      <svg className="w-5 h-5 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                      </svg>
                      Add to Google Wallet
                    </button>
                  </div>
                )}
                
                <Button data-testid="button-done" onClick={() => setIsAddOpen(false)} className="w-full rounded-xl bg-primary text-white hover:bg-primary/90 font-bold">
                  Done
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <Card className="bg-card/50 border-border/50 backdrop-blur-sm overflow-hidden">
        <div className="p-4 border-b border-border/50 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input 
              data-testid="input-search"
              type="text" 
              placeholder="Search members by name, email, or ID..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-secondary border border-border/50 rounded-xl pl-10 pr-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
            />
          </div>
        </div>
        
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-muted-foreground uppercase bg-secondary/50 border-b border-border/50">
                <tr>
                  <th className="px-6 py-4 font-semibold tracking-wider">Member</th>
                  <th className="px-6 py-4 font-semibold tracking-wider">Status</th>
                  <th className="px-6 py-4 font-semibold tracking-wider">Plan</th>
                  <th className="px-6 py-4 font-semibold tracking-wider">Sessions</th>
                  <th className="px-6 py-4 font-semibold tracking-wider">Last Payment</th>
                  <th className="px-6 py-4 font-semibold tracking-wider">Next Payment</th>
                  <th className="px-6 py-4 font-semibold tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      {search ? "No members match your search." : "No members yet. Click 'Add Member' to get started."}
                    </td>
                  </tr>
                ) : (
                  filtered.map((member) => (
                    <tr key={member.id} data-testid={`row-member-${member.id}`} className="hover:bg-secondary/30 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-muted overflow-hidden shrink-0 border border-border/50">
                            <div className="w-full h-full flex items-center justify-center font-bold text-muted-foreground bg-secondary">
                              {member.firstName.charAt(0)}
                            </div>
                          </div>
                          <div>
                            <div className="font-bold text-foreground">{member.firstName} {member.lastName}</div>
                            <div className="text-xs text-muted-foreground font-mono mt-0.5">{member.memberId}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider
                          ${member.status === 'active' ? 'bg-success/20 text-success' : ''}
                          ${member.status === 'inactive' ? 'bg-gray-200 text-gray-600' : ''}
                          ${member.status === 'paused' ? 'bg-amber-100 text-amber-700' : ''}
                          ${member.status === 'grace' ? 'bg-warning/20 text-warning' : ''}
                          ${member.status === 'past_due' ? 'bg-destructive/20 text-destructive' : ''}
                          ${member.status === 'cancelled' ? 'bg-red-100 text-red-700' : ''}
                        `}>
                          {member.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-muted-foreground">{member.plan?.name ?? "—"}</td>
                      <td className="px-6 py-4 text-muted-foreground">
                        {member.sessionsRemaining !== null ? (
                          <span className="flex items-center">
                            <CreditCard className="w-3.5 h-3.5 mr-2 opacity-50" />
                            {member.sessionsRemaining} left
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground/60">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">
                        {member.lastPaymentDate ? (
                          <div>
                            <div className="font-medium text-foreground">${((member.lastPaymentAmount ?? 0) / 100).toFixed(2)}</div>
                            <div className="text-xs mt-0.5">{new Date(member.lastPaymentDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground/60">No payments</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">
                        {member.nextPaymentDate ? (
                          <div className="flex items-center">
                            <CalendarClock className="w-3.5 h-3.5 mr-2 opacity-50" />
                            {new Date(member.nextPaymentDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground/60">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground rounded-lg h-8 w-8">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => window.open(`/pass/${member.qrToken}`, '_blank')}>
                              <Eye className="w-4 h-4 mr-2" />
                              View Pass
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              data-testid={`button-send-pass-${member.id}`}
                              onClick={() => sendPass.mutate(member.id)}
                              disabled={sendPass.isPending || !emailStatus?.configured}
                            >
                              {sendPass.isPending ? (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              ) : (
                                <Mail className="w-4 h-4 mr-2" />
                              )}
                              {emailStatus?.configured ? "Send Pass via Email" : "Email not configured"}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => { navigator.clipboard.writeText(member.qrToken); }}>
                              <QrCode className="w-4 h-4 mr-2" />
                              Copy QR Token
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => { setPaymentMember(member); setIsPaymentOpen(true); }}>
                              <DollarSign className="w-4 h-4 mr-2" />
                              Record Payment
                            </DropdownMenuItem>
                            {stripeProducts.length > 0 && (() => {
                              const matchingProduct = stripeProducts.find(
                                (p) => p.name === member.plan?.name
                              );
                              const price = matchingProduct?.prices?.[0];
                              if (!price) return null;
                              return (
                                <DropdownMenuItem
                                  data-testid={`button-send-payment-${member.id}`}
                                  onClick={() => sendPaymentLink.mutate({ memberId: member.id, priceId: price.id })}
                                  disabled={sendPaymentLink.isPending}
                                >
                                  <ExternalLink className="w-4 h-4 mr-2" />
                                  Copy Payment Link
                                </DropdownMenuItem>
                              );
                            })()}
                            {hlStatus?.configured && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => syncToHL.mutate(member.id)}
                                  disabled={syncToHL.isPending}
                                >
                                  <RefreshCw className={`w-4 h-4 mr-2 ${syncToHL.isPending ? 'animate-spin' : ''}`} />
                                  {member.highlevelContactId ? "Re-sync to HighLevel" : "Sync to HighLevel"}
                                </DropdownMenuItem>
                              </>
                            )}
                            <DropdownMenuSeparator />
                            {member.status !== "active" && (
                              <DropdownMenuItem
                                data-testid={`button-activate-${member.id}`}
                                onClick={() => changeStatus.mutate({ memberId: member.id, status: "active" })}
                                disabled={changeStatus.isPending}
                              >
                                <UserCheck className="w-4 h-4 mr-2 text-green-600" />
                                Set Active
                              </DropdownMenuItem>
                            )}
                            {member.status !== "inactive" && (
                              <DropdownMenuItem
                                data-testid={`button-inactive-${member.id}`}
                                onClick={() => changeStatus.mutate({ memberId: member.id, status: "inactive" })}
                                disabled={changeStatus.isPending}
                              >
                                <UserX className="w-4 h-4 mr-2 text-gray-500" />
                                Set Inactive
                              </DropdownMenuItem>
                            )}
                            {member.status !== "paused" && (
                              <DropdownMenuItem
                                data-testid={`button-pause-${member.id}`}
                                onClick={() => changeStatus.mutate({ memberId: member.id, status: "paused" })}
                                disabled={changeStatus.isPending}
                              >
                                <Ban className="w-4 h-4 mr-2 text-amber-500" />
                                Set Paused
                              </DropdownMenuItem>
                            )}
                            {member.status !== "cancelled" && (
                              <DropdownMenuItem
                                data-testid={`button-cancel-${member.id}`}
                                onClick={() => changeStatus.mutate({ memberId: member.id, status: "cancelled" })}
                                disabled={changeStatus.isPending}
                              >
                                <Ban className="w-4 h-4 mr-2 text-red-600" />
                                Set Cancelled
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              data-testid={`button-delete-${member.id}`}
                              onClick={() => setDeleteMember(member)}
                              className="text-red-600 focus:text-red-600 focus:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete Member
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        
        <div className="p-4 border-t border-border/50 bg-secondary/30 text-xs text-muted-foreground flex justify-between items-center">
          <span data-testid="text-member-count">Showing {filtered.length} of {members.length} members</span>
        </div>
      </Card>

      <Dialog open={isPaymentOpen} onOpenChange={(open) => { setIsPaymentOpen(open); if (!open) setPaymentMember(null); }}>
        <DialogContent className="sm:max-w-[400px] rounded-2xl">
          <form onSubmit={handleRecordPayment}>
            <DialogHeader>
              <DialogTitle className="text-xl font-black uppercase tracking-tight">Record Payment</DialogTitle>
              <DialogDescription>
                {paymentMember && `Recording payment for ${paymentMember.firstName} ${paymentMember.lastName}`}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="pay-amount">Amount ($)</Label>
                <Input
                  data-testid="input-payment-amount"
                  id="pay-amount"
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  defaultValue={paymentMember?.plan ? (paymentMember.plan.price / 100).toFixed(2) : ""}
                  required
                  className="rounded-xl"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="pay-next-date">Next Payment Date</Label>
                <Input
                  data-testid="input-next-payment-date"
                  id="pay-next-date"
                  name="nextPaymentDate"
                  type="date"
                  className="rounded-xl"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                data-testid="button-submit-payment"
                type="submit"
                className="w-full bg-primary text-white hover:bg-primary/90 rounded-xl"
                disabled={recordPayment.isPending}
              >
                {recordPayment.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <DollarSign className="w-4 h-4 mr-2" />}
                Record Payment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteMember} onOpenChange={(open) => { if (!open) setDeleteMember(null); }}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-black uppercase tracking-tight">Delete Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete{" "}
              <span className="font-semibold text-foreground">
                {deleteMember?.firstName} {deleteMember?.lastName}
              </span>
              ? This will remove all their data and scan history. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl" data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="button-confirm-delete"
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl"
              onClick={() => {
                if (deleteMember) deleteMemberMutation.mutate(deleteMember.id);
              }}
              disabled={deleteMemberMutation.isPending}
            >
              {deleteMemberMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
