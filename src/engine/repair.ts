import {
  monthDates,
  operatesOnDate,
  requiredStaff,
} from "./rules";
import type {
  CompOffCredit,
  CoverageEntry,
  RepairResult,
  RosterDay,
  RosterDiff,
  RosterInput,
  RosterPlan,
} from "./types";
import { applySuggestion, suggest } from "./suggest";
import { validate } from "./validate";

export function repair(
  input: RosterInput,
  plan: RosterPlan,
  affectedDates?: string[],
): RepairResult {
  const dates = monthDates(plan.month);
  const targetDates =
    affectedDates ??
    [...new Set(
      validate(input, plan)
        .filter((issue) => issue.type === "minimum_staff")
        .map((issue) => issue.date),
    )];

  for (const date of targetDates) {
    if (!dates.includes(date)) {
      throw new RangeError(`Repair date is outside roster month: ${date}`);
    }
  }

  const nextPlan = copyPlan(plan);
  for (const date of [...new Set(targetDates)].sort()) {
    const demands = input.brandProcesses
      .filter((brandProcess) =>
        operatesOnDate(brandProcess, date, input.holidays),
      )
      .sort((a, b) => a.id.localeCompare(b.id));

    for (const brandProcess of demands) {
      while (
        unfilledDemand(input, nextPlan.coverage, brandProcess.id, date) > 0
      ) {
        const options = suggest(input, nextPlan, date, brandProcess.id);
        const fixed = options
          .map((option) => applySuggestion(input, nextPlan, option))
          .find((candidate): candidate is RosterPlan => candidate !== undefined);
        if (!fixed) break;
        replacePlan(nextPlan, fixed);
      }
    }
  }

  return { plan: nextPlan, diff: diffPlans(plan, nextPlan) };
}

function unfilledDemand(
  input: RosterInput,
  coverage: CoverageEntry[],
  brandProcessId: string,
  date: string,
): number {
  const entries = coverage.filter(
    (entry) =>
      entry.brandProcessId === brandProcessId && entry.date === date,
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
  const brandProcess = input.brandProcesses.find(
    (item) => item.id === brandProcessId,
  );
  const required = brandProcess ? requiredStaff(brandProcess, date) : 0;
  return Math.max(0, required - staffed - lockedGaps);
}

function replacePlan(target: RosterPlan, source: RosterPlan): void {
  target.days = source.days;
  target.coverage = source.coverage;
  target.previousDays = source.previousDays;
  target.compOffCredits = source.compOffCredits;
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

function diffPlans(before: RosterPlan, after: RosterPlan): RosterDiff {
  const afterDays = new Map(
    after.days.map((day) => [`${day.employeeId}|${day.date}`, day]),
  );
  const dayChanges: RosterDiff["days"] = [];
  for (const beforeDay of before.days) {
    const afterDay = afterDays.get(`${beforeDay.employeeId}|${beforeDay.date}`);
    if (afterDay && !sameValue(beforeDay, afterDay)) {
      dayChanges.push({
        before: { ...beforeDay },
        after: { ...afterDay },
      });
    }
  }

  return {
    days: dayChanges.sort(
      (a, b) =>
        a.before.date.localeCompare(b.before.date) ||
        a.before.employeeId.localeCompare(b.before.employeeId),
    ),
    coverage: difference(before.coverage, after.coverage),
    compOffCredits: difference(before.compOffCredits, after.compOffCredits),
  };
}

function difference<T extends CoverageEntry | CompOffCredit>(
  before: T[],
  after: T[],
): { added: T[]; removed: T[] } {
  const remaining = new Map<string, number>();
  for (const item of after) {
    const key = valueKey(item);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }

  const removed: T[] = [];
  for (const item of before) {
    const key = valueKey(item);
    const count = remaining.get(key) ?? 0;
    if (count > 0) {
      remaining.set(key, count - 1);
    } else {
      removed.push({ ...item });
    }
  }

  const previous = new Map<string, number>();
  for (const item of before) {
    const key = valueKey(item);
    previous.set(key, (previous.get(key) ?? 0) + 1);
  }
  const added: T[] = [];
  for (const item of after) {
    const key = valueKey(item);
    const count = previous.get(key) ?? 0;
    if (count > 0) {
      previous.set(key, count - 1);
    } else {
      added.push({ ...item });
    }
  }
  return { added, removed };
}

function sameValue(first: unknown, second: unknown): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

function valueKey(value: CoverageEntry | CompOffCredit): string {
  return JSON.stringify(value);
}

