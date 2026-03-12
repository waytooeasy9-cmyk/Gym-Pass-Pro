import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import QRCode from "react-qr-code";

type ActivatedMember = {
  id: string;
  memberId: string;
  firstName: string;
  lastName: string;
  qrToken: string;
};

export default function SignupSuccess() {
  const params = useParams<{ token: string }>();
  const [member, setMember] = useState<ActivatedMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params.token) return;

    async function activateMember() {
      try {
        const res = await apiRequest("POST", `/api/members/signup/activate/${params.token}`);
        const data = await res.json();
        setMember(data);
      } catch (err: any) {
        setError(err.message || "Something went wrong activating your membership.");
      } finally {
        setLoading(false);
      }
    }

    activateMember();
  }, [params.token]);

  const passUrl = member
    ? `${window.location.origin}/pass/${member.qrToken}`
    : "";

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto mb-4" />
          <p className="text-gray-500">Activating your membership...</p>
        </div>
      </div>
    );
  }

  if (error || !member) {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-6">
        <h1 className="text-2xl font-black uppercase text-gray-900 mb-2">Something went wrong</h1>
        <p className="text-gray-500 text-center mb-4">{error || "Could not activate your membership."}</p>
        <Button onClick={() => window.location.href = "/signup"} className="rounded-xl">
          Try Again
        </Button>
      </div>
    );
  }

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
        <div className="w-full max-w-[420px]">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <h1 className="text-2xl font-black uppercase text-gray-900 mb-1" data-testid="text-welcome-title">
              Welcome, {member.firstName}!
            </h1>
            <p className="text-sm text-gray-500">Payment confirmed. Your membership is active!</p>
          </div>

          <div className="bg-white rounded-2xl shadow-xl p-6 flex flex-col items-center">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Member ID</p>
            <p className="text-lg font-black text-gray-900 mb-4" data-testid="text-member-id">{member.memberId}</p>

            <QRCode
              value={member.qrToken}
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
      </div>
    </div>
  );
}
