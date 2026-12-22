'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Star,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import {
  CustomFormDef,
  CustomSurveyDef,
} from '@/types/pocketdesk';

interface ThemeTokens {
  surface: string;
  surfaceMuted: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accentText: string;
  badge: string;
  primaryBtn: string;
  secondaryBtn: string;
  isLight: boolean;
}

export function CustomFormEmbed({
  tenantId,
  formId,
  fallbackTitle,
  theme,
  previewMode,
}: {
  tenantId: string;
  formId?: string;
  fallbackTitle?: string;
  theme: ThemeTokens;
  previewMode?: boolean;
}) {
  const { db, pushToast } = usePocketDesk();
  const form: CustomFormDef | undefined = useMemo(() => {
    const tenantForms = db.customForms.filter((f) => f.tenantId === tenantId);
    if (formId) return tenantForms.find((f) => f.id === formId) ?? tenantForms[0];
    return tenantForms[0];
  }, [db.customForms, formId, tenantId]);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  if (!form) {
    return (
      <div
        className={`rounded-2xl border border-dashed ${theme.border} ${theme.surface} p-5 text-center space-y-1`}
      >
        <ClipboardList className={`w-5 h-5 mx-auto ${theme.accentText}`} />
        <p className={`text-xs font-semibold ${theme.textPrimary}`}>
          {fallbackTitle || 'Custom Form Block'}
        </p>
        <p className={`text-[11px] ${theme.textSecondary}`}>
          Create a form in the Custom Forms tab and select it in the Inspector to render live fields here.
        </p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-6 text-center space-y-2.5">
        <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
        <p className={`font-display text-base font-bold ${theme.textPrimary}`}>
          {form.name} Submitted
        </p>
        <p className={`text-xs max-w-md mx-auto ${theme.textSecondary}`}>
          {form.successMessage}
        </p>
        <button
          type="button"
          onClick={() => {
            setAnswers({});
            setSubmitted(false);
          }}
          className={`px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${theme.secondaryBtn}`}
        >
          Submit Another Response
        </button>
      </div>
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;

    let respondentName = '';
    let respondentContact = '';
    const mapped: Record<string, string> = {};

    form.fields.forEach((f) => {
      const val = answers[f.id] || '';
      mapped[f.label] = val;
      const lower = f.label.toLowerCase();
      if (!respondentName && (lower.includes('name') || f.type === 'text')) {
        respondentName = val;
      }
      if (
        !respondentContact &&
        (f.type === 'phone' || f.type === 'email' || lower.includes('phone') || lower.includes('email'))
      ) {
        respondentContact = val;
      }
    });

    dataService.submitCustomFormOrSurvey(tenantId, {
      kind: 'form',
      itemId: form.id,
      itemName: form.name,
      respondentName: respondentName || 'Website Lead',
      respondentContact,
      answers: mapped,
      routeToInbox: form.routeToInbox,
    });

    setSubmitted(true);
    pushToast({
      title: `Form Submitted: ${form.name}`,
      description: previewMode
        ? 'Logged in Responses & routed to Inbox.'
        : 'Thank you — our team received your submission.',
    });
  }

  const inputClass = `w-full rounded-xl px-3.5 py-2 text-xs border ${theme.border} ${
    theme.isLight ? 'bg-white text-slate-900' : 'bg-[#07080D] text-slate-100'
  }`;

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl border ${theme.border} ${theme.surface} p-5 space-y-4`}
    >
      <div>
        <h3 className={`font-display text-base font-bold ${theme.textPrimary}`}>
          {form.name}
        </h3>
        {form.description && (
          <p className={`text-xs mt-0.5 ${theme.textSecondary}`}>
            {form.description}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {form.fields.map((field) => {
          const val = answers[field.id] || '';
          const spanFull =
            field.type === 'textarea' || field.type === 'checkbox';
          return (
            <div
              key={field.id}
              className={spanFull ? 'sm:col-span-2 space-y-1' : 'space-y-1'}
            >
              {field.type !== 'checkbox' && (
                <label className={`block text-xs font-medium ${theme.textSecondary}`}>
                  {field.label}
                  {field.required && <span className="text-red-400 ml-1">*</span>}
                </label>
              )}

              {field.type === 'textarea' ? (
                <textarea
                  rows={3}
                  required={field.required}
                  value={val}
                  placeholder={field.placeholder}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))
                  }
                  className={`${inputClass} resize-none`}
                />
              ) : field.type === 'select' ? (
                <select
                  required={field.required}
                  value={val}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))
                  }
                  className={inputClass}
                >
                  <option value="">Select an option...</option>
                  {(field.options || []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : field.type === 'checkbox' ? (
                <label
                  className={`flex items-center gap-2 text-xs cursor-pointer ${theme.textPrimary}`}
                >
                  <input
                    type="checkbox"
                    required={field.required}
                    checked={val === 'Yes'}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [field.id]: e.target.checked ? 'Yes' : 'No',
                      }))
                    }
                    className="w-4 h-4 accent-violet-500"
                  />
                  <span>
                    {field.label}
                    {field.required && <span className="text-red-400 ml-1">*</span>}
                  </span>
                </label>
              ) : (
                <input
                  type={
                    field.type === 'phone'
                      ? 'tel'
                      : field.type === 'number'
                      ? 'number'
                      : field.type === 'date'
                      ? 'date'
                      : field.type === 'email'
                      ? 'email'
                      : 'text'
                  }
                  required={field.required}
                  value={val}
                  placeholder={field.placeholder}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))
                  }
                  className={inputClass}
                />
              )}
            </div>
          );
        })}
      </div>

      <button
        type="submit"
        className={`px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${theme.primaryBtn}`}
      >
        {form.submitLabel}
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </form>
  );
}

export function CustomSurveyEmbed({
  tenantId,
  surveyId,
  fallbackTitle,
  theme,
  previewMode,
}: {
  tenantId: string;
  surveyId?: string;
  fallbackTitle?: string;
  theme: ThemeTokens;
  previewMode?: boolean;
}) {
  const { db, pushToast } = usePocketDesk();
  const survey: CustomSurveyDef | undefined = useMemo(() => {
    const list = db.customSurveys.filter((s) => s.tenantId === tenantId);
    if (surveyId) return list.find((s) => s.id === surveyId) ?? list[0];
    return list[0];
  }, [db.customSurveys, surveyId, tenantId]);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [stepIdx, setStepIdx] = useState(0);
  const [respondentName, setRespondentName] = useState('');
  const [respondentContact, setRespondentContact] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!survey) {
    return (
      <div
        className={`rounded-2xl border border-dashed ${theme.border} ${theme.surface} p-5 text-center space-y-1`}
      >
        <Star className={`w-5 h-5 mx-auto ${theme.accentText}`} />
        <p className={`text-xs font-semibold ${theme.textPrimary}`}>
          {fallbackTitle || 'Custom Survey Block'}
        </p>
        <p className={`text-[11px] ${theme.textSecondary}`}>
          Create a survey in the Custom Surveys tab and link it in the Inspector to collect responses here.
        </p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-6 text-center space-y-2.5">
        <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
        <p className={`font-display text-base font-bold ${theme.textPrimary}`}>
          Response Recorded!
        </p>
        <p className={`text-xs max-w-md mx-auto ${theme.textSecondary}`}>
          {survey.thankYouMessage}
        </p>
        <button
          type="button"
          onClick={() => {
            setAnswers({});
            setStepIdx(0);
            setSubmitted(false);
          }}
          className={`px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${theme.secondaryBtn}`}
        >
          Take Survey Again
        </button>
      </div>
    );
  }

  const questions = survey.questions;
  const isStepMode = survey.displayMode === 'step_by_step' && questions.length > 0;
  const activeQuestions = isStepMode
    ? questions[stepIdx]
      ? [questions[stepIdx]]
      : []
    : questions;

  function submitSurveyNow() {
    if (!survey) return;
    const mapped: Record<string, string> = {};
    const scoreParts: string[] = [];
    survey.questions.forEach((q) => {
      const val = answers[q.id] || '';
      mapped[q.prompt] = val;
      if (q.type === 'rating_5' && val) scoreParts.push(`${val}/5 Stars`);
      if (q.type === 'nps_10' && val) scoreParts.push(`NPS ${val}/10`);
    });

    dataService.submitCustomFormOrSurvey(tenantId, {
      kind: 'survey',
      itemId: survey.id,
      itemName: survey.name,
      respondentName: respondentName || 'Survey Respondent',
      respondentContact,
      answers: mapped,
      scoreSummary: scoreParts.join(' · ') || undefined,
      routeToInbox: Boolean(respondentName || respondentContact),
    });

    setSubmitted(true);
    pushToast({
      title: `Survey Submitted: ${survey.name}`,
      description: previewMode ? 'Saved to Responses tab.' : undefined,
    });
  }

  const inputClass = `w-full rounded-xl px-3.5 py-2 text-xs border ${theme.border} ${
    theme.isLight ? 'bg-white text-slate-900' : 'bg-[#07080D] text-slate-100'
  }`;

  return (
    <div
      className={`rounded-2xl border ${theme.border} ${theme.surface} p-5 space-y-4`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className={`font-display text-base font-bold ${theme.textPrimary}`}>
            {survey.name}
          </h3>
          {survey.description && (
            <p className={`text-xs mt-0.5 ${theme.textSecondary}`}>
              {survey.description}
            </p>
          )}
        </div>
        {isStepMode && (
          <span className="font-mono-num text-[11px] px-2.5 py-1 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300">
            Question {stepIdx + 1} of {questions.length}
          </span>
        )}
      </div>

      {isStepMode && (
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-violet-500 transition-all"
            style={{
              width: `${Math.round(((stepIdx + 1) / questions.length) * 100)}%`,
            }}
          />
        </div>
      )}

      <div className="space-y-4">
        {activeQuestions.map((q) => {
          const val = answers[q.id] || '';
          return (
            <div key={q.id} className="space-y-2">
              <p className={`text-xs font-semibold ${theme.textPrimary}`}>
                {q.prompt}
                {q.required && <span className="text-red-400 ml-1">*</span>}
              </p>

              {q.type === 'rating_5' && (
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => {
                    const selected = Number(val) >= n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: String(n) }))
                        }
                        className={`p-2 rounded-xl border transition cursor-pointer ${
                          selected
                            ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                            : `${theme.border} ${theme.surfaceMuted} text-slate-400`
                        }`}
                      >
                        <Star
                          className={`w-4 h-4 ${
                            selected ? 'fill-amber-400' : ''
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {q.type === 'nps_10' && (
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: 11 }).map((_, n) => {
                    const active = val === String(n);
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: String(n) }))
                        }
                        className={`w-8 h-8 rounded-lg border font-mono-num text-xs cursor-pointer ${
                          active
                            ? 'bg-violet-600 border-violet-400 text-white font-bold'
                            : `${theme.border} ${theme.surfaceMuted} ${theme.textPrimary}`
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.type === 'yes_no' && (
                <div className="flex gap-2">
                  {['Yes', 'No'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                      }
                      className={`px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                        val === opt
                          ? `${theme.badge}`
                          : `${theme.border} ${theme.surfaceMuted} ${theme.textPrimary}`
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {q.type === 'multiple_choice' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(q.options || ['Option A', 'Option B']).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                      }
                      className={`text-left px-3.5 py-2 rounded-xl border text-xs cursor-pointer ${
                        val === opt
                          ? `${theme.badge} font-semibold`
                          : `${theme.border} ${theme.surfaceMuted} ${theme.textPrimary}`
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {q.type === 'short_text' && (
                <input
                  type="text"
                  value={val}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Your answer..."
                  className={inputClass}
                />
              )}

              {q.type === 'long_text' && (
                <textarea
                  rows={3}
                  value={val}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Share details..."
                  className={`${inputClass} resize-none`}
                />
              )}
            </div>
          );
        })}

        {(!isStepMode || stepIdx === questions.length - 1) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
            <input
              type="text"
              value={respondentName}
              onChange={(e) => setRespondentName(e.target.value)}
              placeholder="Your Name (optional)"
              className={inputClass}
            />
            <input
              type="text"
              value={respondentContact}
              onChange={(e) => setRespondentContact(e.target.value)}
              placeholder="Phone or Email (optional)"
              className={inputClass}
            />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        {isStepMode && stepIdx > 0 ? (
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${theme.secondaryBtn}`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        ) : (
          <span />
        )}

        {isStepMode && stepIdx < questions.length - 1 ? (
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.min(questions.length - 1, i + 1))}
            className={`px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${theme.primaryBtn}`}
          >
            Next
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={submitSurveyNow}
            className={`px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${theme.primaryBtn}`}
          >
            {survey.submitLabel}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
