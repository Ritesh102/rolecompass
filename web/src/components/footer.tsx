export function Footer() {
  return (
    <footer className="mt-auto border-t border-border/70">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:px-6">
        <p>
          <span className="font-display font-medium text-foreground">
            RoleCompass
          </span>{" "}
          · AI-assisted career guidance
        </p>
        <p>
          Job data from{" "}
          <a
            href="https://www.arbeitnow.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-border underline-offset-2 transition-colors hover:text-accent"
          >
            Arbeitnow
          </a>{" "}
          and{" "}
          <a
            href="https://remotive.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-border underline-offset-2 transition-colors hover:text-accent"
          >
            Remotive
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
