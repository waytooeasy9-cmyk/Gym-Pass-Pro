import { ArrowLeft, Dumbbell, Loader2, Wallet, CreditCard, CheckCircle2, AlertCircle } from "lucide-react";
import { Link, useParams } from "wouter";
import QRCode from "react-qr-code";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { useState, useEffect } from "react";

function isIOS(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isSafari(): boolean {
  const ua = navigator.userAgent;
  return /safari/i.test(ua) && !/chrome|crios|fxios|edgios|opios/i.test(ua);
}

type PassData = {
  firstName: string;
  lastName: string;
  memberId: string;
  qrToken: string;
  planName: string;
  status: string;
  sessionsRemaining: number | null;
  lastPaymentDate: string | null;
  nextPaymentDate: string | null;
  lastPaymentAmount: number | null;
};

function AppleWalletIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.916 9.564a5.223 5.223 0 0 0-2.476 4.4c0 3.032 2.184 4.664 2.476 4.664-.032.128-.384 1.344-1.28 2.656-.768 1.152-1.568 2.304-2.816 2.304-1.248 0-1.632-.736-3.072-.736-1.408 0-1.888.736-3.072.768-1.216.032-2.112-1.248-2.912-2.4C6.112 18.86 4.64 15.068 6.336 12.5c.832-1.248 2.304-2.048 3.904-2.08 1.216-.032 2.336.832 3.072.832.736 0 2.112-1.024 3.552-.864.608.032 2.304.256 3.392 1.888a.113.113 0 0 0-.032.032l-.308.256zM15.776 2.4c.608-.768 1.024-1.824.896-2.88-.864.032-1.92.576-2.528 1.312-.544.64-1.024 1.696-.896 2.688.96.064 1.92-.48 2.528-1.12z"/>
    </svg>
  );
}

function GoogleWalletIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
    </svg>
  );
}

