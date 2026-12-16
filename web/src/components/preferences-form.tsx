"use client";

import * as React from "react";
import { Check, X } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { ErrorState, LoadingState, Spinner } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn, titleCase } from "@/lib/utils";

const WORK_MODES = ["any", "remote", "hybrid", "onsite"] as const;

type ListKey =
  | "preferredRoles"
  | "preferredSkills"
  | "excludedSkills"
  | "preferredResponsibilities"
  | "excludedResponsibilities"
  | "careerGoals";

const LIST_FIELDS: { key: ListKey; label: string; hint: string; placeholder: string }[] = [
  { key: "preferredRoles", label: "Preferred roles", hint: "Job titles you want", placeholder: "e.g. Frontend Engineer" },
  { key: "preferredSkills", label: "Preferred skills", hint: "Skills you want to use", placeholder: "e.g. React" },
  { key: "excludedSkills", label: "Excluded skills", hint: "Skills you want to avoid", placeholder: "e.g. PHP" },
  { key: "preferredResponsibilities", label: "Preferred responsibilities", hint: "Work you enjoy", placeholder: "e.g. Mentoring" },
  { key: "excludedResponsibilities", label: "Excluded responsibilities", hint: "Work you want to avoid", placeholder: "e.g. On-call" },
  { key: "careerGoals", label: "Career goals", hint: "Where you want to go", placeholder: "e.g. Move into engineering management" },
];

interface FormState {
  currentRole: string;
  location: string;
  experience: string;
  workMode: string;
  preferredRoles: string[];
  preferredSkills: string[];
  excludedSkills: string[];
  preferredResponsibilities: string[];
  excludedResponsibilities: string[];
  careerGoals: string[];
}

function toForm(p: Profile): FormState {
  return {
    currentRole: p.currentRole ?? "",
    location: p.location ?? "",
    experience: p.experience ?? "",
    workMode: p.workMode ?? "any",
    preferredRoles: p.preferredRoles ?? [],
    preferredSkills: p.preferredSkills ?? [],
    excludedSkills: p.excludedSkills ?? [],
    preferredResponsibilities: p.preferredResponsibilities ?? [],
    excludedResponsibilities: p.excludedResponsibilities ?? [],
    careerGoals: p.careerGoals ?? [],
  };
}

