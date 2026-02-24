import { useState } from "react";
import { Search, Filter, MoreHorizontal, ShieldAlert, CreditCard, UserPlus, Smartphone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import QRCode from "react-qr-code";
import avatar1 from "@/assets/avatar-1.png";
import avatar2 from "@/assets/avatar-2.png";

const members = [
  { id: "M-10492", name: "Marcus Johnson", status: "active", plan: "Premium", joinDate: "2023-04-12", avatar: avatar1, nextBilling: "2024-06-12" },
  { id: "M-10493", name: "Sarah Chen", status: "grace", plan: "Standard", joinDate: "2023-08-05", avatar: avatar2, nextBilling: "2024-05-05" },
  { id: "M-10494", name: "David Miller", status: "past_due", plan: "Premium", joinDate: "2022-11-20", avatar: null, nextBilling: "2024-04-20" },
  { id: "M-10495", name: "Elena Rodriguez", status: "active", plan: "Basic", joinDate: "2024-01-15", avatar: null, nextBilling: "2024-06-15" },
  { id: "M-10496", name: "James Wilson", status: "active", plan: "Premium", joinDate: "2023-02-28", avatar: null, nextBilling: "2024-05-28" },
];

export default function Members() {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [step, setStep] = useState(1); // 1 = Form, 2 = Generated Pass

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setStep(2);
  };

  const resetForm = (open: boolean) => {
    setIsAddOpen(open);
    if (!open) {
      setTimeout(() => setStep(1), 300); // Reset after animation
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-16 md:pb-0">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-black uppercase tracking-tight">Members</h2>
          <p className="text-muted-foreground mt-1">Manage users, passes, and billing.</p>
        </div>
        
        <Dialog open={isAddOpen} onOpenChange={resetForm}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90 text-white font-bold rounded-xl h-10 px-6">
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
                      <Input id="firstName" placeholder="John" required className="rounded-xl" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input id="lastName" placeholder="Doe" required className="rounded-xl" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <Input id="email" type="email" placeholder="john@example.com" required className="rounded-xl" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number (For HighLevel Sync)</Label>
                    <Input id="phone" type="tel" placeholder="(555) 000-0000" required className="rounded-xl" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan">Membership Plan / Package</Label>
                    <Select defaultValue="weekly">
                      <SelectTrigger className="rounded-xl">
                        <SelectValue placeholder="Select a plan" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="weekly" className="font-medium">Weekly pass ($5)</SelectItem>
                        <SelectItem value="class-drop-in" className="font-medium">Class drop in ($10)</SelectItem>
                        <SelectItem value="small-group-drop-in" className="font-medium">Small group drop in ($25)</SelectItem>
                        
                        <div className="px-2 py-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider mt-2">Small Group Packages</div>
                        <SelectItem value="sg-8">8 sessions ($150)</SelectItem>
                        <SelectItem value="sg-12">12 sessions ($175)</SelectItem>
                        <SelectItem value="sg-unlimited">Unlimited ($200)</SelectItem>
                        
                        <div className="px-2 py-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider mt-2">Semi Private Training</div>
                        <SelectItem value="sp-8">8 sessions ($250)</SelectItem>
                        <SelectItem value="sp-12">12 sessions ($380)</SelectItem>
                        
                        <div className="px-2 py-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider mt-2">Private Training</div>
                        <SelectItem value="pt-8">8 sessions ($450)</SelectItem>
                        <SelectItem value="pt-12">12 sessions ($650)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)} className="rounded-xl">
                    Cancel
                  </Button>
                  <Button type="submit" className="rounded-xl bg-primary text-white hover:bg-primary/90">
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
                  The member profile has been created and synced with HighLevel CRM. A digital pass has been emailed to them.
                </DialogDescription>
                
                <div className="bg-white p-4 rounded-2xl shadow-sm border border-border/50 mb-6">
                  <QRCode 
                    value="MOVEFIT-NEW-MEMBER" 
                    size={160}
                    level="H"
                    fgColor="#000000"
                    bgColor="#ffffff"
                  />
                </div>
                
                <Button onClick={() => setIsAddOpen(false)} className="w-full rounded-xl bg-primary text-white hover:bg-primary/90 font-bold">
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
              type="text" 
              placeholder="Search members by name, email, or ID..." 
              className="w-full bg-black/40 border border-border/50 rounded-xl pl-10 pr-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
            />
          </div>
          <Button variant="outline" className="border-border/50 bg-card hover:bg-white/5 rounded-xl shrink-0">
            <Filter className="w-4 h-4 mr-2" />
            Filter
          </Button>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-black/20 border-b border-border/50">
              <tr>
                <th className="px-6 py-4 font-semibold tracking-wider">Member</th>
                <th className="px-6 py-4 font-semibold tracking-wider">Status</th>
                <th className="px-6 py-4 font-semibold tracking-wider">Plan</th>
                <th className="px-6 py-4 font-semibold tracking-wider">Next Billing</th>
                <th className="px-6 py-4 font-semibold tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              {members.map((member) => (
                <tr key={member.id} className="hover:bg-white/5 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-muted overflow-hidden shrink-0 border border-border/50">
                        {member.avatar ? (
                          <img src={member.avatar} alt={member.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-bold text-muted-foreground bg-secondary">
                            {member.name.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-foreground">{member.name}</div>
                        <div className="text-xs text-muted-foreground font-mono mt-0.5">{member.id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider
                      ${member.status === 'active' ? 'bg-success/20 text-success' : ''}
                      ${member.status === 'grace' ? 'bg-warning/20 text-warning' : ''}
                      ${member.status === 'past_due' ? 'bg-destructive/20 text-destructive' : ''}
                    `}>
                      {member.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-medium text-muted-foreground">{member.plan}</td>
                  <td className="px-6 py-4 text-muted-foreground flex items-center">
                    <CreditCard className="w-3.5 h-3.5 mr-2 opacity-50" />
                    {member.nextBilling}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-white rounded-lg h-8 w-8">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        <div className="p-4 border-t border-border/50 bg-black/20 text-xs text-muted-foreground flex justify-between items-center">
          <span>Showing 1 to 5 of 2,845 entries</span>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" className="h-7 text-xs border-border/50" disabled>Prev</Button>
            <Button variant="outline" size="sm" className="h-7 text-xs border-border/50 bg-white/5">1</Button>
            <Button variant="outline" size="sm" className="h-7 text-xs border-border/50">2</Button>
            <Button variant="outline" size="sm" className="h-7 text-xs border-border/50">3</Button>
            <Button variant="outline" size="sm" className="h-7 text-xs border-border/50">Next</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