function WalletPassCard({ pass }: { pass: PassData }) {
  const renewalDate = pass.nextPaymentDate ? new Date(pass.nextPaymentDate) : null;
  const renewalFormatted = renewalDate
    ? new Intl.DateTimeFormat('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }).format(renewalDate)
    : "—";

  const statusLabel = pass.status === "active" ? "Active" 
    : pass.status === "inactive" ? "Inactive"
    : pass.status === "paused" ? "Paused"
    : pass.status === "grace" ? "Grace Period"
    : pass.status === "past_due" ? "Past Due"
    : pass.status === "cancelled" ? "Cancelled" 
    : pass.status;

  const statusColor = pass.status === "active" ? "text-green-600"
    : pass.status === "inactive" ? "text-gray-500"
    : pass.status === "paused" ? "text-amber-600"
    : pass.status === "grace" ? "text-amber-600"
    : "text-red-600";

  return (
    <div className="w-full max-w-[380px] bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-200">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center">
            <span className="text-3xl font-black italic text-black tracking-tighter leading-none">
              M<span className="text-primary">O</span>VE
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[8px] font-bold text-gray-500 uppercase tracking-[0.15em] leading-tight">FITNESS</span>
            <span className="text-[8px] font-bold text-gray-500 uppercase tracking-[0.15em] leading-tight">COMPLEX</span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Next Payment</p>
          <p className="text-lg font-black text-black">{renewalFormatted}</p>
        </div>
      </div>

      <div className="relative h-[140px] bg-gray-900 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/30 to-black/60 z-10"></div>
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20 px-4">
          <p className="text-[10px] font-bold text-white/70 uppercase tracking-[0.2em] mb-1">Member Name</p>
          <p className="text-xl font-black text-white mb-1">{pass.firstName} {pass.lastName}</p>
          <p className="text-3xl font-black text-white uppercase tracking-wider leading-tight text-center">
            CHALLENGE<br />YOURSELF
          </p>
        </div>
        <div className="absolute inset-0 opacity-30">
          <div className="w-full h-full bg-gradient-to-br from-primary/40 to-gray-800"></div>
        </div>
      </div>

      <div className="px-5 pt-4 pb-2 border-b border-gray-100">
        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.15em]">First Name</p>
        <p className="text-2xl font-medium text-gray-900 mt-0.5">{pass.firstName} {pass.lastName}</p>
      </div>

      <div className="px-5 pt-3 pb-2 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.15em]">Plan</p>
          <p className="text-sm font-semibold text-gray-900">{pass.planName}</p>
        </div>
        {pass.sessionsRemaining !== null && (
          <div className="text-right">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.15em]">Sessions</p>
            <p className="text-sm font-semibold text-gray-900">{pass.sessionsRemaining} left</p>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center py-6">
        <QRCode 
          value={pass.qrToken} 
          size={180}
          level="H"
          fgColor="#000000"
          bgColor="#ffffff"
        />
        <p className={`text-sm font-bold mt-3 ${statusColor}`}>
          {statusLabel}
        </p>
      </div>
    </div>
  );
}

type StripeProduct = {
  id: string;
  name: string;
  description: string | null;
  metadata: any;
  prices: { id: string; unit_amount: number; currency: string; recurring: any }[];
};

export default function CustomerPass() {
  const params = useParams<{ token: string }>();
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("payment") === "success") {
      setPaymentSuccess(true);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const { data: pass, isLoading, error } = useQuery<PassData>({
    queryKey: [`/api/pass/${params.token}`],
    enabled: !!params.token,
  });

  const { data: stripeProducts = [] } = useQuery<StripeProduct[]>({
    queryKey: ["/api/stripe/products"],
    enabled: !!params.token,
  });

  const checkout = useMutation({
    mutationFn: async (priceId: string) => {
      const res = await apiRequest("POST", "/api/stripe/checkout", { priceId });
      return res.json();
    },
    onSuccess: (data: { url: string }) => {
      if (data.url) window.location.href = data.url;
    },
  });

  if (!params.token) {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-6">
        <Dumbbell className="w-16 h-16 text-primary mb-4" />
        <h1 className="text-3xl font-black uppercase mb-2 text-gray-900">Move Fitness</h1>
        <p className="text-gray-500 text-center mb-6">Open the link from your email or scan your QR code to view your digital pass.</p>
        <Link href="/">
          <Button variant="outline" className="rounded-xl" data-testid="button-back-dashboard">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !pass) {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-6">
        <h1 className="text-3xl font-black uppercase mb-2 text-gray-900">Pass Not Found</h1>
        <p className="text-gray-500 text-center">This digital pass link is invalid or has expired.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col font-sans">
      <div className="flex items-center justify-between p-4 pt-safe">
        <Link href="/">
          <button className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center hover:bg-gray-50 transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-700" />
          </button>
        </Link>
        <h1 className="text-lg font-bold tracking-wide text-gray-900">Club Pass</h1>
        <div className="w-10"></div>
      </div>

      <div className="flex-1 flex flex-col items-center px-4 pt-2 pb-8">
        <WalletPassCard pass={pass} />

        <div className="w-full max-w-[380px] mt-6 space-y-3">
          {walletError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
              <p className="text-xs text-red-700">{walletError}</p>
            </div>
          )}
          <button
            data-testid="button-add-apple-wallet"
            onClick={async () => {
              setWalletError(null);

              // Apple Wallet passes can only be added from Safari on iOS.
              // Chrome, Firefox, Edge etc. on iPhone cannot open .pkpass files.
              if (isIOS() && !isSafari()) {
                setWalletError(
                  "Apple Wallet only works in Safari on iPhone. Please open this page in Safari, then tap \"Add to Apple Wallet\"."
                );
                return;
              }

              try {
                // Pre-check: verify the pass can be generated before navigating.
                const check = await fetch(`/api/wallet/apple/${pass.qrToken}`, { method: "HEAD" });
                if (check.status === 501) {
                  setWalletError("Apple Wallet is not yet configured on this account. Please contact your gym admin.");
                  return;
                }
                if (!check.ok) {
                  setWalletError("Failed to generate pass. Please try again.");
                  return;
                }
                // Navigate directly — iOS Safari intercepts the application/vnd.apple.pkpass
                // MIME type and shows the native "Add to Wallet" sheet.
                window.location.href = `/api/wallet/apple/${pass.qrToken}`;
              } catch {
                setWalletError("Unable to download pass. Please check your connection and try again.");
              }
            }}
            className="w-full bg-black hover:bg-gray-900 text-white py-3.5 rounded-xl font-semibold text-base flex items-center justify-center gap-3 transition-all active:scale-[0.98] shadow-lg"
          >
            <AppleWalletIcon className="w-6 h-6" />
            Add to Apple Wallet
          </button>

          <button
            data-testid="button-add-google-wallet"
            onClick={() => window.open(`/api/wallet/google/${pass.qrToken}`, '_blank')}
            className="w-full bg-white hover:bg-gray-50 text-gray-900 py-3.5 rounded-xl font-semibold text-base flex items-center justify-center gap-3 transition-all active:scale-[0.98] shadow-lg border border-gray-200"
          >
            <Wallet className="w-5 h-5 text-blue-600" />
            Add to Google Wallet
          </button>
        </div>

        {paymentSuccess && (
          <div className="w-full max-w-[380px] mt-4 bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
            <div>
              <p className="font-bold text-green-900 text-sm">Payment Successful!</p>
              <p className="text-green-700 text-xs">Your payment has been processed.</p>
            </div>
          </div>
        )}

        {pass.status === "past_due" && pass.planName && stripeProducts.length > 0 && (() => {
          const matchingProduct = stripeProducts.find(
            (p) => p.name === pass.planName
          );
          const price = matchingProduct?.prices?.[0];
          if (!price) return null;
          return (
            <div className="w-full max-w-[380px] mt-4">
              <button
                data-testid="button-pay-now"
                onClick={() => checkout.mutate(price.id)}
                disabled={checkout.isPending}
                className="w-full bg-primary hover:bg-primary/90 text-white py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-transform active:scale-95 shadow-[0_10px_30px_rgba(243,20,20,0.3)] disabled:opacity-50"
              >
                {checkout.isPending ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CreditCard className="w-5 h-5" />
                )}
                Pay Now — ${(price.unit_amount / 100).toFixed(2)}
              </button>
            </div>
          );
        })()}

        {pass.status !== "past_due" && stripeProducts.length > 0 && (() => {
          const matchingProduct = stripeProducts.find(
            (p) => p.name === pass.planName
          );
          const price = matchingProduct?.prices?.[0];
          if (!price) return null;
          return (
            <div className="w-full max-w-[380px] mt-4">
              <button
                data-testid="button-make-payment"
                onClick={() => checkout.mutate(price.id)}
                disabled={checkout.isPending}
                className="w-full bg-gray-900 hover:bg-gray-800 text-white py-3.5 rounded-xl font-semibold text-base flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-lg disabled:opacity-50"
              >
                {checkout.isPending ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CreditCard className="w-5 h-5" />
                )}
                Make a Payment — ${(price.unit_amount / 100).toFixed(2)}
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
