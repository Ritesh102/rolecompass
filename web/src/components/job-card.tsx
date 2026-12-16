"use client";

import * as React from "react";
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Globe,
  MapPin,
} from "lucide-react";
import type { Recommendation } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/states";
import { cn, titleCase } from "@/lib/utils";

export function formatScore(score: number): number {
  const pct = score <= 1 ? score * 100 : score;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

function ScoreRing({ score }: { score: number }) {
  const pct = formatScore(score);
  const tone =
    pct >= 70 ? "text-accent" : pct >= 40 ? "text-amber-600" : "text-muted";
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div
      className="relative flex h-16 w-16 shrink-0 items-center justify-center"
      role="img"
      aria-label={`Match score ${pct} percent`}
    >
      <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="4" className="stroke-border" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          className={cn("stroke-current transition-all duration-700", tone)}
          strokeDasharray={c}
          strokeDashoffset={c - (c * pct) / 100}
        />
      </svg>
      <span className={cn("font-display text-base font-semibold", tone)}>{pct}</span>
    </div>
  );
}

function Meta({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      {icon}
      {children}
    </span>
  );
}

export interface JobCardProps {
  recommendation: Recommendation;
  rank?: number;
  saved: boolean;
  busy?: "save" | "dismiss" | null;
  onToggleSave: () => void;
  onDismiss: () => void;
}

export function JobCard({
  recommendation: rec,
  rank,
  saved,
  busy,
  onToggleSave,
  onDismiss,
}: JobCardProps) {
  const { job, explanation } = rec;
  const matched = [
    ...(explanation?.matched_skills ?? []),
    ...(explanation?.matched_responsibilities ?? []),
  ];
  const mismatches = explanation?.potential_mismatches ?? [];

  return (
    <Card className="animate-fade-up transition-all duration-200 hover:border-accent/30 hover:shadow-[0_8px_30px_rgba(109,40,217,0.07)]">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <ScoreRing score={rec.matchScore} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {rank !== undefined && (
                <span className="text-xs font-medium text-muted">#{rank}</span>
              )}
              <Badge variant="outline">{titleCase(job.source)}</Badge>
            </div>
            <h2 className="mt-1 font-display text-lg font-semibold leading-snug tracking-tight">
              {job.title}
            </h2>
            <p className="text-sm font-medium text-foreground/80">{job.company}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {job.location && <Meta icon={<MapPin className="h-3.5 w-3.5" />}>{job.location}</Meta>}
              {job.workMode && (
                <Meta icon={<Globe className="h-3.5 w-3.5" />}>{titleCase(job.workMode)}</Meta>
              )}
              {job.experience && (
                <Meta icon={<Briefcase className="h-3.5 w-3.5" />}>{job.experience}</Meta>
              )}
            </div>
          </div>
        </div>

        {explanation?.summary && (
          <div className="rounded-xl bg-accent-soft/60 px-4 py-3">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-accent">
              Why it matches
            </p>
            <p className="text-sm leading-relaxed text-foreground/90">
              {explanation.summary}
            </p>
          </div>
        )}

        {matched.length > 0 && (
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> Matched
            </p>
            <div className="flex flex-wrap gap-1.5">
              {matched.map((m) => (
                <Badge key={m} variant="success">
                  {m}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {mismatches.length > 0 && (
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted">
              <AlertCircle className="h-3.5 w-3.5 text-amber-600" aria-hidden /> Potential mismatches
            </p>
            <ul className="space-y-1 text-sm text-foreground/80">
              {mismatches.map((m) => (
                <li key={m} className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-amber-500" />
                  {m}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-accent-hover hover:shadow-md active:scale-[0.98]"
          >
            Apply <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
          <Button
            variant={saved ? "secondary" : "outline"}
            onClick={onToggleSave}
            disabled={!!busy}
            aria-pressed={saved}
          >
            {busy === "save" ? (
              <Spinner />
            ) : saved ? (
              <BookmarkCheck className="h-4 w-4" aria-hidden />
            ) : (
              <Bookmark className="h-4 w-4" aria-hidden />
            )}
            {saved ? "Saved" : "Save"}
          </Button>
          <Button variant="danger" onClick={onDismiss} disabled={!!busy}>
            {busy === "dismiss" ? <Spinner /> : <EyeOff className="h-4 w-4" aria-hidden />}
            Not interested
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
