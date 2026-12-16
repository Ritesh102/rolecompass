"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";
import { LoadingState, SetupNotice } from "@/components/states";

/**
 * Wraps every page: renders nav/footer, gates protected routes behind auth,
 * and shows a setup message when Supabase env vars are missing.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, loading, configured } = useAuth();
  const isLogin = pathname === "/login";

  React.useEffect(() => {
    if (configured && !loading && !session && !isLogin) {
      router.replace("/login");
    }
  }, [configured, loading, session, isLogin, router]);

  if (!configured) {
    return (
      <>
        <SetupNotice />
        <Footer />
      </>
    );
  }

  if (isLogin) {
    return (
      <>
        <main className="flex flex-1 flex-col">{children}</main>
        <Footer />
      </>
    );
  }

  if (loading || !session) {
    return (
      <>
        <main className="flex flex-1 items-center justify-center">
          <LoadingState label={loading ? "Loading…" : "Redirecting to sign in…"} />
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Nav />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 sm:px-6">
        {children}
      </main>
      <Footer />
    </>
  );
}
