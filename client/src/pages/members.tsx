import { useState } from "react";
import { Search, Filter, MoreHorizontal, CreditCard, UserPlus, Smartphone, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import QRCode from "react-qr-code";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Member, Plan } from "@shared/schema";

type MemberWithPlan = Member & { plan: Plan | null };

export default function Members() {
  const queryClient = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [createdMember, setCreatedMember] = useState<Member | null>(null);
  const [search, setSearch] = useState("");

  const { data: members = [], isLoading } = useQuery<MemberWithPlan[]>({
    queryKey: ["/api/members"],
  });

  const { data: plans = [] } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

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
                <DialogDescription className="text-center mb-6 px-4">
                  The member profile has been created. A digital pass has been generated.
                </DialogDescription>
                
                {createdMember && (
                  <div className="bg-white p-4 rounded-2xl shadow-sm border border-border/50 mb-4">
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
                  <p className="text-sm text-muted-foreground font-mono mb-6" data-testid="text-qr-token">{createdMember.qrToken}</p>
                )}
                
                <Button data-testid="button-done" onClick={() => setIsAddOpen(false)} className="w-full rounded-xl bg-primary text-white hover:bg-primary/90 font-bold">
                  Done
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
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
                  <th className="px-6 py-4 font-semibold tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">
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
                          ${member.status === 'grace' ? 'bg-warning/20 text-warning' : ''}
                          ${member.status === 'past_due' ? 'bg-destructive/20 text-destructive' : ''}
                          ${member.status === 'cancelled' ? 'bg-muted text-muted-foreground' : ''}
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
                      <td className="px-6 py-4 text-right">
                        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground rounded-lg h-8 w-8">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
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
    </div>
  );
}
