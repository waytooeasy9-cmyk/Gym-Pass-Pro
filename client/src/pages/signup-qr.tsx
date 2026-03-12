import { ArrowLeft, Download, Printer } from "lucide-react";
import { Link } from "wouter";
import QRCode from "react-qr-code";
import { Button } from "@/components/ui/button";

export default function SignupQR() {
  const signupUrl = `${window.location.origin}/signup`;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900" data-testid="text-signup-qr-title">Member Signup QR Code</h1>
          <p className="text-gray-500 mt-1">Display this QR code at your gym for new member self-registration</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-lg p-8 flex flex-col items-center" id="printable-qr">
          <div className="flex items-center gap-2 mb-6">
            <span className="text-4xl font-black italic text-black tracking-tighter leading-none">
              M<span className="text-primary">O</span>VE
            </span>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.15em] leading-tight">FITNESS</span>
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.15em] leading-tight">COMPLEX</span>
            </div>
          </div>

          <h2 className="text-xl font-black uppercase text-gray-900 mb-1">Scan to Join</h2>
          <p className="text-sm text-gray-500 mb-6">Point your phone camera at the code below</p>

          <div className="bg-white p-4 rounded-xl border-2 border-gray-100">
            <QRCode
              value={signupUrl}
              size={280}
              level="H"
              fgColor="#000000"
              bgColor="#ffffff"
            />
          </div>

          <p className="text-xs text-gray-400 mt-4 text-center max-w-[280px]">
            New members can scan this code to register, choose a membership plan, and get their digital pass instantly.
          </p>
        </div>

        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-2">How it works</h3>
            <ol className="space-y-3 text-sm text-gray-600">
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 bg-primary/10 text-primary rounded-full flex items-center justify-center text-xs font-bold">1</span>
                <span>New member scans the QR code with their phone camera</span>
              </li>
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 bg-primary/10 text-primary rounded-full flex items-center justify-center text-xs font-bold">2</span>
                <span>They enter their name, email, and phone number</span>
              </li>
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 bg-primary/10 text-primary rounded-full flex items-center justify-center text-xs font-bold">3</span>
                <span>They select a membership plan from your available options</span>
              </li>
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 bg-primary/10 text-primary rounded-full flex items-center justify-center text-xs font-bold">4</span>
                <span>Their account is created automatically and they receive a digital pass with QR code for check-ins</span>
              </li>
            </ol>
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-3">Signup Link</h3>
            <div className="bg-gray-50 rounded-xl p-3 flex items-center gap-2">
              <code className="text-sm text-gray-700 flex-1 break-all" data-testid="text-signup-url">{signupUrl}</code>
              <Button
                data-testid="button-copy-signup-url"
                variant="outline"
                size="sm"
                className="shrink-0 rounded-lg"
                onClick={() => {
                  navigator.clipboard.writeText(signupUrl);
                }}
              >
                Copy
              </Button>
            </div>
          </div>

          <div className="flex gap-3">
            <Button
              data-testid="button-print-qr"
              onClick={handlePrint}
              variant="outline"
              className="flex-1 rounded-xl h-11"
            >
              <Printer className="w-4 h-4 mr-2" />
              Print QR Code
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
