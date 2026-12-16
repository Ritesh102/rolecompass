import { PreferencesForm } from "@/components/preferences-form";

export default function PreferencesPage() {
  return (
    <div className="animate-fade-up">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          Preferences
        </h1>
        <p className="mt-1 text-sm text-muted">
          Fine-tune your profile. These drive how jobs are ranked for you.
        </p>
      </div>
      <PreferencesForm />
    </div>
  );
}
