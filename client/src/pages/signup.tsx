import { useState } from "react";
import { Dumbbell, Loader2, CheckCircle2, ArrowRight, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import QRCode from "react-qr-code";
import type { Plan } from "@shared/schema";

type CreatedMember = {
  id: string;
  memberId: string;
  firstName: string;
  lastName: string;
  qrToken: string;
  planId: string;
};

export default function Signup() {
  const [step, setStep] = useState<"info" | "plan" | "done">("info");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [createdMember, setCreatedMember] = useState<CreatedMember | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: plans = [] } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const signup = useMutation({
    mutationFn: async (data: { firstName: string; lastName: string; email: string; phone: string; planId: string }) => {
      const res = await apiRequest("POST", "/api/members/signup", data);
      return res.json();
    },
    onSuccess: (data: CreatedMember) => {
      setCreatedMember(data);
      setStep("done");
      setError(null);
    },
    onError: (err: any) => {
      setError(err.message || "Something went wrong. Please try again.");
    },
  });

  const plansByCategory = {
    drop_in: plans.filter((p) => p.category === "drop_in"),
    small_group: plans.filter((p) => p.category === "small_group"),
    semi_private: plans.filter((p) => p.category === "semi_private"),
    private: plans.filter((p) => p.category === "private"),
  };

  const categoryLabels: Record<string, string> = {
    drop_in: "Drop-In",
    small_group: "Small Group",
    semi_private: "Semi Private",
    private: "Private Training",
  };

  const passUrl = createdMember
    ? `${window.location.origin}/pass/${createdMember.qrToken}`
    : "";

  const isInfoValid = firstName.trim() && lastName.trim() && email.trim() && phone.trim();

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col font-sans">
      <div className="flex items-center justify-center gap-3 pt-8 pb-4 px-4">
        <div className="flex items-center gap-2">
          <span className="text-3xl font-black italic text-black tracking-tighter leading-none">
            M<span className="text-primary">O</span>VE
          </span>
          <div className="flex flex-col">
            <span className="text-[8px] font-bold text-gray-500 uppercase tracking-[0.15em] leading-tight">FITNESS</span>
            <span className="text-[8px] font-bold text-gray-500 uppercase tracking-[0.15em] leading-tight">COMPLEX</span>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center px-4 pb-8">
        {step === "info" && (
          <div className="w-full max-w-[420px]">
            <div className="text-center mb-6">
              <h1 className="text-2xl font-black uppercase text-gray-900 mb-1" data-testid="text-signup-title">Join the Movement</h1>
              <p className="text-sm text-gray-500">Enter your info to get started</p>
            </div>

            <div className="bg-white rounded-2xl shadow-lg p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="firstName" className="text-xs font-bold text-gray-500 uppercase tracking-wider">First Name</Label>
                  <Input
                    id="firstName"
                    data-testid="input-signup-first-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="John"
                    className="mt-1 rounded-xl"
                  />
                </div>
                <div>
                  <Label htmlFor="lastName" className="text-xs font-bold text-gray-500 uppercase tracking-wider">Last Name</Label>
                  <Input
                    id="lastName"
                    data-testid="input-signup-last-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Doe"
                    className="mt-1 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="email" className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email</Label>
                <Input
                  id="email"
                  type="email"
                  data-testid="input-signup-email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="john@example.com"
                  className="mt-1 rounded-xl"
                />
              </div>

              <div>
                <Label htmlFor="phone" className="text-xs font-bold text-gray-500 uppercase tracking-wider">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  data-testid="input-signup-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(555) 123-4567"
                  className="mt-1 rounded-xl"
                />
              </div>

              <Button
                data-testid="button-signup-next"
                onClick={() => setStep("plan")}
                disabled={!isInfoValid}
                className="w-full rounded-xl h-12 text-base font-bold"
              >
                Choose a Plan
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        )}

        {step === "plan" && (
          <div className="w-full max-w-[420px]">
            <div className="text-center mb-4">
              <h1 className="text-2xl font-black uppercase text-gray-900 mb-1" data-testid="text-plan-title">Choose Your Plan</h1>
              <p className="text-sm text-gray-500">Select the membership that fits you</p>
            </div>

            <button
              onClick={() => setStep("info")}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900 mb-4 transition-colors"
              data-testid="button-signup-back"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 text-sm text-red-700" data-testid="text-signup-error">
                {error}
              </div>
            )}

            <div className="space-y-4">
              {Object.entries(plansByCategory).map(([category, categoryPlans]) => {
                if (categoryPlans.length === 0) return null;
                return (
                  <div key={category}>
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 px-1">
                      {categoryLabels[category]}
                    </h3>
                    <div className="space-y-2">
                      {categoryPlans.map((plan) => (
                        <button
                          key={plan.id}
                          data-testid={`button-plan-${plan.slug}`}
                          onClick={() => setSelectedPlanId(plan.id)}
                          className={`w-full text-left bg-white rounded-xl p-4 border-2 transition-all ${
                            selectedPlanId === plan.id
                              ? "border-primary shadow-lg shadow-primary/10"
                              : "border-transparent shadow hover:shadow-md"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-bold text-gray-900">{plan.name}</p>
                              {plan.sessions && (
                                <p className="text-xs text-gray-500">{plan.sessions} sessions</p>
                              )}
                              {!plan.sessions && plan.isRecurring && (
                                <p className="text-xs text-gray-500">Unlimited access</p>
                              )}
                            </div>
                            <div className="text-right">
                              <p className="text-lg font-black text-gray-900">
                                ${(plan.price / 100).toFixed(0)}
                              </p>
                              {plan.isRecurring && (
                                <p className="text-[10px] text-gray-400 font-bold uppercase">/month</p>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6">
              <Button
                data-testid="button-signup-submit"
                onClick={() => {
                  if (!selectedPlanId) return;
                  signup.mutate({
                    firstName: firstName.trim(),
                    lastName: lastName.trim(),
                    email: email.trim(),
                    phone: phone.trim(),
                    planId: selectedPlanId,
                  });
                }}
                disabled={!selectedPlanId || signup.isPending}
                className="w-full rounded-xl h-12 text-base font-bold"
              >
                {signup.isPending ? (
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                ) : (
                  <Dumbbell className="w-5 h-5 mr-2" />
                )}
                Complete Sign Up
              </Button>
            </div>
          </div>
        )}

        {step === "done" && createdMember && (
          <div className="w-full max-w-[420px]">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8 text-green-600" />
              </div>
              <h1 className="text-2xl font-black uppercase text-gray-900 mb-1" data-testid="text-welcome-title">
                Welcome, {createdMember.firstName}!
              </h1>
              <p className="text-sm text-gray-500">You're all set. Here's your digital pass.</p>
            </div>

            <div className="bg-white rounded-2xl shadow-xl p-6 flex flex-col items-center">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Member ID</p>
              <p className="text-lg font-black text-gray-900 mb-4" data-testid="text-member-id">{createdMember.memberId}</p>

              <QRCode
                value={createdMember.qrToken}
                size={200}
                level="H"
                fgColor="#000000"
                bgColor="#ffffff"
              />

              <p className="text-xs text-gray-400 mt-4 text-center">
                Scan this code at check-in or save your digital pass below
              </p>
            </div>

            <div className="mt-6 space-y-3">
              <Button
                data-testid="button-view-pass"
                onClick={() => (window.location.href = passUrl)}
                className="w-full rounded-xl h-12 text-base font-bold"
              >
                View My Digital Pass
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
