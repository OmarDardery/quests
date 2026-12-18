import { useCallback, useMemo, useState } from "react";
import { AiAssistSheet, AiRequest } from "./components/AiAssistSheet";
import { BootRecovery } from "./components/BootRecovery";
import { FocusBar, FocusOverlay } from "./components/Focus";
import { ProjectEditor } from "./components/ProjectEditor";
import { TabBar } from "./components/TabBar";
import { TaskHandlers } from "./components/TaskCard";
import { TaskDefaults, TaskEditor } from "./components/TaskEditor";
import { Walkthrough } from "./components/Walkthrough";
import { ActionResult, actions, cycleDay, overdue } from "./engine";
import { useApp } from "./hooks/useApp";
import { useFocusSession } from "./hooks/useFocusSession";
import { capsuleApi } from "./lib/bridge";
import { Project, TabId, Task, UpsertTaskPayload } from "./types/quests";
import { ProjectsView } from "./views/ProjectsView";
import { SettingsView } from "./views/SettingsView";
import { TodayView } from "./views/TodayView";
import { UpcomingView } from "./views/UpcomingView";
import { ViewCtx } from "./views/shared";

export default function App() {
  const app = useApp();
  const [tab, setTab] = useState<TabId>("today");
  const [editing, setEditing] = useState<{ task: Task | null; defaults: TaskDefaults } | null>(null);
  const [project, setProject] = useState<{ p: Project | null } | null>(null);
  const [ai, setAi] = useState<AiRequest | null>(null);
  const [help, setHelp] = useState(false);

  const { state, act } = app;

  const focus = useFocusSession({
    focusCapsuleEnabled: state?.settings.focusCapsuleEnabled ?? true,
    onFocusComplete: async (taskId, minutes) => {
      act((s, n) => actions.completeFocusSession(s, n, taskId, minutes), { toast: `${minutes} min of focus logged` });
    },
  });

  const today = state ? cycleDay(app.now, state.settings.dailyResetHour) : "";

  const openTask = useCallback(
    (task: Task | null, d: Partial<TaskDefaults> = {}) =>
      setEditing({
        task,
        defaults: { kind: d.kind ?? "todo", projectId: d.projectId ?? null, dueDate: d.dueDate === undefined ? today : d.dueDate },
      }),
    [today]
  );

  const taskHandlers: TaskHandlers = useMemo(
    () => ({
      onToggle: (t: Task) =>
        t.completedAt
          ? act((s, n) => actions.uncompleteTask(s, n, t.id))
          : act((s, n) => actions.completeTask(s, n, t.id), { undoLabel: t.title }),
      onStep: (id: string, delta: number) => act((s, n) => actions.stepTask(s, n, id, delta)),
      onToggleChecklist: (taskId: string, itemId: string) => act((s, n) => actions.toggleChecklist(s, n, taskId, itemId)),
      onFocus: (t: Task) => void focus.startFocus(t),
      onEdit: (t: Task) => openTask(t),
    }),
    [act, focus.startFocus, openTask]
  );

  const badges = useMemo(() => {
    if (!state) return {};
    return { today: overdue(state, app.now).length } satisfies Partial<Record<TabId, number>>;
  }, [state, app.now]);

  if (app.loading) {
    return (
      <div className="loading">
        Quests<span className="dot">.</span>
      </div>
    );
  }

  if (app.bootError) {
    return <BootRecovery error={app.bootError.message} raw={app.bootError.raw} onStartOver={app.startOver} />;
  }

  const permissionHandlers = {
    onRequestNotifications: async () => {
      app.setCapsuleStatus(await capsuleApi.requestPermissions());
    },
    onOpenExactAlarms: async () => {
      await capsuleApi.openExactAlarmSettings();
    },
    onOpenLiveUpdates: async () => {
      await capsuleApi.openLiveUpdateSettings();
    },
  };

  if (app.needsOnboarding || !state) {
    return <Walkthrough mode="setup" capsule={app.capsuleStatus} {...permissionHandlers} onFinish={app.finishOnboarding} />;
  }

  const ctx: ViewCtx = {
    app,
    today,
    openTask,
    openProject: (p) => setProject({ p }),
    openAi: setAi,
    openHelp: () => setHelp(true),
    taskHandlers,
  };

  const focusTask = focus.session?.questId ? state.tasks.find((t) => t.id === focus.session?.questId) ?? null : null;

  return (
    <div className="app">
      <main className="main" key={tab}>
        {tab === "today" && <TodayView {...ctx} />}
        {tab === "upcoming" && <UpcomingView {...ctx} />}
        {tab === "projects" && <ProjectsView {...ctx} />}
        {tab === "settings" && <SettingsView {...ctx} />}
      </main>

      {focus.session && !focus.overlayOpen && (
        <FocusBar session={focus.session} onExpand={() => focus.setOverlayOpen(true)} onTogglePause={() => void focus.togglePause()} />
      )}

      {app.toast && !focus.session && (
        <div className="toast" role="status">
          <span>{app.toast}</span>
        </div>
      )}
      {app.undo && !app.toast && !focus.session && (
        <div className="toast" role="status">
          <span className="ellipsis">Done · {app.undo.label}</span>
          <button type="button" onClick={app.undoLast}>
            Undo
          </button>
        </div>
      )}

      <TabBar active={tab} onSelect={setTab} badges={badges} />

      <FocusOverlay
        session={focus.session}
        open={focus.overlayOpen}
        task={focusTask}
        onMinimize={() => focus.setOverlayOpen(false)}
        onTogglePause={() => void focus.togglePause()}
        onComplete={() => void focus.completeNow()}
        onStop={() => void focus.stopFocus()}
        onToggleChecklist={(t, c) => act((s, n) => actions.toggleChecklist(s, n, t, c))}
      />

      <TaskEditor
        open={!!editing}
        initial={editing?.task ?? null}
        defaults={editing?.defaults ?? { kind: "todo", projectId: null, dueDate: today }}
        projects={state.projects}
        today={today}
        onClose={() => setEditing(null)}
        onSave={(p: UpsertTaskPayload) => !!act((s, n) => actions.upsertTask(s, n, p), { toast: p.id ? "Saved" : "Task added" })}
        onDelete={(id) => act((s, n) => actions.deleteTask(s, n, id), { toast: "Task deleted" })}
        onBreakdown={(title, notes, apply) => setAi({ mode: "breakdown", title, notes, apply })}
      />

      <ProjectEditor
        open={!!project}
        initial={project?.p ?? null}
        onClose={() => setProject(null)}
        onSave={(p) => !!act((s, n) => actions.upsertProject(s, n, p), { toast: p.id ? "Saved" : "Project added" })}
        onDelete={(id) => act((s, n) => actions.deleteProject(s, n, id), { toast: "Project deleted" })}
      />

      <AiAssistSheet
        request={ai}
        state={state}
        now={app.now}
        today={today}
        onClose={() => setAi(null)}
        onImport={(list) => {
          act(
            (s, n) => list.reduce<ActionResult>((acc, t) => actions.upsertTask(acc.state, n, t), { state: s, events: [] }),
            { toast: `${list.length} task${list.length === 1 ? "" : "s"} added` }
          );
        }}
      />

      {help && <Walkthrough mode="replay" capsule={app.capsuleStatus} onFinish={() => setHelp(false)} onClose={() => setHelp(false)} />}
    </div>
  );
}
