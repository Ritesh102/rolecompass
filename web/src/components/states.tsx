import * as React from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-4 w-4 animate-spin", className)} aria-hidden />;
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      role="status"
      className="flex animate-fade-in flex-col items-center justify-center gap-3 py-20 text-sm text-muted"
    >
      <Spinner className="h-6 w-6 text-accent" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex animate-fade-in flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50/60 px-6 py-10 text-center",
        className,
      )}
    >
      <AlertTriangle className="h-6 w-6 text-red-600" aria-hidden />
      <div>
        <p className="font-display font-semibold text-red-900">{title}</p>
        <p className="mt-1 max-w-md text-sm text-red-800/80">{message}</p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex animate-fade-up flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-14 text-center",
        className,
      )}
    >
      {icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          {icon}
        </div>
      )}
      <div>
        <p className="font-display text-lg font-semibold">{title}</p>
        {description && (
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export function SetupNotice() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-16">
      <div
        role="alert"
        className="w-full animate-fade-up rounded-2xl border border-amber-200 bg-amber-50/70 p-8"
      >
        <p className="font-display text-xl font-semibold text-amber-950">
          Supabase isn&apos;t configured
        </p>
        <p className="mt-2 text-sm text-amber-900/80">
          RoleCompass needs Supabase for authentication. Copy{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
            web/.env.example
          </code>{" "}
          to{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
            web/.env.local
          </code>{" "}
          and set:
        </p>
        <ul className="mt-3 space-y-1 text-sm text-amber-900">
          <li>
            <code className="text-xs">NEXT_PUBLIC_SUPABASE_URL</code>
          </li>
          <li>
            <code className="text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
          </li>
          <li>
            <code className="text-xs">NEXT_PUBLIC_API_URL</code> (defaults to
            http://localhost:4000)
          </li>
        </ul>
        <p className="mt-4 text-sm text-amber-900/80">
          See <strong>SETUP.md</strong> for the full walkthrough, then restart
          the dev server.
        </p>
      </div>
    </div>
  );
}
