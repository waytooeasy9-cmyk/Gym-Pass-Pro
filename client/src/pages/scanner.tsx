import { useState, useEffect, useRef } from "react";
import { ScanLine, CheckCircle2, XCircle, AlertTriangle, User, CalendarClock, Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/queryClient";
import { useQueryClient } from "@tanstack/react-query";

type ScanResultState = 'idle' | 'scanning' | 'success' | 'warning' | 'error';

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
  const [scanState, setScanState] = useState<ScanResultState>('idle');
  const [lastScan, setLastScan] = useState<ScanResponse | null>(null);
  const [manualToken, setManualToken] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isProcessingRef = useRef(false);

  const performScan = async (token: string) => {
    if (!token.trim() || isProcessingRef.current) return;
    isProcessingRef.current = true;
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
        isProcessingRef.current = false;
      }, 4000);
    } catch {
      setScanState("error");
      setLastScan({ result: "error", message: "SCAN FAILED", member: null });
      setTimeout(() => {
        setScanState('idle');
        setLastScan(null);
        isProcessingRef.current = false;
      }, 3000);
    }
  };

  const startCamera = async () => {
    if (scannerRef.current) return;
    setCameraError(null);

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scannerId = "qr-reader";

      if (!document.getElementById(scannerId)) {
        setCameraError("Scanner element not ready");
        return;
      }

      const html5QrCode = new Html5Qrcode(scannerId);
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        (decodedText: string) => {
          performScan(decodedText);
        },
        () => {}
      );

      setCameraActive(true);
    } catch (err: any) {
      setCameraError(err?.message || "Could not access camera. Please allow camera permissions or use manual entry below.");
      setCameraActive(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch {}
      try {
        scannerRef.current.clear();
      } catch {}
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        try { scannerRef.current.stop(); } catch {}
        try { scannerRef.current.clear(); } catch {}
        scannerRef.current = null;
      }
    };
  }, []);

  const handleManualScan = (e: React.FormEvent) => {
    e.preventDefault();
    performScan(manualToken);
    setManualToken("");
  };

  return (
    <div className="h-full flex flex-col items-center justify-start max-w-3xl mx-auto pb-20 md:pb-0 pt-4">
      
      <div className="text-center mb-6 animate-in fade-in slide-in-from-top-4">
        <h2 className="text-3xl md:text-5xl font-black uppercase tracking-tight" data-testid="text-scanner-title">QR Scanner</h2>
        <p className="text-muted-foreground mt-2">Scan a member's QR code or enter their token manually.</p>
      </div>

      <div className="relative w-full max-w-[400px] mb-6">
        <div className={`relative rounded-3xl border-4 transition-colors duration-300 overflow-hidden
          ${scanState === 'idle' || scanState === 'scanning' ? 'border-border bg-card/30' : ''}
          ${scanState === 'success' ? 'border-success bg-success/10 shadow-[0_0_50px_rgba(34,197,94,0.2)]' : ''}
          ${scanState === 'warning' ? 'border-warning bg-warning/10 shadow-[0_0_50px_rgba(245,158,11,0.2)]' : ''}
          ${scanState === 'error' ? 'border-destructive bg-destructive/10 shadow-[0_0_50px_rgba(243,20,20,0.2)]' : ''}
        `}>
          
          <div 
            id="qr-reader" 
            ref={containerRef}
            className="w-full aspect-square"
            style={{ display: cameraActive ? 'block' : 'none' }}
          />

          {!cameraActive && (
            <div className="w-full aspect-square flex flex-col items-center justify-center">
              {scanState === 'idle' || scanState === 'scanning' ? (
                <>
                  {cameraError ? (
                    <div className="text-center px-6">
                      <CameraOff className="w-16 h-16 text-muted-foreground/50 mx-auto mb-4" />
                      <p className="text-sm text-muted-foreground mb-4">{cameraError}</p>
                      <Button 
                        data-testid="button-retry-camera"
                        onClick={startCamera}
                        className="bg-primary text-white hover:bg-primary/90 rounded-xl"
                      >
                        <Camera className="w-4 h-4 mr-2" />
                        Try Again
                      </Button>
                    </div>
                  ) : (
                    <>
                      <Camera className="w-16 h-16 text-muted-foreground/30 mb-4" />
                      <Button
                        data-testid="button-start-camera"
                        onClick={startCamera}
                        className="bg-primary text-white hover:bg-primary/90 rounded-xl text-lg px-8 py-6"
                      >
                        <Camera className="w-5 h-5 mr-2" />
                        Open Camera
                      </Button>
                    </>
                  )}
                </>
              ) : null}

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
            </div>
          )}

          {cameraActive && (scanState === 'success' || scanState === 'warning' || scanState === 'error') && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/70 z-10">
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
            </div>
          )}
          
          <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-white/80 rounded-tl-xl m-4 opacity-50 z-20 pointer-events-none"></div>
          <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-white/80 rounded-tr-xl m-4 opacity-50 z-20 pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-white/80 rounded-bl-xl m-4 opacity-50 z-20 pointer-events-none"></div>
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-white/80 rounded-br-xl m-4 opacity-50 z-20 pointer-events-none"></div>
        </div>

        {cameraActive && (
          <Button 
            data-testid="button-stop-camera"
            onClick={stopCamera}
            variant="outline"
            className="mt-3 w-full rounded-xl"
          >
            <CameraOff className="w-4 h-4 mr-2" />
            Stop Camera
          </Button>
        )}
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

      <div className="w-full max-w-[400px] mt-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="h-px flex-1 bg-border"></div>
          <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Or enter manually</span>
          <div className="h-px flex-1 bg-border"></div>
        </div>
        <form onSubmit={handleManualScan} className="flex gap-2">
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
      
    </div>
  );
}
