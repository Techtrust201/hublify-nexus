import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageGuides } from "@/components/prise-en-main/PageGuides";

export const Route = createFileRoute("/prise-en-main")({
  head: () => ({ meta: [{ title: "Prise en main — Hublify" }] }),
  component: () => (
    <AppShell>
      <PageGuides />
    </AppShell>
  ),
});
