import { useEffect, useState } from 'react';
import { X, ChevronRight, ChevronLeft, Sparkles, BookOpen, Layers, Zap, Timer, CalendarDays, Rocket } from 'lucide-react';

const STORAGE_KEY = 'flowly_onboarded_v1';

const STEPS = [
  {
    icon: Sparkles,
    title: 'Willkommen bei Flowly',
    body: 'Dein persönlicher Lernraum. In wenigen Schritten zeigen wir dir, wie du Flowly optimal nutzt.',
    accent: 'from-indigo-500 to-fuchsia-500',
  },
  {
    icon: BookOpen,
    title: 'Neues Fach erstellen',
    body: 'Klicke oben rechts auf „+ Fach", gib einen Titel ein und füge optional Notizen hinzu. Flowly erstellt automatisch Konzepte und Karteikarten für dich.',
    accent: 'from-emerald-500 to-teal-500',
    hint: 'Tipp: Je mehr Notizen du hinzufügst, desto besser wird das Ergebnis.',
  },
  {
    icon: Layers,
    title: 'Karteikarten üben',
    body: 'Öffne ein Konzept in deinem Fach und wechsle zum Tab „Karteikarten". Dort kannst du systematisch lernen und deinen Fortschritt tracken.',
    accent: 'from-sky-500 to-violet-500',
  },
  {
    icon: Zap,
    title: 'Panik-Modus',
    body: 'Prüfung morgen? Der Panik-Modus im Konzept-View gibt dir 30 Sekunden pro Karte – schnelles Wiederholen unter Zeitdruck.',
    accent: 'from-rose-500 to-orange-500',
  },
  {
    icon: Timer,
    title: 'Pomodoro-Timer',
    body: 'Fokussiert lernen in 25-Minuten-Blöcken. Den Pomodoro findest du im Konzept-Detail neben dem Panik-Modus.',
    accent: 'from-amber-500 to-rose-500',
  },
  {
    icon: CalendarDays,
    title: 'Lernplan',
    body: 'Über die Navigation kommst du zum Lernplan – dort siehst du auf einen Blick, welche Konzepte als Nächstes dran sind.',
    accent: 'from-fuchsia-500 to-pink-500',
  },
  {
    icon: Rocket,
    title: 'Bereit loszulegen?',
    body: 'Lege jetzt dein erstes Fach an und starte deine erste Lernsession.',
    accent: 'from-indigo-500 to-fuchsia-500',
    cta: 'Erstes Fach erstellen',
  },
];

export default function OnboardingTour({ onCreateSubject }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        const t = setTimeout(() => setOpen(true), 600);
        return () => clearTimeout(t);
      }
    } catch {}
  }, []);

  const finish = () => {
    try { localStorage.setItem(STORAGE_KEY, '1'); } catch {}
    setOpen(false);
  };

  if (!open) return null;
  const s = STEPS[step];
  const Icon = s.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
        <button
          onClick={finish}
          className="absolute top-3 right-3 z-10 p-1.5 rounded-full text-slate-500 hover:bg-slate-100"
          aria-label="Onboarding schließen"
        >
          <X size={18} />
        </button>

        <div className={`bg-gradient-to-br ${s.accent} px-6 pt-8 pb-14 text-white`}>
          <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur grid place-items-center mb-3">
            <Icon size={26} />
          </div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
            Schritt {step + 1} von {STEPS.length}
          </div>
          <h2 className="mt-1 text-2xl font-bold leading-tight">{s.title}</h2>
        </div>

        <div className="px-6 -mt-8">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <p className="text-sm text-slate-700 leading-relaxed">{s.body}</p>
            {s.hint && (
              <p className="mt-3 text-xs text-slate-500 border-l-2 border-indigo-300 pl-3">{s.hint}</p>
            )}
          </div>
        </div>

        <div className="px-6 pt-4 pb-5 flex items-center gap-2">
          <div className="flex gap-1.5 flex-1">
            {STEPS.map((_, i) => (
              <button
                key={i}
                onClick={() => setStep(i)}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? 'bg-slate-900 w-6' : 'bg-slate-200 w-3 hover:bg-slate-300'
                }`}
                aria-label={`Zu Schritt ${i + 1}`}
              />
            ))}
          </div>
        </div>

        <div className="px-6 pb-6 flex items-center justify-between gap-2">
          <button
            onClick={() => (step === 0 ? finish() : setStep(step - 1))}
            className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg hover:bg-slate-100"
          >
            {step === 0 ? 'Überspringen' : (<><ChevronLeft size={16} /> Zurück</>)}
          </button>
          {isLast ? (
            <button
              onClick={() => { finish(); onCreateSubject?.(); }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800"
            >
              <Rocket size={14} /> {s.cta}
            </button>
          ) : (
            <button
              onClick={() => setStep(step + 1)}
              className="inline-flex items-center gap-1 text-sm font-semibold px-4 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800"
            >
              Weiter <ChevronRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
