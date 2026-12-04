"use client";

import { useId, useMemo, useState } from "react";
import { motion } from "motion/react";
import { addDays, formatShortDate, isTaskOverdue } from "@/lib/date";
import type { Task } from "@/lib/types";
import { Segmented } from "@/components/ui/Controls";
import { Icon } from "@astryxdesign/core/Icon";
import { BarChart3, PieChart } from "lucide-react";

type RangeOption = "7" | "14" | "30";

interface DayPoint {
  dateStr: string;
  label: string;
  fullDate: string;
  done: number;
  open: number;
  overdue: number;
  total: number;
  isToday: boolean;
}

function buildSmoothAreaPaths(
  points: Array<{ x: number; y: number }>,
  baselineY: number
): { linePath: string; areaPath: string } {
  if (points.length === 0) return { linePath: "", areaPath: "" };
  if (points.length === 1) {
    const p = points[0];
    return {
      linePath: `M ${p.x} ${p.y}`,
      areaPath: `M ${p.x} ${baselineY} L ${p.x} ${p.y} L ${p.x} ${baselineY} Z`,
    };
  }

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = ((curr.x + next.x) / 2).toFixed(1);
    d += ` C ${midX} ${curr.y.toFixed(1)}, ${midX} ${next.y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
  }

  const first = points[0];
  const last = points[points.length - 1];
  const areaPath = `${d} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
  return { linePath: d, areaPath };
}

