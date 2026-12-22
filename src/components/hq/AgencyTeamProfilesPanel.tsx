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
import { dataService } from '@/services/dataService';
import {
  TeamMemberRole,
  WorkspaceTeamMember,
} from '@/types/pocketdesk';

const AVATAR_COLORS = [
  'from-violet-600 to-indigo-600',
  'from-emerald-600 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-sky-500 to-blue-600',
  'from-pink-600 to-rose-600',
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
    <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
            <Users className="w-4 h-4 text-violet-400" />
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
            className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-violet-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Bot className="w-3.5 h-3.5 text-violet-400" />
            Manage Antigravity Agents ({agents.length})
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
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
          className="rounded-2xl bg-[#07080D]/80 border border-violet-500/35 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name *"
              className="bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address *"
              className="bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g. Head of Growth)"
              className="bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (optional)"
              className="bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
              className="bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            >
              <option value="human">Human Operator Seat</option>
              <option value="ai_seat">AI Agent Team Seat</option>
            </select>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as TeamMemberRole)}
              className="bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
              className="bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
            <select
              value={attachedAgentId}
              onChange={(e) => setAttachedAgentId(e.target.value)}
              className="bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
              className="flex-1 min-w-[240px] bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
        <div className="rounded-xl border border-dashed border-white/10 bg-[#07080D]/40 p-8 text-center space-y-2.5">
          <Users className="w-7 h-7 text-slate-500 mx-auto" />
          <p className="text-sm font-semibold text-slate-200">
            No Agency Team Profiles Added Yet
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Add team members or dedicated AI Agent seats, complete their profiles, and attach Antigravity AI agents to automate outreach and onboarding.
          </p>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
          >
            + Add First Team Member
          </button>
        </div>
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
                className={`rounded-2xl border p-4 space-y-3 transition ${
                  isEditing
                    ? 'bg-violet-950/20 border-violet-500/45'
                    : 'bg-[#07080D]/75 border-white/10'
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
                        <p className="font-display text-sm font-bold text-slate-50">
                          {member.name}
                        </p>
                        <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-200">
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
                      className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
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
                        className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/10 text-[10px] text-slate-300"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                )}

                {/* Attached Antigravity AI Agent Slot */}
                <div className="rounded-xl bg-[#11131D] border border-white/10 p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                    <span className="text-slate-300 font-medium">
                      Antigravity AI Agent:
                    </span>
                    {attachedAgent && (
                      <span className="text-emerald-300 font-mono-num">
                        {attachedAgent.name}
                      </span>
                    )}
                  </div>
                  {agents.length === 0 ? (
                    <button
                      type="button"
                      onClick={onJumpToAgents}
                      className="text-[11px] text-violet-300 hover:text-violet-200 cursor-pointer"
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
                      className="bg-[#07080D] border border-white/15 rounded-lg px-2 py-1 text-[11px] text-slate-100"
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
                            className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-300"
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
        <div className="rounded-2xl bg-[#07080D] border border-violet-500/45 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <p className="text-[10px] font-mono-num uppercase text-violet-300">
                Full Operator Profile
              </p>
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-violet-400" />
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
                className="w-full bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
                className="w-full bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
                className="w-full bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
                className="w-full bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
                className="w-full bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
                className="w-full bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100"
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
                className="w-full bg-[#11131D] border border-white/15 rounded-xl p-2.5 text-xs text-slate-100 resize-none"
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
                  className="w-full bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
                  className="w-full bg-[#11131D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
                />
              </div>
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
                      className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                        assigned
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                          : 'bg-[#11131D] border-white/10 text-slate-400'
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
