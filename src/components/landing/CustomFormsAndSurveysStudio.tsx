'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Download,
  ListChecks,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import {
  CustomFormDef,
  CustomFormField,
  CustomFormFieldType,
  CustomSurveyDef,
  CustomSurveyQuestion,
  CustomSurveyQuestionType,
  Tenant,
} from '@/types/pocketdesk';
import {
  CustomFormEmbed,
  CustomSurveyEmbed,
} from './CustomFormSurveyRenderer';

type BuilderSubMode = 'forms' | 'surveys' | 'responses';

const PREVIEW_THEME = {
  surface: 'bg-[#11131D]/90',
  surfaceMuted: 'bg-[#07080D]/80',
  border: 'border-white/10',
  textPrimary: 'text-slate-50',
  textSecondary: 'text-slate-400',
  accentText: 'text-violet-300',
  badge: 'bg-violet-500/15 border-violet-500/35 text-violet-200',
  primaryBtn: 'bg-violet-600 hover:bg-violet-500 text-white',
  secondaryBtn: 'bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-slate-200',
  isLight: false,
};

let localItemSeq = 0;
function mkItemId(prefix: string): string {
  localItemSeq += 1;
  return `${prefix}-${localItemSeq}-${Math.random().toString(36).slice(2, 6)}`;
}

