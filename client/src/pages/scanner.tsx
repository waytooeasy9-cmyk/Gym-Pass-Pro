import { useState, useEffect, useRef, useCallback } from "react";
import { CheckCircle2, XCircle, AlertTriangle, User, CalendarClock, Camera, CameraOff } from "lucide-react";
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
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number>(0);
  const isProcessingRef = useRef(false);

  const performScan = useCallback(async (token: string) => {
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
  }, [queryClient]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 640 } }
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraActive(true);
      startScanning();
    } catch (err: any) {
      setCameraError(err?.message || "Could not access camera. Please allow camera permissions or use manual entry below.");
      setCameraActive(false);
    }
  };

  const startScanning = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    let jsQR: any = null;
    import("jsqr").then((mod) => {
      jsQR = mod.default;
    }).catch(() => {});

    const tick = () => {
      if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) {
        animFrameRef.current = requestAnimationFrame(tick);
        return;
      }

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      if (jsQR && !isProcessingRef.current) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "dontInvert",
        });
        if (code?.data) {
          performScan(code.data);
        }
      }

      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);
  }, [performScan]);

  const stopCamera = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (cameraActive && videoRef.current) {
      startScanning();
    }
  }, [cameraActive, startScanning]);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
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
          ${scanState === 'idle' || scanState === 'scanning' ? 'border-border bg-black' : ''}
          ${scanState === 'success' ? 'border-success bg-success/10 shadow-[0_0_50px_rgba(34,197,94,0.2)]' : ''}
          ${scanState === 'warning' ? 'border-warning bg-warning/10 shadow-[0_0_50px_rgba(245,158,11,0.2)]' : ''}
          ${scanState === 'error' ? 'border-destructive bg-destructive/10 shadow-[0_0_50px_rgba(243,20,20,0.2)]' : ''}
        `}>
          <div className="w-full aspect-square relative">
            <video
              ref={videoRef}
              className="absolute inset-0 w-full h-full object-cover"
              playsInline
              muted
              style={{ display: cameraActive ? 'block' : 'none' }}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraActive && (scanState === 'idle' || scanState === 'scanning') && (
              <>
                <div className="absolute inset-0 pointer-events-none z-10">
                  <div className="absolute top-1/2 left-[10%] right-[10%] h-[2px] bg-primary shadow-[0_0_15px_3px_rgba(243,20,20,0.6)] animate-scan-line z-20"></div>
                </div>
                <div className="absolute top-4 left-4 w-10 h-10 border-t-4 border-l-4 border-white rounded-tl-lg z-10 pointer-events-none"></div>
                <div className="absolute top-4 right-4 w-10 h-10 border-t-4 border-r-4 border-white rounded-tr-lg z-10 pointer-events-none"></div>
                <div className="absolute bottom-4 left-4 w-10 h-10 border-b-4 border-l-4 border-white rounded-bl-lg z-10 pointer-events-none"></div>
                <div className="absolute bottom-4 right-4 w-10 h-10 border-b-4 border-r-4 border-white rounded-br-lg z-10 pointer-events-none"></div>
              </>
            )}

            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-card">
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
              </div>
            )}

            {(scanState === 'success' || scanState === 'warning' || scanState === 'error') && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/70 z-30">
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
          </div>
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
