import { Printer } from "lucide-react";
import QRCode from "react-qr-code";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import type { Coach } from "@shared/schema";

export default function Coaches() {
  const { data: coaches = [], isLoading } = useQuery<Coach[]>({
    queryKey: ["/api/coaches"],
  });

  const handlePrint = () => window.print();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white" data-testid="text-coaches-title">Coach QR Codes</h1>
          <p className="text-muted-foreground mt-1">Print and display each coach's QR code so new members can sign up directly</p>
        </div>
        <Button
          data-testid="button-print-all"
          variant="outline"
          className="rounded-xl h-11 hidden md:flex"
          onClick={handlePrint}
        >
          <Printer className="w-4 h-4 mr-2" />
          Print All
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-card rounded-2xl shadow-lg h-80 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="printable-coaches">
          {coaches.map((coach) => {
            const signupUrl = `${window.location.origin}/c/${coach.slug}`;
            return (
              <div key={coach.id} className="bg-card rounded-2xl shadow-lg overflow-hidden border border-border/50" data-testid={`card-coach-${coach.id}`}>
                <div className="bg-gray-900 text-white p-5 text-center">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <span className="text-xl font-black italic tracking-tighter leading-none">
                      M<span className="text-primary">O</span>VE
                    </span>
                    <div className="flex flex-col items-start">
                      <span className="text-[7px] font-bold text-gray-400 uppercase tracking-[0.15em] leading-tight">FITNESS</span>
                      <span className="text-[7px] font-bold text-gray-400 uppercase tracking-[0.15em] leading-tight">COMPLEX</span>
                    </div>
                  </div>
                  <h2 className="text-xl font-black uppercase tracking-tight" data-testid={`text-coach-name-${coach.id}`}>
                    {coach.name}
                  </h2>
                  {coach.bio && (
                    <p className="text-gray-400 text-xs mt-1">{coach.bio}</p>
                  )}
                </div>

                <div className="p-6 flex flex-col items-center">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4">
                    Scan to Sign Up
                  </p>
                  <div className="bg-white p-3 rounded-xl border border-gray-100">
                    <QRCode
                      value={signupUrl}
                      size={160}
                      level="H"
                      fgColor="#000000"
                      bgColor="#ffffff"
                    />
                  </div>

                  <div className="mt-4 w-full">
                    <div className="bg-secondary/50 rounded-xl p-2 flex items-center gap-2">
                      <code className="text-xs text-muted-foreground flex-1 break-all" data-testid={`text-coach-url-${coach.id}`}>
                        {signupUrl}
                      </code>
                      <Button
                        data-testid={`button-copy-url-${coach.id}`}
                        variant="ghost"
                        size="sm"
                        className="shrink-0 rounded-lg text-xs h-7"
                        onClick={() => navigator.clipboard.writeText(signupUrl)}
                      >
                        Copy
                      </Button>
                    </div>
                  </div>

                  <Button
                    data-testid={`button-print-${coach.id}`}
                    variant="outline"
                    size="sm"
                    className="w-full mt-3 rounded-xl"
                    onClick={handlePrint}
                  >
                    <Printer className="w-3.5 h-3.5 mr-1.5" />
                    Print
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-card rounded-2xl shadow-lg p-6 border border-border/50">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-3">How Coach Sign-ups Work</h3>
        <ol className="space-y-3 text-sm text-muted-foreground">
          <li className="flex gap-3">
            <span className="flex-shrink-0 w-6 h-6 bg-primary/10 text-primary rounded-full flex items-center justify-center text-xs font-bold">1</span>
            <span>New client scans the coach's QR code with their phone camera</span>
          </li>
          <li className="flex gap-3">
            <span className="flex-shrink-0 w-6 h-6 bg-primary/10 text-primary rounded-full flex items-center justify-center text-xs font-bold">2</span>
            <span>They enter their name, email, and phone number</span>
          </li>
          <li className="flex gap-3">
            <span className="flex-shrink-0 w-6 h-6 bg-primary/10 text-primary rounded-full flex items-center justify-center text-xs font-bold">3</span>
            <span>They see and select only that coach's pricing packages from Stripe</span>
          </li>
          <li className="flex gap-3">
            <span className="flex-shrink-0 w-6 h-6 bg-primary/10 text-primary rounded-full flex items-center justify-center text-xs font-bold">4</span>
            <span>Payment is processed via Stripe, then they receive their digital membership pass linked to that coach</span>
          </li>
        </ol>
      </div>
    </div>
  );
}
