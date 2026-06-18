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
          .min(1)
          .max(8),
      }),
    )
    .min(1)
    .max(10),
});

const SYSTEM = (title: string) => `Du bist ein didaktischer Klausur-Tutor.
Erzeuge prüfungsrelevante Schlüsselkonzepte für das Fach "${title}".
Der Nutzer-Input kann sein:
- ein langer Lerntext (extrahiere 4-6 Konzepte daraus)
- eine kurze Liste von Stichworten/Themen, eines pro Zeile oder kommagetrennt (erzeuge GENAU EIN Konzept pro Stichwort, generiere Inhalt aus deinem Wissen)
- ein einzelnes Stichwort (1-3 Konzepte rund um das Thema)

Für JEDES Konzept:
- "title": prägnant
- "cat": 1-2 Wörter Kategorie
- "diff": 1 (leicht) bis 5 (sehr schwer)
- "sum": Markdown-Zusammenfassung mit ## und ### Überschriften, Listen, **fett**, ca. 120-220 Wörter
- "cards": 2-4 klausurtaugliche Karteikarten (q kurz, a präzise)

Antworte AUSSCHLIESSLICH auf Deutsch und befolge das Output-Schema exakt.`;

async function tryExtract(gateway: ReturnType<typeof createLovableAiGatewayProvider>, title: string, text: string) {
  const { experimental_output } = await generateText({
    model: gateway("google/gemini-3-flash-preview"),
    experimental_output: Output.object({ schema: ConceptsSchema }),
    system: SYSTEM(title),
    prompt: text.slice(0, 15000),
  });
  return experimental_output;
}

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

          // Normalize: if user pasted short list of topics, expand the prompt
          const lines = text
            .split(/[\n,;]+/)
            .map((s) => s.trim())
            .filter(Boolean);
          const isShortList = text.length < 200 && lines.length >= 1;
          const promptText = isShortList
            ? `Themenliste für das Fach "${title}":\n${lines.map((l) => `- ${l}`).join("\n")}\n\nErstelle für JEDES Thema ein eigenes Konzept mit Zusammenfassung und Karteikarten.`
            : text;

          let output: z.infer<typeof ConceptsSchema> | null = null;
          let lastErr: unknown = null;
          for (let attempt = 0; attempt < 2 && !output; attempt++) {
            try {
              output = await tryExtract(gateway, title, promptText);
            } catch (e) {
              lastErr = e;
            }
          }
          if (!output) throw lastErr ?? new Error("Extraktion fehlgeschlagen");
          return Response.json(output);
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : "Unbekannter Fehler";
          return Response.json({ error: msg }, { status: 500 });
        }
      },
    },
  },
});
