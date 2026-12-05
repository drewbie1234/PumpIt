import { createFileRoute, Link } from "@tanstack/react-router";
import { PrivacyPolicy } from "@/components/pump/privacy-policy";

export const Route = createFileRoute("/privacy")({ component: PrivacyPage });

function PrivacyPage() {
  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))] text-fg">
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-primary">UK fuel</p>
      <h1 className="font-display text-3xl">Privacy policy</h1>
      <p className="mt-1 text-sm text-muted">Pump It</p>
      <div className="mt-6">
        <PrivacyPolicy />
      </div>
      <Link to="/" className="mt-8 inline-flex h-11 items-center text-sm font-semibold text-primary">
        Back to Pump It
      </Link>
    </div>
  );
}
