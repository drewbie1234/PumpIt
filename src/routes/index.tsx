import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/pump/app-shell";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <AppShell />;
}
