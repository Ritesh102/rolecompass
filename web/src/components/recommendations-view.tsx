"use client";

import * as React from "react";
import Link from "next/link";
import { RefreshCw, Sparkles } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { Recommendation } from "@/lib/types";
import { JobCard } from "@/components/job-card";
import { EmptyState, ErrorState, LoadingState, Spinner } from "@/components/states";
import { Button } from "@/components/ui/button";

export function RecommendationsView() {
  const [items, setItems] = React.useState<Recommendation[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const [saved, setSaved] = React.useState<Set<string>>(new Set());
  const [busy, setBusy] = React.useState<Record<string, "save" | "dismiss" | null>>({});

  const load = React.useCallback(async () => {
    setError(null);
    try {
      const recs = await api.getRecommendations();
      setItems([...recs].sort((a, b) => b.matchScore - a.matchScore));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function generate() {
    setGenerating(true);
    setActionError(null);
    setError(null);
    try {
      const recs = await api.generateRecommendations();
      setItems([...recs].sort((a, b) => b.matchScore - a.matchScore));
      setSaved(new Set());
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setGenerating(false);
    }
  }

  function setJobBusy(id: string, value: "save" | "dismiss" | null) {
    setBusy((b) => ({ ...b, [id]: value }));
  }

  async function toggleSave(rec: Recommendation) {
    const id = rec.jobId;
    const isSaved = saved.has(id);
    setJobBusy(id, "save");
    setActionError(null);
    try {
      if (isSaved) await api.unsaveJob(id);
      else await api.saveJob(id);
      setSaved((prev) => {
        const next = new Set(prev);
        if (isSaved) next.delete(id);
        else next.add(id);
        return next;
      });
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setJobBusy(id, null);
    }
  }

  async function dismiss(rec: Recommendation) {
    const id = rec.jobId;
    setJobBusy(id, "dismiss");
    setActionError(null);
    try {
      await api.sendFeedback(id, "not_interested");
      setItems((prev) => prev?.filter((r) => r.id !== rec.id) ?? prev);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setJobBusy(id, null);
    }
  }

  return (
    <div className="animate-fade-up">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Recommendations
          </h1>
          <p className="mt-1 text-sm text-muted">
            Ranked by how well each role fits your profile, with the reasoning shown.
          </p>
        </div>
        <Button variant="outline" onClick={generate} disabled={generating}>
          {generating ? <Spinner /> : <RefreshCw className="h-4 w-4" aria-hidden />}
          {generating ? "Generating…" : "Refresh matches"}
        </Button>
      </div>

      {actionError && (
        <p
          role="alert"
          className="mb-4 animate-fade-in rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800"
        >
          {actionError}
        </p>
      )}

      {error ? (
        <ErrorState
          title="Couldn't load recommendations"
          message={error}
          onRetry={() => {
            setItems(null);
            void load();
          }}
        />
      ) : items === null ? (
        <LoadingState label="Loading your matches…" />
      ) : generating && items.length === 0 ? (
        <LoadingState label="Finding and ranking jobs for you…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="No recommendations yet"
          description="Chat with the assistant or fill in your preferences, then generate matches from real job listings."
          action={
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <Button onClick={generate} disabled={generating}>
                {generating && <Spinner />}
                Generate recommendations
              </Button>
              <Link
                href="/preferences"
                className="inline-flex h-10 items-center rounded-xl border border-border bg-surface px-4 text-sm font-medium transition-colors hover:border-accent/40 hover:bg-accent-soft/50"
              >
                Edit preferences
              </Link>
            </div>
          }
        />
      ) : (
        <div className={generating ? "pointer-events-none opacity-60 transition-opacity" : "transition-opacity"}>
          <ul className="space-y-4">
            {items.map((rec, i) => (
              <li key={rec.id}>
                <JobCard
                  recommendation={rec}
                  rank={i + 1}
                  saved={saved.has(rec.jobId)}
                  busy={busy[rec.jobId] ?? null}
                  onToggleSave={() => void toggleSave(rec)}
                  onDismiss={() => void dismiss(rec)}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
