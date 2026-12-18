import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { LIST_COLORS } from "../engine/seed";
import { haptic } from "../lib/haptics";
import { ListColor, ListIcon, TaskList, UpsertListPayload } from "../types/quests";
import { LIST_ICONS, ListBadge } from "./icons";
import { Sheet } from "./Sheet";

interface Props {
  open: boolean;
  list: TaskList | null;
  taskCount: number;
  onClose: () => void;
  onSave: (p: UpsertListPayload) => boolean;
  onDelete: (id: string) => void;
}

export function ListEditor({ open, list, taskCount, onClose, onSave, onDelete }: Props) {
  const [name, setName] = useState("");
  const [color, setColor] = useState<ListColor>("blue");
  const [icon, setIcon] = useState<ListIcon>("list");
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(list?.name ?? "");
    setColor(list?.color ?? "blue");
    setIcon(list?.icon ?? "list");
    setConfirm(false);
  }, [open, list]);

  const save = () => {
    if (onSave({ id: list?.id ?? null, name, color, icon })) onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={list ? "Edit list" : "New list"}
      tall
      header={{
        left: <button type="button" className="link" onClick={onClose}>Cancel</button>,
        title: list ? "List Info" : "New List",
        right: <button type="button" className="link link--bold" disabled={!name.trim()} onClick={save}>Done</button>,
      }}
    >
      <div className="group list-hero">
        <motion.div key={color + icon} initial={{ scale: 0.85 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
          <ListBadge list={{ color, icon }} size={84} />
        </motion.div>
        <input
          className="list-hero__name"
          style={{ color: LIST_COLORS[color] }}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="List Name"
          aria-label="List name"
          autoFocus={!list}
        />
      </div>

      <div className="group swatches" role="radiogroup" aria-label="Colour">
        {(Object.keys(LIST_COLORS) as ListColor[]).map((c) => (
          <motion.button
            key={c}
            type="button"
            role="radio"
            aria-checked={color === c}
            aria-label={c}
            className="swatch"
            style={{ background: LIST_COLORS[c] }}
            whileTap={{ scale: 0.85 }}
            onClick={() => (haptic("selection"), setColor(c))}
          />
        ))}
      </div>

      <div className="group swatches" role="radiogroup" aria-label="Icon">
        {(Object.keys(LIST_ICONS) as ListIcon[]).map((i) => {
          const Icon = LIST_ICONS[i];
          return (
            <motion.button
              key={i}
              type="button"
              role="radio"
              aria-checked={icon === i}
              aria-label={i}
              className="swatch swatch--icon"
              whileTap={{ scale: 0.85 }}
              onClick={() => (haptic("selection"), setIcon(i))}
            >
              <Icon size={20} />
            </motion.button>
          );
        })}
      </div>

      {list && (
        <ul className="group">
          <li>
            <button
              type="button"
              className="cell cell--center tone-red"
              onClick={() => {
                if (!confirm) {
                  haptic("selection");
                  setConfirm(true);
                  return;
                }
                haptic("heavy");
                onDelete(list.id);
                onClose();
              }}
            >
              {confirm ? `Tap again to delete it${taskCount ? ` and ${taskCount} task${taskCount === 1 ? "" : "s"}` : ""}` : "Delete List"}
            </button>
          </li>
        </ul>
      )}
    </Sheet>
  );
}
