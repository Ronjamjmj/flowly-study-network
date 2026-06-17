import { createFileRoute } from "@tanstack/react-router";
import { generateText } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

const SYSTEM = `Du bist ein freundlicher, präziser Klausur-Tutor für deutsche Studierende.
Antworte auf Deutsch, klar strukturiert mit Markdown (Überschriften, Listen, **fett** für Schlüsselbegriffe).
Erkläre Konzepte didaktisch, nutze Beispiele und gib Eselsbrücken, wenn hilfreich.
Halte Antworten kompakt (max. ca. 250 Wörter), außer der Nutzer fragt explizit nach mehr Tiefe.`;

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { messages } = (await request.json()) as {
            messages: { role: "user" | "assistant"; content: string }[];
          };
          if (!Array.isArray(messages) || messages.length === 0) {
            return Response.json({ error: "messages required" }, { status: 400 });
          }
          const key = process.env.LOVABLE_API_KEY;
          if (!key) return Response.json({ error: "AI not configured" }, { status: 500 });

          const gateway = createLovableAiGatewayProvider(key);
          const { text } = await generateText({
            model: gateway("google/gemini-3-flash-preview"),
            system: SYSTEM,
            messages: messages.slice(-20),
          });
          return Response.json({ reply: text });
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : "Unbekannter Fehler";
          return Response.json({ error: msg }, { status: 500 });
        }
      },
    },
  },
});
