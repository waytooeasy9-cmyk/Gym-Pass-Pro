import { useState, useEffect } from "react";
import { Dumbbell, Loader2, ArrowRight, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useParams } from "wouter";

type CoachPrice = {
  id: string;
  nickname: string | null;
  unit_amount: number;
  currency: string;
};

type CoachData = {
  id: string;
  name: string;
  slug: string;
  bio: string | null;
  qrToken: string;
  prices: CoachPrice[];
};

export default function CoachSignup() {
  const params = useParams<{ slug: string }>();
  const [step, setStep] = useState<"info" | "plan">("info");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedPriceId, setSelectedPriceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("cancelled") === "true") {
      setError("Payment was cancelled. Please try again to complete your signup.");
      window.history.replaceState({}, "", `/c/${params.slug}`);
    }
  }, [params.slug]);

  const { data: coach, isLoading, error: loadError } = useQuery<CoachData>({
    queryKey: [`/api/coaches/${params.slug}`],
    enabled: !!params.slug,
  });

  const signup = useMutation({
    mutationFn: async (data: { firstName: string; lastName: string; email: string; phone: string; priceId: string }) => {
      const res = await apiRequest("POST", `/api/coaches/signup/${params.slug}`, data);
      return res.json();
    },
    onSuccess: (data: { checkoutUrl: string }) => {
      if (data.checkoutUrl) window.location.href = data.checkoutUrl;
    },
    onError: (err: any) => {
      setError(err.message || "Something went wrong. Please try again.");
    },
  });

  const isInfoValid = firstName.trim() && lastName.trim() && email.trim() && phone.trim();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  if (loadError || !coach) {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-6">
        <Dumbbell className="w-12 h-12 text-primary mb-4" />
        <h1 className="text-2xl font-black uppercase text-gray-900 mb-2">Coach Not Found</h1>
        <p className="text-gray-500">This signup link is invalid or has expired.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col font-sans">
      <div className="bg-gray-900 text-white px-4 pt-10 pb-8 text-center">
        <div className="flex items-center justify-center gap-2 mb-4">
          <span className="text-2xl font-black italic tracking-tighter leading-none">
            M<span className="text-primary">O</span>VE
          </span>
          <div className="flex flex-col items-start">
            <span className="text-[8px] font-bold text-gray-400 uppercase tracking-[0.15em] leading-tight">FITNESS</span>
            <span className="text-[8px] font-bold text-gray-400 uppercase tracking-[0.15em] leading-tight">COMPLEX</span>
          </div>
        </div>
        <h1 className="text-3xl font-black uppercase tracking-tight mb-1" data-testid="text-coach-name">
          {coach.name}
        </h1>
        {coach.bio && (
          <p className="text-gray-400 text-sm max-w-xs mx-auto">{coach.bio}</p>
        )}
      </div>

      <div className="flex-1 flex flex-col items-center px-4 pt-6 pb-8">
        {step === "info" && (
          <div className="w-full max-w-[420px]">
            <div className="text-center mb-5">
              <h2 className="text-xl font-black uppercase text-gray-900" data-testid="text-signup-title">Your Details</h2>
              <p className="text-sm text-gray-500 mt-1">Enter your info to get started with {coach.name}</p>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 text-sm text-red-700" data-testid="text-signup-error">
                {error}
              </div>
            )}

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
                onClick={() => { setError(null); setStep("plan"); }}
                disabled={!isInfoValid}
                className="w-full rounded-xl h-12 text-base font-bold"
              >
                Choose a Package
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        )}

        {step === "plan" && (
          <div className="w-full max-w-[420px]">
            <div className="text-center mb-4">
              <h2 className="text-xl font-black uppercase text-gray-900" data-testid="text-plan-title">{coach.name} Packages</h2>
              <p className="text-sm text-gray-500 mt-1">Select a package and pay to get your pass</p>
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

            <div className="space-y-2">
              {coach.prices.map((price) => (
                <button
                  key={price.id}
                  data-testid={`button-price-${price.id}`}
                  onClick={() => setSelectedPriceId(price.id)}
                  className={`w-full text-left bg-white rounded-xl p-4 border-2 transition-all ${
                    selectedPriceId === price.id
                      ? "border-primary shadow-lg shadow-primary/10"
                      : "border-transparent shadow hover:shadow-md"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-gray-900">
                      {price.nickname || `$${(price.unit_amount / 100).toFixed(0)} Package`}
                    </p>
                    <p className="text-lg font-black text-gray-900">
                      ${(price.unit_amount / 100).toFixed(0)}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-6">
              <Button
                data-testid="button-signup-submit"
                onClick={() => {
                  if (!selectedPriceId) return;
                  setError(null);
                  signup.mutate({
                    firstName: firstName.trim(),
                    lastName: lastName.trim(),
                    email: email.trim(),
                    phone: phone.trim(),
                    priceId: selectedPriceId,
                  });
                }}
                disabled={!selectedPriceId || signup.isPending}
                className="w-full rounded-xl h-12 text-base font-bold"
              >
                {signup.isPending && <Loader2 className="w-5 h-5 animate-spin mr-2" />}
                Continue to Payment
              </Button>
              <p className="text-xs text-gray-400 text-center mt-2">
                You'll be redirected to our secure payment page
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
