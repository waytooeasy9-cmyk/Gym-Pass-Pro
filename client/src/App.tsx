import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import { Layout } from "@/components/layout";
import Dashboard from "@/pages/dashboard";
import Scanner from "@/pages/scanner";
import Members from "@/pages/members";
import CustomerPass from "@/pages/customer-pass";
import Signup from "@/pages/signup";
import SignupSuccess from "@/pages/signup-success";
import SignupQR from "@/pages/signup-qr";
import CoachSignup from "@/pages/coach-signup";
import Coaches from "@/pages/coaches";
import Products from "@/pages/products";

function Router() {
  return (
    <Switch>
      <Route path="/pass/:token" component={CustomerPass} />
      <Route path="/pass" component={CustomerPass} />
      <Route path="/signup/success/:token" component={SignupSuccess} />
      <Route path="/signup" component={Signup} />
      <Route path="/c/:slug" component={CoachSignup} />
      <Route>
        <Layout>
          <Switch>
            <Route path="/" component={Dashboard}/>
            <Route path="/scanner" component={Scanner}/>
            <Route path="/members" component={Members}/>
            <Route path="/signup-qr" component={SignupQR}/>
            <Route path="/coaches" component={Coaches}/>
            <Route path="/products" component={Products}/>
            {/* Fallback to 404 */}
            <Route component={NotFound} />
          </Switch>
        </Layout>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
