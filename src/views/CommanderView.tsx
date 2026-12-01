import { useState } from "react";
import { Bell, CalendarDays, Check, Download, Radio, ShieldCheck, Upload } from "lucide-react";
import { AppSettings, AppState, CapsuleStatus } from "../types/quests";

interface CommanderViewProps {
  state: AppState;
  capsuleStatus: CapsuleStatus | null;
  onClaimCheckIn: () => void;
  onRequestCapsulePermissions: () => void;
  onOpenLiveUpdateSettings: () => void;
  onTestFocusCapsule: () => void;
  onSaveSettings: (settings: AppSettings, commanderName: string | null) => void;
  onExportJson: () => Promise<string | null>;
  onImportJson: (json: string) => Promise<unknown>;
}

export function CommanderView({
  state,
  capsuleStatus,
  onClaimCheckIn,
  onRequestCapsulePermissions,
  onOpenLiveUpdateSettings,
  onTestFocusCapsule,
  onSaveSettings,
  onExportJson,
  onImportJson,
}: CommanderViewProps) {
  const [nameInput, setNameInput] = useState(state.profile.commanderName);
  const [resetHour, setResetHour] = useState(state.settings.dailyResetHour);
  const [dailyCapsule, setDailyCapsule] = useState(state.settings.dailyCapsuleEnabled);
  const [focusCapsule, setFocusCapsule] = useState(state.settings.focusCapsuleEnabled);
  const [backupText, setBackupText] = useState("");
  const [showBackup, setShowBackup] = useState(false);

  const checkInClaimedToday = state.profile.lastCheckInCycle === state.lastDailyCycle;

  return (
    <>
      <section className="hud-card glow">
        <div className="section-header">
          <h2 className="section-title">
            <CalendarDays size={14} /> 7-Day Check-In
          </h2>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={checkInClaimedToday}
            onClick={onClaimCheckIn}
          >
            {checkInClaimedToday ? (
              <>
                <Check size={13} /> Claimed
              </>
            ) : (
              "Claim Today"
            )}
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            gap: 5,
            marginTop: 10,
          }}
        >
          {[1, 2, 3, 4, 5, 6, 7].map((day) => {
            const claimed = state.profile.checkInDay >= day;
            const label = day === 3 ? "1 Tkt" : day === 5 ? "Shield" : day === 7 ? "2 Tkt" : `+${day * 15}`;
            return (
              <div
                key={day}
                className={`chest-node ${claimed ? "claimed" : ""}`}
                style={{ padding: "7px 2px" }}
              >
                <span className="tabular" style={{ fontSize: 10, fontWeight: 700 }}>
                  D{day}
                </span>
                <span style={{ fontSize: 9.5 }}>{label}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="hud-card" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        <div style={{ textAlign: "center" }}>
          <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-primary)" }}>
            {state.profile.totalQuestsCompleted}
          </div>
          <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Completed</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-secondary)" }}>
            {state.profile.totalFocusMinutes}m
          </div>
          <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Focus Time</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-streak)" }}>
            {state.profile.bestStreak}d
          </div>
          <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Best Streak</div>
        </div>
      </section>

      <section className="hud-card">
        <div className="section-header">
          <h3 className="section-title">
            <Radio size={14} /> Android Capsule Notifications
          </h3>
          <span className="tag-chip accent">
            {capsuleStatus?.supported ? `API ${capsuleStatus.sdkInt}` : "Desktop Preview"}
          </span>
        </div>

        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 8, lineHeight: 1.45 }}>
          Uses Android 16 Live Updates (<code>ProgressStyle</code> + status bar chip / Samsung Now
          Bar / HyperOS / Fluid Cloud) with ongoing notification fallback on Android 8–15.
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>
          <div className="hud-card" style={{ padding: 9, background: "var(--bg-card-subtle)" }}>
            <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Notifications</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
              {capsuleStatus?.notificationsEnabled ? "Granted" : "Not Granted"}
            </div>
          </div>
          <div className="hud-card" style={{ padding: 9, background: "var(--bg-card-subtle)" }}>
            <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Live Update Chip</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
              {capsuleStatus?.promotedNotificationsEnabled ? "Promoted Ready" : "Standard / Fallback"}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
          <button type="button" className="btn btn-sm btn-cyan" onClick={onRequestCapsulePermissions}>
            <Bell size={13} /> Grant Permission
          </button>
          <button type="button" className="btn btn-sm" onClick={onOpenLiveUpdateSettings}>
            <ShieldCheck size={13} /> Live Update Settings
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={onTestFocusCapsule}>
            Test Focus Capsule
          </button>
        </div>
      </section>

      <section className="hud-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h3 className="section-title">Planner Preferences</h3>

        <label className="field-label">
          Display Name
          <input
            className="hud-input"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
          />
        </label>

        <label className="field-label">
          Daily Reset Hour (Local Time, Default = 04:00)
          <select
            className="hud-select"
            value={resetHour}
            onChange={(e) => setResetHour(Number(e.target.value))}
          >
            {[0, 3, 4, 5, 6].map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13 }}>
          <span>Persistent Daily Progress Capsule</span>
          <input
            type="checkbox"
            checked={dailyCapsule}
            onChange={(e) => setDailyCapsule(e.target.checked)}
          />
        </label>

        <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13 }}>
          <span>Focus Timer Live Capsule</span>
          <input
            type="checkbox"
            checked={focusCapsule}
            onChange={(e) => setFocusCapsule(e.target.checked)}
          />
        </label>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() =>
            onSaveSettings(
              {
                ...state.settings,
                dailyResetHour: resetHour,
                dailyCapsuleEnabled: dailyCapsule,
                focusCapsuleEnabled: focusCapsule,
              },
              nameInput
            )
          }
        >
          Save Preferences
        </button>
      </section>

      <section className="hud-card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="section-header">
          <h3 className="section-title">Backup & Restore</h3>
          <button type="button" className="btn btn-sm" onClick={() => setShowBackup((v) => !v)}>
            {showBackup ? "Close" : "Manage"}
          </button>
        </div>

        {showBackup && (
          <>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm btn-cyan"
                style={{ flex: 1 }}
                onClick={async () => {
                  const json = await onExportJson();
                  if (json) setBackupText(json);
                }}
              >
                <Download size={13} /> Export JSON
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                style={{ flex: 1 }}
                disabled={!backupText.trim()}
                onClick={() => void onImportJson(backupText)}
              >
                <Upload size={13} /> Restore JSON
              </button>
            </div>
            <textarea
              className="hud-textarea tabular"
              rows={5}
              value={backupText}
              onChange={(e) => setBackupText(e.target.value)}
              placeholder="Exported JSON appears here, or paste a backup to restore..."
              style={{ fontSize: 11 }}
            />
          </>
        )}
      </section>
    </>
  );
}
