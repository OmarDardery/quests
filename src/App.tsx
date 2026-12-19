import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrainDumpSheet } from "./components/BrainDumpSheet";
import { BootRecovery } from "./components/BootRecovery";
import { ListEditor } from "./components/ListEditor";
import { PlanSheet } from "./components/PlanSheet";
import { AddDefaults, QuickAdd } from "./components/QuickAdd";
import { TabBar } from "./components/TabBar";
import { startFocus } from "./engine/focus";
import { TaskEditor } from "./components/TaskEditor";
import { Walkthrough } from "./components/Walkthrough";
import { Setup } from "./components/Setup";
import { plannerSetup } from "./engine/setup";
import { actions, isDoneOn, markPlanned, overdue, toggleNoteLine, upsertNote } from "./engine";
import { useApp } from "./hooks/useApp";
import { capsuleApi } from "./lib/bridge";
import { TabId, Task, TaskList, UpsertTaskPayload } from "./types/quests";
import { ListPage, ListTarget } from "./views/ListPage";
import { ListsView } from "./views/ListsView";
import { SettingsPage } from "./views/SettingsPage";
import { ViewCtx } from "./views/shared";
import { NotePage } from "./views/NotePage";
import { NotesView } from "./views/NotesView";
import { TodayView } from "./views/TodayView";
import { UpcomingView } from "./views/UpcomingView";
import { sleepConflict } from "./engine/planner";

type Route = { kind: "list"; target: ListTarget } | { kind: "settings" };

