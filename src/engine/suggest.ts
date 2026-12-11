import {
  candidatesFor,
  exceedsMaxConsecutiveDays,
  isHoliday,
  mondayOfWeek,
  monthDates,
  operatesOnDate,
  requiredStaff,
  sourceRank,
  weekday,
} from "./rules";
import type {
  CoverageEntry,
  FixSuggestion,
  RosterDay,
  RosterInput,
  RosterPlan,
} from "./types";
import { validate } from "./validate";

export function suggest(
  input: RosterInput,
  plan: RosterPlan,
  date: string,
  brandProcessId: string,
): FixSuggestion[] {
  if (!monthDates(plan.month).includes(date)) return [];

  const brandProcess = input.brandProcesses.find(
    (item) => item.id === brandProcessId,
  );
  if (!brandProcess || !operatesOnDate(brandProcess, date, input.holidays)) {
    return [];
  }

  const entries = plan.coverage.filter(
    (entry) =>
      entry.date === date && entry.brandProcessId === brandProcessId,
  );
  const staffed = new Set(
    entries
      .filter(
        (entry) => entry.source !== "gap" && entry.employeeId !== null,
      )
      .map((entry) => entry.employeeId),
  ).size;
  const lockedGaps = entries.filter(
    (entry) => entry.source === "gap" && entry.locked,
  ).length;
  if (requiredStaff(brandProcess, date) - staffed - lockedGaps <= 0) {
    return [];
  }

  const suggestions: FixSuggestion[] = [];
  for (const candidate of candidatesFor(input, brandProcess)) {
    if (
      staffedEmployeeExists(entries, candidate.employeeId) ||
      hasApprovedLeave(input, candidate.employeeId, date) ||
      exceedsDailyLoad(input, plan, candidate.employeeId, date, candidate.load)
    ) {
      continue;
    }

    const targetDay = dayFor(plan.days, candidate.employeeId, date);
    if (!targetDay) continue;

    const actions: FixSuggestion[] = [];
    if (
      (targetDay.status === "work" || targetDay.status === "holiday") &&
      !(targetDay.status === "holiday" && targetDay.locked)
    ) {
      actions.push({
        date,
        brandProcessId,
        employeeId: candidate.employeeId,
        source: candidate.source,
        action: "assign",
        load: candidate.load,
        sideEffects: sideEffects(
          input,
          candidate.employeeId,
          candidate.source,
          date,
        ),
      });
    } else if (targetDay.status === "weekly_off" && !targetDay.locked) {
      for (const alternative of weeklyOffAlternatives(
        input,
        plan,
        candidate.employeeId,
        date,
      )) {
        const effects = sideEffects(
          input,
          candidate.employeeId,
          candidate.source,
          date,
        );
        effects.push(`Weekly off moves to ${alternative.date}.`);
        if (
          (weekday(date) === 7) !== (weekday(alternative.date) === 7)
        ) {
          effects.push("Changes this employee's Sunday-off count.");
        }
        if (weekday(alternative.date) !== employeePreferredOff(input, candidate.employeeId)) {
          effects.push("Preferred weekday off is missed.");
        }
        actions.push({
          date,
          brandProcessId,
          employeeId: candidate.employeeId,
          source: candidate.source,
          action: "move_weekly_off",
          weeklyOffToDate: alternative.date,
          load: candidate.load,
          sideEffects: effects,
        });
      }
    }

    for (const action of actions) {
      const trial = applyUnchecked(input, plan, action);
      if (trial && !introducesBlocker(input, plan, trial)) {
        suggestions.push({
          ...action,
          sideEffects: [
            ...action.sideEffects,
            ...newSundayWarningEffects(input, plan, trial),
          ],
        });
      }
    }
  }

  return suggestions.sort(
    (a, b) =>
      sourceRank(a.source) - sourceRank(b.source) ||
      Number(a.action === "move_weekly_off") -
        Number(b.action === "move_weekly_off") ||
      a.load - b.load ||
      a.employeeId.localeCompare(b.employeeId) ||
      Number(
        weekday(a.weeklyOffToDate ?? a.date) !==
          employeePreferredOff(input, a.employeeId),
      ) -
        Number(
          weekday(b.weeklyOffToDate ?? b.date) !==
            employeePreferredOff(input, b.employeeId),
        ) ||
      (a.weeklyOffToDate ?? "").localeCompare(b.weeklyOffToDate ?? ""),
  );
}

