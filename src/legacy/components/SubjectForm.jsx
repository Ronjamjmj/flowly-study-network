import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import { BookPlus, Loader2, X, Sparkles } from 'lucide-react';

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Mindestens 2 Zeichen')
    .max(80, 'Maximal 80 Zeichen'),
  field_of_study: z.string().trim().max(60).optional().or(z.literal('')),
  semester: z.coerce.number().int().min(1, 'Min. 1').max(20, 'Max. 20').optional(),
  difficulty: z.coerce.number().int().min(1).max(5),
  notes: z.string().max(8000).optional().or(z.literal('')),
});

export default function SubjectForm({ open, onClose, onCreate }) {
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { difficulty: 3, semester: 1 },
  });

  if (!open) return null;

  const submit = async (values) => {
    setServerError(null);
    setSubmitting(true);
    try {
      await onCreate({
        title: values.name,
        field_of_study: values.field_of_study || '',
        semester: values.semester ?? 1,
        difficulty: values.difficulty,
        notes: values.notes || '',
      });
      reset();
      onClose();
    } catch (err) {
      console.error('SubjectForm submit failed', err);
      setServerError(
        err?.message?.includes('fetch') || err?.message?.includes('Network')
          ? 'Verbindung fehlgeschlagen. Bitte erneut versuchen.'
          : err?.message || 'Etwas ist schiefgelaufen. Bitte erneut versuchen.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <header className="flex items-start justify-between p-6 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 grid place-items-center text-white">
              <BookPlus size={20} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Neues Fach anlegen</h2>
              <p className="text-sm text-slate-500">KI erstellt anschließend Konzepte & Karten.</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 transition p-1 -m-1 rounded-lg"
            aria-label="Schließen"
          >
            <X size={20} />
          </button>
        </header>

        <form onSubmit={handleSubmit(submit)} className="p-6 space-y-5">
          <Field label="Name des Faches" error={errors.name?.message}>
            <input
              autoFocus
              {...register('name')}
              placeholder="z. B. Wirtschaftsinformatik"
              className="input"
            />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Studiengang" error={errors.field_of_study?.message}>
              <input
                {...register('field_of_study')}
                placeholder="z. B. BWL"
                className="input"
              />
            </Field>
            <Field label="Semester" error={errors.semester?.message}>
              <input
                type="number"
                min={1}
                max={20}
                {...register('semester')}
                className="input"
              />
            </Field>
          </div>

          <Field label={`Schwierigkeit`} error={errors.difficulty?.message}>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                {...register('difficulty')}
                className="flex-1 accent-indigo-600"
              />
              <span className="w-8 text-center font-semibold text-slate-700 tabular-nums">
                {/* live value via uncontrolled fallback */}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">1 = leicht · 5 = sehr anspruchsvoll</p>
          </Field>

          <Field
            label={
              <span className="inline-flex items-center gap-1.5">
                <Sparkles size={14} className="text-indigo-500" />
                Optional: Skript oder Themenliste
              </span>
            }
            error={errors.notes?.message}
          >
            <textarea
              {...register('notes')}
              rows={4}
              placeholder="Füge Text ein – die KI extrahiert Schlüsselkonzepte und Karteikarten."
              className="input resize-none"
            />
          </Field>

          {serverError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm px-4 py-3">
              {serverError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-xl"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-400 transition"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Erstelle…
                </>
              ) : (
                'Fach anlegen'
              )}
            </button>
          </div>
        </form>

        <style>{`
          .input {
            width: 100%;
            border: 1px solid rgb(226 232 240);
            border-radius: 0.75rem;
            padding: 0.625rem 0.875rem;
            font-size: 0.95rem;
            color: rgb(15 23 42);
            background: white;
            transition: border-color .15s, box-shadow .15s;
            outline: none;
          }
          .input:focus {
            border-color: rgb(99 102 241);
            box-shadow: 0 0 0 3px rgb(199 210 254 / 0.6);
          }
        `}</style>
      </div>
    </div>
  );
}

function Field({ label, error, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1.5">{label}</span>
      {children}
      {error && <span className="block text-xs text-rose-600 mt-1">{error}</span>}
    </label>
  );
}
