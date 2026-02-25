import { ArrowLeft, UserPlus, Dumbbell, Loader2 } from "lucide-react";
import { Link, useParams } from "wouter";
import QRCode from "react-qr-code";
import { useQuery } from "@tanstack/react-query";

type PassData = {
  firstName: string;
  lastName: string;
  memberId: string;
  qrToken: string;
  planName: string;
  status: string;
  sessionsRemaining: number | null;
};

export default function CustomerPass() {
  const params = useParams<{ token: string }>();
  const today = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date());

  const { data: pass, isLoading, error } = useQuery<PassData>({
    queryKey: [`/api/pass/${params.token}`],
    enabled: !!params.token,
  });

  if (!params.token) {
    return (
      <div className="min-h-screen bg-[#060505] text-white flex flex-col items-center justify-center p-6">
        <Dumbbell className="w-16 h-16 text-primary mb-4" />
        <h1 className="text-3xl font-black uppercase mb-2">Move Fitness</h1>
        <p className="text-muted-foreground text-center">Open the link from your email or scan your QR code to view your digital pass.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#060505] text-white flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !pass) {
    return (
      <div className="min-h-screen bg-[#060505] text-white flex flex-col items-center justify-center p-6">
        <h1 className="text-3xl font-black uppercase mb-2">Pass Not Found</h1>
        <p className="text-muted-foreground text-center">This digital pass link is invalid or has expired.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060505] text-white flex flex-col relative overflow-hidden font-sans">
      <div className="absolute top-[20%] left-[-15%] w-[50%] aspect-square rounded-full border-[15px] border-primary/20 border-dashed opacity-30 pointer-events-none animate-[spin_60s_linear_infinite]"></div>
      <div className="absolute top-[60%] right-[-15%] w-[40%] aspect-square rounded-full border-[15px] border-primary/20 border-dashed opacity-30 pointer-events-none animate-[spin_40s_linear_infinite_reverse]"></div>

      <div className="flex items-center justify-between p-6 relative z-10 pt-safe">
        <Link href="/">
          <button className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors backdrop-blur-md">
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
        </Link>
        <h1 className="text-lg font-bold tracking-wide">Club Pass</h1>
        <div className="w-10"></div>
      </div>

      <div className="flex-1 flex flex-col items-center px-6 pt-2 pb-8 relative z-10">
        <h2 className="text-4xl font-black font-heading tracking-tight mb-2 text-center" data-testid="text-pass-name">
          {pass.firstName} {pass.lastName}
        </h2>
        <p className="text-muted-foreground font-medium mb-10 text-lg">{today}</p>

        <div className="bg-white p-6 rounded-[2rem] relative mb-8 shadow-[0_0_50px_rgba(243,20,20,0.15)]">
          <QRCode 
            value={pass.qrToken} 
            size={220}
            level="H"
            fgColor="#000000"
            bgColor="#ffffff"
          />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white p-1 rounded-full">
            <div className="bg-black text-primary p-2.5 rounded-full border-[3px] border-white shadow-lg flex items-center justify-center">
              <Dumbbell className="w-6 h-6" />
            </div>
          </div>
        </div>

        <p className="text-muted-foreground font-mono text-base tracking-[0.2em] mb-12" data-testid="text-pass-member-id">
          {pass.memberId}
        </p>

        <div className="text-center mb-auto">
          <h3 className="text-3xl font-black font-heading mb-4 leading-tight uppercase" data-testid="text-pass-plan">
            {pass.planName}
          </h3>
          {pass.sessionsRemaining !== null && (
            <p className="text-lg text-warning font-bold mb-2">{pass.sessionsRemaining} sessions remaining</p>
          )}
          <p className="text-muted-foreground text-lg px-4 leading-relaxed">
            Have an awesome workout, {pass.firstName}!<br />You got this!
          </p>
        </div>

        <button className="w-full bg-primary hover:bg-primary/90 text-white py-4 rounded-2xl font-bold text-lg flex items-center justify-center transition-transform active:scale-95 shadow-[0_10px_30px_rgba(243,20,20,0.3)] mt-8">
          <UserPlus className="w-6 h-6 mr-3" />
          Refer a Friend
        </button>
      </div>
    </div>
  );
}