export function applySuggestion(
  input: RosterInput,
  plan: RosterPlan,
  suggestion: FixSuggestion,
): RosterPlan | undefined {
  const trial = applyUnchecked(input, plan, suggestion);
  if (!trial || introducesBlocker(input, plan, trial)) return undefined;
  return trial;
}

function applyUnchecked(
  input: RosterInput,
  plan: RosterPlan,
  suggestion: FixSuggestion,
): RosterPlan | undefined {
  const brandProcess = input.brandProcesses.find(
    (item) => item.id === suggestion.brandProcessId,
  );
  const candidate = brandProcess
    ? candidatesFor(input, brandProcess).find(
        (item) =>
          item.employeeId === suggestion.employeeId &&
          item.sources.has(suggestion.source) &&
          item.load === suggestion.load,
      )
    : undefined;
  if (!brandProcess || !candidate) return undefined;
  if (
    !monthDates(plan.month).includes(suggestion.date) ||
    !operatesOnDate(brandProcess, suggestion.date, input.holidays)
  ) return undefined;

  const entries = plan.coverage.filter(
    (entry) =>
      entry.date === suggestion.date &&
      entry.brandProcessId === suggestion.brandProcessId,
  );
  const staffed = new Set(
    entries
      .filter(
        (entry) => entry.source !== "gap" && entry.employeeId !== null,
      )
      .map((entry) => entry.employeeId),
  ).size;
  const lockedGaps = entries.filter(
    (entry) => entry.source === "gap" && entry.locked,
  ).length;
  if (
    requiredStaff(brandProcess, suggestion.date) - staffed - lockedGaps <= 0 ||
    staffedEmployeeExists(entries, suggestion.employeeId) ||
    hasApprovedLeave(input, suggestion.employeeId, suggestion.date) ||
    exceedsDailyLoad(
      input,
      plan,
      suggestion.employeeId,
      suggestion.date,
      suggestion.load,
    )
  ) {
    return undefined;
  }

  const targetDay = dayFor(
    plan.days,
    suggestion.employeeId,
    suggestion.date,
  );
  if (!targetDay) return undefined;

  const nextPlan = copyPlan(plan);
  const nextTarget = dayFor(
    nextPlan.days,
    suggestion.employeeId,
    suggestion.date,
  );
  if (!nextTarget) return undefined;

  if (suggestion.action === "move_weekly_off") {
    const offDate = suggestion.weeklyOffToDate;
    const offDay = offDate
      ? dayFor(nextPlan.days, suggestion.employeeId, offDate)
      : undefined;
    if (
      targetDay.status !== "weekly_off" ||
      targetDay.locked ||
      !offDate ||
      !offDay ||
      (offDay.status !== "work" && offDay.status !== "holiday") ||
      offDay.locked ||
      hasApprovedLeave(input, suggestion.employeeId, offDate) ||
      hasCoverageOnDate(plan.coverage, suggestion.employeeId, offDate) ||
      mondayOfWeek(offDate) !== mondayOfWeek(suggestion.date) ||
      hasOtherWeeklyOff(
        plan,
        suggestion.employeeId,
        suggestion.date,
      )
    ) {
      return undefined;
    }
    nextTarget.status = "work";
    offDay.status = "weekly_off";
    nextPlan.compOffCredits = nextPlan.compOffCredits.filter(
      (credit) =>
        !(
          credit.employeeId === suggestion.employeeId &&
          credit.workDate === offDate
        ),
    );
    if (
      exceedsMaxConsecutiveDays(
        suggestion.employeeId,
        input.employees.find(
          (employee) => employee.id === suggestion.employeeId,
        )?.maxConsecutiveDays ?? 6,
        nextPlan.previousDays ?? [],
        nextPlan.days,
      )
    ) {
      return undefined;
    }
  } else if (
    (targetDay.status !== "work" && targetDay.status !== "holiday") ||
    (targetDay.status === "holiday" && targetDay.locked)
  ) {
    return undefined;
  }

  const gapIndex = nextPlan.coverage.findIndex(
    (entry) =>
      entry.date === suggestion.date &&
      entry.brandProcessId === suggestion.brandProcessId &&
      entry.source === "gap" &&
      !entry.locked,
  );
  if (gapIndex >= 0) nextPlan.coverage.splice(gapIndex, 1);

  nextPlan.coverage.push({
    date: suggestion.date,
    brandProcessId: suggestion.brandProcessId,
    employeeId: suggestion.employeeId,
    source: suggestion.source,
    load: suggestion.load,
  });
  if (nextTarget.status === "holiday") {
    nextTarget.status = "work";
  }
  const holiday = isHoliday(input.holidays, suggestion.date);
  if (
    holiday &&
    !nextPlan.compOffCredits.some(
      (credit) =>
        credit.employeeId === suggestion.employeeId &&
        credit.workDate === suggestion.date,
    )
  ) {
    nextPlan.compOffCredits.push({
      employeeId: suggestion.employeeId,
      workDate: suggestion.date,
      holidayName: holiday.name,
    });
  }
  return nextPlan;
}

