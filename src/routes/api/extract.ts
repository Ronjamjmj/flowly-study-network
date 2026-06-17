import { createFileRoute } from "@tanstack/react-router";
import { generateText, Output } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

const ConceptsSchema = z.object({
  concepts: z
    .array(
      z.object({
        title: z.string(),
        cat: z.string(),
        diff: z.number().int().min(1).max(5),
        sum: z.string(),
        cards: z
          .array(z.object({ q: z.string(), a: z.string() }))
          .min(2)
          .max(8),
      }),
    )
    .min(3)
    .max(7),
});

export const Route = createFileRoute("/api/extract")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { title, text } = (await request.json()) as { title?: string; text?: string };
          if (!title || !text) {
            return Response.json({ error: "title und text benötigt" }, { status: 400 });
          }
          const key = process.env.LOVABLE_API_KEY;
          if (!key) return Response.json({ error: "AI not configured" }, { status: 500 });

          const gateway = createLovableAiGatewayProvider(key);
          const { experimental_output } = await generateText({
            model: gateway("google/gemini-3-flash-preview"),
            experimental_output: Output.object({ schema: ConceptsSchema }),
            system: `Du bist ein didaktischer Tutor. Extrahiere aus dem gegebenen Lerntext 4-6 prüfungsrelevante Schlüsselkonzepte für das Fach "${title}". 
- "sum" ist Markdown mit ## und ### Überschriften, Listen, **fett**, ca. 150-250 Wörter.
- "cat" ist eine knappe Kategorie (1-2 Wörter).
- "diff" ist Schwierigkeit 1 (leicht) bis 5 (sehr schwer).
- Jedes Konzept hat 3-5 klausurtaugliche Karteikarten (q kurz, a präzise).
Antworte auf Deutsch.`,
            prompt: text.slice(0, 15000),
          });
          return Response.json(experimental_output);
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : "Unbekannter Fehler";
          return Response.json({ error: msg }, { status: 500 });
        }
      },
    },
  },
});
