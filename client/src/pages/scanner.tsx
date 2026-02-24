import { useState, useEffect } from "react";
import { ScanLine, CheckCircle2, XCircle, AlertTriangle, User, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import avatar1 from "@/assets/avatar-1.png";
import avatar2 from "@/assets/avatar-2.png";

type ScanResult = 'idle' | 'success' | 'warning' | 'error';

export default function Scanner() {
  const [scanState, setScanState] = useState<ScanResult>('idle');
  const [lastScan, setLastScan] = useState<any>(null);

  // Simulate scans
  const simulateScan = (type: ScanResult) => {
    setScanState('idle');
    setLastScan(null);
    
    // Brief loading state
    setTimeout(() => {
      setScanState(type);
      
      if (type === 'success') {
        setLastScan({
          name: "Marcus Johnson",
          status: "Active",
          plan: "Premium Tier",
          avatar: avatar1,
          lastVisit: "Yesterday, 6:30 PM",
          message: "GOOD TO GO"
        });
      } else if (type === 'warning') {
        setLastScan({
          name: "Sarah Chen",
          status: "Grace Period",
          plan: "Standard Tier",
          avatar: avatar2,
          lastVisit: "3 days ago",
          message: "CARD EXPIRING SOON",
          nextDue: "Tomorrow"
        });
      } else if (type === 'error') {
        setLastScan({
          name: "Unknown / Past Due",
          status: "Past Due",
          message: "PAYMENT DECLINED",
          actionRequired: true
        });
      }
      
      // Auto reset after 5 seconds
      setTimeout(() => {
        setScanState('idle');
        setLastScan(null);
      }, 5000);
    }, 800);
  };

  return (
    <div className="h-full flex flex-col items-center justify-center max-w-3xl mx-auto pb-20 md:pb-0">
      
      <div className="text-center mb-8 animate-in fade-in slide-in-from-top-4">
        <h2 className="text-3xl md:text-5xl font-black uppercase tracking-tight">QR Scanner</h2>
        <p className="text-muted-foreground mt-2">Position member's Wallet pass or App QR code within frame.</p>
      </div>

      {/* Main Scanner Area */}
      <div className="relative w-full aspect-square max-w-[400px] mb-8">
        {/* Scanner Viewfinder Box */}
        <div className={`absolute inset-0 rounded-3xl border-4 transition-colors duration-300 flex items-center justify-center overflow-hidden
          ${scanState === 'idle' ? 'border-border bg-card/30' : ''}
          ${scanState === 'success' ? 'border-success bg-success/10 shadow-[0_0_50px_rgba(34,197,94,0.2)]' : ''}
          ${scanState === 'warning' ? 'border-warning bg-warning/10 shadow-[0_0_50px_rgba(245,158,11,0.2)]' : ''}
          ${scanState === 'error' ? 'border-destructive bg-destructive/10 shadow-[0_0_50px_rgba(243,20,20,0.2)]' : ''}
        `}>
          
          {scanState === 'idle' && (
            <>
              <ScanLine className="w-24 h-24 text-muted-foreground/50 scan-active" />
              <div className="absolute w-full h-1 bg-primary/50 blur-[2px] animate-scan-line shadow-[0_0_10px_hsl(var(--primary))]"></div>
            </>
          )}

          {scanState === 'success' && (
            <div className="flex flex-col items-center animate-in zoom-in-50 duration-300">
              <CheckCircle2 className="w-24 h-24 text-success mb-4" />
              <h3 className="text-2xl font-black text-success uppercase tracking-wider">{lastScan?.message}</h3>
            </div>
          )}

          {scanState === 'warning' && (
            <div className="flex flex-col items-center animate-in zoom-in-50 duration-300">
              <AlertTriangle className="w-24 h-24 text-warning mb-4" />
              <h3 className="text-xl font-black text-warning uppercase tracking-wider text-center px-4">{lastScan?.message}</h3>
            </div>
          )}

          {scanState === 'error' && (
            <div className="flex flex-col items-center animate-in zoom-in-50 duration-300">
              <XCircle className="w-24 h-24 text-destructive mb-4" />
              <h3 className="text-2xl font-black text-destructive uppercase tracking-wider">{lastScan?.message}</h3>
            </div>
          )}
          
          {/* Corner accents */}
          <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-foreground rounded-tl-xl m-4 opacity-50"></div>
          <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-foreground rounded-tr-xl m-4 opacity-50"></div>
          <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-foreground rounded-bl-xl m-4 opacity-50"></div>
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-foreground rounded-br-xl m-4 opacity-50"></div>
        </div>
      </div>

      {/* Result Details Card */}
      <div className={`w-full max-w-[400px] transition-all duration-300 ${scanState !== 'idle' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
        {lastScan && (
          <div className="bg-card border border-border/50 rounded-2xl p-6 backdrop-blur-md shadow-2xl">
            <div className="flex items-center gap-4">
              {lastScan.avatar ? (
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-border/50 shrink-0">
                  <img src={lastScan.avatar} alt={lastScan.name} className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <User className="w-8 h-8 text-muted-foreground" />
                </div>
              )}
              
              <div className="flex-1 min-w-0">
                <h4 className="text-xl font-bold truncate">{lastScan.name}</h4>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`inline-flex px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider
                    ${scanState === 'success' ? 'bg-success/20 text-success' : ''}
                    ${scanState === 'warning' ? 'bg-warning/20 text-warning' : ''}
                    ${scanState === 'error' ? 'bg-destructive/20 text-destructive' : ''}
                  `}>
                    {lastScan.status}
                  </span>
                  {lastScan.plan && <span className="text-xs text-muted-foreground">{lastScan.plan}</span>}
                </div>
              </div>
            </div>

            {lastScan.lastVisit && (
              <div className="mt-4 flex items-center text-sm text-muted-foreground bg-black/20 p-3 rounded-xl">
                <CalendarClock className="w-4 h-4 mr-2 text-primary" />
                Last visit: <span className="text-foreground ml-1">{lastScan.lastVisit}</span>
              </div>
            )}
            
            {lastScan.actionRequired && (
              <Button className="w-full mt-4 bg-destructive hover:bg-destructive/90 text-white font-bold h-12 rounded-xl text-lg uppercase tracking-wide">
                Resolve Payment
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Dev Testing Controls */}
      <div className="fixed bottom-20 md:bottom-8 right-4 flex flex-col gap-2 opacity-50 hover:opacity-100 transition-opacity z-50 bg-black/50 p-2 rounded-xl border border-border/50 backdrop-blur-sm">
        <p className="text-[10px] text-center text-muted-foreground uppercase font-bold tracking-wider mb-1">Simulate Scan</p>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="border-success text-success hover:bg-success hover:text-white h-8" onClick={() => simulateScan('success')}>Success</Button>
          <Button size="sm" variant="outline" className="border-warning text-warning hover:bg-warning hover:text-white h-8" onClick={() => simulateScan('warning')}>Warn</Button>
          <Button size="sm" variant="outline" className="border-destructive text-destructive hover:bg-destructive hover:text-white h-8" onClick={() => simulateScan('error')}>Error</Button>
        </div>
      </div>
      
    </div>
  );
}