export function VelocityChart({
  tasks,
  todayIST,
}: {
  tasks: Task[];
  todayIST: string;
}) {
  const gradId = useId();
  const [range, setRange] = useState<RangeOption>("7");
  const [selectedDate, setSelectedDate] = useState<string>(todayIST);

  const series = useMemo<DayPoint[]>(() => {
    const span = Number(range);
    // Center around today for 7d (-3..+3), otherwise show lookback + next 3 days
    const futureDays = 3;
    const pastDays = span - 1 - futureDays;
    const offsets: number[] = [];
    for (let o = -pastDays; o <= futureDays; o++) offsets.push(o);

    return offsets.map((offset) => {
      const dateStr = addDays(todayIST, offset);
      const dayTasks = tasks.filter((t) => t.task_date === dateStr);
      const done = dayTasks.filter((t) => t.status === "Done").length;
      const overdue = dayTasks.filter((t) =>
        isTaskOverdue(t, todayIST)
      ).length;
      const open = Math.max(0, dayTasks.length - done - overdue);
      const total = dayTasks.length;

      const label =
        offset === 0
          ? "Today"
          : offset === -1 && span === 7
          ? "Yest"
          : offset === 1 && span === 7
          ? "Tom"
          : formatShortDate(dateStr).split(" ")[0] ?? dateStr.slice(8);

      return {
        dateStr,
        label,
        fullDate: formatShortDate(dateStr),
        done,
        open,
        overdue,
        total,
        isToday: offset === 0,
      };
    });
  }, [range, tasks, todayIST]);

  const activePoint =
    series.find((d) => d.dateStr === selectedDate) ??
    series.find((d) => d.isToday) ??
    series[series.length - 1];

  const maxTotal = useMemo(() => {
    const raw = Math.max(1, ...series.map((d) => d.total));
    if (raw <= 4) return 4;
    return Math.ceil(raw / 2) * 2;
  }, [series]);

  // SVG layout coordinates
  const W = 640;
  const H = 224;
  const padL = 28;
  const padR = 12;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const baselineY = padT + plotH;

  const stepX = plotW / Math.max(1, series.length);
  const barW = Math.min(26, Math.max(6, stepX * 0.48));

  const curvePoints = useMemo(() => {
    return series.map((d, idx) => {
      const x = padL + stepX * idx + stepX / 2;
      const y = baselineY - (d.total / maxTotal) * plotH;
      return { x, y };
    });
  }, [baselineY, maxTotal, plotH, series, stepX]);

  const { linePath, areaPath } = useMemo(
    () => buildSmoothAreaPaths(curvePoints, baselineY),
    [baselineY, curvePoints]
  );

  const labelInterval = series.length > 14 ? 5 : series.length > 7 ? 2 : 1;

  return (
    <div className="atelier-panel rounded-[16px] p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Icon icon={BarChart3} size="sm" />
            <h2 className="text-sm font-medium">
              {range === "7" ? "7-Day Task Velocity" : `${range}-Day Task Velocity`}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Tap or scrub any day to inspect workload and completion trend
          </p>
        </div>

        <Segmented
          label="Velocity window"
          value={range}
          onChange={setRange}
          items={[
            { id: "7", label: "7d" },
            { id: "14", label: "14d" },
            { id: "30", label: "30d" },
          ]}
          className="self-start sm:self-auto"
        />
      </div>

      {activePoint && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[12px] bg-[var(--surface-2)] text-xs tabular-nums">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
            <span className="font-semibold text-[var(--text)]">
              {activePoint.isToday ? "Today" : activePoint.fullDate}
            </span>
            {activePoint.isToday && (
              <span className="text-[var(--text-muted)]">
                ({activePoint.fullDate})
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[var(--text)] font-medium">
              {activePoint.total} scheduled
            </span>
            <span className="text-[var(--text-secondary)]">
              {activePoint.done} done
            </span>
            <span className="text-[var(--text-secondary)]">
              {activePoint.open} open
            </span>
            {activePoint.overdue > 0 && (
              <span className="text-[var(--danger-text)] font-semibold">
                {activePoint.overdue} overdue
              </span>
            )}
          </div>
        </div>
      )}

      {/* Interactive SVG Chart */}
      <div className="w-full overflow-hidden touch-pan-y">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Task velocity area and stacked column graph"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Ticks */}
          {[0, 0.5, 1].map((ratio) => {
            const y = baselineY - ratio * plotH;
            const val = Math.round(ratio * maxTotal);
            return (
              <g key={ratio}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="var(--line)"
                  strokeDasharray={ratio === 0 ? undefined : "3 4"}
                  strokeWidth="1"
                />
                <text
                  x={padL - 7}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[var(--text-muted)] text-[10px] tabular-nums"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Smooth Gradient Trend Area + Stroke */}
          {areaPath && (
            <motion.path
              key={`area-${range}`}
              d={areaPath}
              fill={`url(#${gradId})`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45 }}
            />
          )}
          {linePath && (
            <motion.path
              key={`line-${range}`}
              d={linePath}
              fill="none"
              stroke="var(--accent)"
              strokeOpacity="0.45"
              strokeWidth="1.75"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            />
          )}

          {/* Columns, Active Crosshair & Hit Targets */}
          {series.map((day, idx) => {
            const cx = padL + stepX * idx + stepX / 2;
            const selected = activePoint?.dateStr === day.dateStr;

            const doneH = (day.done / maxTotal) * plotH;
            const openH = (day.open / maxTotal) * plotH;
            const overdueH = (day.overdue / maxTotal) * plotH;

            const doneY = baselineY - doneH;
            const openY = doneY - openH;
            const overdueY = openY - overdueH;

            const topY = curvePoints[idx]?.y ?? baselineY;

            const showLabel =
              day.isToday ||
              idx === 0 ||
              idx === series.length - 1 ||
              idx % labelInterval === 0;

            return (
              <g
                key={day.dateStr}
                className="cursor-pointer"
                onClick={() => setSelectedDate(day.dateStr)}
                onPointerEnter={() => setSelectedDate(day.dateStr)}
              >
                {/* Invisible full-column touch target */}
                <rect
                  x={padL + stepX * idx}
                  y={padT}
                  width={stepX}
                  height={plotH + padB}
                  fill="transparent"
                />

                {/* Active column vertical guide */}
                {selected && (
                  <line
                    x1={cx}
                    y1={padT}
                    x2={cx}
                    y2={baselineY}
                    stroke="var(--accent)"
                    strokeOpacity="0.28"
                    strokeWidth="1"
                    strokeDasharray="2 3"
                  />
                )}

                {/* Stacked segments: Done (bottom), Open (middle), Overdue (top) */}
                {day.done > 0 && (
                  <motion.rect
                    x={cx - barW / 2}
                    width={barW}
                    rx={Math.min(4, barW / 2)}
                    initial={{ y: baselineY, height: 0 }}
                    animate={{ y: doneY, height: Math.max(3, doneH) }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.015,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    fill="var(--accent)"
                    opacity={selected ? 1 : 0.82}
                  />
                )}

                {day.open > 0 && (
                  <motion.rect
                    x={cx - barW / 2}
                    width={barW}
                    rx={Math.min(4, barW / 2)}
                    initial={{ y: baselineY, height: 0 }}
                    animate={{
                      y: openY,
                      height: Math.max(3, openH - (day.done > 0 ? 1.5 : 0)),
                    }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.015,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    fill="var(--text-muted)"
                    opacity={selected ? 0.52 : 0.34}
                  />
                )}

                {day.overdue > 0 && (
                  <motion.rect
                    x={cx - barW / 2}
                    width={barW}
                    rx={Math.min(4, barW / 2)}
                    initial={{ y: baselineY, height: 0 }}
                    animate={{
                      y: overdueY,
                      height: Math.max(
                        3,
                        overdueH - (day.done + day.open > 0 ? 1.5 : 0)
                      ),
                    }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.015,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    fill="var(--danger)"
                    opacity={selected ? 1 : 0.88}
                  />
                )}

                {/* Focus dot on trend curve */}
                {selected && (
                  <circle
                    cx={cx}
                    cy={topY}
                    r={4}
                    fill="var(--surface)"
                    stroke="var(--accent)"
                    strokeWidth={2}
                  />
                )}

                {/* X-axis tick label */}
                {showLabel && (
                  <text
                    x={cx}
                    y={H - 8}
                    textAnchor="middle"
                    className={`text-[10.5px] tabular-nums ${
                      day.isToday || selected
                        ? "fill-[var(--text)] font-semibold"
                        : "fill-[var(--text-muted)]"
                    }`}
                  >
                    {day.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--accent)]" />
            Done
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--text-muted)]/45" />
            Scheduled / In Progress
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--danger)]" />
            Overdue
          </span>
        </div>
        <span className="tabular-nums">Peak: {maxTotal} tasks/day</span>
      </div>
    </div>
  );
}

export function StatusMixChart({
  tasks,
  todayIST,
}: {
  tasks: Task[];
  todayIST: string;
}) {
  const [focusKey, setFocusKey] = useState<string | null>(null);

  const slices = useMemo(() => {
    const done = tasks.filter((t) => t.status === "Done").length;
    const overdue = tasks.filter((t) => isTaskOverdue(t, todayIST)).length;
    const inProgress = tasks.filter(
      (t) => t.status === "In Progress" && !isTaskOverdue(t, todayIST)
    ).length;
    const toDo = Math.max(0, tasks.length - done - overdue - inProgress);

    return [
      {
        key: "done",
        label: "Done",
        count: done,
        color: "var(--accent)",
        opacity: 1,
      },
      {
        key: "progress",
        label: "In Progress",
        count: inProgress,
        color: "var(--text-secondary)",
        opacity: 0.72,
      },
      {
        key: "todo",
        label: "To Do",
        count: toDo,
        color: "var(--text-muted)",
        opacity: 0.35,
      },
      {
        key: "overdue",
        label: "Overdue",
        count: overdue,
        color: "var(--danger)",
        opacity: 1,
      },
    ];
  }, [tasks, todayIST]);

  const total = Math.max(1, tasks.length);
  const radius = 50;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let offset = 0;
    return slices.map((slice) => {
      const length = (slice.count / total) * circumference;
      const seg = { ...slice, length, offset };
      offset += length;
      return seg;
    });
  }, [circumference, slices, total]);

  const focusedSlice = focusKey
    ? slices.find((s) => s.key === focusKey) ?? slices[0]
    : slices[0];
  const centerPct =
    tasks.length > 0 && focusedSlice
      ? Math.round((focusedSlice.count / tasks.length) * 100)
      : 0;

  return (
    <div className="atelier-panel rounded-[16px] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon icon={PieChart} size="sm" />
          <h2 className="text-sm font-medium">Status Distribution</h2>
        </div>
        <span className="text-xs tabular-nums text-[var(--text-muted)]">
          {tasks.length} total tasks
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[152px_1fr] gap-5 items-center">
        <div className="relative w-[144px] h-[144px] mx-auto">
          <svg
            viewBox="0 0 132 132"
            className="w-full h-full -rotate-90"
            role="img"
            aria-label="Task status distribution donut chart"
          >
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="var(--surface-2)"
              strokeWidth="16"
            />
            {segments.map((seg) => {
              if (seg.count === 0) return null;
              const dimmed = focusKey !== null && focusKey !== seg.key;
              return (
                <motion.circle
                  key={seg.key}
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeOpacity={dimmed ? 0.25 : seg.opacity}
                  strokeWidth={focusKey === seg.key ? 19 : 16}
                  strokeDasharray={`${seg.length} ${circumference}`}
                  strokeDashoffset={-seg.offset}
                  strokeLinecap="butt"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.45 }}
                  className="cursor-pointer transition-all"
                  onClick={() =>
                    setFocusKey((prev) => (prev === seg.key ? null : seg.key))
                  }
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-semibold tabular-nums leading-none">
              {centerPct}%
            </span>
            <span className="text-[11px] text-[var(--text-muted)] mt-1">
              {focusedSlice?.label}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
          {slices.map((s) => {
            const active = focusKey === s.key;
            const pct =
              tasks.length > 0 ? Math.round((s.count / tasks.length) * 100) : 0;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() =>
                  setFocusKey((prev) => (prev === s.key ? null : s.key))
                }
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-xs transition-colors ${
                  active
                    ? "bg-[var(--surface-2)] font-semibold"
                    : "hover:bg-[var(--bg-hover)]/60"
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: s.color, opacity: s.opacity }}
                  />
                  <span
                    className={`truncate ${
                      s.key === "overdue" && s.count > 0
                        ? "text-[var(--danger-text)]"
                        : "text-[var(--text)]"
                    }`}
                  >
                    {s.label}
                  </span>
                </span>
                <span className="tabular-nums text-[var(--text-muted)] shrink-0">
                  {s.count} ({pct}%)
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
