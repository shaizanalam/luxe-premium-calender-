"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { TASK_STATUSES, type TaskStatus } from "@/lib/types";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { Check, ChevronDown } from "lucide-react";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface SelectOption {
  value: string;
  label: string;
}

export function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
  tabs = false,
  className = "",
}: {
  items: Array<{ id: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
  label: string;
  tabs?: boolean;
  className?: string;
}) {
  const [flight, setFlight] = useState<{ from: number; to: number } | null>(null);
  const activeIdx = Math.max(
    0,
    items.findIndex((item) => item.id === value)
  );

  const selectIndex = (nextIdx: number) => {
    const target = items[nextIdx];
    if (!target) return;
    if (nextIdx !== activeIdx) {
      setFlight({ from: activeIdx, to: nextIdx });
    }
    onChange(target.id);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const nextIdx =
      (activeIdx + (e.key === "ArrowRight" ? 1 : items.length - 1)) %
      items.length;
    selectIndex(nextIdx);
    const buttons = e.currentTarget.querySelectorAll("button");
    buttons[nextIdx]?.focus();
  };

  const isStretching =
    flight !== null &&
    flight.to === activeIdx &&
    flight.from !== flight.to;

  return (
    <div
      role={tabs ? "tablist" : "group"}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={`relative grid auto-cols-fr grid-flow-col rounded-[6px] p-0.5 bg-[var(--surface-2)] border border-[var(--line)] shadow-[inset_0_1px_0_var(--glass-rim)] text-xs font-medium ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0.5 left-0.5"
        style={{ width: `calc((100% - 4px) / ${items.length})` }}
      >
        <motion.span
          className="block h-full rounded-[5px] bg-[var(--surface)]/85 backdrop-blur-md border border-[var(--border-strong)] shadow-[0_4px_12px_-2px_rgba(0,0,0,0.22),inset_0_1px_0_var(--glass-rim)] will-change-transform"
          initial={false}
          animate={
            isStretching
              ? {
                  x: [
                    `${flight.from * 100}%`,
                    `${(flight.from + flight.to) * 50}%`,
                    `${activeIdx * 100}%`,
                  ],
                  scaleX: [1, 1.15, 1],
                  scaleY: [1, 0.85, 1],
                }
              : {
                  x: `${activeIdx * 100}%`,
                  scaleX: 1,
                  scaleY: 1,
                }
          }
          transition={
            isStretching
              ? { duration: 0.44, times: [0, 0.28, 1], ease: EXPO }
              : { duration: 0.38, ease: EXPO }
          }
        />
      </span>
      {items.map((item, idx) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role={tabs ? "tab" : undefined}
            aria-selected={tabs ? active : undefined}
            aria-pressed={tabs ? undefined : active}
            tabIndex={tabs && !active ? -1 : 0}
            onClick={() => selectIndex(idx)}
            className={`relative z-[1] px-3 py-2 sm:py-1 min-h-[38px] sm:min-h-0 rounded-[5px] transition-colors whitespace-nowrap ${
              active
                ? "text-[var(--text)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text)]"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function CustomSelect({
  value,
  onChange,
  options,
  "aria-label": ariaLabel,
  disabled = false,
  className = "",
  align = "left",
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  "aria-label"?: string;
  disabled?: boolean;
  className?: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const current = options.find((o) => o.value === value);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 sm:py-1.5 rounded-[6px] text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors disabled:opacity-50 min-h-[44px] sm:min-h-[32px]"
      >
        <span className="truncate">{current?.label ?? value}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
          strokeWidth={1.5}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -3, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ duration: 0.22, ease: BACK }}
            style={{ transformOrigin: align === "right" ? "top right" : "top left" }}
            className={`absolute ${
              align === "right" ? "right-0" : "left-0"
            } mt-1 min-w-full w-max max-w-[min(260px,calc(100vw-2rem))] z-50`}
          >
            <LiquidGlass
              radius={12}
              bevelDepth={8}
              scale={18}
              aberration={1}
              frost={1.4}
              tint={0.04}
              className="border border-[var(--border-strong)] shadow-[var(--shadow-popover)]"
              style={{ backgroundColor: "rgba(18, 18, 22, 0.95)" }}
            >
              <ul
                id={listId}
                role="listbox"
                aria-label={ariaLabel}
                className="max-h-60 overflow-y-auto py-1"
              >
                {options.map((opt) => {
                  const selected = opt.value === value;
                  return (
                    <li
                      key={opt.value}
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`px-3 py-2 text-xs flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        selected
                          ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {selected && (
                        <Check
                          className="w-3.5 h-3.5 text-[var(--accent)] shrink-0"
                          strokeWidth={1.75}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </LiquidGlass>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function StatusControl({
  status,
  disabled = false,
  onChange,
  taskName,
}: {
  status: TaskStatus;
  disabled?: boolean;
  onChange: (next: TaskStatus) => void;
  taskName: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const isDone = status === "Done";
  const isInProgress = status === "In Progress";

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        aria-label={`Status for ${taskName}: ${status}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-[6px] text-xs font-medium border transition-colors min-h-[44px] sm:min-h-[30px] whitespace-nowrap ${
          isDone
            ? "bg-[var(--status-ok-soft)] border-[var(--status-ok)]/35 text-[var(--status-ok)]"
            : isInProgress
            ? "bg-[var(--bg-subtle)] border-[var(--border-strong)] text-[var(--text-primary)]"
            : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
        } disabled:opacity-55 disabled:cursor-not-allowed`}
      >
        <span
          aria-hidden="true"
          className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
            isDone
              ? "bg-[var(--status-ok)]"
              : isInProgress
              ? "bg-[var(--accent)]"
              : "bg-[var(--text-muted)]"
          }`}
        />
        <span>{status}</span>
        {!disabled && (
          <ChevronDown
            className={`w-3 h-3 opacity-70 shrink-0 transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
            strokeWidth={1.5}
          />
        )}
      </button>

      <AnimatePresence>
        {open && !disabled && (
          <motion.div
            role="menu"
            aria-label={`Set status for ${taskName}`}
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -3, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ duration: 0.22, ease: BACK }}
            style={{ transformOrigin: "top right" }}
            className="absolute right-0 mt-1 w-36 z-50"
          >
            <LiquidGlass
              radius={12}
              bevelDepth={8}
              scale={18}
              aberration={1}
              frost={1.4}
              tint={0.04}
              className="border border-[var(--border-strong)] shadow-[var(--shadow-popover)] py-1"
              style={{ backgroundColor: "rgba(18, 18, 22, 0.95)" }}
            >
            {TASK_STATUSES.map((option) => {
              const active = status === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    if (option !== status) onChange(option);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        option === "Done"
                          ? "bg-[var(--status-ok)]"
                          : option === "In Progress"
                          ? "bg-[var(--accent)]"
                          : "bg-[var(--text-muted)]"
                      }`}
                    />
                    {option}
                  </span>
                  {active && (
                    <Check
                      className="w-3.5 h-3.5 text-[var(--accent)]"
                      strokeWidth={1.75}
                    />
                  )}
                </button>
              );
            })}
            </LiquidGlass>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
