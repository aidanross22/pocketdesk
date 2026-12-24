'use client';

import React, { useMemo, useState } from 'react';
import {
  Bot,
  Briefcase,
  Building2,
  Edit3,
  Mail,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { EmptyState } from '@/components/ui';
import { dataService } from '@/services/dataService';
import {
  TeamMemberRole,
  WorkspaceTeamMember,
} from '@/types/pocketdesk';

const AVATAR_COLORS = [
  'from-sky-400 to-blue-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-cyan-500 to-sky-600',
  'from-slate-500 to-slate-700',
];

const HQ_ROLES: TeamMemberRole[] = [
  'Super Admin',
  'Sales Rep',
  'Support',
  'AI Ops Engineer',
  'Marketing Lead',
  'Account Manager',
  'AI Agent Seat',
];

export function AgencyTeamProfilesPanel({
  onJumpToAgents,
}: {
  onJumpToAgents: () => void;
}) {
  const { db, pushToast } = usePocketDesk();
  const teamMembers = useMemo(
    () => dataService.getTeamMembers('hq'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.teamMembers]
  );
  const agents = useMemo(
    () => dataService.getAntigravityAgents('hq'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.antigravityAgents]
  );
  const clientTenants = useMemo(
    () => db.tenants.filter((t) => t.id !== 'hq'),
    [db.tenants]
  );

  // Add New Member Modal / Inline Builder
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<TeamMemberRole>('Sales Rep');
  const [memberType, setMemberType] = useState<'human' | 'ai_seat'>('human');
  const [bio, setBio] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [attachedAgentId, setAttachedAgentId] = useState('');

  // Full Profile Editor Drawer State
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const editingMember =
    teamMembers.find((m) => m.id === editingMemberId) ?? null;

  function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    const color = AVATAR_COLORS[teamMembers.length % AVATAR_COLORS.length];
    const created = dataService.addTeamMember('hq', {
      name: name.trim(),
      email: email.trim(),
      role,
      status: 'active',
      title: title.trim() || role,
      phone: phone.trim() || undefined,
      bio: bio.trim() || undefined,
      skills: skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      avatarColor: color,
      memberType,
      assignedTenantIds: [],
    });
    if (attachedAgentId) {
      dataService.attachAgentToMember(created.id, attachedAgentId);
    }
    setName('');
    setEmail('');
    setTitle('');
    setPhone('');
    setBio('');
    setSkillsText('');
    setAttachedAgentId('');
    setShowAddForm(false);
    setEditingMemberId(created.id);
    pushToast({
      title: `Added ${created.name} to Agency Team`,
      description: 'Full team profile created.',
    });
  }

  function toggleAssignedTenant(member: WorkspaceTeamMember, tenantId: string) {
    const current = member.assignedTenantIds || [];
    const next = current.includes(tenantId)
      ? current.filter((id) => id !== tenantId)
      : [...current, tenantId];
    dataService.updateTeamMember(member.id, { assignedTenantIds: next });
  }

  return (
    <div className="os-panel p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-400" />
            Agency Team Profiles & AI Agent Seats
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Build out full human & AI operator profiles, assign client sub-accounts, and attach Antigravity AI agents directly to any team member.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onJumpToAgents}
            className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Bot className="w-3.5 h-3.5 text-sky-400" />
            Manage Antigravity Agents ({agents.length})
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="os-btn-primary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showAddForm ? (
              <>
                <X className="w-3.5 h-3.5" />
                Close
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                Add Team Profile
              </>
            )}
          </button>
        </div>
      </div>

      {/* Add Member Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddMember}
          className="rounded-2xl bg-[#090B10] border border-sky-400/25 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name *"
              className="os-input px-3 py-2 text-xs"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address *"
              className="os-input px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g. Head of Growth)"
              className="os-input px-3 py-2 text-xs"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (optional)"
              className="os-input px-3 py-2 font-mono-num text-xs"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={memberType}
              onChange={(e) => {
                const t = e.target.value as 'human' | 'ai_seat';
                setMemberType(t);
                if (t === 'ai_seat') setRole('AI Agent Seat');
              }}
              className="os-input px-3 py-2 text-xs"
            >
              <option value="human">Human Operator Seat</option>
              <option value="ai_seat">AI Agent Team Seat</option>
            </select>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as TeamMemberRole)}
              className="os-input px-3 py-2 text-xs"
            >
              {HQ_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Skills (comma-separated, e.g. Closer, Detailers)"
              className="os-input px-3 py-2 text-xs"
            />
            <select
              value={attachedAgentId}
              onChange={(e) => setAttachedAgentId(e.target.value)}
              className="os-input px-3 py-2 text-xs"
            >
              <option value="">Attach Antigravity AI Agent (Optional)</option>
              {agents.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.name} ({ag.roleType})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-3 items-center">
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short profile bio / responsibilities..."
              className="os-input flex-1 min-w-[240px] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
            >
              Create Team Profile
            </button>
          </div>
        </form>
      )}

      {/* Team Profile Cards */}
      {teamMembers.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No Agency Team Profiles Added Yet"
          description="Add team members or dedicated AI Agent seats, complete their profiles, and attach Antigravity AI agents to automate outreach and onboarding."
          action={
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add First Team Member
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teamMembers.map((member, idx) => {
            const attachedAgent = agents.find(
              (a) => a.id === member.attachedAgentId
            );
            const avatarGradient =
              member.avatarColor || AVATAR_COLORS[idx % AVATAR_COLORS.length];
            const isAiSeat =
              member.memberType === 'ai_seat' ||
              member.role === 'AI Agent Seat';
            const isEditing = editingMemberId === member.id;

            return (
              <div
                key={member.id}
                className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                  isEditing
                    ? 'bg-[#090B10] border-sky-400/40'
                    : 'bg-[#090B10] border-white/[0.07] hover:border-white/[0.14]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${avatarGradient} flex items-center justify-center text-sm font-bold text-white shrink-0`}
                    >
                      {isAiSeat ? (
                        <Bot className="w-5 h-5" />
                      ) : (
                        member.name
                          .split(/\s+/)
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-display text-sm font-bold tracking-[-0.02em] text-slate-50">
                          {member.name}
                        </p>
                        <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-sky-500/12 border border-sky-400/25 text-sky-300">
                          {member.role}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {member.title || member.role}
                        {member.hourlyRate ? ` · $${member.hourlyRate}/hr` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingMemberId(isEditing ? null : member.id)
                      }
                      className="pd-btn-secondary px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      {isEditing ? 'Close' : 'Edit Profile'}
                    </button>
                    {teamMembers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          dataService.removeTeamMember(member.id);
                          if (isEditing) setEditingMemberId(null);
                          pushToast({ title: `Removed ${member.name}` });
                        }}
                        aria-label={`Remove ${member.name}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {member.bio && (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {member.bio}
                  </p>
                )}

                <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3 h-3" />
                    {member.email}
                  </span>
                  {member.phone && (
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Phone className="w-3 h-3" />
                      {member.phone}
                    </span>
                  )}
                </div>

                {member.skills && member.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {member.skills.map((sk) => (
                      <span
                        key={sk}
                        className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] text-slate-300"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                )}

                {/* Attached Antigravity AI Agent Slot */}
                <div className="rounded-xl bg-[#0E1117] border border-white/[0.07] p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                    <span className="text-slate-300 font-medium">
                      Antigravity AI Agent:
                    </span>
                    {attachedAgent && (
                      <span className="text-emerald-400 font-mono-num">
                        {attachedAgent.name}
                      </span>
                    )}
                  </div>
                  {agents.length === 0 ? (
                    <button
                      type="button"
                      onClick={onJumpToAgents}
                      className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      + Create Agent
                    </button>
                  ) : (
                    <select
                      value={member.attachedAgentId || ''}
                      onChange={(e) => {
                        const agentId = e.target.value || null;
                        dataService.attachAgentToMember(member.id, agentId);
                        pushToast({
                          title: agentId
                            ? `Attached AI agent to ${member.name}`
                            : `Detached AI agent from ${member.name}`,
                        });
                      }}
                      aria-label={`Attach Antigravity agent to ${member.name}`}
                      className="os-input rounded-lg px-2 py-1 text-[11px]"
                    >
                      <option value="">None Attached</option>
                      {agents.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.name} ({ag.roleType})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {member.assignedTenantIds &&
                  member.assignedTenantIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                      <Building2 className="w-3 h-3 text-emerald-400" />
                      <span>Assigned Accounts:</span>
                      {member.assignedTenantIds.map((tid) => {
                        const t = clientTenants.find((ct) => ct.id === tid);
                        return t ? (
                          <span
                            key={tid}
                            className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400"
                          >
                            {t.name}
                          </span>
                        ) : null;
                      })}
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      )}

      {/* Full Profile Editor Panel */}
      {editingMember && (
        <div className="rounded-2xl bg-[#090B10] border border-sky-400/35 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <div>
              <p className="text-[10px] font-mono-num uppercase text-sky-400">
                Full Operator Profile
              </p>
              <h3 className="font-display text-base font-bold tracking-[-0.02em] text-white flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-sky-400" />
                {editingMember.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setEditingMemberId(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={editingMember.name}
                onChange={(e) =>
                  dataService.updateTeamMember(editingMember.id, {
                    name: e.target.value,
                  })
                }
                className="os-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Job Title
              </label>
              <input
                type="text"
                value={editingMember.title || ''}
                onChange={(e) =>
                  dataService.updateTeamMember(editingMember.id, {
                    title: e.target.value,
                  })
                }
                className="os-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Role & Seat Type
              </label>
              <select
                value={editingMember.role}
                onChange={(e) =>
                  dataService.updateTeamMember(editingMember.id, {
                    role: e.target.value as TeamMemberRole,
                    memberType:
                      e.target.value === 'AI Agent Seat' ? 'ai_seat' : 'human',
                  })
                }
                className="os-input w-full px-3 py-2 text-xs"
              >
                {HQ_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Email
              </label>
              <input
                type="email"
                value={editingMember.email}
                onChange={(e) =>
                  dataService.updateTeamMember(editingMember.id, {
                    email: e.target.value,
                  })
                }
                className="os-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Phone
              </label>
              <input
                type="tel"
                value={editingMember.phone || ''}
                onChange={(e) =>
                  dataService.updateTeamMember(editingMember.id, {
                    phone: e.target.value,
                  })
                }
                className="os-input w-full px-3 py-2 font-mono-num text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Hourly / Billing Rate ($/hr)
              </label>
              <input
                type="number"
                min={0}
                value={editingMember.hourlyRate ?? ''}
                onChange={(e) =>
                  dataService.updateTeamMember(editingMember.id, {
                    hourlyRate: Number(e.target.value) || undefined,
                  })
                }
                className="os-input w-full px-3 py-2 font-mono-num text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Bio & Responsibilities
              </label>
              <textarea
                rows={3}
                value={editingMember.bio || ''}
                onChange={(e) =>
                  dataService.updateTeamMember(editingMember.id, {
                    bio: e.target.value,
                  })
                }
                className="os-input w-full p-2.5 text-xs resize-none"
              />
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={(editingMember.skills || []).join(', ')}
                  onChange={(e) =>
                    dataService.updateTeamMember(editingMember.id, {
                      skills: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Availability Schedule Note
                </label>
                <input
                  type="text"
                  value={editingMember.availabilityNote || ''}
                  onChange={(e) =>
                    dataService.updateTeamMember(editingMember.id, {
                      availabilityNote: e.target.value,
                    })
                  }
                  placeholder="Mon–Fri 8am–5pm MST"
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={editingMember.department || ''}
                    onChange={(e) =>
                      dataService.updateTeamMember(editingMember.id, {
                        department: e.target.value,
                      })
                    }
                    placeholder="Sales, Support, Ops..."
                    className="os-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Account Status
                  </label>
                  <select
                    value={editingMember.status}
                    onChange={(e) =>
                      dataService.updateTeamMember(editingMember.id, {
                        status: e.target.value as 'active' | 'invited' | 'suspended',
                      })
                    }
                    className="os-input w-full px-3 py-2 text-xs"
                  >
                    <option value="active">Active</option>
                    <option value="invited">Invited (Pending)</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Granular Staff Permissions Matrix */}
          <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-100">
                Role Permissions &amp; Access Control
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    dataService.updateTeamMember(editingMember.id, {
                      permissions: {
                        manage_sub_accounts: true,
                        manage_billing: true,
                        manage_settings: true,
                        manage_staff: true,
                        manage_feature_labs: true,
                        manage_outreach: true,
                        manage_contacts: true,
                        delete_contacts: true,
                        manage_calendar: true,
                        manage_landing_pages: true,
                        manage_automations: true,
                        manage_agents: true,
                        view_execution_logs: true,
                        danger_reset: false,
                      },
                    })
                  }
                  className="px-2 py-1 rounded-lg bg-sky-500/12 border border-sky-400/30 text-[10px] font-semibold text-sky-300 cursor-pointer"
                >
                  Grant Admin Preset
                </button>
                <button
                  type="button"
                  onClick={() =>
                    dataService.updateTeamMember(editingMember.id, {
                      permissions: {
                        manage_outreach: true,
                        manage_contacts: true,
                        manage_calendar: true,
                      },
                    })
                  }
                  className="px-2 py-1 rounded-lg bg-[#0E1117] border border-white/[0.08] text-[10px] text-slate-300 cursor-pointer"
                >
                  Rep Preset
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {(
                [
                  { key: 'manage_sub_accounts', label: 'Manage Sub-Accounts' },
                  { key: 'manage_billing', label: 'Billing & Rebilling' },
                  { key: 'manage_settings', label: 'Agency Settings' },
                  { key: 'manage_staff', label: 'Staff & Permissions' },
                  { key: 'manage_feature_labs', label: 'Feature Labs' },
                  { key: 'manage_outreach', label: 'Outreach Inbox' },
                  { key: 'manage_contacts', label: 'Create / Edit Contacts' },
                  { key: 'delete_contacts', label: 'Delete Contacts' },
                  { key: 'manage_calendar', label: 'Calendar & Bookings' },
                  { key: 'manage_landing_pages', label: 'Landing Pages & SEO' },
                  { key: 'manage_automations', label: 'Workflows & Automations' },
                  { key: 'manage_agents', label: 'AI Agents' },
                  { key: 'view_execution_logs', label: 'Execution Logs' },
                  { key: 'danger_reset', label: 'Reset / Wipe Workspace' },
                ] as const
              ).map((perm) => {
                const defaultOn = editingMember.role === 'Super Admin';
                const enabled =
                  editingMember.permissions?.[perm.key] ?? defaultOn;
                return (
                  <button
                    key={perm.key}
                    type="button"
                    onClick={() =>
                      dataService.updateTeamMember(editingMember.id, {
                        permissions: {
                          ...(editingMember.permissions || {}),
                          [perm.key]: !enabled,
                        },
                      })
                    }
                    className={`px-2.5 py-2 rounded-xl border text-left text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      enabled
                        ? perm.key === 'danger_reset'
                          ? 'bg-red-500/15 border-red-500/35 text-red-200'
                          : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-200'
                        : 'bg-[#090B10] border-white/[0.07] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="truncate">{perm.label}</span>
                    <span className="font-mono-num text-[9px] uppercase shrink-0">
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {clientTenants.length > 0 && (
            <div>
              <p className="text-[11px] text-slate-400 mb-1.5">
                Assigned Client Sub-Accounts
              </p>
              <div className="flex flex-wrap gap-1.5">
                {clientTenants.map((ct) => {
                  const assigned = (
                    editingMember.assignedTenantIds || []
                  ).includes(ct.id);
                  return (
                    <button
                      key={ct.id}
                      type="button"
                      onClick={() => toggleAssignedTenant(editingMember, ct.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                        assigned
                          ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                          : 'bg-[#0E1117] border-white/[0.08] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {assigned ? '✓ ' : '+ '}
                      {ct.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
