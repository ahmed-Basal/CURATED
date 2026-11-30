"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BasketDrawer } from "@/basket/components/BasketDrawer";
import { CustomerChatWidget } from "@/chat/components/CustomerChatWidget";
import { EmailSseToast } from "@/emails/components/EmailSseToast";
import { useEmailStream } from "@/emails/useEmailStream";
import { FloatingBottomNav } from "@/shared/ui/FloatingBottomNav";

function EmailStreamBridge() {
  useEmailStream();
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            staleTime: 30_000,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <EmailStreamBridge />
      {children}
      <BasketDrawer />
      <CustomerChatWidget />
      <EmailSseToast />
      <FloatingBottomNav />
    </QueryClientProvider>
  );
}
