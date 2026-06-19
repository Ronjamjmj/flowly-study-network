import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/trust")({
  head: () => ({
    meta: [
      { title: "Trust & Privacy — Flowly" },
      {
        name: "description",
        content:
          "How Flowly handles your learning data, authentication, and privacy. Maintained by the Flowly team.",
      },
      { property: "og:title", content: "Trust & Privacy — Flowly" },
      {
        property: "og:description",
        content:
          "How Flowly handles your learning data, authentication, and privacy.",
      },
    ],
  }),
  component: TrustPage,
});

function TrustPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-foreground">
      <p className="text-sm text-muted-foreground">
        This page is maintained by the Flowly team to answer common questions
        about how the app handles your data. It is editable project content —
        not an independent certification or audit.
      </p>

      <h1 className="mt-6 text-3xl font-semibold tracking-tight">
        Trust &amp; Privacy
      </h1>

      <section className="mt-10 space-y-3">
        <h2 className="text-xl font-semibold">Accounts &amp; identity</h2>
        <p className="text-sm text-muted-foreground">
          Flowly currently uses an anonymous local identifier stored in your
          browser. No email, password, or social login is required. The
          identifier is sent with database requests so that rules in our backend
          only let you modify rows tied to your own browser.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Data we store</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Subjects, concepts, and flashcards you create.</li>
          <li>Learning progress, gamification stats, and a display name.</li>
          <li>
            Online status and current subject while the app is open, so other
            learners can see you in the Live Study Room.
          </li>
          <li>Connection requests you send or receive with other learners.</li>
        </ul>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Platform &amp; hosting</h2>
        <p className="text-sm text-muted-foreground">
          Flowly runs on Lovable Cloud. The database enforces row-level
          security: writes require the anonymous identifier of the row's owner,
          and reads are limited to data needed for the collaborative features.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">AI features</h2>
        <p className="text-sm text-muted-foreground">
          When you ask Flowly to extract concepts from notes or chat with the
          assistant, the text you submit is sent to a third-party AI provider
          through our server. Do not paste content you are not allowed to
          share.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Deleting your data</h2>
        <p className="text-sm text-muted-foreground">
          Because Flowly is anonymous, your data is linked only to the
          identifier in this browser. Clearing site data in your browser
          removes the link from your device. To have rows removed from the
          backend, contact the maintainers.
        </p>
      </section>

      <p className="mt-12 text-sm">
        <Link to="/" className="text-primary underline-offset-4 hover:underline">
          ← Back to Flowly
        </Link>
      </p>
    </main>
  );
}
