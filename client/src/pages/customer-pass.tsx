import { ArrowLeft, UserPlus, Dumbbell } from "lucide-react";
import { Link } from "wouter";
import QRCode from "react-qr-code";

export default function CustomerPass() {
  const today = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date());

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col relative overflow-hidden font-sans">
      {/* Background decorations - similar to the purple gears but in MoveFitness aesthetic */}
      <div className="absolute top-[20%] left-[-15%] w-[50%] aspect-square rounded-full border-[15px] border-primary/10 border-dashed opacity-30 pointer-events-none animate-[spin_60s_linear_infinite]"></div>
      <div className="absolute top-[60%] right-[-15%] w-[40%] aspect-square rounded-full border-[15px] border-primary/10 border-dashed opacity-30 pointer-events-none animate-[spin_40s_linear_infinite_reverse]"></div>

      {/* Header */}
      <div className="flex items-center justify-between p-6 relative z-10 pt-safe">
        <Link href="/">
          <button className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center hover:bg-secondary/80 transition-colors backdrop-blur-md">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
        </Link>
        <h1 className="text-lg font-bold tracking-wide">Club Pass</h1>
        <div className="w-10"></div> {/* Spacer for centering */}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center px-6 pt-2 pb-8 relative z-10">
        <h2 className="text-4xl font-black font-heading tracking-tight mb-2 text-center">Jabari Bey</h2>
        <p className="text-muted-foreground font-medium mb-10 text-lg">{today}</p>

        {/* QR Code Container */}
        <div className="bg-white p-6 rounded-[2rem] relative mb-8 shadow-xl border border-border/50">
          <QRCode 
            value="MOVEFIT-10492-JABARI" 
            size={220}
            level="H"
            fgColor="#000000"
            bgColor="#ffffff"
          />
          {/* Logo overlay */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white p-1 rounded-full">
            <div className="bg-black text-primary p-2.5 rounded-full border-[3px] border-white shadow-lg flex items-center justify-center">
              <Dumbbell className="w-6 h-6" />
            </div>
          </div>
        </div>

        <p className="text-muted-foreground font-mono text-base tracking-[0.2em] mb-12">
          608000000020169519
        </p>

        <div className="text-center mb-auto">
          <h3 className="text-3xl font-black font-heading mb-4 leading-tight uppercase">MOVEFIT PREMIUM<br />Membership</h3>
          <p className="text-muted-foreground text-lg px-4 leading-relaxed">
            Have an awesome workout, Jabari!<br />You got this!
          </p>
        </div>

        {/* Footer Button */}
        <button className="w-full bg-primary hover:bg-primary/90 text-white py-4 rounded-2xl font-bold text-lg flex items-center justify-center transition-transform active:scale-95 shadow-[0_10px_30px_rgba(243,20,20,0.3)] mt-8">
          <UserPlus className="w-6 h-6 mr-3" />
          Refer a Friend
        </button>
      </div>
    </div>
  );
}
