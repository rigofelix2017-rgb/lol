import "./polyfills"; // Import polyfills first
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlobalAudioPlayerProvider } from "@/components/global-audio-player";
import { MobileLayoutProvider } from '@/contexts/mobile-layout-context';
import { MobileLayoutShell } from '@/components/mobile-layout-shell';
import { createCDPEmbeddedWalletConnector } from "@coinbase/cdp-wagmi";
import { type Config } from "@coinbase/cdp-core";
import { CDPHooksProvider } from "@coinbase/cdp-hooks";
import { WagmiProvider, createConfig } from "wagmi";
import { http } from "viem";
import { base, baseSepolia } from "viem/chains";
import Game from "@/pages/game";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Game} />
      <Route component={NotFound} />
    </Switch>
  );
}

// CDP config for embedded wallets
const cdpConfig: Config = {
  projectId: import.meta.env.VITE_COINBASE_PROJECT_ID || "",
  ethereum: {
    createOnLogin: "eoa"
  }
};

// Create CDP embedded wallet connector
const connector = createCDPEmbeddedWalletConnector({
  cdpConfig: cdpConfig,
  providerConfig: {
    chains: [base, baseSepolia],
    transports: {
      [base.id]: http(),
      [baseSepolia.id]: http()
    }
  }
});

// Wagmi configuration
const wagmiConfig = createConfig({
  connectors: [connector],
  chains: [base, baseSepolia],
  transports: {
    [base.id]: http(),
    [baseSepolia.id]: http(),
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CDPHooksProvider config={cdpConfig}>
        <WagmiProvider config={wagmiConfig}>
          <MobileLayoutProvider>
            <MobileLayoutShell>
              <GlobalAudioPlayerProvider>
                <TooltipProvider>
                  <Toaster />
                  <Router />
                </TooltipProvider>
              </GlobalAudioPlayerProvider>
            </MobileLayoutShell>
          </MobileLayoutProvider>
        </WagmiProvider>
      </CDPHooksProvider>
    </QueryClientProvider>
  );
}

export default App;