function weeklyOffAlternatives(
  input: RosterInput,
  plan: RosterPlan,
  employeeId: string,
  date: string,
): RosterDay[] {
  if (hasOtherWeeklyOff(plan, employeeId, date)) return [];
  return plan.days
    .filter((day) => {
      return (
        day.employeeId === employeeId &&
        day.date !== date &&
        mondayOfWeek(day.date) === mondayOfWeek(date) &&
        (day.status === "work" || day.status === "holiday") &&
        !day.locked &&
        !hasApprovedLeave(input, employeeId, day.date) &&
        !hasCoverageOnDate(plan.coverage, employeeId, day.date)
      );
    })
    .sort(
      (a, b) =>
        Number(weekday(a.date) !== employeePreferredOff(input, employeeId)) -
          Number(weekday(b.date) !== employeePreferredOff(input, employeeId)) ||
        a.date.localeCompare(b.date),
    );
}

function exceedsDailyLoad(
  input: RosterInput,
  plan: RosterPlan,
  employeeId: string,
  date: string,
  additionalLoad: number,
): boolean {
  const currentLoad = plan.coverage
    .filter(
      (entry) =>
        entry.date === date &&
        entry.employeeId === employeeId &&
        entry.source !== "gap",
    )
    .reduce((total, entry) => {
      const brandProcess = input.brandProcesses.find(
        (item) => item.id === entry.brandProcessId,
      );
      const candidate = brandProcess
        ? candidatesFor(input, brandProcess).find(
            (item) => item.employeeId === employeeId,
          )
        : undefined;
      return total + (candidate?.load ?? entry.load ?? 1);
    }, 0);
  return (
    !Number.isFinite(additionalLoad) ||
    additionalLoad < 0 ||
    currentLoad + additionalLoad > 1 + Number.EPSILON
  );
}

function sideEffects(
  input: RosterInput,
  employeeId: string,
  source: FixSuggestion["source"],
  date: string,
): string[] {
  const effects: string[] = [];
  const role = input.employees.find(
    (employee) => employee.id === employeeId,
  )?.role;
  if (role === "floater" || source === "floater") {
    effects.push("Uses the pod floater.");
  }
  if (role === "lead" || source === "lead") {
    effects.push("Uses the pod lead as a last resort.");
  }
  const holiday = isHoliday(input.holidays, date);
  if (holiday) {
    effects.push(`Earns a compensatory-off credit for ${holiday.name}.`);
  }
  return effects;
}

