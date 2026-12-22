'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  FilePlus2,
  GitBranch,
  Hand,
  LayoutGrid,
  Mail,
  MessageSquare,
  Minus,
  MousePointer2,
  Play,
  Plus,
  Redo2,
  Rocket,
  ShieldCheck,
  Sparkles,
  Square,
  StickyNote,
  Tag,
  Trash2,
  Undo2,
  Webhook,
  X,
  Zap,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import {
  createWorkflowNode,
  WORKFLOW_PALETTE,
  WORKFLOW_TEMPLATES,
  WorkflowTemplateDef,
} from '@/lib/workflowTemplates';
import {
  AutomationWorkflow,
  Tenant,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeType,
} from '@/types/pocketdesk';

interface WorkflowStudioProps {
  tenant: Tenant;
}

type AutomationsMode = 'builder' | 'quick_rules';

const NODE_WIDTH = 224;

let edgeSeq = 0;
function nextEdgeId(): string {
  edgeSeq += 1;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `edge-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `edge-${edgeSeq}`;
}

function nodeIconAndAccent(type: WorkflowNodeType): {
  icon: React.ComponentType<{ className?: string }>;
  badgeClass: string;
} {
  switch (type) {
    case 'trigger':
      return {
        icon: Zap,
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
      };
    case 'ai_agent':
      return {
        icon: Bot,
        badgeClass: 'bg-violet-500/20 text-violet-300 border-violet-400/35',
      };
    case 'note':
      return {
        icon: StickyNote,
        badgeClass: 'bg-amber-400/20 text-amber-200 border-amber-400/35',
      };
    case 'end':
      return {
        icon: Square,
        badgeClass: 'bg-slate-500/20 text-slate-300 border-slate-500/35',
      };
    case 'if_else':
      return {
        icon: GitBranch,
        badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
      };
    case 'wait':
      return {
        icon: Clock,
        badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/35',
      };
    case 'approval':
      return {
        icon: ShieldCheck,
        badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/35',
      };
    case 'send_sms':
      return {
        icon: MessageSquare,
        badgeClass: 'bg-violet-500/20 text-violet-200 border-violet-400/35',
      };
    case 'send_email':
      return {
        icon: Mail,
        badgeClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/35',
      };
    case 'assign_tag':
      return {
        icon: Tag,
        badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
      };
    case 'create_task':
      return {
        icon: BellRing,
        badgeClass: 'bg-pink-500/20 text-pink-200 border-pink-400/35',
      };
    case 'webhook':
      return {
        icon: Webhook,
        badgeClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35',
      };
  }
}

function getOutputAnchor(
  node: WorkflowNode,
  branchName?: string
): { x: number; y: number } {
  const rightX = node.x + NODE_WIDTH;
  if (node.type === 'if_else') {
    const branches = node.config.branches || ['True', 'False'];
    const idx = branchName ? Math.max(0, branches.indexOf(branchName)) : 0;
    return { x: rightX, y: node.y + 66 + idx * 34 };
  }
  return { x: rightX, y: node.y + 42 };
}

function getInputAnchor(node: WorkflowNode): { x: number; y: number } {
  return { x: node.x, y: node.y + 42 };
}

export function WorkflowStudio({ tenant }: WorkflowStudioProps) {
  const { db, pushToast } = usePocketDesk();
  const isHQ = tenant.id === 'hq';

  const workflows = useMemo(
    () => dataService.getWorkflows(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workflows, tenant.id]
  );

  const availableTemplates = useMemo(
    () => WORKFLOW_TEMPLATES.filter((t) => (isHQ ? true : !t.hqOnly)),
    [isHQ]
  );

  const [mode, setMode] = useState<AutomationsMode>('builder');
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(
    () => workflows[0]?.id || ''
  );

  const activeWorkflow: AutomationWorkflow | undefined = useMemo(
    () =>
      workflows.find((w) => w.id === selectedWorkflowId) || workflows[0],
    [selectedWorkflowId, workflows]
  );

  // Prompt-to-workflow input
  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  // Modals / Drawers
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [confirmDeleteWf, setConfirmDeleteWf] = useState(false);

  // Canvas interaction state
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [canvasTool, setCanvasTool] = useState<'select' | 'pan'>('select');
  const [zoom, setZoom] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<{
    nodeId: string;
    branch?: string;
  } | null>(null);

  // Dragging node or panning canvas refs
  const dragStateRef = useRef<
    | {
        kind: 'node';
        nodeId: string;
        startClientX: number;
        startClientY: number;
        origX: number;
        origY: number;
      }
    | {
        kind: 'pan';
        startClientX: number;
        startClientY: number;
        origPanX: number;
        origPanY: number;
      }
    | null
  >(null);

  // Undo/Redo snapshots of nodes+edges
  const [undoStack, setUndoStack] = useState<
    { nodes: WorkflowNode[]; edges: WorkflowEdge[] }[]
  >([]);
  const [redoStack, setRedoStack] = useState<
    { nodes: WorkflowNode[]; edges: WorkflowEdge[] }[]
  >([]);

  // Test Run animation
  const [runningTest, setRunningTest] = useState(false);
  const [activeTestNodeId, setActiveTestNodeId] = useState<string | null>(null);
  const [testLog, setTestLog] = useState<string[]>([]);

  const selectedNode = useMemo(
    () => activeWorkflow?.nodes.find((n) => n.id === selectedNodeId) || null,
    [activeWorkflow, selectedNodeId]
  );

  function commitGraph(
    nextNodes: WorkflowNode[],
    nextEdges: WorkflowEdge[],
    recordUndo = true
  ) {
    if (!activeWorkflow) return;
    if (recordUndo) {
      setUndoStack((prev) => [
        ...prev.slice(-19),
        { nodes: activeWorkflow.nodes, edges: activeWorkflow.edges },
      ]);
      setRedoStack([]);
    }
    dataService.updateWorkflow(activeWorkflow.id, {
      nodes: nextNodes,
      edges: nextEdges,
    });
  }

  function handleUndo() {
    if (!activeWorkflow || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [
      ...r,
      { nodes: activeWorkflow.nodes, edges: activeWorkflow.edges },
    ]);
    dataService.updateWorkflow(activeWorkflow.id, prev);
  }

  function handleRedo() {
    if (!activeWorkflow || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [
      ...s,
      { nodes: activeWorkflow.nodes, edges: activeWorkflow.edges },
    ]);
    dataService.updateWorkflow(activeWorkflow.id, next);
  }

  function handleCreateBlankCanvas() {
    const created = dataService.createWorkflow(tenant.id, {
      name: 'Blank Workflow',
      description: 'Custom workflow built from scratch.',
      source: 'blank',
      nodes: [],
      edges: [],
      status: 'draft',
    });
    setSelectedWorkflowId(created.id);
    setSelectedNodeId(null);
    setUndoStack([]);
    setRedoStack([]);
    setPanOffset({ x: 0, y: 0 });
    setMode('builder');
    pushToast({
      title: 'Blank Canvas Ready',
      description: 'Drag any trigger, AI, logic, or action node onto the grid.',
    });
  }

  function handleLaunchTemplate(tpl: WorkflowTemplateDef) {
    const built = tpl.build(tenant);
    const created = dataService.createWorkflow(tenant.id, {
      name: tpl.name,
      description: tpl.description,
      source: 'template',
      nodes: built.nodes,
      edges: built.edges,
      status: 'draft',
    });
    setSelectedWorkflowId(created.id);
    setSelectedNodeId(built.nodes[0]?.id || null);
    setTemplatesOpen(false);
    setUndoStack([]);
    setRedoStack([]);
    setPanOffset({ x: 0, y: 0 });
    setMode('builder');
    pushToast({
      title: `Loaded Template: ${tpl.name}`,
      description: 'Customize any block or click Publish when ready.',
    });
  }

  async function handleBuildFromPrompt(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!aiPrompt.trim() || generatingAi) return;
    setGeneratingAi(true);
    try {
      const res = await geminiService.generateWorkflowFromPrompt({
        tenant,
        prompt: aiPrompt.trim(),
      });
      const created = dataService.createWorkflow(tenant.id, {
        name: res.name,
        description: res.description,
        source: 'ai_prompt',
        aiPrompt: aiPrompt.trim(),
        nodes: res.nodes,
        edges: res.edges,
        status: 'draft',
      });
      setSelectedWorkflowId(created.id);
      setSelectedNodeId(res.nodes[0]?.id || null);
      setAiPrompt('');
      setUndoStack([]);
      setRedoStack([]);
      setPanOffset({ x: 0, y: 0 });
      setMode('builder');
      pushToast({
        title: `Workflow Built: ${created.name}`,
        description:
          res.aiModelUsed === 'gemini-2.5-flash'
            ? 'Generated with Gemini 2.5 Flash.'
            : 'Constructed connected node graph from your prompt.',
      });
    } finally {
      setGeneratingAi(false);
    }
  }

  function handleAddNodeToCanvas(
    type: WorkflowNodeType,
    x?: number,
    y?: number
  ) {
    if (!activeWorkflow) {
      const created = dataService.createWorkflow(tenant.id, {
        name: 'Custom Workflow',
        source: 'blank',
        nodes: [],
        edges: [],
      });
      const node = createWorkflowNode(type, tenant, x ?? 120, y ?? 180);
      dataService.updateWorkflow(created.id, { nodes: [node] });
      setSelectedWorkflowId(created.id);
      setSelectedNodeId(node.id);
      return;
    }

    const offsetCount = activeWorkflow.nodes.length;
    const targetX = x ?? 80 + (offsetCount % 4) * 250;
    const targetY = y ?? 140 + Math.floor(offsetCount / 4) * 140;
    const node = createWorkflowNode(type, tenant, targetX, targetY);

    // Auto-connect linearly if adding a non-note node after a selected non-if node
    const nextEdges = [...activeWorkflow.edges];
    if (
      type !== 'note' &&
      type !== 'trigger' &&
      selectedNode &&
      selectedNode.type !== 'note' &&
      selectedNode.type !== 'end' &&
      selectedNode.type !== 'if_else'
    ) {
      const hasOutgoing = nextEdges.some(
        (ed) => ed.sourceId === selectedNode.id
      );
      if (!hasOutgoing) {
        nextEdges.push({
          id: nextEdgeId(),
          sourceId: selectedNode.id,
          targetId: node.id,
        });
      }
    }

    commitGraph([...activeWorkflow.nodes, node], nextEdges);
    setSelectedNodeId(node.id);
  }

  function handleCanvasDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const nodeType = e.dataTransfer.getData(
      'application/x-pocketdesk-wf-node'
    ) as WorkflowNodeType;
    if (!nodeType || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(
      16,
      Math.round((e.clientX - rect.left - panOffset.x) / zoom - NODE_WIDTH / 2)
    );
    const y = Math.max(
      16,
      Math.round((e.clientY - rect.top - panOffset.y) / zoom - 36)
    );
    handleAddNodeToCanvas(nodeType, x, y);
  }

  function handleCanvasPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragStateRef.current;
    if (!st) return;

    if (st.kind === 'pan') {
      const dx = e.clientX - st.startClientX;
      const dy = e.clientY - st.startClientY;
      setPanOffset({ x: st.origPanX + dx, y: st.origPanY + dy });
      return;
    }

    if (st.kind === 'node' && activeWorkflow) {
      const dx = (e.clientX - st.startClientX) / zoom;
      const dy = (e.clientY - st.startClientY) / zoom;
      const nextX = Math.max(10, Math.round(st.origX + dx));
      const nextY = Math.max(10, Math.round(st.origY + dy));
      dataService.updateWorkflow(activeWorkflow.id, {
        nodes: activeWorkflow.nodes.map((n) =>
          n.id === st.nodeId ? { ...n, x: nextX, y: nextY } : n
        ),
      });
    }
  }

  function handleCanvasPointerUp() {
    dragStateRef.current = null;
  }

  function handleCompleteWire(targetNodeId: string) {
    if (!activeWorkflow || !connectingFrom) return;
    if (connectingFrom.nodeId === targetNodeId) {
      setConnectingFrom(null);
      return;
    }
    const already = activeWorkflow.edges.some(
      (ed) =>
        ed.sourceId === connectingFrom.nodeId &&
        (ed.sourceBranch || '') === (connectingFrom.branch || '') &&
        ed.targetId === targetNodeId
    );
    if (!already) {
      const newEdge: WorkflowEdge = {
        id: nextEdgeId(),
        sourceId: connectingFrom.nodeId,
        sourceBranch: connectingFrom.branch,
        targetId: targetNodeId,
      };
      commitGraph(activeWorkflow.nodes, [...activeWorkflow.edges, newEdge]);
    }
    setConnectingFrom(null);
  }

  function handleRemoveEdge(edgeId: string) {
    if (!activeWorkflow) return;
    commitGraph(
      activeWorkflow.nodes,
      activeWorkflow.edges.filter((ed) => ed.id !== edgeId)
    );
  }

  function updateSelectedNode(patch: Partial<WorkflowNode>) {
    if (!activeWorkflow || !selectedNode) return;
    commitGraph(
      activeWorkflow.nodes.map((n) =>
        n.id === selectedNode.id ? { ...n, ...patch } : n
      ),
      activeWorkflow.edges
    );
  }

  function handleDeleteNode(nodeId: string) {
    if (!activeWorkflow) return;
    commitGraph(
      activeWorkflow.nodes.filter((n) => n.id !== nodeId),
      activeWorkflow.edges.filter(
        (ed) => ed.sourceId !== nodeId && ed.targetId !== nodeId
      )
    );
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  }

  async function handleRunTestPreview() {
    if (!activeWorkflow || activeWorkflow.nodes.length === 0 || runningTest) {
      return;
    }
    setRunningTest(true);
    setTestLog([]);

    const ordered = activeWorkflow.nodes.filter((n) => n.type !== 'note');
    for (const node of ordered) {
      setActiveTestNodeId(node.id);
      setTestLog((prev) => [
        ...prev,
        `Executed [${node.subtitle || node.type}]: ${node.label}`,
      ]);
      await new Promise((r) => setTimeout(r, 420));
    }

    setActiveTestNodeId(null);
    setRunningTest(false);
    dataService.recordWorkflowRun(activeWorkflow.id);
    pushToast({
      title: `Test Run Completed (${ordered.length} step${
        ordered.length === 1 ? '' : 's'
      })`,
      description: 'Every node executed cleanly.',
    });
  }

  const promptQuickIdeas = isHQ
    ? [
        'When a new prospect is tagged, send Magic Link SMS, wait 24 hours, and if opened create a Demo task else send Gmail follow-up',
        'When a demo is booked, wait 2 hours before and send Google Meet reminder SMS',
      ]
    : [
        'When a call is missed, classify urgent vs quote with AI, if urgent create owner task else send booking link SMS',
        'When a quote is submitted, tag contact Website Request, wait 48 hours, and send friendly check-in SMS',
        'When a job is booked, send 2 hour arrival reminder SMS, wait 4 hours, and ask for a 5-star review',
      ];

  return (
    <div className="space-y-4">
      {/* Top Mode & Quick Actions Header */}
      <div className="rounded-2xl bg-[#11131D]/95 border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-[#07080D] border border-white/10 p-1">
            <button
              type="button"
              onClick={() => setMode('builder')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                mode === 'builder'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              Workflow Builder
            </button>
            <button
              type="button"
              onClick={() => setMode('quick_rules')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                mode === 'quick_rules'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Quick Switches ({tenant.automations.filter((a) => a.enabled).length})
            </button>
          </div>

          {mode === 'builder' && (
            <div className="flex flex-wrap items-center gap-2">
              {workflows.length > 0 && (
                <select
                  aria-label="Select workflow"
                  value={activeWorkflow?.id || ''}
                  onChange={(e) => {
                    setSelectedWorkflowId(e.target.value);
                    setSelectedNodeId(null);
                    setUndoStack([]);
                    setRedoStack([]);
                    setConfirmDeleteWf(false);
                  }}
                  className="rounded-xl bg-[#07080D] border border-white/15 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {workflows.map((wf) => (
                    <option key={wf.id} value={wf.id}>
                      {wf.name} ({wf.status === 'published' ? 'Published' : 'Draft'})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={handleCreateBlankCanvas}
                className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-emerald-400" />
                Blank Canvas
              </button>

              <button
                type="button"
                onClick={() => setTemplatesOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 border border-violet-400/40 text-xs font-semibold text-violet-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Templates ({availableTemplates.length})
              </button>
            </div>
          )}
        </div>

        {mode === 'builder' && activeWorkflow && (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[10px] font-mono-num uppercase px-2.5 py-1 rounded-full border ${
                activeWorkflow.status === 'published'
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
              }`}
            >
              {activeWorkflow.status === 'published' ? 'Published' : 'Draft'}
            </span>

            <button
              type="button"
              onClick={() => setCodeModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              Code
            </button>

            <button
              type="button"
              disabled={runningTest || activeWorkflow.nodes.length === 0}
              onClick={() => void handleRunTestPreview()}
              className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-emerald-400" />
              {runningTest ? 'Running...' : 'Preview Run'}
            </button>

            <button
              type="button"
              onClick={() => {
                const nextPub = activeWorkflow.status !== 'published';
                dataService.publishWorkflow(activeWorkflow.id, nextPub);
                pushToast({
                  title: nextPub
                    ? `Published: ${activeWorkflow.name}`
                    : `Paused: ${activeWorkflow.name}`,
                });
              }}
              className={`px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                activeWorkflow.status === 'published'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-violet-600 hover:bg-violet-500 text-white'
              }`}
            >
              <Rocket className="w-3.5 h-3.5" />
              {activeWorkflow.status === 'published' ? 'Published' : 'Publish'}
            </button>
          </div>
        )}
      </div>

      {/* QUICK RULES MODE (Existing Simple 1-Tap Toggles Preserved) */}
      {mode === 'quick_rules' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tenant.automations.map((auto) => (
            <div
              key={auto.id}
              className={`rounded-2xl p-5 border transition-colors flex flex-col justify-between gap-4 ${
                auto.enabled
                  ? 'bg-[#11131D]/95 border-emerald-500/30'
                  : 'bg-[#11131D]/60 border-white/10 opacity-75'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-num text-[11px] px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-violet-300">
                    {auto.timingLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = dataService.toggleAutomation(
                        tenant.id,
                        auto.id
                      );
                      pushToast({
                        title: `${auto.title}: ${next ? 'ON' : 'OFF'}`,
                        action: {
                          label: 'Undo',
                          onClick: () =>
                            dataService.toggleAutomation(tenant.id, auto.id),
                        },
                      });
                    }}
                    aria-label={`Toggle ${auto.title}`}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      auto.enabled
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {auto.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <h3 className="font-display text-base font-bold text-slate-100 mt-3">
                  {auto.title}
                </h3>
                <p className="text-xs text-slate-400 mt-1">{auto.description}</p>
              </div>
              <p className="font-mono-num text-[11px] text-slate-400 pt-2 border-t border-white/10">
                Fired {auto.triggeredCount} times this month
              </p>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* PROMPT-TO-WORKFLOW BAR */}
          <form
            onSubmit={(e) => void handleBuildFromPrompt(e)}
            className="rounded-2xl bg-gradient-to-r from-violet-950/40 via-[#11131D] to-emerald-950/25 border border-violet-500/30 p-3.5 space-y-2.5"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="flex-1 relative">
                <Sparkles className="w-4 h-4 text-violet-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Prompt to Workflow: describe your automation (e.g. When a call is missed, classify urgent vs quote with AI, send SMS booking link...)"
                  className="w-full rounded-xl bg-[#07080D] border border-white/15 pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/60"
                />
              </div>
              <button
                type="submit"
                disabled={!aiPrompt.trim() || generatingAi}
                className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {generatingAi ? 'Generating Graph...' : 'Generate Workflow'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono-num uppercase text-slate-400 mr-1">
                Try Prompt:
              </span>
              {promptQuickIdeas.map((idea, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAiPrompt(idea)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-violet-600/20 border border-white/10 text-slate-300 truncate max-w-[320px] cursor-pointer"
                >
                  {idea}
                </button>
              ))}
            </div>
          </form>

          {/* WORKFLOW LAUNCHPAD (When no workflow created yet) OR INTERACTIVE CANVAS */}
          {!activeWorkflow ? (
            <div className="rounded-3xl bg-[#11131D]/90 border border-white/10 p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
                <div className="space-y-1">
                  <h2 className="font-display text-xl font-bold text-white">
                    Start Building Your First Automation Workflow
                  </h2>
                  <p className="text-xs text-slate-400 max-w-2xl">
                    Use Prompt-to-Workflow above, launch from a trade-tested Quick Template below, or open a Blank Canvas to drag &amp; connect nodes yourself.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCreateBlankCanvas}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4" />
                  Open Blank Canvas
                </button>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-mono-num uppercase tracking-wider text-violet-300">
                  Quick-Access Workflow Templates
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {availableTemplates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="rounded-2xl bg-[#07080D]/80 border border-white/10 hover:border-violet-400/40 p-5 flex flex-col justify-between gap-4 transition-colors"
                    >
                      <div className="space-y-2">
                        <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-200">
                          {tpl.category}
                        </span>
                        <h3 className="font-display text-base font-bold text-slate-100">
                          {tpl.name}
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {tpl.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLaunchTemplate(tpl)}
                        className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-violet-600 border border-white/10 hover:border-violet-500 text-xs font-semibold text-white cursor-pointer transition-colors"
                      >
                        Use This Template →
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl bg-[#07080D] border border-white/10 overflow-hidden flex flex-col lg:flex-row min-h-[650px] relative">
              {/* FLOATING LEFT NODE PALETTE (Reference Inspired: Core / Logic / Actions) */}
              <aside className="w-full lg:w-[220px] border-b lg:border-b-0 lg:border-r border-white/10 bg-[#11131D]/95 p-3 space-y-4 overflow-y-auto max-h-[660px] shrink-0">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <input
                    type="text"
                    value={activeWorkflow.name}
                    onChange={(e) =>
                      dataService.updateWorkflow(activeWorkflow.id, {
                        name: e.target.value,
                      })
                    }
                    aria-label="Workflow name"
                    className="w-full bg-transparent text-xs font-bold text-slate-100 focus:outline-none truncate"
                  />
                  {confirmDeleteWf ? (
                    <button
                      type="button"
                      onClick={() => {
                        dataService.deleteWorkflow(activeWorkflow.id);
                        setConfirmDeleteWf(false);
                        setSelectedNodeId(null);
                        pushToast({ title: 'Workflow deleted' });
                      }}
                      className="px-2 py-0.5 rounded bg-red-600 text-[10px] font-semibold text-white cursor-pointer shrink-0"
                    >
                      Confirm
                    </button>
                  ) : (
                    <button
                      type="button"
                      title="Delete Workflow"
                      onClick={() => setConfirmDeleteWf(true)}
                      className="text-slate-500 hover:text-red-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {WORKFLOW_PALETTE.map((group) => (
                  <div key={group.category} className="space-y-1.5">
                    <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-500 px-1">
                      {group.heading}
                    </p>
                    <div className="grid grid-cols-2 lg:grid-cols-1 gap-1">
                      {group.items.map((item) => {
                        const meta = nodeIconAndAccent(item.type);
                        const Icon = meta.icon;
                        return (
                          <button
                            key={item.type}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                'application/x-pocketdesk-wf-node',
                                item.type
                              );
                            }}
                            onClick={() => handleAddNodeToCanvas(item.type)}
                            className="w-full text-left px-2.5 py-2 rounded-xl bg-white/[0.02] hover:bg-white/[0.07] border border-transparent hover:border-white/10 flex items-center gap-2 text-xs text-slate-200 cursor-grab active:cursor-grabbing transition-colors"
                          >
                            <span
                              className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${meta.badgeClass}`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </span>
                            <span className="truncate font-medium">
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </aside>

              {/* CENTER DOT-GRID INTERACTIVE WORKFLOW CANVAS */}
              <div
                ref={canvasRef}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleCanvasDrop}
                onPointerDown={(e) => {
                  if (canvasTool === 'pan' || e.target === canvasRef.current) {
                    if (canvasTool === 'pan') {
                      dragStateRef.current = {
                        kind: 'pan',
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origPanX: panOffset.x,
                        origPanY: panOffset.y,
                      };
                    } else {
                      setSelectedNodeId(null);
                      setConnectingFrom(null);
                    }
                  }
                }}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(148, 163, 184, 0.22) 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
                className={`flex-1 relative overflow-auto min-h-[600px] select-none ${
                  canvasTool === 'pan' ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                {/* Connecting hint banner */}
                {connectingFrom && (
                  <div className="sticky top-3 left-1/2 -translate-x-1/2 z-30 w-fit mx-auto px-3.5 py-1.5 rounded-full bg-violet-600 text-white text-xs font-semibold shadow-lg flex items-center gap-2">
                    <span>Click any node&apos;s left input dot to connect</span>
                    <button
                      type="button"
                      onClick={() => setConnectingFrom(null)}
                      className="text-violet-200 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {/* Blank Canvas Empty Helper */}
                {activeWorkflow.nodes.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-6">
                    <div className="rounded-2xl bg-[#11131D]/90 border border-dashed border-white/20 px-6 py-5 text-center max-w-sm space-y-2 pointer-events-auto">
                      <p className="text-sm font-bold text-slate-100">
                        Blank Workflow Canvas
                      </p>
                      <p className="text-xs text-slate-400">
                        Drag nodes from the left palette onto this dot-grid, click any node to add it, or use Templates / AI Prompt above.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleAddNodeToCanvas('trigger', 70, 190)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/35 text-xs font-semibold text-emerald-200 cursor-pointer"
                      >
                        + Drop Start Trigger
                      </button>
                    </div>
                  </div>
                )}

                {/* Scaled & Panned Workspace Plane */}
                <div
                  style={{
                    transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom})`,
                    transformOrigin: '0 0',
                    width: '1500px',
                    height: '860px',
                  }}
                  className="relative"
                >
                  {/* SVG Bezier Wires */}
                  <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible">
                    {activeWorkflow.edges.map((edge) => {
                      const src = activeWorkflow.nodes.find(
                        (n) => n.id === edge.sourceId
                      );
                      const dst = activeWorkflow.nodes.find(
                        (n) => n.id === edge.targetId
                      );
                      if (!src || !dst) return null;

                      const p1 = getOutputAnchor(src, edge.sourceBranch);
                      const p2 = getInputAnchor(dst);
                      const dx = Math.max(60, Math.abs(p2.x - p1.x) * 0.5);
                      const d = `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${
                        p2.x - dx
                      } ${p2.y}, ${p2.x} ${p2.y}`;
                      const midX = (p1.x + p2.x) / 2;
                      const midY = (p1.y + p2.y) / 2;
                      const highlighted =
                        activeTestNodeId === src.id ||
                        activeTestNodeId === dst.id;

                      return (
                        <g key={edge.id}>
                          <path
                            d={d}
                            fill="none"
                            stroke={highlighted ? '#10B981' : '#64748B'}
                            strokeOpacity={highlighted ? 0.95 : 0.55}
                            strokeWidth={highlighted ? 2.8 : 2}
                          />
                          <g
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveEdge(edge.id);
                            }}
                            className="pointer-events-auto cursor-pointer opacity-70 hover:opacity-100"
                          >
                            <circle
                              cx={midX}
                              cy={midY}
                              r={9}
                              fill="#11131D"
                              stroke="#475569"
                              strokeWidth={1}
                            />
                            <text
                              x={midX}
                              y={midY + 3.5}
                              textAnchor="middle"
                              fontSize="10"
                              fill="#CBD5E1"
                            >
                              ×
                            </text>
                          </g>
                        </g>
                      );
                    })}
                  </svg>

                  {/* Nodes */}
                  {activeWorkflow.nodes.map((node) => {
                    const selected = selectedNodeId === node.id;
                    const testing = activeTestNodeId === node.id;
                    const meta = nodeIconAndAccent(node.type);
                    const Icon = meta.icon;

                    // Sticky Note style (matching yellow sticky notes in screenshot)
                    if (node.type === 'note') {
                      return (
                        <div
                          key={node.id}
                          style={{
                            left: node.x,
                            top: node.y,
                            width: NODE_WIDTH,
                          }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setSelectedNodeId(node.id);
                            if (canvasTool === 'select') {
                              dragStateRef.current = {
                                kind: 'node',
                                nodeId: node.id,
                                startClientX: e.clientX,
                                startClientY: e.clientY,
                                origX: node.x,
                                origY: node.y,
                              };
                            }
                          }}
                          className={`absolute rounded-2xl bg-amber-300/15 border p-3.5 shadow-lg backdrop-blur-md cursor-move ${
                            selected
                              ? 'border-amber-300 ring-2 ring-amber-400/40'
                              : 'border-amber-400/35'
                          }`}
                        >
                          <p className="text-xs leading-relaxed text-amber-100">
                            {node.config.noteText || node.label}
                          </p>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={node.id}
                        style={{
                          left: node.x,
                          top: node.y,
                          width: NODE_WIDTH,
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          if (connectingFrom) {
                            handleCompleteWire(node.id);
                            return;
                          }
                          setSelectedNodeId(node.id);
                          if (canvasTool === 'select') {
                            dragStateRef.current = {
                              kind: 'node',
                              nodeId: node.id,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origX: node.x,
                              origY: node.y,
                            };
                          }
                        }}
                        className={`absolute rounded-2xl bg-[#131724] border p-3 shadow-xl transition-shadow cursor-move ${
                          testing
                            ? 'border-emerald-400 ring-2 ring-emerald-400/50'
                            : selected
                            ? 'border-violet-400 ring-2 ring-violet-500/40'
                            : 'border-white/15 hover:border-white/30'
                        }`}
                      >
                        {/* Left Input Port Dot */}
                        {node.type !== 'trigger' && (
                          <button
                            type="button"
                            title="Connect incoming wire here"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCompleteWire(node.id);
                            }}
                            className={`absolute -left-2 top-[35px] w-3.5 h-3.5 rounded-full border-2 cursor-pointer transition-transform ${
                              connectingFrom
                                ? 'bg-emerald-400 border-slate-950 scale-125'
                                : 'bg-[#07080D] border-slate-400 hover:border-violet-400'
                            }`}
                          />
                        )}

                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${meta.badgeClass}`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-100 truncate">
                              {node.label}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {node.subtitle || node.type}
                            </p>
                          </div>
                        </div>

                        {/* Branch rows for If / Else (matching reference screenshot!) */}
                        {node.type === 'if_else' ? (
                          <div className="mt-3 space-y-1.5">
                            {(node.config.branches || ['True', 'False']).map(
                              (branch) => (
                                <div
                                  key={branch}
                                  className="relative rounded-lg bg-[#090B11] border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 flex items-center justify-between"
                                >
                                  <span className="truncate">{branch}</span>
                                  <button
                                    type="button"
                                    title={`Wire "${branch}" branch`}
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setConnectingFrom({
                                        nodeId: node.id,
                                        branch,
                                      });
                                    }}
                                    className={`-mr-4 w-3.5 h-3.5 rounded-full border-2 cursor-pointer ${
                                      connectingFrom?.nodeId === node.id &&
                                      connectingFrom?.branch === branch
                                        ? 'bg-violet-400 border-white scale-125'
                                        : 'bg-[#07080D] border-violet-400/70 hover:bg-violet-500'
                                    }`}
                                  />
                                </div>
                              )
                            )}
                          </div>
                        ) : (
                          node.type !== 'end' && (
                            <button
                              type="button"
                              title="Click to wire to next node"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                setConnectingFrom({ nodeId: node.id });
                              }}
                              className={`absolute -right-2 top-[35px] w-3.5 h-3.5 rounded-full border-2 cursor-pointer transition-transform ${
                                connectingFrom?.nodeId === node.id
                                  ? 'bg-violet-400 border-white scale-125'
                                  : 'bg-[#07080D] border-slate-400 hover:border-violet-400'
                              }`}
                            />
                          )
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Test Run Log Overlay */}
                {testLog.length > 0 && (
                  <div className="absolute bottom-16 right-4 z-20 w-72 rounded-2xl bg-[#11131D]/95 border border-emerald-500/35 p-3 shadow-2xl space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-300">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Workflow Trace
                      </span>
                      <button
                        type="button"
                        onClick={() => setTestLog([])}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="space-y-1 max-h-36 overflow-y-auto font-mono-num text-[10px] text-slate-300">
                      {testLog.map((line, i) => (
                        <p key={i}>• {line}</p>
                      ))}
                    </div>
                  </div>
                )}

                {/* BOTTOM FLOATING TOOLBAR (Exact Reference Layout) */}
                <div className="sticky bottom-4 left-1/2 -translate-x-1/2 w-fit mx-auto z-20 inline-flex items-center gap-1 rounded-2xl bg-[#161926]/95 border border-white/15 px-2 py-1.5 shadow-2xl backdrop-blur-xl">
                  <button
                    type="button"
                    title="Hand / Pan Canvas"
                    onClick={() => setCanvasTool('pan')}
                    className={`p-2 rounded-xl cursor-pointer ${
                      canvasTool === 'pan'
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Hand className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    title="Select & Move Nodes"
                    onClick={() => setCanvasTool('select')}
                    className={`p-2 rounded-xl cursor-pointer ${
                      canvasTool === 'select'
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <MousePointer2 className="w-4 h-4" />
                  </button>
                  <div className="w-px h-5 bg-white/10 mx-1" />
                  <button
                    type="button"
                    title="Undo"
                    disabled={undoStack.length === 0}
                    onClick={handleUndo}
                    className="p-2 rounded-xl text-slate-300 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    title="Redo"
                    disabled={redoStack.length === 0}
                    onClick={handleRedo}
                    className="p-2 rounded-xl text-slate-300 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    <Redo2 className="w-4 h-4" />
                  </button>
                  <div className="w-px h-5 bg-white/10 mx-1" />
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() =>
                      setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(1))))
                    }
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono-num text-[11px] text-slate-300 px-1">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() =>
                      setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))
                    }
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* RIGHT NODE CONFIG INSPECTOR */}
              {selectedNode && (
                <aside className="w-full lg:w-[295px] border-t lg:border-t-0 lg:border-l border-white/10 bg-[#11131D]/95 p-4 space-y-4 overflow-y-auto max-h-[660px] shrink-0">
                  <div className="flex items-center justify-between pb-2 border-b border-white/10">
                    <div>
                      <p className="text-[10px] font-mono-num uppercase text-violet-300">
                        {selectedNode.subtitle || selectedNode.type}
                      </p>
                      <h3 className="font-display text-sm font-bold text-white">
                        Node Settings
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedNodeId(null)}
                      className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Node Label
                      </label>
                      <input
                        type="text"
                        value={selectedNode.label}
                        onChange={(e) =>
                          updateSelectedNode({ label: e.target.value })
                        }
                        className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-xs text-slate-100"
                      />
                    </div>

                    {selectedNode.type === 'trigger' && (
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Trigger Event
                        </label>
                        <select
                          value={selectedNode.config.triggerEvent || 'missed_call'}
                          onChange={(e) =>
                            updateSelectedNode({
                              config: {
                                ...selectedNode.config,
                                triggerEvent: e.target.value as NonNullable<
                                  WorkflowNode['config']['triggerEvent']
                                >,
                              },
                            })
                          }
                          className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-xs text-slate-100"
                        >
                          <option value="missed_call">Missed Call Detected</option>
                          <option value="quote_submitted">
                            Quote / Website Form Submitted
                          </option>
                          <option value="appointment_booked">
                            Appointment Booked
                          </option>
                          <option value="tag_added">Contact Tag Applied</option>
                          <option value="manual">Manual / Quick Launch</option>
                        </select>
                      </div>
                    )}

                    {selectedNode.type === 'note' && (
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Note Content
                        </label>
                        <textarea
                          rows={4}
                          value={selectedNode.config.noteText || ''}
                          onChange={(e) =>
                            updateSelectedNode({
                              config: {
                                ...selectedNode.config,
                                noteText: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-xl bg-[#07080D] border border-amber-400/35 p-3 text-xs text-amber-100 resize-none"
                        />
                      </div>
                    )}

                    {selectedNode.type === 'wait' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            Duration
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={selectedNode.config.waitAmount ?? 48}
                            onChange={(e) =>
                              updateSelectedNode({
                                config: {
                                  ...selectedNode.config,
                                  waitAmount: Number(e.target.value) || 1,
                                },
                              })
                            }
                            className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 font-mono-num text-xs text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            Unit
                          </label>
                          <select
                            value={selectedNode.config.waitUnit || 'hours'}
                            onChange={(e) =>
                              updateSelectedNode({
                                config: {
                                  ...selectedNode.config,
                                  waitUnit: e.target.value as
                                    | 'seconds'
                                    | 'minutes'
                                    | 'hours'
                                    | 'days',
                                },
                              })
                            }
                            className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-xs text-slate-100"
                          >
                            <option value="seconds">Seconds</option>
                            <option value="minutes">Minutes</option>
                            <option value="hours">Hours</option>
                            <option value="days">Days</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {selectedNode.type === 'if_else' && (
                      <div className="space-y-2">
                        <label className="block text-[11px] text-slate-400">
                          Branch Routes (1 per line)
                        </label>
                        <textarea
                          rows={4}
                          value={(selectedNode.config.branches || []).join('\n')}
                          onChange={(e) =>
                            updateSelectedNode({
                              config: {
                                ...selectedNode.config,
                                branches: e.target.value
                                  .split('\n')
                                  .map((b) => b.trim())
                                  .filter(Boolean),
                              },
                            })
                          }
                          className="w-full rounded-xl bg-[#07080D] border border-white/15 p-2.5 text-xs text-slate-100 resize-none"
                        />
                      </div>
                    )}

                    {selectedNode.type === 'assign_tag' && (
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Tag Name
                        </label>
                        <input
                          type="text"
                          value={selectedNode.config.tagName || ''}
                          onChange={(e) =>
                            updateSelectedNode({
                              config: {
                                ...selectedNode.config,
                                tagName: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-xs text-slate-100"
                        />
                      </div>
                    )}

                    {selectedNode.type === 'create_task' && (
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Task Title
                        </label>
                        <input
                          type="text"
                          value={selectedNode.config.taskTitle || ''}
                          onChange={(e) =>
                            updateSelectedNode({
                              config: {
                                ...selectedNode.config,
                                taskTitle: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-xs text-slate-100"
                        />
                      </div>
                    )}

                    {selectedNode.type === 'webhook' && (
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Webhook URL
                        </label>
                        <input
                          type="url"
                          value={selectedNode.config.webhookUrl || ''}
                          onChange={(e) =>
                            updateSelectedNode({
                              config: {
                                ...selectedNode.config,
                                webhookUrl: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 font-mono-num text-xs text-slate-100"
                        />
                      </div>
                    )}

                    {selectedNode.type === 'send_email' && (
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Gmail Subject
                        </label>
                        <input
                          type="text"
                          value={selectedNode.config.subject || ''}
                          onChange={(e) =>
                            updateSelectedNode({
                              config: {
                                ...selectedNode.config,
                                subject: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-xs text-slate-100"
                        />
                      </div>
                    )}

                    {(selectedNode.type === 'ai_agent' ||
                      selectedNode.type === 'approval' ||
                      selectedNode.type === 'send_sms' ||
                      selectedNode.type === 'send_email') && (
                      <div className="space-y-1.5">
                        <label className="block text-[11px] text-slate-400">
                          {selectedNode.type === 'ai_agent'
                            ? 'AI Agent Instructions'
                            : selectedNode.type === 'approval'
                            ? 'Approval Note'
                            : 'Message Template'}
                        </label>
                        <textarea
                          rows={4}
                          value={selectedNode.config.promptOrMessage || ''}
                          onChange={(e) =>
                            updateSelectedNode({
                              config: {
                                ...selectedNode.config,
                                promptOrMessage: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-xl bg-[#07080D] border border-white/15 p-3 text-xs text-slate-100 resize-none"
                        />
                        {(selectedNode.type === 'send_sms' ||
                          selectedNode.type === 'send_email') && (
                          <div className="flex flex-wrap gap-1">
                            {[
                              '{{business_name}}',
                              '{{booking_url}}',
                              '{{review_link}}',
                            ].map((tok) => (
                              <button
                                key={tok}
                                type="button"
                                onClick={() =>
                                  updateSelectedNode({
                                    config: {
                                      ...selectedNode.config,
                                      promptOrMessage: `${
                                        selectedNode.config.promptOrMessage || ''
                                      } ${tok}`.trim(),
                                    },
                                  })
                                }
                                className="px-2 py-0.5 rounded bg-white/5 hover:bg-violet-600/25 border border-white/10 font-mono-num text-[10px] text-violet-200 cursor-pointer"
                              >
                                {tok}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => handleDeleteNode(selectedNode.id)}
                      className="w-full py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-xs font-medium text-red-300 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Node
                    </button>
                  </div>
                </aside>
              )}
            </div>
          )}
        </>
      )}

      {/* QUICK-ACCESS TEMPLATES MODAL */}
      {templatesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="max-w-4xl w-full rounded-3xl bg-[#11131D] border border-white/15 p-6 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Workflow Templates
                </h2>
                <p className="text-xs text-slate-400">
                  Launch any ready-made workflow into the visual canvas in one click.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTemplatesOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {availableTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-2xl bg-[#07080D] border border-white/10 hover:border-violet-400/40 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-200">
                      {tpl.category}
                    </span>
                    <h3 className="font-display text-sm font-bold text-slate-100">
                      {tpl.name}
                    </h3>
                    <p className="text-xs text-slate-400">{tpl.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLaunchTemplate(tpl)}
                    className="w-full py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Load Template
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* WORKFLOW JSON / CODE MODAL */}
      {codeModalOpen && activeWorkflow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="max-w-2xl w-full rounded-3xl bg-[#11131D] border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white inline-flex items-center gap-2">
                <Code2 className="w-4 h-4 text-violet-300" />
                Workflow Schema JSON — {activeWorkflow.name}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      JSON.stringify(activeWorkflow, null, 2)
                    );
                    setCopiedJson(true);
                    window.setTimeout(() => setCopiedJson(false), 1600);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedJson ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy JSON
                </button>
                <button
                  type="button"
                  onClick={() => setCodeModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="rounded-2xl bg-[#07080D] border border-white/10 p-4 font-mono-num text-[11px] text-emerald-300 overflow-auto max-h-[60vh]">
              {JSON.stringify(
                {
                  name: activeWorkflow.name,
                  status: activeWorkflow.status,
                  nodes: activeWorkflow.nodes,
                  edges: activeWorkflow.edges,
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
