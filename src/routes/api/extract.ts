import { createFileRoute } from "@tanstack/react-router";
import { generateText } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

const Card = z.object({ q: z.string(), a: z.string() });
const Concept = z.object({
  title: z.string(),
  cat: z.string().default("Allgemein"),
  diff: z.number().int().min(1).max(5).default(3),
  sum: z.string(),
  cards: z.array(Card).min(1),
});
const ConceptsSchema = z.object({ concepts: z.array(Concept).min(1) });

const SYS = (title: string) => `Du bist ein didaktischer Klausur-Tutor für das Fach "${title}".
Erzeuge prüfungsrelevante Konzepte und gib AUSSCHLIESSLICH gültiges JSON zurück (kein Markdown-Codeblock, kein Fließtext drumherum).

JSON-Format:
{
  "concepts": [
    {
      "title": "string (prägnant)",
      "cat": "string (1-2 Wörter Kategorie)",
      "diff": 1-5,
      "sum": "Markdown-Zusammenfassung 120-220 Wörter mit ## Überschriften, Listen, **fett**",
      "cards": [ { "q": "kurze Frage", "a": "präzise Antwort" } ]
    }
  ]
}

Regeln:
- Kurze Stichwort-Liste (eines pro Zeile/Komma): GENAU EIN Konzept pro Stichwort.
- Langer Lerntext: 4-6 Konzepte extrahieren.
- Jedes Konzept hat 2-4 Karteikarten.
- Alles auf Deutsch.`;

function tryParseJson(raw: string): unknown {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error("Antwort war kein gültiges JSON");
  }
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

          const lines = text.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
          const isShortList = text.length < 200 && lines.length >= 1;
          const userPrompt = isShortList
            ? `Themenliste für "${title}":\n${lines.map((l) => `- ${l}`).join("\n")}\n\nErstelle GENAU EIN Konzept pro Thema.`
            : text.slice(0, 15000);

          const gateway = createLovableAiGatewayProvider(key);

          let parsed: z.infer<typeof ConceptsSchema> | null = null;
          let lastErr: unknown = null;
          for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
            try {
              const { text: raw } = await generateText({
                model: gateway("google/gemini-3-flash-preview"),
                system: SYS(title),
                prompt: userPrompt,
              });
              const json = tryParseJson(raw);
              parsed = ConceptsSchema.parse(json);
            } catch (e) {
              lastErr = e;
            }
          }

          if (!parsed) {
            console.error("extract failed", lastErr);
            return Response.json(
              { error: "Konnte keine Konzepte erzeugen. Bitte mehr Kontext eingeben." },
              { status: 500 },
            );
          }
          return Response.json(parsed);
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : "Unbekannter Fehler";
          return Response.json({ error: msg }, { status: 500 });
        }
      },
    },
  },
});