export function CustomFormsAndSurveysStudio({
  tenant,
  initialMode = 'forms',
  onEmbedForm,
  onEmbedSurvey,
}: {
  tenant: Tenant;
  initialMode?: BuilderSubMode;
  onEmbedForm: (form: CustomFormDef) => void;
  onEmbedSurvey: (survey: CustomSurveyDef) => void;
}) {
  const { db, pushToast } = usePocketDesk();
  const [mode, setMode] = useState<BuilderSubMode>(initialMode);

  const forms = useMemo(
    () =>
      db.customForms
        .filter((f) => f.tenantId === tenant.id)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [db.customForms, tenant.id]
  );

  const surveys = useMemo(
    () =>
      db.customSurveys
        .filter((s) => s.tenantId === tenant.id)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [db.customSurveys, tenant.id]
  );

  const submissions = useMemo(
    () =>
      db.formSurveySubmissions
        .filter((s) => s.tenantId === tenant.id)
        .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1)),
    [db.formSurveySubmissions, tenant.id]
  );

  // Selected Form / Survey state
  const [selectedFormId, setSelectedFormId] = useState<string>(
    () => forms[0]?.id || ''
  );
  const [selectedSurveyId, setSelectedSurveyId] = useState<string>(
    () => surveys[0]?.id || ''
  );

  // New Form quick draft state
  const [newFormName, setNewFormName] = useState('');
  const [newSurveyName, setNewSurveyName] = useState('');
  const [responseFilter, setResponseFilter] = useState<'all' | 'form' | 'survey'>(
    'all'
  );

  const activeForm =
    forms.find((f) => f.id === selectedFormId) ?? forms[0] ?? null;
  const activeSurvey =
    surveys.find((s) => s.id === selectedSurveyId) ?? surveys[0] ?? null;

  function handleCreateForm(preset?: 'intake' | 'commercial') {
    const fields: CustomFormField[] =
      preset === 'commercial'
        ? [
            {
              id: mkItemId('fld'),
              label: 'Company / Property Name',
              type: 'text',
              placeholder: 'Acme Properties',
              required: true,
            },
            {
              id: mkItemId('fld'),
              label: 'Contact Email',
              type: 'email',
              placeholder: 'manager@acme.com',
              required: true,
            },
            {
              id: mkItemId('fld'),
              label: 'Mobile Number',
              type: 'phone',
              placeholder: '+1 (555) 234-5678',
              required: true,
            },
            {
              id: mkItemId('fld'),
              label: 'Frequency Needed',
              type: 'select',
              required: true,
              options: ['One-Time Job', 'Weekly', 'Bi-Weekly', 'Monthly Contract'],
            },
            {
              id: mkItemId('fld'),
              label: 'Scope & Access Notes',
              type: 'textarea',
              placeholder: 'Square footage, gate code, or preferred schedule...',
              required: false,
            },
          ]
        : [
            {
              id: mkItemId('fld'),
              label: 'Full Name',
              type: 'text',
              placeholder: 'Alex Taylor',
              required: true,
            },
            {
              id: mkItemId('fld'),
              label: 'Mobile Number',
              type: 'phone',
              placeholder: '+1 (555) 019-9231',
              required: true,
            },
            {
              id: mkItemId('fld'),
              label: 'Service Needed',
              type: 'select',
              required: true,
              options:
                tenant.services.length > 0
                  ? tenant.services.map((s) => s.name)
                  : ['Standard Estimate', 'Priority Same-Day Service'],
            },
            {
              id: mkItemId('fld'),
              label: 'Preferred Date',
              type: 'date',
              required: false,
            },
            {
              id: mkItemId('fld'),
              label: 'Job Notes',
              type: 'textarea',
              placeholder: 'Share address, vehicle/property details, or photos...',
              required: false,
            },
          ];

    const created = dataService.createCustomForm(tenant.id, {
      name:
        newFormName.trim() ||
        (preset === 'commercial'
          ? `${tenant.name} Commercial Request Form`
          : `${tenant.name} Quick Intake Form`),
      description: 'Submit details below and receive an instant text confirmation.',
      submitLabel: 'Send Request',
      fields,
      routeToInbox: true,
    });
    setNewFormName('');
    setSelectedFormId(created.id);
    pushToast({ title: `Created Form: ${created.name}` });
  }

  function handleCreateSurvey(preset?: 'satisfaction' | 'qualifier') {
    const questions: CustomSurveyQuestion[] =
      preset === 'qualifier'
        ? [
            {
              id: mkItemId('q'),
              prompt: 'How urgent is your project?',
              type: 'multiple_choice',
              required: true,
              options: ['Need help today', 'This week', 'Next 2–4 weeks', 'Just pricing'],
            },
            {
              id: mkItemId('q'),
              prompt: 'Are you the property / vehicle owner?',
              type: 'yes_no',
              required: true,
            },
            {
              id: mkItemId('q'),
              prompt: 'Anything specific our crew should know?',
              type: 'long_text',
              required: false,
            },
          ]
        : [
            {
              id: mkItemId('q'),
              prompt: `How would you rate your experience with ${tenant.name}?`,
              type: 'rating_5',
              required: true,
            },
            {
              id: mkItemId('q'),
              prompt: 'How likely are you to recommend us to a neighbor? (0–10)',
              type: 'nps_10',
              required: true,
            },
            {
              id: mkItemId('q'),
              prompt: 'Did our crew arrive on time and leave things spotless?',
              type: 'yes_no',
              required: true,
            },
            {
              id: mkItemId('q'),
              prompt: 'Share any feedback or shoutout for our team:',
              type: 'long_text',
              required: false,
            },
          ];

    const created = dataService.createCustomSurvey(tenant.id, {
      name:
        newSurveyName.trim() ||
        (preset === 'qualifier'
          ? '30-Second Project Qualifier Quiz'
          : 'Post-Job 5-Star Feedback Survey'),
      description: 'Takes less than 30 seconds — helps us serve you better.',
      displayMode: 'step_by_step',
      submitLabel: 'Finish & Submit',
      questions,
    });
    setNewSurveyName('');
    setSelectedSurveyId(created.id);
    pushToast({ title: `Created Survey: ${created.name}` });
  }

  function exportSubmissionsCsv() {
    const rows = submissions.filter(
      (s) => responseFilter === 'all' || s.kind === responseFilter
    );
    if (rows.length === 0) return;
    const headers = ['Type', 'Form/Survey', 'Name', 'Contact', 'Score', 'Answers', 'Submitted At'];
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.kind,
          r.itemName,
          r.respondentName || '',
          r.respondentContact || '',
          r.scoreSummary || '',
          JSON.stringify(r.answers),
          r.submittedAt,
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tenant.slug}-form-survey-responses.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: `Exported ${rows.length} responses to CSV` });
  }

  const filteredSubmissions = submissions.filter(
    (s) => responseFilter === 'all' || s.kind === responseFilter
  );

  return (
    <div className="space-y-4">
      {/* Sub-Header Switcher */}
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl bg-[#07080D] border border-white/10 p-1 gap-1">
          <button
            type="button"
            onClick={() => setMode('forms')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'forms'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Custom Forms ({forms.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('surveys')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'surveys'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            Custom Surveys ({surveys.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('responses')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'responses'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Responses ({submissions.length})
          </button>
        </div>

        <p className="text-[11px] text-slate-400">
          Build tailored forms & step-by-step surveys, then embed them directly on your landing page.
        </p>
      </div>

      {/* MODE 1: CUSTOM FORMS BUILDER */}
      {mode === 'forms' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left 7 cols: Form selector + field builder */}
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newFormName}
                  onChange={(e) => setNewFormName(e.target.value)}
                  placeholder="New custom form name..."
                  className="flex-1 min-w-[180px] bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => handleCreateForm('intake')}
                  className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Intake Form
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateForm('commercial')}
                  className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                  Commercial Template
                </button>
              </div>

              {forms.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {forms.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFormId(f.id)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                        activeForm?.id === f.id
                          ? 'bg-violet-600/25 border-violet-400/50 text-white'
                          : 'bg-[#07080D] border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f.name}{' '}
                      <span className="font-mono-num text-[10px] opacity-70">
                        ({f.submissionCount})
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!activeForm ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-[#07080D]/40 p-8 text-center space-y-3">
                <ClipboardList className="w-8 h-8 text-violet-400 mx-auto" />
                <p className="text-sm font-semibold text-slate-100">
                  No Custom Forms Created Yet
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Create custom intake, quote, or inspection forms with dropdowns, dates, checkboxes, and instant Inbox routing.
                </p>
                <button
                  type="button"
                  onClick={() => handleCreateForm('intake')}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
                >
                  + Create First Custom Form
                </button>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <input
                    type="text"
                    value={activeForm.name}
                    onChange={(e) =>
                      dataService.updateCustomForm(activeForm.id, {
                        name: e.target.value,
                      })
                    }
                    className="font-display text-sm font-bold text-white bg-transparent border-b border-transparent focus:border-violet-400 focus:outline-none flex-1 min-w-[200px]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEmbedForm(activeForm)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      Embed on Website
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dataService.deleteCustomForm(activeForm.id);
                        pushToast({ title: 'Form deleted' });
                      }}
                      aria-label="Delete form"
                      className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                      Submit Button Label
                    </label>
                    <input
                      type="text"
                      value={activeForm.submitLabel}
                      onChange={(e) =>
                        dataService.updateCustomForm(activeForm.id, {
                          submitLabel: e.target.value,
                        })
                      }
                      className="w-full bg-[#07080D] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-100"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-200 pt-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeForm.routeToInbox}
                      onChange={(e) =>
                        dataService.updateCustomForm(activeForm.id, {
                          routeToInbox: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-violet-500"
                    />
                    Auto-route submissions into Inbox & Contacts
                  </label>
                </div>

                {/* Fields Editor */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-mono-num uppercase text-slate-400">
                      Form Fields ({activeForm.fields.length})
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        dataService.updateCustomForm(activeForm.id, {
                          fields: [
                            ...activeForm.fields,
                            {
                              id: mkItemId('fld'),
                              label: 'New Field',
                              type: 'text',
                              placeholder: 'Enter details...',
                              required: false,
                            },
                          ],
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/35 text-[11px] text-violet-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Add Field
                    </button>
                  </div>

                  {activeForm.fields.map((field) => (
                    <div
                      key={field.id}
                      className="rounded-xl bg-[#07080D]/80 border border-white/10 p-3 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) =>
                            dataService.updateCustomForm(activeForm.id, {
                              fields: activeForm.fields.map((f) =>
                                f.id === field.id
                                  ? { ...f, label: e.target.value }
                                  : f
                              ),
                            })
                          }
                          placeholder="Field label"
                          className="sm:col-span-5 bg-[#11131D] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                        />
                        <select
                          value={field.type}
                          onChange={(e) =>
                            dataService.updateCustomForm(activeForm.id, {
                              fields: activeForm.fields.map((f) =>
                                f.id === field.id
                                  ? {
                                      ...f,
                                      type: e.target.value as CustomFormFieldType,
                                      options:
                                        e.target.value === 'select' && !f.options
                                          ? ['Option 1', 'Option 2']
                                          : f.options,
                                    }
                                  : f
                              ),
                            })
                          }
                          className="sm:col-span-4 bg-[#11131D] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200"
                        >
                          <option value="text">Short Text</option>
                          <option value="phone">Phone Number</option>
                          <option value="email">Email Address</option>
                          <option value="number">Number</option>
                          <option value="date">Date Picker</option>
                          <option value="textarea">Long Text</option>
                          <option value="select">Dropdown Select</option>
                          <option value="checkbox">Checkbox</option>
                        </select>
                        <label className="sm:col-span-2 inline-flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={field.required}
                            onChange={(e) =>
                              dataService.updateCustomForm(activeForm.id, {
                                fields: activeForm.fields.map((f) =>
                                  f.id === field.id
                                    ? { ...f, required: e.target.checked }
                                    : f
                                ),
                              })
                            }
                            className="accent-violet-500"
                          />
                          Req
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            dataService.updateCustomForm(activeForm.id, {
                              fields: activeForm.fields.filter(
                                (f) => f.id !== field.id
                              ),
                            })
                          }
                          aria-label="Delete field"
                          className="sm:col-span-1 text-slate-500 hover:text-red-400 justify-self-end cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {field.type === 'select' && (
                        <input
                          type="text"
                          value={(field.options || []).join(', ')}
                          onChange={(e) =>
                            dataService.updateCustomForm(activeForm.id, {
                              fields: activeForm.fields.map((f) =>
                                f.id === field.id
                                  ? {
                                      ...f,
                                      options: e.target.value
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                    }
                                  : f
                              ),
                            })
                          }
                          placeholder="Dropdown options separated by commas..."
                          className="w-full bg-[#11131D] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right 5 cols: Interactive Live Preview */}
          <div className="xl:col-span-5">
            <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-3 sticky top-4">
              <p className="text-[11px] font-mono-num uppercase text-slate-400">
                Interactive Form Preview (Test Submit Live)
              </p>
              <CustomFormEmbed
                tenantId={tenant.id}
                formId={activeForm?.id}
                theme={PREVIEW_THEME}
                previewMode
              />
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: CUSTOM SURVEYS BUILDER */}
      {mode === 'surveys' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left 7 cols: Survey builder */}
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newSurveyName}
                  onChange={(e) => setNewSurveyName(e.target.value)}
                  placeholder="New custom survey name..."
                  className="flex-1 min-w-[180px] bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => handleCreateSurvey('satisfaction')}
                  className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Feedback Survey
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateSurvey('qualifier')}
                  className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                  Lead Quiz Template
                </button>
              </div>

              {surveys.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {surveys.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSurveyId(s.id)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                        activeSurvey?.id === s.id
                          ? 'bg-violet-600/25 border-violet-400/50 text-white'
                          : 'bg-[#07080D] border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {s.name}{' '}
                      <span className="font-mono-num text-[10px] opacity-70">
                        ({s.responseCount})
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!activeSurvey ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-[#07080D]/40 p-8 text-center space-y-3">
                <Star className="w-8 h-8 text-amber-400 mx-auto" />
                <p className="text-sm font-semibold text-slate-100">
                  No Custom Surveys Created Yet
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Create step-by-step customer qualification quizzes, 5-star satisfaction checks, or 0–10 NPS surveys to embed on any website page.
                </p>
                <button
                  type="button"
                  onClick={() => handleCreateSurvey('satisfaction')}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
                >
                  + Create First Custom Survey
                </button>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <input
                    type="text"
                    value={activeSurvey.name}
                    onChange={(e) =>
                      dataService.updateCustomSurvey(activeSurvey.id, {
                        name: e.target.value,
                      })
                    }
                    className="font-display text-sm font-bold text-white bg-transparent border-b border-transparent focus:border-violet-400 focus:outline-none flex-1 min-w-[200px]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEmbedSurvey(activeSurvey)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      Embed on Website
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dataService.deleteCustomSurvey(activeSurvey.id);
                        pushToast({ title: 'Survey deleted' });
                      }}
                      aria-label="Delete survey"
                      className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                      Survey Layout Mode
                    </label>
                    <select
                      value={activeSurvey.displayMode}
                      onChange={(e) =>
                        dataService.updateCustomSurvey(activeSurvey.id, {
                          displayMode: e.target
                            .value as CustomSurveyDef['displayMode'],
                        })
                      }
                      className="w-full bg-[#07080D] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-100"
                    >
                      <option value="step_by_step">
                        Step-by-Step Interactive Quiz
                      </option>
                      <option value="single_page">All Questions on One Page</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                      Submit Button Text
                    </label>
                    <input
                      type="text"
                      value={activeSurvey.submitLabel}
                      onChange={(e) =>
                        dataService.updateCustomSurvey(activeSurvey.id, {
                          submitLabel: e.target.value,
                        })
                      }
                      className="w-full bg-[#07080D] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-100"
                    />
                  </div>
                </div>

                {/* Questions Editor */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-mono-num uppercase text-slate-400">
                      Questions ({activeSurvey.questions.length})
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        dataService.updateCustomSurvey(activeSurvey.id, {
                          questions: [
                            ...activeSurvey.questions,
                            {
                              id: mkItemId('q'),
                              prompt: 'New survey question?',
                              type: 'multiple_choice',
                              required: false,
                              options: ['Option A', 'Option B'],
                            },
                          ],
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/35 text-[11px] text-violet-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Add Question
                    </button>
                  </div>

                  {activeSurvey.questions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-xl bg-[#07080D]/80 border border-white/10 p-3 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <span className="sm:col-span-1 font-mono-num text-[11px] text-slate-500">
                          Q{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={q.prompt}
                          onChange={(e) =>
                            dataService.updateCustomSurvey(activeSurvey.id, {
                              questions: activeSurvey.questions.map((item) =>
                                item.id === q.id
                                  ? { ...item, prompt: e.target.value }
                                  : item
                              ),
                            })
                          }
                          className="sm:col-span-6 bg-[#11131D] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                        />
                        <select
                          value={q.type}
                          onChange={(e) =>
                            dataService.updateCustomSurvey(activeSurvey.id, {
                              questions: activeSurvey.questions.map((item) =>
                                item.id === q.id
                                  ? {
                                      ...item,
                                      type: e.target
                                        .value as CustomSurveyQuestionType,
                                      options:
                                        e.target.value === 'multiple_choice' &&
                                        !item.options
                                          ? ['Choice 1', 'Choice 2']
                                          : item.options,
                                    }
                                  : item
                              ),
                            })
                          }
                          className="sm:col-span-4 bg-[#11131D] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200"
                        >
                          <option value="rating_5">5-Star Rating</option>
                          <option value="nps_10">0–10 NPS Scale</option>
                          <option value="multiple_choice">Multiple Choice</option>
                          <option value="yes_no">Yes / No</option>
                          <option value="short_text">Short Answer</option>
                          <option value="long_text">Long Feedback</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            dataService.updateCustomSurvey(activeSurvey.id, {
                              questions: activeSurvey.questions.filter(
                                (item) => item.id !== q.id
                              ),
                            })
                          }
                          aria-label="Delete question"
                          className="sm:col-span-1 text-slate-500 hover:text-red-400 justify-self-end cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {q.type === 'multiple_choice' && (
                        <input
                          type="text"
                          value={(q.options || []).join(', ')}
                          onChange={(e) =>
                            dataService.updateCustomSurvey(activeSurvey.id, {
                              questions: activeSurvey.questions.map((item) =>
                                item.id === q.id
                                  ? {
                                      ...item,
                                      options: e.target.value
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                    }
                                  : item
                              ),
                            })
                          }
                          placeholder="Choices separated by commas..."
                          className="w-full bg-[#11131D] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right 5 cols: Interactive Survey Preview */}
          <div className="xl:col-span-5">
            <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-3 sticky top-4">
              <p className="text-[11px] font-mono-num uppercase text-slate-400">
                Interactive Survey Preview
              </p>
              <CustomSurveyEmbed
                tenantId={tenant.id}
                surveyId={activeSurvey?.id}
                theme={PREVIEW_THEME}
                previewMode
              />
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: RESPONSES & SUBMISSIONS */}
      {mode === 'responses' && (
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'form', label: 'Forms' },
                  { id: 'survey', label: 'Surveys' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setResponseFilter(f.id)}
                  className={`px-3 py-1 rounded-lg text-xs border cursor-pointer ${
                    responseFilter === f.id
                      ? 'bg-violet-600 text-white border-violet-500'
                      : 'bg-[#07080D] text-slate-400 border-white/10'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredSubmissions.length > 0 && (
              <button
                type="button"
                onClick={exportSubmissionsCsv}
                className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            )}
          </div>

          {filteredSubmissions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-[#07080D]/40 p-8 text-center space-y-2">
              <CheckCircle2 className="w-7 h-7 text-slate-500 mx-auto" />
              <p className="text-sm font-semibold text-slate-200">
                No Submissions Recorded Yet
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Test any form or survey in the preview panel or on your live landing page to see structured responses appear here immediately.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-xl bg-[#07080D]/80 border border-white/10 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono-num uppercase ${
                          sub.kind === 'survey'
                            ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                            : 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                        }`}
                      >
                        {sub.kind}
                      </span>
                      <span className="text-xs font-bold text-slate-100">
                        {sub.itemName}
                      </span>
                      {sub.scoreSummary && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-mono-num text-[10px]">
                          {sub.scoreSummary}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {new Date(sub.submittedAt).toLocaleString()}
                    </span>
                  </div>

                  {(sub.respondentName || sub.respondentContact) && (
                    <p className="text-xs text-slate-300">
                      <strong className="text-slate-100">
                        {sub.respondentName || 'Visitor'}
                      </strong>
                      {sub.respondentContact ? ` · ${sub.respondentContact}` : ''}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {Object.entries(sub.answers).map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-lg bg-[#11131D] border border-white/5 px-2.5 py-1.5 text-[11px]"
                      >
                        <p className="text-slate-400">{k}</p>
                        <p className="text-slate-100 font-medium mt-0.5">
                          {v || '—'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
