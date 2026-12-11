"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { applySuggestion, suggest } from "@/engine/suggest";
import { repair } from "@/engine/repair";
import {
  monthDates,
  operatesOnDate,
  requiredStaff,
} from "@/engine/rules";
import { validate } from "@/engine/validate";
import type {
  CoverageEntry,
  FixSuggestion,
  RosterInput,
  RosterPlan,
  ScheduleStatus,
} from "@/engine/types";
import styles from "./page.module.css";

type BrandProcessLabel = {
  id: string;
  label: string;
};

type EmployeeLabel = {
  id: string;
  name: string;
  podId: string;
};

type Props = {
  input: RosterInput;
  initialPlan: RosterPlan;
  month: string;
  podId: string;
  pods: { id: string; name: string }[];
  employees: EmployeeLabel[];
  processes: BrandProcessLabel[];
  rosterStatus: "draft" | "published" | "preview";
};

type DrawerState =
  | { type: "gap"; date: string; brandProcessId: string }
  | { type: "cell"; employeeId: string; date: string }
  | null;

const statusLabels: Record<ScheduleStatus, string> = {
  work: "Work",
  weekly_off: "Weekly off",
  leave: "Leave",
  comp_off: "Comp off",
  holiday: "Holiday",
};

export default function DutyBoard({
  input,
  initialPlan,
  month,
  podId,
  pods,
  employees,
  processes,
  rosterStatus,
}: Props) {
  const router = useRouter();
  const [plan, setPlan] = useState(initialPlan);
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [previewDirty, setPreviewDirty] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [focusedCellKey, setFocusedCellKey] = useState<string | null>(null);
  const cellRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (!drawer) return;
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") setDrawer(null);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [drawer]);

  const monthDatesList = useMemo(() => monthDates(month), [month]);
  const podEmployees = employees.filter((employee) =>
    podId ? employee.podId === podId : true,
  );
  const employeeNames = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee.name])),
    [employees],
  );
  const processNames = useMemo(
    () => new Map(processes.map((process) => [process.id, process.label])),
    [processes],
  );
  const activeBrandProcesses = input.brandProcesses.filter((bp) =>
    input.brands.some((brand) => brand.id === bp.brandId),
  );
  const podBrandProcesses = activeBrandProcesses.filter((bp) =>
    input.brands.some(
      (brand) => brand.id === bp.brandId && (!podId || brand.podId === podId),
    ),
  );

  const gapCount = podBrandProcesses.reduce((total, bp) => {
    let gapsForProcess = 0;
    for (const date of monthDatesList) {
      if (!operatesOnDate(bp, date, input.holidays)) continue;
      const staffed = new Set(
        plan.coverage
          .filter(
            (entry) =>
              entry.date === date &&
              entry.brandProcessId === bp.id &&
              entry.source !== "gap" &&
              entry.employeeId !== null,
          )
          .map((entry) => entry.employeeId),
      ).size;
      if (staffed < requiredStaff(bp, date)) gapsForProcess += 1;
    }
    return total + gapsForProcess;
  }, 0);
  const defaultCellKey =
    podEmployees[0] && monthDatesList[0]
      ? `${podEmployees[0].id}|${monthDatesList[0]}`
      : null;
  const rovingCellKey =
    focusedCellKey &&
    podEmployees.some((employee) =>
      focusedCellKey.startsWith(`${employee.id}|`),
    ) &&
    monthDatesList.some((date) => focusedCellKey.endsWith(`|${date}`))
      ? focusedCellKey
      : defaultCellKey;
  const monthLabel = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${month}-01T00:00:00Z`));

  function moveMonth(offset: number) {
    const date = new Date(`${month}-01T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + offset);
    const nextMonth = date.toISOString().slice(0, 7);
    router.push(`/?month=${nextMonth}${podId ? `&pod=${encodeURIComponent(podId)}` : ""}`);
  }

  function applyFix(suggestion: FixSuggestion) {
    const fixed = applySuggestion(input, plan, suggestion);
    if (!fixed) {
      setActionMessage("That fix is no longer available. Review the current gaps.");
      return;
    }
    setPlan(fixed);
    setPreviewDirty(true);
    setActionMessage("Fix applied to the unsaved preview.");
  }

  function repairGaps() {
    const result = repair(input, plan);
    if (
      result.diff.days.length === 0 &&
      result.diff.coverage.added.length === 0 &&
      result.diff.coverage.removed.length === 0
    ) {
      setActionMessage("No safe fixes were available. Locked or constrained gaps remain.");
      return;
    }
    setPlan(result.plan);
    setPreviewDirty(true);
    setActionMessage("Safe fixes applied to the unsaved preview.");
  }

  function setLocalStatus(status: ScheduleStatus) {
    if (!drawer || drawer.type !== "cell") return;
    const { employeeId, date } = drawer;
    const currentDay = plan.days.find(
      (day) => day.employeeId === employeeId && day.date === date,
    );
    if (
      currentDay?.locked ||
      plan.coverage.some(
        (entry) =>
          entry.employeeId === employeeId &&
          entry.date === date &&
          entry.locked,
      )
    ) {
      setActionMessage("This schedule or coverage cell is locked.");
      return;
    }
    if (currentDay?.status === status) return;

    const days = currentDay
      ? plan.days.map((day) =>
          day.employeeId === employeeId && day.date === date
            ? { ...day, status }
            : day,
        )
      : [...plan.days, { employeeId, date, status }];
    const coverage =
      status === "work"
        ? plan.coverage
        : plan.coverage.filter(
            (entry) =>
              entry.employeeId !== employeeId || entry.date !== date,
          );
    setPlan({ ...plan, days, coverage });
    setPreviewDirty(true);
    setActionMessage(
      "Schedule updated in the preview. Coverage gaps are recalculated from staffing.",
    );
  }

  const activeGap =
    drawer?.type === "gap"
      ? plan.coverage.find(
          (entry) =>
            entry.source === "gap" &&
            entry.date === drawer.date &&
            entry.brandProcessId === drawer.brandProcessId,
        )
      : undefined;
  const activeGapIssue = useMemo(() => {
    if (drawer?.type !== "gap") return undefined;
    const brandProcess = input.brandProcesses.find(
      (item) => item.id === drawer.brandProcessId,
    );
    const brand = input.brands.find(
      (item) => item.id === brandProcess?.brandId,
    );
    if (!brandProcess || !brand) return undefined;
    return validate(input, plan).find(
      (issue) =>
        issue.type === "minimum_staff" &&
        issue.date === drawer.date &&
        issue.brandId === brand.id &&
        issue.processId === brandProcess.processId,
    );
  }, [drawer, input, plan]);
  const gapSuggestions =
    drawer?.type === "gap"
      ? suggest(input, plan, drawer.date, drawer.brandProcessId)
      : [];
  const activeCell =
    drawer?.type === "cell"
      ? plan.days.find(
          (day) =>
            day.employeeId === drawer.employeeId && day.date === drawer.date,
        )
      : undefined;
  const activeCellLocked =
    activeCell?.locked ||
    (drawer?.type === "cell" &&
        plan.coverage.some(
          (entry) =>
            entry.employeeId === drawer.employeeId &&
            entry.date === drawer.date &&
            entry.locked,
        ));

  function navigateGrid(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    employeeIndex: number,
    dateIndex: number,
  ) {
    const employeeDelta =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    const dateDelta =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (employeeDelta === 0 && dateDelta === 0) return;
    const targetEmployee = podEmployees[employeeIndex + employeeDelta];
    const targetDate = monthDatesList[dateIndex + dateDelta];
    if (!targetEmployee || !targetDate) return;
    event.preventDefault();
    const targetKey = `${targetEmployee.id}|${targetDate}`;
    setFocusedCellKey(targetKey);
    cellRefs.current.get(targetKey)?.focus();
  }

  return (
    <div className={styles.appShell}>
      <main className={styles.main} aria-labelledby="page-title">
        <section className={styles.headingRow}>
          <div>
            <p className={styles.eyebrow}>Operations roster</p>
            <h1 id="page-title">{monthLabel}</h1>
          </div>
          <div className={styles.controls}>
            <div className={styles.monthControl} aria-label="Month controls">
              <button type="button" onClick={() => moveMonth(-1)} aria-label="Previous month">←</button>
              <button type="button" onClick={() => moveMonth(1)} aria-label="Next month">→</button>
            </div>
            <form className={styles.podForm} method="get">
              <input type="hidden" name="month" value={month} />
              <label htmlFor="pod">Pod</label>
              <select id="pod" name="pod" defaultValue={podId} onChange={(event) => event.currentTarget.form?.requestSubmit()}>
                <option value="">All pods</option>
                {pods.map((pod) => (
                  <option key={pod.id} value={pod.id}>{pod.name}</option>
                ))}
              </select>
            </form>
          </div>
        </section>

        {previewDirty && (
          <div className={styles.previewBanner} role="status">
            Unsaved changes — this preview is not saved to the roster.
            <button type="button" onClick={() => { setPlan(initialPlan); setPreviewDirty(false); }}>Discard preview</button>
          </div>
        )}
        {actionMessage && (
          <p className={styles.actionMessage} role="status" aria-live="polite">
            {actionMessage}
          </p>
        )}

        <section className={styles.coverageSection} aria-labelledby="coverage-title">
          <div className={styles.sectionHeader}>
            <h2 id="coverage-title">Continuous coverage</h2>
            <div className={styles.coverageSummary}>
              <span><i className={styles.coverKey} />Covered</span>
              <span><i className={styles.gapKey} />Gap</span>
              <strong>{gapCount} {gapCount === 1 ? "gap" : "gaps"} across all pods</strong>
            </div>
          </div>

          <div className={styles.coverageScroller}>
            <div className={styles.coverageGrid}>
              {podBrandProcesses.map((bp) => (
                <div className={styles.coverageRow} key={bp.id}>
                  <div className={styles.coverageLabel}>
                    {processNames.get(bp.id) ?? input.processes.find((p) => p.id === bp.processId)?.name ?? "Process"}
                  </div>
                  <div
                    className={styles.continuousStrip}
                    style={{
                      gridTemplateColumns: `repeat(${monthDatesList.length}, minmax(24px, 1fr))`,
                    }}
                    role="group"
                    aria-label={`${processNames.get(bp.id) ?? "Process"} coverage`}
                  >
                    {monthDatesList.map((date) => {
                      const entries = plan.coverage.filter(
                        (entry) => entry.brandProcessId === bp.id && entry.date === date,
                      );
                      const isOpen = operatesOnDate(bp, date, input.holidays);
                      const staffed = new Set(
                        entries
                          .filter(
                            (entry) =>
                              entry.source !== "gap" &&
                              entry.employeeId !== null,
                          )
                          .map((entry) => entry.employeeId),
                      ).size;
                      const isGap =
                        isOpen && staffed < requiredStaff(bp, date);
                      const day = new Date(`${date}T00:00:00Z`).getUTCDate();
                      return !isOpen ? (
                        <span
                          className={styles.closedSegment}
                          key={date}
                          aria-label={`Closed on ${date}`}
                        >
                          <span>{day}</span>
                        </span>
                      ) : isGap ? (
                        <button
                          type="button"
                          className={styles.gapSegment}
                          key={date}
                          onClick={() => setDrawer({ type: "gap", date, brandProcessId: bp.id })}
                          aria-label={`Coverage gap on ${date}. Open fix suggestions`}
                        >
                          <span>{day}</span>
                        </button>
                      ) : (
                        <span
                          className={styles.coverSegment}
                          key={date}
                          aria-label={`Covered on ${date}`}
                        >
                          <span>{day}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.boardSection} aria-labelledby="board-title">
          <div className={styles.sectionHeader}>
            <h2 id="board-title">Month board</h2>
            <button type="button" className={styles.repairButton} onClick={repairGaps} disabled={gapCount === 0}>
              Repair all gaps
            </button>
          </div>
          <div className={styles.boardScroller}>
            <table
              className={styles.monthTable}
              aria-label={`${monthLabel} roster by employee and date`}
            >
              <thead>
                <tr>
                  <th scope="col" className={styles.employeeHeader}>Employee</th>
                  {monthDatesList.map((date) => {
                    const parsed = new Date(`${date}T00:00:00Z`);
                    return (
                      <th scope="col" key={date}>
                        <span>{parsed.toLocaleDateString("en", { weekday: "narrow", timeZone: "UTC" })}</span>
                        <strong>{parsed.getUTCDate()}</strong>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {podEmployees.map((employee, employeeIndex) => (
                  <tr key={employee.id}>
                    <th scope="row" className={styles.employeeName}>{employee.name}</th>
                    {monthDatesList.map((date, dateIndex) => {
                      const day = plan.days.find(
                        (item) => item.employeeId === employee.id && item.date === date,
                      );
                      const backup = plan.coverage.some(
                        (entry) =>
                          entry.employeeId === employee.id &&
                          entry.date === date &&
                          (entry.source === "floater" || entry.source === "lead" || entry.source === "teammate"),
                      );
                      const status = day?.status;
                      const cellKey = `${employee.id}|${date}`;
                      return (
                        <td key={date} className={styles.dayCell}>
                          <button
                            type="button"
                            ref={(node) => {
                              if (node) cellRefs.current.set(cellKey, node);
                              else cellRefs.current.delete(cellKey);
                            }}
                            tabIndex={rovingCellKey === cellKey ? 0 : -1}
                            className={`${styles.statusButton} ${status ? styles[`status_${status}`] : styles.status_missing} ${backup ? styles.statusBackup : ""}`}
                            onClick={() => setDrawer({ type: "cell", employeeId: employee.id, date })}
                            onFocus={() => setFocusedCellKey(cellKey)}
                            onKeyDown={(event) =>
                              navigateGrid(event, employeeIndex, dateIndex)
                            }
                            aria-label={`${employee.name}, ${date}: ${status ? statusLabels[status] : "schedule missing"}${backup ? ", backup" : ""}${day?.locked ? ", locked" : ""}`}
                            aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
                          >
                            {status
                              ? backup && status === "work"
                                ? "B"
                                : status === "work"
                                  ? "W"
                                  : status === "weekly_off"
                                    ? "O"
                                    : status === "leave"
                                      ? "L"
                                      : status === "comp_off"
                                        ? "C"
                                        : "H"
                              : "—"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {podEmployees.length === 0 && (
            <div className={styles.emptyState}>
              <strong>No employees in this pod</strong>
              <p>Select another pod or add employee records and rerun the roster seed.</p>
            </div>
          )}
        </section>
      </main>

      {drawer && (
        <aside className={styles.drawer} aria-label="Preview detail" role="dialog" aria-modal="false">
          <div className={styles.drawerHeader}>
            <div>
              <p className={styles.drawerKicker}>Unsaved preview</p>
              <h2>{drawer.type === "gap" ? "Coverage gap" : "Edit local status"}</h2>
            </div>
            <button type="button" onClick={() => setDrawer(null)} aria-label="Close detail">Close</button>
          </div>

          {drawer.type === "gap" ? (
            <>
              <div className={styles.drawerMeta}>
                <strong>{drawer.date}</strong>
                <span>{processNames.get(drawer.brandProcessId) ?? "Process"}</span>
              </div>
              {(activeGap?.gapReason || activeGapIssue?.reason) && (
                <p className={styles.gapReason}>
                  {activeGap?.gapReason ?? activeGapIssue?.reason}
                </p>
              )}
              <h3>Ranked fixes</h3>
              <div className={styles.fixList}>
                {gapSuggestions.map((suggestion, index) => (
                  <article key={`${suggestion.employeeId}-${suggestion.action}-${suggestion.weeklyOffToDate ?? index}`}>
                    <div className={styles.fixRank}>{index + 1}</div>
                    <div>
                      <strong>{employeeNames.get(suggestion.employeeId) ?? suggestion.employeeId}</strong>
                      <p>{suggestion.action === "assign" ? "Assign for this date" : `Move weekly off to ${suggestion.weeklyOffToDate}`}</p>
                      {suggestion.sideEffects.map((effect) => <small key={effect}>{effect}</small>)}
                    </div>
                    <button type="button" onClick={() => applyFix(suggestion)}>Apply preview</button>
                  </article>
                ))}
                {gapSuggestions.length === 0 && (
                  <div className={styles.noFixes}>
                    <strong>
                      {activeGapIssue ? "No valid engine fix" : "Coverage is staffed"}
                    </strong>
                    <p>
                      {activeGapIssue
                        ? "The rules engine found no safe assignment or weekly-off move for this gap."
                        : "There is no remaining coverage gap for this process and date."}
                    </p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className={styles.drawerMeta}>
                <strong>{employeeNames.get(drawer.employeeId) ?? drawer.employeeId}</strong>
                <span>{drawer.date}</span>
              </div>
              <fieldset className={styles.statusFieldset}>
                <legend>Preview status</legend>
                {activeCellLocked && (
                  <p className={styles.localNotice}>
                    This schedule or coverage cell is locked and cannot be changed.
                  </p>
                )}
                {(Object.keys(statusLabels) as ScheduleStatus[]).map((status) => (
                  <label key={status}>
                    <input
                      type="radio"
                      name="preview-status"
                      value={status}
                      checked={activeCell?.status === status}
                      disabled={activeCellLocked}
                      onChange={() => setLocalStatus(status)}
                    />
                    <span>{statusLabels[status]}</span>
                  </label>
                ))}
              </fieldset>
              <p className={styles.localNotice}>Local preview only. This change does not update Supabase or persist after reload.</p>
            </>
          )}
        </aside>
      )}
    </div>
  );
}
