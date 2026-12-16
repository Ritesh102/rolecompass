import { ChatPanel } from "@/components/chat-panel";

export default function HomePage() {
  return (
    <div className="animate-fade-up">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          Career Assistant
        </h1>
        <p className="mt-1 text-sm text-muted">
          Tell me about your skills, goals and what you want to avoid. I&apos;ll
          build your profile as we talk.
        </p>
      </div>
      <ChatPanel />
    </div>
  );
}
