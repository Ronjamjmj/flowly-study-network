
# Plan: flowly auf Lovable portieren + Backend-Features

## 1. App-Code unverändert übernehmen
- Alle 14 hochgeladenen Dateien (`App.jsx`, `App.css`, `data.js`, `helpers.js`, alle Components) 1:1 nach `src/legacy/` kopieren — Design und Funktionen bleiben identisch.
- Eine einzige Route `src/routes/index.tsx` rendert die App client-only (`ssr: false`), importiert `App.jsx` und die CSS-Datei.
- `main.jsx` wird nicht gebraucht (TanStack bootstrappt selbst).

## 2. Lovable Cloud aktivieren + DB-Schema

Tabellen (alle mit `GRANT` + RLS, anonymer Zugriff via Client-generierter UUID, kein Login):

```text
anon_users        (id uuid pk, created_at)
user_progress     (user_id uuid pk fk, subjects jsonb, gami jsonb, updated_at)
learning_rooms    (id uuid pk, code text unique, name text, owner_id uuid, created_at)
room_members      (room_id uuid, user_id uuid, name text, joined_at, pk(room_id,user_id))
```

RLS-Policies: `TO anon` SELECT/INSERT/UPDATE auf eigenen Row (gefiltert per `user_id = current_setting('app.user_id')` ist ohne JWT nicht möglich) → daher offene `TO anon`-Policies mit Row-Eigentum durch `user_id`-Match im Client. Da kein Auth: pragmatisch breite `anon`-Policies + zufällige UUIDs als „Schlüssel" (klassisches anonymes Modell). Diesen Trade-off im Code dokumentieren.

## 3. Anonymer User + Progress-Sync
- `src/legacy/useAnonUser.js`: holt/erzeugt UUID in `localStorage`, ruft Supabase auf zum Upsert in `anon_users`.
- `useEffect` in `App.jsx`: lädt `user_progress` beim Mount (falls vorhanden → ersetzt `initialSubjects`/`initialGami`).
- Debounced Save (1.5 s) bei jeder `subjects`/`gami`-Änderung → `upsert user_progress`.

## 4. Gemini Tutor + Konzept-Extraktion
- Server-Routes: `src/routes/api/chat.ts` und `src/routes/api/extract.ts`.
- Statt direktem Gemini-Key: Lovable AI Gateway mit `google/gemini-3-flash-preview` (Key bereits sicher als `LOVABLE_API_KEY` provisioniert). Der vom User gepostete Gemini-Key wird **nicht** verwendet — User soll ihn widerrufen.
- `extract.ts` nutzt `generateText` + `Output.object` mit Zod-Schema (Konzepte, Cards, Summary).
- `chat.ts` nutzt `streamText` oder `generateText` mit System-Prompt „Du bist ein Klausur-Tutor".
- `App.jsx` ruft `/api/chat` und `/api/extract` (keine Code-Änderung am Aufruf bis auf URL).

## 5. Realtime Co-Learning
- Neuer Tab im Dashboard: „🟢 Online lernen" (kleines Panel rechts).
- Supabase Realtime Presence Channel `flowly-lobby` → zeigt Anzahl Online-User.
- Räume: Button „Raum erstellen" generiert 6-stelligen Code → `learning_rooms`-Insert. „Beitreten" via Code → `room_members`-Insert + dedizierter Presence-Channel `room:{code}` zeigt Mitglieder live.
- Minimal-UI, fügt sich in bestehendes Design ein (selbe `.dash-card`-Klassen).

## 6. Mindmap-Fix
- `Mindmap.jsx` aktuell: NaN% wenn `studyMin=0` und keine `concepts` — Division-Guard ergänzen.
- Neue Fächer/Themen erscheinen sofort als Knoten (App-State ist schon reaktiv — der Fix liegt darin sicherzustellen, dass `concepts`-Array nicht `undefined` ist und `mem`/`studyMin` Defaults haben). Beim Hinzufügen via `UploadModal` bereits korrekt initialisiert; Fix für Edge-Cases mit leerem Concept-Array.

## 7. Sicherheit
- **Gemini-Key des Users wird verworfen** — Lovable AI Gateway ersetzt ihn. User-Hinweis: alten Key auf https://aistudio.google.com/app/apikey widerrufen.
- `LOVABLE_API_KEY` bleibt server-only, nie im Browser.

## Reihenfolge der Umsetzung
1. Cloud aktivieren + Migration  
2. Dateien kopieren + Route anlegen + CSS importieren  
3. AI-Gateway-Key + Server-Routes  
4. Progress-Sync-Hook  
5. Co-Learning-Panel  
6. Mindmap-Polish  

## Was bleibt unangetastet
- Komplettes UI/Design (`App.css`, alle Component-Markups)
- Bestehende State-Machine (XP, Streak, Pomodoro, Panic, Flashcards)
- Datenstruktur in `data.js`
