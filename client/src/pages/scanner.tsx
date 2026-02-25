import { useState } from "react";
import { ScanLine, CheckCircle2, XCircle, AlertTriangle, User, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/queryClient";
import { useQueryClient } from "@tanstack/react-query";

type ScanResult = 'idle' | 'scanning' | 'success' | 'warning' | 'error';

type ScanResponse = {
  result: string;
  message: string;
  member: {
    id: string;
    firstName: string;
    lastName: string;
    status: string;
    planName: string;
    sessionsRemaining: number | null;
  } | null;
};

export default function Scanner() {
  const queryClient = useQueryClient();
  const [scanState, setScanState] = useState<ScanResult>('idle');
  const [lastScan, setLastScan] = useState<ScanResponse | null>(null);
  const [manualToken, setManualToken] = useState("");

  const performScan = async (token: string) => {
    if (!token.trim()) return;
    setScanState('scanning');
    setLastScan(null);

    try {
      const res = await apiRequest("POST", "/api/scan", { qrToken: token.trim() });
      const data: ScanResponse = await res.json();
      setLastScan(data);

      if (data.result === "success") setScanState("success");
      else if (data.result === "warning") setScanState("warning");
      else setScanState("error");

      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });

      setTimeout(() => {
        setScanState('idle');
        setLastScan(null);
      }, 5000);
    } catch {
      setScanState("error");
      setLastScan({ result: "error", message: "SCAN FAILED", member: null });
      setTimeout(() => {
        setScanState('idle');
        setLastScan(null);
      }, 3000);
    }
  };

  const handleManualScan = (e: React.FormEvent) => {
    e.preventDefault();
    performScan(manualToken);
    setManualToken("");
  };

  return (
    <div className="h-full flex flex-col items-center justify-center max-w-3xl mx-auto pb-20 md:pb-0">
      
      <div className="text-center mb-8 animate-in fade-in slide-in-from-top-4">
        <h2 className="text-3xl md:text-5xl font-black uppercase tracking-tight" data-testid="text-scanner-title">QR Scanner</h2>
        <p className="text-muted-foreground mt-2">Enter a member's QR token or scan their code.</p>
      </div>

      <div className="relative w-full aspect-square max-w-[400px] mb-8">
        <div className={`absolute inset-0 rounded-3xl border-4 transition-colors duration-300 flex items-center justify-center overflow-hidden
          ${scanState === 'idle' || scanState === 'scanning' ? 'border-border bg-card/30' : ''}
          ${scanState === 'success' ? 'border-success bg-success/10 shadow-[0_0_50px_rgba(34,197,94,0.2)]' : ''}
          ${scanState === 'warning' ? 'border-warning bg-warning/10 shadow-[0_0_50px_rgba(245,158,11,0.2)]' : ''}
          ${scanState === 'error' ? 'border-destructive bg-destructive/10 shadow-[0_0_50px_rgba(243,20,20,0.2)]' : ''}
        `}>
          
          {(scanState === 'idle' || scanState === 'scanning') && (
            <>
              <ScanLine className="w-24 h-24 text-muted-foreground/50 scan-active" />
              <div className="absolute w-full h-1 bg-primary/50 blur-[2px] animate-scan-line shadow-[0_0_10px_hsl(var(--primary))]"></div>
            </>
          )}

          {scanState === 'success' && (
            <div className="flex flex-col items-center animate-in zoom-in-50 duration-300">
              <CheckCircle2 className="w-24 h-24 text-success mb-4" />
              <h3 className="text-2xl font-black text-success uppercase tracking-wider" data-testid="text-scan-message">{lastScan?.message}</h3>
            </div>
          )}

          {scanState === 'warning' && (
            <div className="flex flex-col items-center animate-in zoom-in-50 duration-300">
              <AlertTriangle className="w-24 h-24 text-warning mb-4" />
              <h3 className="text-xl font-black text-warning uppercase tracking-wider text-center px-4" data-testid="text-scan-message">{lastScan?.message}</h3>
            </div>
          )}

          {scanState === 'error' && (
            <div className="flex flex-col items-center animate-in zoom-in-50 duration-300">
              <XCircle className="w-24 h-24 text-destructive mb-4" />
              <h3 className="text-2xl font-black text-destructive uppercase tracking-wider" data-testid="text-scan-message">{lastScan?.message}</h3>
            </div>
          )}
          
          <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-foreground rounded-tl-xl m-4 opacity-50"></div>
          <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-foreground rounded-tr-xl m-4 opacity-50"></div>
          <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-foreground rounded-bl-xl m-4 opacity-50"></div>
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-foreground rounded-br-xl m-4 opacity-50"></div>
        </div>
      </div>

      <div className={`w-full max-w-[400px] transition-all duration-300 ${lastScan?.member ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
        {lastScan?.member && (
          <div className="bg-card border border-border/50 rounded-2xl p-6 backdrop-blur-md shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center shrink-0">
                <User className="w-8 h-8 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xl font-bold truncate" data-testid="text-scan-member-name">
                  {lastScan.member.firstName} {lastScan.member.lastName}
                </h4>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`inline-flex px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider
                    ${scanState === 'success' ? 'bg-success/20 text-success' : ''}
                    ${scanState === 'warning' ? 'bg-warning/20 text-warning' : ''}
                    ${scanState === 'error' ? 'bg-destructive/20 text-destructive' : ''}
                  `}>
                    {lastScan.member.status.replace('_', ' ')}
                  </span>
                  <span className="text-xs text-muted-foreground">{lastScan.member.planName}</span>
                </div>
              </div>
            </div>

            {lastScan.member.sessionsRemaining !== null && (
              <div className="mt-4 flex items-center text-sm text-muted-foreground bg-secondary p-3 rounded-xl">
                <CalendarClock className="w-4 h-4 mr-2 text-primary" />
                Sessions remaining: <span className="text-foreground font-bold ml-1">{lastScan.member.sessionsRemaining}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <form onSubmit={handleManualScan} className="w-full max-w-[400px] mt-6 flex gap-2">
        <Input
          data-testid="input-qr-token"
          value={manualToken}
          onChange={(e) => setManualToken(e.target.value)}
          placeholder="Enter QR token (e.g. MOVEFIT-ABC12345)"
          className="rounded-xl"
        />
        <Button data-testid="button-scan" type="submit" className="rounded-xl bg-primary text-white hover:bg-primary/90 shrink-0">
          Scan
        </Button>
      </form>
      
    </div>
  );
}
