"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUp, Bot, MessageSquare, RotateCcw } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { ChatMessage, Profile } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, ErrorState } from "@/components/states";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
  "I'm a frontend developer looking for remote roles using React and TypeScript.",
  "I want to move from QA into data engineering. I enjoy automation work.",
  "I'd like to avoid on-call and mostly-meetings roles.",
];

const PROFILE_SECTIONS: { key: keyof Profile; label: string }[] = [
  { key: "preferredRoles", label: "Roles" },
  { key: "preferredSkills", label: "Skills" },
  { key: "excludedSkills", label: "Avoid skills" },
  { key: "preferredResponsibilities", label: "Responsibilities" },
  { key: "excludedResponsibilities", label: "Avoid responsibilities" },
  { key: "careerGoals", label: "Goals" },
];

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function ProfileSnapshot({ profile }: { profile: Profile }) {
  const scalars = [profile.currentRole, profile.location, profile.workMode, profile.experience]
    .filter((v): v is string => Boolean(v));
  const sections = PROFILE_SECTIONS.filter(
    ({ key }) => Array.isArray(profile[key]) && (profile[key] as string[]).length > 0,
  );
  if (scalars.length === 0 && sections.length === 0) return null;

  return (
    <div className="animate-pop space-y-4 text-sm">
      {scalars.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {scalars.map((v) => (
            <Badge key={v} variant="accent">
              {v}
            </Badge>
          ))}
        </div>
      )}
      {sections.map(({ key, label }) => (
        <div key={key}>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">
            {label}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(profile[key] as string[]).map((v) => (
              <Badge key={v} variant={key.startsWith("excluded") ? "warning" : "default"}>
                {v}
              </Badge>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ChatPanel() {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = React.useState<string | undefined>();
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lastSent, setLastSent] = React.useState<string | null>(null);
  const endRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading, error]);

  const send = React.useCallback(
    async (text: string, opts: { retry?: boolean } = {}) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      setError(null);
      setLastSent(trimmed);
      if (!opts.retry) {
        setMessages((m) => [...m, { id: uid(), role: "user", content: trimmed }]);
        setInput("");
      }
      setLoading(true);
      try {
        const res = await api.chat(trimmed, conversationId);
        setConversationId(res.conversationId);
        if (res.profile) setProfile(res.profile);
        setMessages((m) => [
          ...m,
          { id: uid(), role: "assistant", content: res.message },
        ]);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
        inputRef.current?.focus();
      }
    },
    [conversationId, loading],
  );

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(input);
    }
  }

  function reset() {
    setMessages([]);
    setConversationId(undefined);
    setError(null);
    setLastSent(null);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
      <Card className="flex h-[calc(100dvh-17rem)] min-h-[28rem] flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          {messages.length === 0 && !loading && !error ? (
            <EmptyState
              className="border-0 bg-transparent"
              icon={<MessageSquare className="h-6 w-6" />}
              title="Start a conversation"
              description="Describe your background and what you're looking for. Try one of these:"
              action={
                <div className="mt-2 flex w-full max-w-md flex-col gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      className="cursor-pointer rounded-xl border border-border bg-surface px-4 py-2.5 text-left text-sm text-foreground/90 transition-all hover:border-accent/40 hover:bg-accent-soft/50"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              }
            />
          ) : (
            <ul className="space-y-4" aria-live="polite">
              {messages.map((m) => (
                <li
                  key={m.id}
                  className={cn(
                    "flex animate-fade-up gap-3",
                    m.role === "user" ? "justify-end" : "justify-start",
                  )}
                >
                  {m.role === "assistant" && (
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <Bot className="h-4 w-4" aria-hidden />
                    </span>
                  )}
                  <div
                    className={cn(
                      "max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                      m.role === "user"
                        ? "rounded-br-md bg-accent text-white"
                        : "rounded-bl-md bg-foreground/5 text-foreground",
                    )}
                  >
                    {m.content}
                  </div>
                </li>
              ))}

              {loading && (
                <li className="flex animate-fade-in gap-3" role="status" aria-label="Assistant is typing">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Bot className="h-4 w-4" aria-hidden />
                  </span>
                  <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-foreground/5 px-4 py-3.5">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="h-1.5 w-1.5 animate-dot rounded-full bg-muted"
                        style={{ animationDelay: `${i * 160}ms` }}
                      />
                    ))}
                  </div>
                </li>
              )}
            </ul>
          )}

          {error && (
            <ErrorState
              className="mt-4 py-6"
              title="Message failed"
              message={error}
              onRetry={lastSent ? () => void send(lastSent, { retry: true }) : undefined}
            />
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="border-t border-border bg-surface/80 p-3 sm:p-4"
        >
          <div className="flex items-end gap-2">
            <Textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={4000}
              placeholder="Message your career assistant…"
              aria-label="Message"
              className="max-h-40 min-h-11 flex-1"
              disabled={loading}
            />
            <Button
              type="submit"
              size="icon"
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-muted">
            <span>Enter to send · Shift+Enter for a new line</span>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={reset}
                className="flex cursor-pointer items-center gap-1 transition-colors hover:text-accent"
              >
                <RotateCcw className="h-3 w-3" aria-hidden /> New chat
              </button>
            )}
          </div>
        </form>
      </Card>

      <aside className="space-y-4">
        <Card className="p-5">
          <h2 className="font-display text-sm font-semibold">What I&apos;ve learned</h2>
          <div className="mt-3">
            {profile ? (
              <ProfileSnapshot profile={profile} />
            ) : (
              <p className="text-sm text-muted">
                Your profile will appear here as we chat.
              </p>
            )}
          </div>
        </Card>
        <Link
          href="/recommendations"
          className="group flex items-center justify-between rounded-2xl border border-border bg-surface px-5 py-4 text-sm font-medium transition-all hover:border-accent/40 hover:bg-accent-soft/50"
        >
          See recommendations
          <ArrowRight
            className="h-4 w-4 text-accent transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </aside>
    </div>
  );
}