function introducesBlocker(
  input: RosterInput,
  before: RosterPlan,
  after: RosterPlan,
): boolean {
  const previous = new Map<string, { count: number; shortfall: number }>();
  for (const issue of validate(input, before)) {
    if (issue.severity !== "blocker") continue;
    const current = previous.get(issue.id) ?? { count: 0, shortfall: 0 };
    current.count += 1;
    current.shortfall = Math.max(current.shortfall, issue.shortfall);
    previous.set(issue.id, current);
  }
  const next = new Map<string, { count: number; shortfall: number }>();
  for (const issue of validate(input, after)) {
    if (issue.severity !== "blocker") continue;
    const current = next.get(issue.id) ?? { count: 0, shortfall: 0 };
    current.count += 1;
    current.shortfall = Math.max(current.shortfall, issue.shortfall);
    next.set(issue.id, current);
  }
  for (const [id, issue] of next) {
    const prior = previous.get(id);
    if (
      !prior ||
      issue.count > prior.count ||
      issue.shortfall > prior.shortfall
    ) {
      return true;
    }
  }
  return false;
}

function newSundayWarningEffects(
  input: RosterInput,
  before: RosterPlan,
  after: RosterPlan,
): string[] {
  const previous = new Set(
    validate(input, before)
      .filter((issue) => issue.type === "unfair_sunday_off")
      .map((issue) => `${issue.id}|${issue.reason}`),
  );
  return validate(input, after)
    .filter(
      (issue) =>
        issue.type === "unfair_sunday_off" &&
        !previous.has(`${issue.id}|${issue.reason}`),
    )
    .map((issue) => `Unfair Sunday-off warning: ${issue.reason}`);
}

function hasOtherWeeklyOff(
  plan: RosterPlan,
  employeeId: string,
  date: string,
): boolean {
  return [...(plan.previousDays ?? []), ...plan.days].some(
    (day) =>
      day.employeeId === employeeId &&
      day.date !== date &&
      day.status === "weekly_off" &&
      mondayOfWeek(day.date) === mondayOfWeek(date),
  );
}

function hasCoverageOnDate(
  coverage: CoverageEntry[],
  employeeId: string,
  date: string,
): boolean {
  return coverage.some(
    (entry) =>
      entry.employeeId === employeeId &&
      entry.date === date &&
      entry.source !== "gap",
  );
}

function hasApprovedLeave(
  input: RosterInput,
  employeeId: string,
  date: string,
): boolean {
  return input.leaves.some(
    (leave) =>
      leave.employeeId === employeeId &&
      leave.status === "approved" &&
      leave.startDate <= date &&
      leave.endDate >= date,
  );
}

function staffedEmployeeExists(
  entries: CoverageEntry[],
  employeeId: string,
): boolean {
  return entries.some(
    (entry) =>
      entry.source !== "gap" && entry.employeeId === employeeId,
  );
}

function employeePreferredOff(
  input: RosterInput,
  employeeId: string,
): number {
  return (
    input.employees.find((employee) => employee.id === employeeId)
      ?.preferredOff ?? 7
  );
}

function dayFor(
  days: RosterDay[],
  employeeId: string,
  date: string,
): RosterDay | undefined {
  return days.find(
    (day) => day.employeeId === employeeId && day.date === date,
  );
}

function copyPlan(plan: RosterPlan): RosterPlan {
  return {
    ...plan,
    days: plan.days.map((day) => ({ ...day })),
    coverage: plan.coverage.map((entry) => ({ ...entry })),
    previousDays: plan.previousDays?.map((day) => ({ ...day })),
    compOffCredits: plan.compOffCredits.map((credit) => ({ ...credit })),
  };
}
