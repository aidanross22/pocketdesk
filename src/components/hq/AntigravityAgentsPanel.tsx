'use client';

import React, { useMemo, useState } from 'react';
import {
  Bot,
  Cpu,
  Link2,
  PauseCircle,
  Play,
  PlayCircle,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { EmptyState, ToggleSwitch } from '@/components/ui';
import { dataService } from '@/services/dataService';
import {
  AntigravityAgent,
  AntigravityAgentRole,
} from '@/types/pocketdesk';

const AGENT_ROLES: {
  role: AntigravityAgentRole;
  skill: string;
  defaultPrompt: string;
  tools: string[];
}[] = [
  {
    role: 'Missed-Call Qualifier',
    skill: 'pocketdesk/missed-call-rescue',
    defaultPrompt:
      'You reply to missed customer calls within 5 seconds using warm, trade-native language. Ask for the specific job scope, property/vehicle details, and offer the next open booking slot.',
    tools: ['SMS Text-Back', 'Calendar Booking', 'Custom Forms'],
  },
  {
    role: 'Outreach Closer',
    skill: 'pocketdesk/outreach-closer',
    defaultPrompt:
      'You help Founder HQ follow up with local service business owners who opened their Zero-Setup Magic Link. Keep messages crisp, ROI-focused, and drive directly to a 15-minute walkthrough.',
    tools: ['SMS Text-Back', 'Gmail Send', 'Calendar Booking'],
  },
  {
    role: 'Review Concierge',
    skill: 'pocketdesk/review-concierge',
    defaultPrompt:
      'You draft warm, authentic post-job 5-star review requests and craft appreciative replies to incoming Google reviews tailored to the business city and trade.',
    tools: ['SMS Text-Back', 'Gmail Send'],
  },
  {
    role: 'Dispatch Coordinator',
    skill: 'pocketdesk/dispatch-coordinator',
    defaultPrompt:
      'You organize daily booked jobs, send 2-hour arrival reminders, and notify crew leads of schedule changes or buffer conflicts.',
    tools: ['Calendar Booking', 'SMS Text-Back', 'Workflows'],
  },
  {
    role: 'Website & Form Router',
    skill: 'pocketdesk/form-router',
    defaultPrompt:
      'You qualify incoming landing page form and survey submissions, calculate estimated job value, and tag urgent inquiries for immediate callback.',
    tools: ['Custom Forms', 'SMS Text-Back', 'Workflows'],
  },
  {
    role: 'Custom Agent',
    skill: 'pocketdesk/custom-agent',
    defaultPrompt:
      'You are an Antigravity autonomous specialist operating inside Pocket Desk HQ. Execute assigned tasks accurately and log every outcome.',
    tools: ['Workflows', 'Google Search'],
  },
];

const ALL_TOOLS = [
  'SMS Text-Back',
  'Calendar Booking',
  'Gmail Send',
  'Custom Forms',
  'Workflows',
  'Google Search',
];

export function AntigravityAgentsPanel({
  onJumpToTeam,
  onJumpToLogs,
}: {
  onJumpToTeam: () => void;
  onJumpToLogs: () => void;
}) {
  const { db, pushToast } = usePocketDesk();
  const agents = useMemo(
    () => dataService.getAntigravityAgents('hq'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.antigravityAgents]
  );
  const teamMembers = useMemo(
    () => dataService.getTeamMembers('hq'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.teamMembers]
  );

  const [showBuilder, setShowBuilder] = useState(false);
  const [name, setName] = useState('');
  const [roleType, setRoleType] = useState<AntigravityAgentRole>(
    'Missed-Call Qualifier'
  );
  const [model, setModel] =
    useState<AntigravityAgent['model']>('antigravity-agent');
  const [antigravitySkill, setAntigravitySkill] = useState(
    'pocketdesk/missed-call-rescue'
  );
  const [endpointUrl, setEndpointUrl] = useState('');
  const [systemPrompt, setSystemPrompt] = useState(
    AGENT_ROLES[0].defaultPrompt
  );
  const [toolsEnabled, setToolsEnabled] = useState<string[]>(
    AGENT_ROLES[0].tools
  );
  const [temperature, setTemperature] = useState(0.35);
  const [autoPilot, setAutoPilot] = useState(true);
  const [attachedMemberId, setAttachedMemberId] = useState('');

  // Live Test Console state
  const [testingAgent, setTestingAgent] = useState<AntigravityAgent | null>(
    null
  );
  const [testInput, setTestInput] = useState(
    'Missed call from +1 403-555-0192 asking for full ceramic coat quote on a 2024 F-150.'
  );
  const [testOutput, setTestOutput] = useState('');
  const [runningTest, setRunningTest] = useState(false);

  function handleRolePresetChange(nextRole: AntigravityAgentRole) {
    setRoleType(nextRole);
    const preset = AGENT_ROLES.find((r) => r.role === nextRole);
    if (preset) {
      setAntigravitySkill(preset.skill);
      setSystemPrompt(preset.defaultPrompt);
      setToolsEnabled(preset.tools);
    }
  }

  function toggleTool(tool: string) {
    setToolsEnabled((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  }

  function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const created = dataService.createAntigravityAgent('hq', {
      name: name.trim(),
      roleType,
      model,
      antigravitySkill,
      endpointUrl,
      systemPrompt,
      toolsEnabled,
      temperature,
      autoPilot,
      attachedMemberId: attachedMemberId || undefined,
    });
    setName('');
    setEndpointUrl('');
    setAttachedMemberId('');
    setShowBuilder(false);
    setTestingAgent(created);
    pushToast({
      title: `Created Antigravity Agent: ${created.name}`,
      description: created.attachedMemberId
        ? 'Attached to selected team member & logged.'
        : 'Ready to attach to any team member.',
    });
  }

  async function handleRunAgentTest(agent: AntigravityAgent) {
    setRunningTest(true);
    setTestOutput('');
    try {
      const res = await fetch('/api/ai/agent-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentName: agent.name,
          roleType: agent.roleType,
          model: agent.model,
          antigravitySkill: agent.antigravitySkill,
          systemPrompt: agent.systemPrompt,
          toolsEnabled: agent.toolsEnabled,
          temperature: agent.temperature,
          testInput,
        }),
      });
      const json = (await res.json()) as {
        output?: string;
        durationMs?: number;
        model?: string;
      };
      const outText = json.output || 'Agent finished run.';
      setTestOutput(outText);
      dataService.recordAgentRun(
        agent.id,
        `Executed test prompt (${json.durationMs || 45}ms): "${testInput.slice(
          0,
          70
        )}..."`,
        JSON.stringify(
          {
            skill: agent.antigravitySkill,
            model: json.model || agent.model,
            input: testInput,
            output: outText,
          },
          null,
          2
        ),
        json.durationMs || 45
      );
      pushToast({
        title: `${agent.name} executed`,
        description: 'Recorded to Execution Logs.',
      });
    } catch {
      pushToast({
        tone: 'error',
        title: 'Agent test failed',
      });
    } finally {
      setRunningTest(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="os-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-sky-400" />
            Antigravity AI Agents Studio
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Create autonomous Antigravity AI agents, bind skills & tools, attach them directly to any team member profile, and verify runs in Execution Logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onJumpToLogs}
            className="pd-btn-secondary px-3 py-2 rounded-xl text-xs cursor-pointer"
          >
            View Execution Logs
          </button>
          <button
            type="button"
            onClick={() => setShowBuilder((v) => !v)}
            className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showBuilder ? (
              <>
                <X className="w-3.5 h-3.5" />
                Close Builder
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                Create Antigravity Agent
              </>
            )}
          </button>
        </div>
      </div>

      {/* Builder Form */}
      {showBuilder && (
        <form
          onSubmit={handleCreateAgent}
          className="os-panel border-sky-400/30 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Agent Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Nova — Missed Call Closer"
                className="os-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Role Archetype
              </label>
              <select
                value={roleType}
                onChange={(e) =>
                  handleRolePresetChange(e.target.value as AntigravityAgentRole)
                }
                className="os-input w-full px-3 py-2 text-xs"
              >
                {AGENT_ROLES.map((r) => (
                  <option key={r.role} value={r.role}>
                    {r.role}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Runtime Model
              </label>
              <select
                value={model}
                onChange={(e) =>
                  setModel(e.target.value as AntigravityAgent['model'])
                }
                className="os-input w-full px-3 py-2 text-xs"
              >
                <option value="antigravity-agent">
                  Antigravity Agent Engine
                </option>
                <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
                <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Antigravity Skill / Blueprint
              </label>
              <input
                type="text"
                value={antigravitySkill}
                onChange={(e) => setAntigravitySkill(e.target.value)}
                placeholder="pocketdesk/missed-call-rescue"
                className="os-input w-full px-3 py-2 font-mono-num text-xs text-sky-300"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Attach to Team Member (Optional)
              </label>
              <select
                value={attachedMemberId}
                onChange={(e) => setAttachedMemberId(e.target.value)}
                className="os-input w-full px-3 py-2 text-xs"
              >
                <option value="">Unassigned (Standalone Agent)</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Custom Webhook / Antigravity Endpoint (Optional)
              </label>
              <input
                type="url"
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                placeholder="https://..."
                className="os-input w-full px-3 py-2 font-mono-num text-xs"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] text-slate-400">
                Agent System Instructions
              </label>
              <button
                type="button"
                onClick={() => handleRolePresetChange(roleType)}
                className="text-[11px] text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                Load Role Preset Prompt
              </button>
            </div>
            <textarea
              rows={3}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              className="os-input w-full p-3 text-xs leading-relaxed resize-y"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {ALL_TOOLS.map((tool) => {
                const active = toolsEnabled.includes(tool);
                return (
                  <button
                    key={tool}
                    type="button"
                    onClick={() => toggleTool(tool)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                        : 'bg-[#07080C] border-white/[0.08] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {tool}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center gap-2 text-xs text-slate-300">
                <ToggleSwitch
                  checked={autoPilot}
                  onChange={setAutoPilot}
                  label="Auto-Pilot On"
                  accent="sky"
                />
                <span>Auto-Pilot</span>
              </div>
              <label className="inline-flex items-center gap-2 text-[11px] font-mono-num text-slate-400">
                Temp: {temperature}
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  className="w-20 accent-sky-400"
                />
              </label>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                Save & Deploy Agent
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Agent Cards Grid */}
      {agents.length === 0 ? (
        <EmptyState
          icon={<Bot className="w-5 h-5" />}
          title="No Antigravity AI Agents Created Yet"
          description="Create your first AI agent powered by Antigravity skills and attach it directly to any human or AI seat on your Agency Team."
          action={
            <button
              type="button"
              onClick={() => setShowBuilder(true)}
              className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Antigravity Agent
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {agents.map((agent) => {
            const attachedMember = teamMembers.find(
              (m) => m.id === agent.attachedMemberId
            );
            const isLiveAutoPilot = agent.status === 'active' && agent.autoPilot;
            return (
              <div
                key={agent.id}
                className={`os-panel p-4 space-y-3 transition-colors ${
                  isLiveAutoPilot ? 'hq-ai-breathing' : 'hover:border-white/[0.14]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#11131B] border border-sky-400/25 flex items-center justify-center shrink-0">
                      <Bot className="w-5 h-5 text-sky-400" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-sm font-bold tracking-[-0.02em] text-slate-50">
                          {agent.name}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num border ${
                            agent.status === 'active'
                              ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-400'
                              : 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                          }`}
                        >
                          {agent.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {agent.roleType} ·{' '}
                        <span className="font-mono-num text-sky-400">
                          {agent.antigravitySkill}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        dataService.updateAntigravityAgent(agent.id, {
                          status:
                            agent.status === 'active' ? 'paused' : 'active',
                        })
                      }
                      title={
                        agent.status === 'active'
                          ? 'Pause agent'
                          : 'Activate agent'
                      }
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        agent.status === 'active'
                          ? 'text-emerald-400 hover:bg-emerald-500/10'
                          : 'text-amber-400 hover:bg-amber-500/10'
                      }`}
                    >
                      {agent.status === 'active' ? (
                        <PlayCircle className="w-4 h-4" />
                      ) : (
                        <PauseCircle className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dataService.deleteAntigravityAgent(agent.id);
                        if (testingAgent?.id === agent.id) setTestingAgent(null);
                        pushToast({ title: `Deleted ${agent.name}` });
                      }}
                      aria-label={`Delete ${agent.name}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-300 bg-[#07080C] border border-white/[0.06] rounded-xl p-2.5 line-clamp-2">
                  {agent.systemPrompt}
                </p>

                <div className="flex flex-wrap gap-1">
                  {agent.toolsEnabled.map((tl) => (
                    <span
                      key={tl}
                      className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] text-slate-300"
                    >
                      {tl}
                    </span>
                  ))}
                </div>

                {/* Team Attachment Row */}
                <div className="rounded-xl bg-[#07080C] border border-white/[0.07] p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                    <Link2 className="w-3.5 h-3.5 text-sky-400" />
                    <span>Attached Team Member:</span>
                  </div>
                  {teamMembers.length === 0 ? (
                    <button
                      type="button"
                      onClick={onJumpToTeam}
                      className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      + Add Team Member First
                    </button>
                  ) : (
                    <select
                      value={agent.attachedMemberId || ''}
                      onChange={(e) => {
                        const memberId = e.target.value;
                        if (memberId) {
                          dataService.attachAgentToMember(memberId, agent.id);
                          const m = teamMembers.find((tm) => tm.id === memberId);
                          pushToast({
                            title: `Attached to ${m?.name || 'Team Member'}`,
                          });
                        } else if (attachedMember) {
                          dataService.attachAgentToMember(attachedMember.id, null);
                        }
                      }}
                      className="os-input rounded-lg px-2 py-1 text-[11px]"
                    >
                      <option value="">Unattached</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.role})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-[11px]">
                  <span className="font-mono-num text-slate-400">
                    {agent.model} · {agent.runCount} run
                    {agent.runCount === 1 ? '' : 's'}
                    {attachedMember && (
                      <span className="text-emerald-400 ml-2 inline-flex items-center gap-1">
                        <UserCheck className="w-3 h-3" />
                        {attachedMember.name}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setTestingAgent(agent);
                      setTestOutput('');
                    }}
                    className="pd-btn-secondary px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3 text-sky-400" />
                    Test & Log Run
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Agent Test Console */}
      {testingAgent && (
        <div className="rounded-2xl bg-[#07080C] border border-sky-400/35 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-mono-num uppercase text-sky-400">
                Live Antigravity Agent Runner
              </p>
              <h3 className="font-display text-sm font-bold tracking-[-0.02em] text-white">
                Testing: {testingAgent.name} ({testingAgent.antigravitySkill})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setTestingAgent(null)}
              aria-label="Close test console"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              placeholder="Enter test scenario or inbound message..."
              className="os-input flex-1 px-3 py-2 text-xs"
            />
            <button
              type="button"
              disabled={runningTest}
              onClick={() => void handleRunAgentTest(testingAgent)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {runningTest ? 'Running...' : 'Execute Agent'}
            </button>
          </div>

          {testOutput && (
            <div className="rounded-xl bg-[#07080C] border border-emerald-500/30 p-3.5 space-y-1.5">
              <p className="text-[10px] font-mono-num uppercase text-emerald-400">
                Agent Response (Logged to Execution Logs)
              </p>
              <p className="text-xs font-mono-num text-slate-200 whitespace-pre-wrap leading-relaxed">
                {testOutput}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
