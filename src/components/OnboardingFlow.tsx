import { Bell, BookOpen, Briefcase, Dumbbell, Home, Square } from "lucide-react";
import { useState } from "react";
import { StarterPack } from "../engine";

const PACKS: { id: StarterPack; title: string; sub: string; Icon: typeof Home }[] = [
  { id: "home", title: "Home & chores", sub: "Dishes, laundry, plants, bills", Icon: Home },
  { id: "work", title: "Work", sub: "Deep work, inbox, shutdown ritual", Icon: Briefcase },
  { id: "student", title: "Student", sub: "Study sprints, notes, flashcards", Icon: BookOpen },
  { id: "fitness", title: "Fitness", sub: "Training split, mobility, water", Icon: Dumbbell },
  { id: "blank", title: "Blank slate", sub: "Build your own board", Icon: Square },
];

interface Props {
  notificationsSupported: boolean;
  onRequestNotifications: () => Promise<unknown>;
  onFinish: (name: string, pack: StarterPack) => void;
}

export function OnboardingFlow({ notificationsSupported, onRequestNotifications, onFinish }: Props) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [pack, setPack] = useState<StarterPack>("home");
  const steps = notificationsSupported ? 3 : 2;

  const next = () => {
    if (step + 1 < steps) setStep(step + 1);
    else onFinish(name, pack);
  };

  return (
    <div className="onb">
      <div className="onb__steps" aria-label={`Step ${step + 1} of ${steps}`}>
        {Array.from({ length: steps }, (_, i) => (
          <i key={i} data-on={i <= step} />
        ))}
      </div>

      {step === 0 && (
        <>
          <h1>
            Your life.
            <br />
            <em>Your missions.</em>
          </h1>
          <p className="onb__lead">Every day is a contract. Clear your missions, open crates, keep the streak alive. What should we call you?</p>
          <div className="onb__content">
            <input
              className="input"
              style={{ height: 54, fontSize: 18 }}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Operator name"
              maxLength={24}
              aria-label="Your name"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && name.trim() && next()}
            />
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <h1>
            Pick your
            <br />
            <em>starter kit</em>
          </h1>
          <p className="onb__lead">A few missions to get going. Edit or delete any of them later.</p>
          <div className="onb__content">
            {PACKS.map(({ id, title, sub, Icon }) => (
              <button key={id} type="button" className="pack" aria-pressed={pack === id} onClick={() => setPack(id)}>
                <span className="pack__icon">
                  <Icon size={20} />
                </span>
                <span>
                  <span style={{ fontWeight: 700, display: "block" }}>{title}</span>
                  <span className="faint" style={{ fontSize: 13 }}>
                    {sub}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <h1>
            Stay on
            <br />
            <em>the clock</em>
          </h1>
          <p className="onb__lead">
            Quests keeps a live capsule in your status bar with what's left today, reminds you at the times you set, and warns you before the day resets.
          </p>
          <div className="onb__content">
            <button type="button" className="btn btn--block" style={{ height: 54 }} onClick={() => void onRequestNotifications().then(next)}>
              <Bell size={18} /> Allow notifications
            </button>
          </div>
        </>
      )}

      <div className="stack" style={{ marginTop: 20 }}>
        <button type="button" className="btn btn--primary btn--block" style={{ height: 54 }} disabled={step === 0 && !name.trim()} onClick={next}>
          {step + 1 < steps ? "Continue" : "Start day one"}
        </button>
        {step === 2 && (
          <button type="button" className="btn btn--quiet btn--block" onClick={() => onFinish(name, pack)}>
            Not now
          </button>
        )}
      </div>
    </div>
  );
}
