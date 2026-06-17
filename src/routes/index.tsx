import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

const FlowlyApp = lazy(() => import("@/legacy/App.jsx"));

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "flowly — Lernen im Flow" },
      { name: "description", content: "Anonyme Lern-App mit KI-Tutor, Karteikarten, Mindmaps und gemeinsamen Lernräumen." },
      { property: "og:title", content: "flowly" },
      { property: "og:description", content: "Lerne smarter mit KI, Karteikarten und Lernräumen — ohne Login." },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <ClientOnly fallback={<div style={{ minHeight: "100vh", background: "#0d0d0d" }} />}>
      <Suspense fallback={<div style={{ minHeight: "100vh", background: "#0d0d0d" }} />}>
        <FlowlyApp />
      </Suspense>
    </ClientOnly>
  );
}
