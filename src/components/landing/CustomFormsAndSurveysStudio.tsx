'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  GripVertical,
  ListChecks,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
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
import { EmptyState, Tabs, ToggleSwitch } from '@/components/ui';

type BuilderSubMode = 'forms' | 'surveys' | 'responses';

const PREVIEW_THEME = {
  surface: 'bg-[#0E1117]',
  surfaceMuted: 'bg-[#090B10]',
  border: 'border-white/[0.08]',
  textPrimary: 'text-slate-50',
  textSecondary: 'text-slate-400',
  accentText: 'text-sky-400',
  badge: 'bg-sky-500/12 border-sky-400/30 text-sky-200',
  primaryBtn: 'os-btn-primary',
  secondaryBtn: 'pd-btn-secondary',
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
  const [responseItemId, setResponseItemId] = useState<string | null>(null);
  const [responseSearch, setResponseSearch] = useState('');
  const [dragFieldId, setDragFieldId] = useState<string | null>(null);
  const [dragQuestionId, setDragQuestionId] = useState<string | null>(null);

  function reorderList<T extends { id: string }>(
    list: T[],
    fromId: string,
    toId: string
  ): T[] {
    const fromIdx = list.findIndex((i) => i.id === fromId);
    const toIdx = list.findIndex((i) => i.id === toId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return list;
    const copy = [...list];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    return copy;
  }

  function stepList<T>(list: T[], idx: number, dir: -1 | 1): T[] {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= list.length) return list;
    const copy = [...list];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    return copy;
  }

  function openResponsesFor(kind: 'form' | 'survey', itemId: string) {
    setResponseFilter(kind);
    setResponseItemId(itemId);
    setMode('responses');
  }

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

  const filteredSubmissions = submissions.filter((s) => {
    if (responseFilter !== 'all' && s.kind !== responseFilter) return false;
    if (responseItemId && s.itemId !== responseItemId) return false;
    const q = responseSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.itemName.toLowerCase().includes(q) ||
      (s.respondentName || '').toLowerCase().includes(q) ||
      (s.respondentContact || '').toLowerCase().includes(q) ||
      JSON.stringify(s.answers).toLowerCase().includes(q)
    );
  });

  function exportSubmissionsCsv() {
    const rows = filteredSubmissions;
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

  return (
    <div className="space-y-4">
      {/* Sub-Header Switcher */}
      <div className="os-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          layoutId="hqFormsStudioTab"
          value={mode}
          onChange={setMode}
          items={[
            { id: 'forms', label: 'Custom Forms', icon: ClipboardList, badge: forms.length },
            { id: 'surveys', label: 'Custom Surveys', icon: Star, badge: surveys.length },
            { id: 'responses', label: 'Responses', icon: ListChecks, badge: submissions.length },
          ]}
        />

        <p className="text-[11px] text-slate-400">
          Build tailored forms & step-by-step surveys, then embed them directly on your landing page.
        </p>
      </div>

      {/* MODE 1: CUSTOM FORMS BUILDER */}
      {mode === 'forms' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left 7 cols: Form selector + field builder */}
          <div className="xl:col-span-7 space-y-4">
            <div className="os-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newFormName}
                  onChange={(e) => setNewFormName(e.target.value)}
                  placeholder="New custom form name..."
                  className="os-input flex-1 min-w-[180px] rounded-xl px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleCreateForm('intake')}
                  className="os-btn-primary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Intake Form
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateForm('commercial')}
                  className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-sky-400" />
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
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        activeForm?.id === f.id
                          ? 'bg-sky-500/12 border-sky-400/35 text-white'
                          : 'bg-[#090B10] border-white/[0.07] text-slate-400 hover:text-slate-200 hover:border-white/[0.14]'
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
              <EmptyState
                icon={<ClipboardList className="w-5 h-5 text-sky-400" />}
                title="No Custom Forms Created Yet"
                description="Create custom intake, quote, or inspection forms with dropdowns, dates, checkboxes, and instant Inbox routing."
                action={
                  <button
                    type="button"
                    onClick={() => handleCreateForm('intake')}
                    className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    + Create First Custom Form
                  </button>
                }
              />
            ) : (
              <div className="os-panel p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
                  <input
                    type="text"
                    value={activeForm.name}
                    onChange={(e) =>
                      dataService.updateCustomForm(activeForm.id, {
                        name: e.target.value,
                      })
                    }
                    className="font-display text-sm font-bold tracking-[-0.02em] text-white bg-transparent border-b border-transparent focus:border-sky-400 focus:outline-none flex-1 min-w-[200px]"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openResponsesFor('form', activeForm.id)}
                      className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      Responses ({activeForm.submissionCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const copy = dataService.duplicateCustomForm(tenant.id, activeForm.id);
                        if (copy) {
                          setSelectedFormId(copy.id);
                          pushToast({ title: `Duplicated: ${copy.name}` });
                        }
                      }}
                      title="Duplicate form"
                      className="pd-btn-secondary px-2.5 py-1.5 rounded-xl text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEmbedForm(activeForm)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 inline-flex items-center gap-1 cursor-pointer transition-colors"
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
                      className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                      Form Description (Optional)
                    </label>
                    <input
                      type="text"
                      value={activeForm.description || ''}
                      onChange={(e) =>
                        dataService.updateCustomForm(activeForm.id, {
                          description: e.target.value,
                        })
                      }
                      placeholder="Short intro shown above the form..."
                      className="os-input w-full rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                      Success Message
                    </label>
                    <input
                      type="text"
                      value={activeForm.successMessage}
                      onChange={(e) =>
                        dataService.updateCustomForm(activeForm.id, {
                          successMessage: e.target.value,
                        })
                      }
                      className="os-input w-full rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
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
                      className="os-input w-full rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#090B10] border border-white/[0.07] px-3 py-2 sm:mt-4">
                    <span className="text-xs text-slate-200">
                      Auto-route submissions into Inbox &amp; Contacts
                    </span>
                    <ToggleSwitch
                      checked={activeForm.routeToInbox}
                      onChange={(checked) =>
                        dataService.updateCustomForm(activeForm.id, {
                          routeToInbox: checked,
                        })
                      }
                      label="Auto-route submissions into Inbox and Contacts"
                    />
                  </div>
                </div>

                {/* Visual Field Palette */}
                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-3 space-y-2">
                  <p className="text-[10px] font-mono-num uppercase text-slate-400">
                    Click to Add Field to Form Canvas
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { type: 'text', label: 'Short Text' },
                        { type: 'phone', label: 'Phone' },
                        { type: 'email', label: 'Email' },
                        { type: 'number', label: 'Number' },
                        { type: 'date', label: 'Date' },
                        { type: 'textarea', label: 'Long Text' },
                        { type: 'select', label: 'Dropdown' },
                        { type: 'checkbox', label: 'Checkbox' },
                      ] as { type: CustomFormFieldType; label: string }[]
                    ).map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() =>
                          dataService.updateCustomForm(activeForm.id, {
                            fields: [
                              ...activeForm.fields,
                              {
                                id: mkItemId('fld'),
                                label: item.label,
                                type: item.type,
                                placeholder: `Enter ${item.label.toLowerCase()}...`,
                                required: false,
                                ...(item.type === 'select'
                                  ? { options: ['Option 1', 'Option 2'] }
                                  : {}),
                              },
                            ],
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#161B22] hover:bg-sky-500/15 border border-white/[0.09] hover:border-sky-400/40 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3 text-sky-400" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Drag-and-Drop Fields Editor */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-mono-num uppercase text-slate-400">
                      Form Fields ({activeForm.fields.length}) · Drag to Reorder
                    </p>
                  </div>

                  {activeForm.fields.map((field, idx) => (
                    <div
                      key={field.id}
                      draggable
                      onDragStart={() => setDragFieldId(field.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (!dragFieldId || dragFieldId === field.id) return;
                        dataService.updateCustomForm(activeForm.id, {
                          fields: reorderList(activeForm.fields, dragFieldId, field.id),
                        });
                        setDragFieldId(null);
                      }}
                      onDragEnd={() => setDragFieldId(null)}
                      className={`rounded-xl bg-[#090B10] border p-3 space-y-2 transition-colors ${
                        dragFieldId === field.id
                          ? 'border-sky-400/60 opacity-60'
                          : 'border-white/[0.07] hover:border-white/[0.15]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <GripVertical className="w-4 h-4 text-slate-500 cursor-grab shrink-0" />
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
                          className="flex-1 min-w-0 os-input rounded-lg px-2.5 py-1.5 text-xs"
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
                          className="w-32 os-input rounded-lg px-2 py-1.5 text-xs"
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
                        <button
                          type="button"
                          onClick={() =>
                            dataService.updateCustomForm(activeForm.id, {
                              fields: activeForm.fields.map((f) =>
                                f.id === field.id
                                  ? { ...f, required: !f.required }
                                  : f
                              ),
                            })
                          }
                          className={`px-2 py-1 rounded-lg border text-[10px] font-mono-num uppercase transition-colors cursor-pointer shrink-0 ${
                            field.required
                              ? 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                              : 'bg-[#161B22] border-white/[0.08] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {field.required ? 'Req' : 'Opt'}
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            dataService.updateCustomForm(activeForm.id, {
                              fields: stepList(activeForm.fields, idx, -1),
                            })
                          }
                          aria-label="Move field up"
                          className="p-1 text-slate-500 hover:text-white disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === activeForm.fields.length - 1}
                          onClick={() =>
                            dataService.updateCustomForm(activeForm.id, {
                              fields: stepList(activeForm.fields, idx, 1),
                            })
                          }
                          aria-label="Move field down"
                          className="p-1 text-slate-500 hover:text-white disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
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
                          className="p-1 text-slate-500 hover:text-red-400 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {field.type !== 'checkbox' && (
                        <input
                          type="text"
                          value={field.placeholder || ''}
                          onChange={(e) =>
                            dataService.updateCustomForm(activeForm.id, {
                              fields: activeForm.fields.map((f) =>
                                f.id === field.id
                                  ? { ...f, placeholder: e.target.value }
                                  : f
                              ),
                            })
                          }
                          placeholder="Placeholder text..."
                          className="w-full os-input rounded-lg px-2.5 py-1 text-[11px] text-slate-300"
                        />
                      )}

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
                          className="w-full os-input rounded-lg px-2.5 py-1.5 text-[11px]"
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
            <div className="os-panel p-4 space-y-3 sticky top-4">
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
            <div className="os-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newSurveyName}
                  onChange={(e) => setNewSurveyName(e.target.value)}
                  placeholder="New custom survey name..."
                  className="os-input flex-1 min-w-[180px] rounded-xl px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleCreateSurvey('satisfaction')}
                  className="os-btn-primary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Feedback Survey
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateSurvey('qualifier')}
                  className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-sky-400" />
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
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        activeSurvey?.id === s.id
                          ? 'bg-sky-500/12 border-sky-400/35 text-white'
                          : 'bg-[#090B10] border-white/[0.07] text-slate-400 hover:text-slate-200 hover:border-white/[0.14]'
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
              <EmptyState
                icon={<Star className="w-5 h-5 text-amber-400" />}
                title="No Custom Surveys Created Yet"
                description="Create step-by-step customer qualification quizzes, 5-star satisfaction checks, or 0–10 NPS surveys to embed on any website page."
                action={
                  <button
                    type="button"
                    onClick={() => handleCreateSurvey('satisfaction')}
                    className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    + Create First Custom Survey
                  </button>
                }
              />
            ) : (
              <div className="os-panel p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
                  <input
                    type="text"
                    value={activeSurvey.name}
                    onChange={(e) =>
                      dataService.updateCustomSurvey(activeSurvey.id, {
                        name: e.target.value,
                      })
                    }
                    className="font-display text-sm font-bold tracking-[-0.02em] text-white bg-transparent border-b border-transparent focus:border-sky-400 focus:outline-none flex-1 min-w-[200px]"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openResponsesFor('survey', activeSurvey.id)}
                      className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      Responses ({activeSurvey.responseCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const copy = dataService.duplicateCustomSurvey(tenant.id, activeSurvey.id);
                        if (copy) {
                          setSelectedSurveyId(copy.id);
                          pushToast({ title: `Duplicated: ${copy.name}` });
                        }
                      }}
                      title="Duplicate survey"
                      className="pd-btn-secondary px-2.5 py-1.5 rounded-xl text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEmbedSurvey(activeSurvey)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 inline-flex items-center gap-1 cursor-pointer transition-colors"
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
                      className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                      Survey Description (Optional)
                    </label>
                    <input
                      type="text"
                      value={activeSurvey.description || ''}
                      onChange={(e) =>
                        dataService.updateCustomSurvey(activeSurvey.id, {
                          description: e.target.value,
                        })
                      }
                      placeholder="Short intro above survey..."
                      className="os-input w-full rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                      Thank You Message
                    </label>
                    <input
                      type="text"
                      value={activeSurvey.thankYouMessage}
                      onChange={(e) =>
                        dataService.updateCustomSurvey(activeSurvey.id, {
                          thankYouMessage: e.target.value,
                        })
                      }
                      className="os-input w-full rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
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
                      className="os-input w-full rounded-xl px-3 py-1.5 text-xs"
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
                      className="os-input w-full rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {/* Visual Question Palette */}
                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-3 space-y-2">
                  <p className="text-[10px] font-mono-num uppercase text-slate-400">
                    Click to Add Question to Survey Canvas
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { type: 'rating_5', label: '5-Star Rating' },
                        { type: 'nps_10', label: '0–10 NPS' },
                        { type: 'multiple_choice', label: 'Multiple Choice' },
                        { type: 'yes_no', label: 'Yes / No' },
                        { type: 'short_text', label: 'Short Answer' },
                        { type: 'long_text', label: 'Long Feedback' },
                      ] as { type: CustomSurveyQuestionType; label: string }[]
                    ).map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() =>
                          dataService.updateCustomSurvey(activeSurvey.id, {
                            questions: [
                              ...activeSurvey.questions,
                              {
                                id: mkItemId('q'),
                                prompt: `New ${item.label} question?`,
                                type: item.type,
                                required: false,
                                ...(item.type === 'multiple_choice'
                                  ? { options: ['Option A', 'Option B'] }
                                  : {}),
                              },
                            ],
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#161B22] hover:bg-amber-500/15 border border-white/[0.09] hover:border-amber-400/40 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3 text-amber-400" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Drag-and-Drop Questions Editor */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-mono-num uppercase text-slate-400">
                      Questions ({activeSurvey.questions.length}) · Drag to Reorder
                    </p>
                  </div>

                  {activeSurvey.questions.map((q, idx) => (
                    <div
                      key={q.id}
                      draggable
                      onDragStart={() => setDragQuestionId(q.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (!dragQuestionId || dragQuestionId === q.id) return;
                        dataService.updateCustomSurvey(activeSurvey.id, {
                          questions: reorderList(activeSurvey.questions, dragQuestionId, q.id),
                        });
                        setDragQuestionId(null);
                      }}
                      onDragEnd={() => setDragQuestionId(null)}
                      className={`rounded-xl bg-[#090B10] border p-3 space-y-2 transition-colors ${
                        dragQuestionId === q.id
                          ? 'border-amber-400/60 opacity-60'
                          : 'border-white/[0.07] hover:border-white/[0.15]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <GripVertical className="w-4 h-4 text-slate-500 cursor-grab shrink-0" />
                        <span className="font-mono-num text-[11px] text-slate-500 shrink-0">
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
                          className="flex-1 min-w-0 os-input rounded-lg px-2.5 py-1.5 text-xs"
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
                          className="w-36 os-input rounded-lg px-2 py-1.5 text-xs"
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
                              questions: activeSurvey.questions.map((item) =>
                                item.id === q.id
                                  ? { ...item, required: !item.required }
                                  : item
                              ),
                            })
                          }
                          className={`px-2 py-1 rounded-lg border text-[10px] font-mono-num uppercase transition-colors cursor-pointer shrink-0 ${
                            q.required
                              ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                              : 'bg-[#161B22] border-white/[0.08] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {q.required ? 'Req' : 'Opt'}
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            dataService.updateCustomSurvey(activeSurvey.id, {
                              questions: stepList(activeSurvey.questions, idx, -1),
                            })
                          }
                          aria-label="Move question up"
                          className="p-1 text-slate-500 hover:text-white disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === activeSurvey.questions.length - 1}
                          onClick={() =>
                            dataService.updateCustomSurvey(activeSurvey.id, {
                              questions: stepList(activeSurvey.questions, idx, 1),
                            })
                          }
                          aria-label="Move question down"
                          className="p-1 text-slate-500 hover:text-white disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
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
                          className="p-1 text-slate-500 hover:text-red-400 cursor-pointer transition-colors"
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
                          className="w-full os-input rounded-lg px-2.5 py-1.5 text-[11px]"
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
            <div className="os-panel p-4 space-y-3 sticky top-4">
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
        <div className="os-panel p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Tabs
                layoutId="hqFormResponseFilter"
                size="sm"
                value={responseFilter}
                onChange={(next) => {
                  setResponseFilter(next);
                  setResponseItemId(null);
                }}
                items={[
                  { id: 'all', label: 'All' },
                  { id: 'form', label: 'Forms' },
                  { id: 'survey', label: 'Surveys' },
                ]}
              />

              <select
                aria-label="Filter by specific form or survey"
                value={responseItemId || ''}
                onChange={(e) => setResponseItemId(e.target.value || null)}
                className="os-input rounded-xl px-3 py-1.5 text-xs"
              >
                <option value="">All Forms &amp; Surveys</option>
                {(responseFilter === 'all' || responseFilter === 'form') &&
                  forms.map((f) => (
                    <option key={f.id} value={f.id}>
                      Form: {f.name} ({f.submissionCount})
                    </option>
                  ))}
                {(responseFilter === 'all' || responseFilter === 'survey') &&
                  surveys.map((s) => (
                    <option key={s.id} value={s.id}>
                      Survey: {s.name} ({s.responseCount})
                    </option>
                  ))}
              </select>

              {responseItemId && (
                <button
                  type="button"
                  onClick={() => setResponseItemId(null)}
                  className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={responseSearch}
                  onChange={(e) => setResponseSearch(e.target.value)}
                  placeholder="Search responses..."
                  className="os-input rounded-xl pl-8 pr-3 py-1.5 text-xs w-48"
                />
              </div>

              {filteredSubmissions.length > 0 && (
                <button
                  type="button"
                  onClick={exportSubmissionsCsv}
                  className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              )}
            </div>
          </div>

          {filteredSubmissions.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-5 h-5 text-slate-400" />}
              title="No Submissions Recorded Yet"
              description="Test any form or survey in the preview panel or on your live landing page to see structured responses appear here immediately."
            />
          ) : (
            <div className="space-y-3">
              {filteredSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-xl bg-[#090B10] border border-white/[0.07] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono-num uppercase ${
                          sub.kind === 'survey'
                            ? 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                            : 'bg-sky-500/12 border-sky-400/30 text-sky-300'
                        }`}
                      >
                        {sub.kind}
                      </span>
                      <span className="text-xs font-bold text-slate-100">
                        {sub.itemName}
                      </span>
                      {sub.scoreSummary && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 font-mono-num text-[10px]">
                          {sub.scoreSummary}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-[11px] text-slate-400">
                        {new Date(sub.submittedAt).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        aria-label="Delete response"
                        onClick={() => {
                          dataService.deleteFormSurveySubmission(tenant.id, sub.id);
                          pushToast({ title: 'Response removed' });
                        }}
                        className="p-1 text-slate-500 hover:text-red-400 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
                        className="rounded-lg bg-[#0E1117] border border-white/[0.06] px-2.5 py-1.5 text-[11px]"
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
