import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  ScanLine, 
  Users, 
  Settings, 
  LogOut,
  Dumbbell,
  Smartphone,
  QrCode,
  UserCog,
  Package
} from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/scanner", label: "Scanner", icon: ScanLine },
    { href: "/members", label: "Members", icon: Users },
    { href: "/coaches", label: "Coaches", icon: UserCog },
    { href: "/products", label: "Products", icon: Package },
    { href: "/signup-qr", label: "Signup QR", icon: QrCode },
    { href: "/pass", label: "Customer View", icon: Smartphone },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex overflow-hidden selection:bg-primary/30">
      {/* Sidebar */}
      <aside className="w-64 bg-card border-r border-border/50 flex flex-col justify-between hidden md:flex relative z-10">
        <div>
          <div className="h-20 flex items-center px-6 border-b border-border/50 mb-6">
            <Dumbbell className="h-8 w-8 text-primary mr-3" />
            <h1 className="text-2xl font-black tracking-tighter uppercase italic">MOVE<span className="text-primary">FIT</span></h1>
          </div>
          
          <nav className="px-4 space-y-2">
            {navItems.map((item) => {
              const isActive = location === item.href;
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} className={`flex items-center px-4 py-3 rounded-xl transition-all duration-200 group ${
                    isActive 
                      ? "bg-primary text-primary-foreground font-semibold shadow-[0_0_15px_rgba(243,20,20,0.3)]" 
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}>
                    <Icon className={`h-5 w-5 mr-3 ${isActive ? "text-white" : "text-muted-foreground group-hover:text-primary transition-colors"}`} />
                    {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-border/50">
          <button className="flex items-center px-4 py-3 w-full rounded-xl text-muted-foreground hover:bg-white/5 hover:text-foreground transition-all duration-200 group">
            <Settings className="h-5 w-5 mr-3 group-hover:text-primary transition-colors" />
            Settings
          </button>
          <button className="flex items-center px-4 py-3 w-full rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all duration-200 mt-1">
            <LogOut className="h-5 w-5 mr-3" />
            Log out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative overflow-hidden">
        {/* Subtle background texture/gradient */}
        <div className="absolute inset-0 pointer-events-none z-0 opacity-20" 
             style={{ backgroundImage: 'radial-gradient(circle at 50% 0%, hsl(var(--primary)/0.15) 0%, transparent 50%)' }} />
        
        {/* Mobile Header */}
        <div className="md:hidden h-16 border-b border-border/50 flex items-center px-4 justify-between bg-card z-10">
          <div className="flex items-center">
            <Dumbbell className="h-6 w-6 text-primary mr-2" />
            <h1 className="text-xl font-black tracking-tighter uppercase italic">MOVE<span className="text-primary">FIT</span></h1>
          </div>
          {/* Mobile menu button placeholder */}
          <button className="p-2 text-muted-foreground">
             <LayoutDashboard className="h-6 w-6" />
          </button>
        </div>

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 relative z-10">
          {children}
        </div>
      </main>
      
      {/* Mobile Bottom Nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-card border-t border-border/50 flex items-center justify-around z-50 px-2 pb-safe">
        {navItems.map((item) => {
          const isActive = location === item.href;
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}>
                <Icon className={`h-5 w-5 ${isActive ? "text-primary" : ""}`} />
                <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