function TagInput({
  id,
  value,
  onChange,
  placeholder,
  tone,
}: {
  id: string;
  value: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  tone: "default" | "exclude";
}) {
  const [draft, setDraft] = React.useState("");

  function commit(raw: string) {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const existing = new Set(value.map((v) => v.toLowerCase()));
    const next = [...value];
    for (const p of parts) {
      if (!existing.has(p.toLowerCase())) {
        existing.add(p.toLowerCase());
        next.push(p);
      }
    }
    onChange(next);
    setDraft("");
  }

  return (
    <div
      className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface p-1.5 transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20"
    >
      {value.map((tag) => (
        <span
          key={tag}
          className={cn(
            "inline-flex animate-pop items-center gap-1 rounded-lg py-1 pl-2.5 pr-1 text-sm",
            tone === "exclude" ? "bg-amber-50 text-amber-900" : "bg-accent-soft text-accent",
          )}
        >
          {tag}
          <button
            type="button"
            aria-label={`Remove ${tag}`}
            onClick={() => onChange(value.filter((v) => v !== tag))}
            className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-foreground/10"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        onChange={(e) => {
          const v = e.target.value;
          if (v.includes(",")) commit(v);
          else setDraft(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(draft);
          } else if (e.key === "Backspace" && !draft && value.length > 0) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => commit(draft)}
        placeholder={value.length === 0 ? placeholder : "Add another…"}
        className="min-w-[8rem] flex-1 bg-transparent px-2 py-1 text-sm outline-none placeholder:text-muted/70"
      />
    </div>
  );
}

export function PreferencesForm() {
  const [form, setForm] = React.useState<FormState | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoadError(null);
    try {
      const profile = await api.getProfile();
      setForm(toForm(profile));
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
    setSaved(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const profile = await api.updateProfile({
        currentRole: form.currentRole.trim() || null,
        location: form.location.trim() || null,
        experience: form.experience.trim() || null,
        workMode: form.workMode,
        preferredRoles: form.preferredRoles,
        preferredSkills: form.preferredSkills,
        excludedSkills: form.excludedSkills,
        preferredResponsibilities: form.preferredResponsibilities,
        excludedResponsibilities: form.excludedResponsibilities,
        careerGoals: form.careerGoals,
      });
      if (profile) setForm(toForm(profile));
      setSaved(true);
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loadError) {
    return (
      <ErrorState
        title="Couldn't load your profile"
        message={loadError}
        onRetry={() => void load()}
      />
    );
  }
  if (!form) return <LoadingState label="Loading your profile…" />;

  const workModes = WORK_MODES.includes(form.workMode as (typeof WORK_MODES)[number])
    ? [...WORK_MODES]
    : [...WORK_MODES, form.workMode];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardContent className="space-y-5 p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold">About you</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="currentRole" className="text-sm font-medium">
                Current role
              </label>
              <Input
                id="currentRole"
                value={form.currentRole}
                onChange={(e) => update("currentRole", e.target.value)}
                placeholder="e.g. QA Engineer"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="experience" className="text-sm font-medium">
                Experience
              </label>
              <Input
                id="experience"
                value={form.experience}
                onChange={(e) => update("experience", e.target.value)}
                placeholder="e.g. 3 years, mid-level"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="location" className="text-sm font-medium">
                Location
              </label>
              <Input
                id="location"
                value={form.location}
                onChange={(e) => update("location", e.target.value)}
                placeholder="e.g. Berlin, Germany"
              />
            </div>
            <div className="space-y-1.5">
              <span id="workMode-label" className="text-sm font-medium">
                Work mode
              </span>
              <div
                role="radiogroup"
                aria-labelledby="workMode-label"
                className="grid grid-flow-col auto-cols-fr rounded-xl bg-foreground/5 p-1"
              >
                {workModes.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={form.workMode === m}
                    onClick={() => update("workMode", m)}
                    className={cn(
                      "h-8 cursor-pointer rounded-lg text-sm font-medium transition-all",
                      form.workMode === m
                        ? "bg-surface text-accent shadow-sm"
                        : "text-muted hover:text-foreground",
                    )}
                  >
                    {titleCase(m)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-5 p-5 sm:p-6">
          <div>
            <h2 className="font-display text-lg font-semibold">What you&apos;re looking for</h2>
            <p className="text-sm text-muted">
              Press Enter or type a comma to add each item.
            </p>
          </div>
          {LIST_FIELDS.map(({ key, label, hint, placeholder }) => (
            <div key={key} className="space-y-1.5">
              <label htmlFor={key} className="flex items-baseline justify-between gap-2 text-sm font-medium">
                {label}
                <span className="text-xs font-normal text-muted">{hint}</span>
              </label>
              <TagInput
                id={key}
                value={form[key]}
                onChange={(next) => update(key, next)}
                placeholder={placeholder}
                tone={key.startsWith("excluded") ? "exclude" : "default"}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {saveError && (
        <p
          role="alert"
          className="animate-fade-in rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800"
        >
          {saveError}
        </p>
      )}

      <div className="sticky bottom-4 flex items-center justify-end gap-3 rounded-2xl border border-border bg-surface/90 p-3 shadow-lg backdrop-blur-md">
        {saved && (
          <span
            role="status"
            className="flex animate-pop items-center gap-1.5 text-sm font-medium text-emerald-700"
          >
            <Check className="h-4 w-4" aria-hidden /> Saved
          </span>
        )}
        <Button type="submit" disabled={saving}>
          {saving && <Spinner />}
          Save preferences
        </Button>
      </div>
    </form>
  );
}