export default function App() {
  const app = useApp();
  const [tab, setTab] = useState<TabId>("today");
  const [route, setRoute] = useState<Route | null>(null);
  const [adding, setAdding] = useState<AddDefaults | null>(null);
  const [editing, setEditing] = useState<{ task: Task | null; draft: UpsertTaskPayload | null } | null>(null);
  const [listEdit, setListEdit] = useState<{ list: TaskList | null } | null>(null);
  const [note, setNote] = useState<{ id: string | null; over: boolean; key: number } | null>(null);
  const [dumping, setDumping] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [help, setHelp] = useState(false);
  const [plannerSetupOpen, setPlannerSetupOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [tab]);

  // A "Plan tomorrow" notification or island alert was tapped.
  const { openRequest, clearOpenRequest } = app;
  useEffect(() => {
    if (openRequest !== "plan") return;
    clearOpenRequest();
    setPlanning(true);
  }, [openRequest, clearOpenRequest]);

  const state = app.state;
  const today = app.today;
  const lists = useMemo(() => new Map((state?.lists ?? []).map((l) => [l.id, l])), [state?.lists]);

  const toggle = useCallback(
    (t: Task) => {
      if (isDoneOn(t, today)) app.act((s, now) => actions.uncompleteTask(s, now, t.id));
      else app.act((s, now) => actions.completeTask(s, now, t.id), { undoLabel: t.title });
    },
    [app, today],
  );
  const sleepCheck = useCallback((date: string, time: string) => (app.state ? sleepConflict(app.state, date, time) : null), [app.state]);
  const remove = useCallback((t: Task) => app.act((s, now) => actions.deleteTask(s, now, t.id), { undoLabel: `Deleted “${t.title}”` }), [app]);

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
    onOpenOverlay: async () => {
      await capsuleApi.openOverlaySettings();
    },
    onKeepRunning: async () => {
      await capsuleApi.requestBatteryExemption();
    },
  };

  if (app.loading) {
    return (
      <div className="loading">
        <motion.img src="/icon.svg" alt="" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} />
      </div>
    );
  }
  if (app.bootError) return <BootRecovery error={app.bootError.message} raw={app.bootError.raw} onStartOver={app.startOver} />;
  if (app.needsOnboarding || !state) {
    return (
      <>
        <Setup kind="first" capsule={app.capsuleStatus} {...permissionHandlers} onFinish={app.finishSetup} onHelp={() => setHelp(true)} />
        <AnimatePresence>
          {help && (
            <motion.div key="help" className="overlay" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 40 }}>
              <Walkthrough onClose={() => setHelp(false)} />
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  const ctx: ViewCtx = {
    app,
    today,
    lists,
    toggle,
    open: (t) => setEditing({ task: t, draft: null }),
    remove,
    add: (d) => setAdding(d),
  };
  const lateCount = overdue(state, app.now).length;
  const taskCountIn = (id: string) => state.tasks.filter((t) => t.listId === id).length;
  const addDefaults = (): AddDefaults => {
    if (route?.kind === "list" && route.target.kind === "list") return { date: null, listId: route.target.id };
    return { date: tab === "upcoming" ? null : today, listId: null };
  };

  return (
    <div className="app">
      <div className="page" ref={scroller}>
          <motion.div
            key={tab}
            className="page__content"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            {tab === "today" && <TodayView {...ctx} onSettings={() => setRoute({ kind: "settings" })} onPlannerSetup={() => setPlannerSetupOpen(true)} />}
            {tab === "upcoming" && <UpcomingView {...ctx} onPlan={() => setPlanning(true)} />}
            {tab === "lists" && (
              <ListsView
                {...ctx}
                onOpenList={(id) => setRoute({ kind: "list", target: { kind: "list", id } })}
                onOpenSmart={(which) => setRoute({ kind: "list", target: { kind: "smart", which } })}
                onToday={() => setTab("today")}
                onNewList={() => setListEdit({ list: null })}
              />
            )}
            {tab === "notes" && <NotesView {...ctx} onOpenNote={(id) => setNote({ id, over: false, key: Date.now() })} />}
          </motion.div>
      </div>

      <AnimatePresence>
        {route?.kind === "list" && (
          <ListPage key="list" {...ctx} target={route.target} onBack={() => setRoute(null)} onEditList={(l) => setListEdit({ list: l })} />
        )}
        {route?.kind === "settings" && (
          <SettingsPage key="settings" {...ctx} onBack={() => setRoute(null)} onHelp={() => setHelp(true)} onBrainDump={() => setDumping(true)} />
        )}
      </AnimatePresence>

      <TabBar
        hidden={route?.kind === "settings" || !!note}
        active={tab}
        badge={lateCount}
        onSelect={(t) => {
          setRoute(null);
          setNote(null);
          setTab(t);
        }}
        onAdd={() => setAdding(addDefaults())}
      />

      <AnimatePresence>
        {(app.undo || app.toast) && (
          <motion.div
            key={app.undo ? "undo" : app.toast}
            className="toast"
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 500, damping: 36 }}
          >
            <span className="ellipsis">{app.undo ? (app.undo.label.startsWith("Deleted") ? app.undo.label : `Completed “${app.undo.label}”`) : app.toast}</span>
            {app.undo && (
              <button type="button" onClick={app.undoLast}>
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <QuickAdd
        open={!!adding}
        defaults={adding ?? { date: today, listId: null }}
        lists={state.lists}
        today={today}
        sleepCheck={sleepCheck}
        onClose={() => setAdding(null)}
        onAdd={(p) => !!app.act((s, now) => actions.upsertTask(s, now, p))}
        onMore={(p) => {
          setAdding(null);
          setEditing({ task: null, draft: p });
        }}
        onBrainDump={() => {
          setAdding(null);
          setDumping(true);
        }}
      />

      <TaskEditor
        open={!!editing}
        task={editing?.task ? state.tasks.find((t) => t.id === editing.task!.id) ?? editing.task : null}
        draft={editing?.draft ?? null}
        lists={state.lists}
        today={today}
        sleepCheck={sleepCheck}
        onClose={() => setEditing(null)}
        onSave={(p) => !!app.act((s, now) => actions.upsertTask(s, now, p), { toast: p.id ? undefined : "Task added" })}
        onDelete={(id) => {
          const t = state.tasks.find((x) => x.id === id);
          if (t) remove(t);
        }}
        notes={state.notes}
        onOpenNote={(id) => setNote({ id, over: true, key: Date.now() })}
        onCreateNote={(title) => {
          const r = app.act((s, now) => upsertNote(s, now, { id: null, title, body: "" }));
          return r ? (r as ReturnType<typeof upsertNote>).id : null;
        }}
        onToggleNoteLine={(id, line) => app.act((s, now) => toggleNoteLine(s, now, id, line))}
        dndAllowed={app.capsuleStatus?.supported ? !!app.capsuleStatus.dndAllowed : true}
        onAllowDnd={() => void capsuleApi.openDndSettings()}
        onFocus={(id) => {
          const r = app.act((s, now) => ({ state: startFocus(s, now.getTime(), id), events: [] }));
          if (r?.state.focus) app.setToast(`Focus · ${r.state.focus.minutes} min`);
        }}
      />

      <AnimatePresence>
        {note && (
          <NotePage
            key={note.key}
            {...ctx}
            noteId={note.id}
            over={note.over}
            back={note.over ? "Task" : "Notes"}
            onBack={() => setNote(null)}
          />
        )}
      </AnimatePresence>

      <ListEditor
        open={!!listEdit}
        list={listEdit?.list ?? null}
        taskCount={listEdit?.list ? taskCountIn(listEdit.list.id) : 0}
        onClose={() => setListEdit(null)}
        onSave={(p) => !!app.act((s, now) => actions.upsertList(s, now, p))}
        onDelete={(id) => {
          app.act((s, now) => actions.deleteList(s, now, id), { undoLabel: "Deleted list" });
          setRoute(null);
        }}
      />

      <PlanSheet
        open={planning}
        app={app}
        onClose={() => {
          // Looking over tomorrow counts as planning it: the evening prompt and Live Update stop for tonight.
          setPlanning(false);
          app.act((s, now) => markPlanned(s, now));
        }}
      />

      <BrainDumpSheet
        open={dumping}
        state={state}
        today={today}
        capsule={app.capsuleStatus}
        onClose={() => setDumping(false)}
        onImport={(tasks) =>
          app.act((s, now) => tasks.reduce((acc, t) => actions.upsertTask(acc.state, now, t), { state: s, events: [] } as ReturnType<typeof actions.upsertTask>), {
            toast: `${tasks.length} task${tasks.length === 1 ? "" : "s"} added`,
          })
        }
      />

      <AnimatePresence>
        {help && (
          <motion.div key="help" className="overlay" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 40 }}>
            <Walkthrough onClose={() => setHelp(false)} />
          </motion.div>
        )}
        {plannerSetupOpen && (
          <motion.div key="planner-setup" className="overlay" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 40 }}>
            <Setup
              kind="planner"
              capsule={app.capsuleStatus}
              {...permissionHandlers}
              initialPlanner={state.settings.planner}
              onClose={() => setPlannerSetupOpen(false)}
              onFinish={(d) => {
                setPlannerSetupOpen(false);
                app.act((s, now) => plannerSetup(s, now, d), { toast: d.settings.planner.enabled ? "Day planner is on" : undefined });
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
