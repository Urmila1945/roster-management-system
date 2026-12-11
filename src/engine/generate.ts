import {
  candidatesFor,
  exceedsMaxConsecutiveDays,
  isHoliday,
  mondayOfWeek,
  monthDates,
  operatesOnDate,
  requiredStaff,
} from "./rules";
import type {
  BrandProcess,
  CompOffCredit,
  CoverageEntry,
  Employee,
  RosterDay,
  RosterInput,
  RosterPlan,
} from "./types";

export function generate(
  input: RosterInput,
  month: string,
  previousDays: RosterDay[] = [],
): RosterPlan {
  const dates = monthDates(month);
  const plan: RosterPlan = {
    month: dates[0],
    days: dates.flatMap((date) =>
      input.employees
        .filter((employee) => employee.active !== false)
        .map((employee) => ({
          employeeId: employee.id,
          date,
          status: initialStatus(input, employee.id, date),
        })),
    ),
    coverage: [],
    previousDays: previousDays.map((day) => ({ ...day })),
    compOffCredits: [],
  };

  placeWeeklyOffs(input, plan, dates);
  let allocation = allocate(input, plan, dates);
  plan.coverage = allocation.coverage;
  plan.compOffCredits = allocation.compOffCredits;

  const maxRepairs = Math.max(1, dates.length * input.employees.length);
  for (let attempt = 0; attempt < maxRepairs; attempt += 1) {
    const gapCount = shortfall(plan.coverage);
    if (gapCount === 0) break;

    const repair = findOffMove(input, plan, dates, gapCount);
    if (!repair) break;
    plan.days = repair.days;
    plan.coverage = repair.coverage;
    plan.compOffCredits = repair.compOffCredits;
  }

  return plan;
}

function initialStatus(
  input: RosterInput,
  employeeId: string,
  date: string,
): RosterDay["status"] {
  const leave = input.leaves.find(
    (item) =>
      item.employeeId === employeeId &&
      item.status === "approved" &&
      item.startDate <= date &&
      item.endDate >= date,
  );
  if (leave?.type === "leave") return "leave";
  if (leave?.type === "comp_off") return "comp_off";
  return isHoliday(input.holidays, date) ? "holiday" : "work";
}

function placeWeeklyOffs(
  input: RosterInput,
  plan: RosterPlan,
  dates: string[],
): void {
  const weeks = new Map<string, string[]>();
  for (const date of dates) {
    const monday = mondayOfWeek(date);
    weeks.set(monday, [...(weeks.get(monday) ?? []), date]);
  }
  const employees = input.employees
    .filter((employee) => employee.active !== false)
    .sort(
      (a, b) =>
        constrainedness(input, b) - constrainedness(input, a) ||
        a.id.localeCompare(b.id),
    );

  for (const [monday, weekDates] of weeks) {
    for (const employee of employees) {
      const alreadyOff = [...(plan.previousDays ?? []), ...plan.days].some(
        (day) =>
          day.employeeId === employee.id &&
          mondayOfWeek(day.date) === monday &&
          day.status === "weekly_off",
      );
      if (alreadyOff) continue;

      const options = weekDates
        .filter(
          (date) =>
            dayFor(plan.days, employee.id, date)?.status === "work",
        )
        .sort((a, b) => {
          const impact = offImpact(input, employee.id, a) -
            offImpact(input, employee.id, b);
          if (impact !== 0) return impact;

          const previousSundayOffs = sundayOffCount(plan, employee.id);
          const sundayBalance =
            (weekdayOf(a) === 7 ? previousSundayOffs * 2 - 1 : 0) -
            (weekdayOf(b) === 7 ? previousSundayOffs * 2 - 1 : 0);
          if (sundayBalance !== 0) return sundayBalance;

          const preferred =
            Number(weekdayOf(a) !== employee.preferredOff) -
            Number(weekdayOf(b) !== employee.preferredOff);
          if (preferred !== 0) return preferred;
          return a.localeCompare(b);
        });

      const selected = options[0];
      if (selected) {
        const day = dayFor(plan.days, employee.id, selected);
        if (day) day.status = "weekly_off";
      }
    }
  }

  for (const employee of employees) {
    let consecutiveWork = 0;
    const employeeDays = [...(plan.previousDays ?? []), ...plan.days]
      .filter((day) => day.employeeId === employee.id)
      .sort((a, b) => a.date.localeCompare(b.date));
    for (const day of employeeDays) {
      if (day.status !== "work") {
        consecutiveWork = 0;
        continue;
      }
      if (consecutiveWork >= employee.maxConsecutiveDays) {
        const scheduledDay = dayFor(plan.days, employee.id, day.date);
        if (scheduledDay) {
          scheduledDay.status = "weekly_off";
          consecutiveWork = 0;
          continue;
        }
      }
      consecutiveWork += 1;
    }
  }
}

function constrainedness(input: RosterInput, employee: Employee): number {
  return input.assignments.reduce((score, assignment) => {
    if (assignment.employeeId !== employee.id || assignment.type !== "primary") {
      return score;
    }
    const brandProcess = input.brandProcesses.find(
      (item) => item.id === assignment.brandProcessId,
    );
    if (!brandProcess) return score;
    const hasBackup = input.assignments.some(
      (item) =>
        item.brandProcessId === brandProcess.id && item.type === "backup",
    );
    return score + (hasBackup ? 2 : 5);
  }, 0);
}

function offImpact(
  input: RosterInput,
  employeeId: string,
  date: string,
): number {
  return input.brandProcesses.reduce((impact, brandProcess) => {
    if (!operatesOnDate(brandProcess, date, input.holidays)) return impact;
    const candidate = candidatesFor(input, brandProcess).find(
      (item) => item.employeeId === employeeId,
    );
    if (!candidate) return impact;
    const weight =
      candidate.source === "primary"
        ? 4
        : candidate.source === "teammate"
          ? 2
          : candidate.source === "floater"
            ? 1
            : 0.25;
    return impact + weight * requiredStaff(brandProcess, date);
  }, 0);
}

interface Allocation {
  coverage: CoverageEntry[];
  compOffCredits: CompOffCredit[];
}

function allocate(
  input: RosterInput,
  plan: RosterPlan,
  dates: string[],
): Allocation {
  restoreUnassignedHolidayStatuses(input, plan);

  const coverage: CoverageEntry[] = [];
  const dayLoad = new Map<string, number>();
  const credits = new Map<string, CompOffCredit>();
  const schedule = new Map(
    plan.days.map((day) => [`${day.employeeId}|${day.date}`, day]),
  );

  for (const date of dates) {
    const demands = input.brandProcesses
      .filter((brandProcess) =>
        operatesOnDate(brandProcess, date, input.holidays),
      )
      .sort((a, b) => {
        const aAvailable = availableCount(input, a, date, schedule, dayLoad);
        const bAvailable = availableCount(input, b, date, schedule, dayLoad);
        return (
          aAvailable - bAvailable ||
          requiredStaff(b, date) - requiredStaff(a, date) ||
          a.id.localeCompare(b.id)
        );
      });

    for (const brandProcess of demands) {
      const used = new Set<string>();
      const candidates = candidatesFor(input, brandProcess);
      const required = requiredStaff(brandProcess, date);
      let assigned = 0;

      while (assigned < required) {
        const candidate = candidates.find((item) => {
          if (used.has(item.employeeId) || item.load < 0) return false;
          const day = schedule.get(`${item.employeeId}|${date}`);
          if (!day || (day.status !== "work" && day.status !== "holiday")) {
            return false;
          }
          const currentLoad =
            dayLoad.get(`${item.employeeId}|${date}`) ?? 0;
          return currentLoad + item.load <= 1 + Number.EPSILON;
        });

        if (!candidate) {
          coverage.push({
            date,
            brandProcessId: brandProcess.id,
            employeeId: null,
            source: "gap",
            gapReason: explainAllocationGap(
              input,
              brandProcess,
              date,
              candidates,
              schedule,
              dayLoad,
            ),
          });
          assigned += 1;
          continue;
        }

        const employeeDay = schedule.get(`${candidate.employeeId}|${date}`);
        if (employeeDay?.status === "holiday") employeeDay.status = "work";
        used.add(candidate.employeeId);
        dayLoad.set(
          `${candidate.employeeId}|${date}`,
          (dayLoad.get(`${candidate.employeeId}|${date}`) ?? 0) +
            candidate.load,
        );
        coverage.push({
          date,
          brandProcessId: brandProcess.id,
          employeeId: candidate.employeeId,
          source: candidate.source,
          load: candidate.load,
        });
        assigned += 1;

        const holiday = isHoliday(input.holidays, date);
        if (holiday) {
          credits.set(`${candidate.employeeId}|${date}`, {
            employeeId: candidate.employeeId,
            workDate: date,
            holidayName: holiday.name,
          });
        }
      }
    }
  }

  return {
    coverage,
    compOffCredits: [...credits.values()].sort(
      (a, b) =>
        a.workDate.localeCompare(b.workDate) ||
        a.employeeId.localeCompare(b.employeeId),
    ),
  };
}

function availableCount(
  input: RosterInput,
  brandProcess: BrandProcess,
  date: string,
  schedule: Map<string, RosterDay>,
  dayLoad: Map<string, number>,
): number {
  return candidatesFor(input, brandProcess).filter((candidate) => {
    const day = schedule.get(`${candidate.employeeId}|${date}`);
    return (
      day !== undefined &&
      (day.status === "work" || day.status === "holiday") &&
      (dayLoad.get(`${candidate.employeeId}|${date}`) ?? 0) +
        candidate.load <=
        1 + Number.EPSILON
    );
  }).length;
}

function explainAllocationGap(
  input: RosterInput,
  brandProcess: BrandProcess,
  date: string,
  candidates: ReturnType<typeof candidatesFor>,
  schedule: Map<string, RosterDay>,
  dayLoad: Map<string, number>,
): string {
  if (candidates.length === 0) {
    return "No assigned primary, teammate, backup, or pod lead is configured.";
  }

  const statuses = candidates.map(
    (candidate) =>
      schedule.get(`${candidate.employeeId}|${date}`)?.status ?? "missing",
  );
  if (
    statuses.every((status) =>
      ["leave", "comp_off", "weekly_off", "holiday", "missing"].includes(
        status,
      ),
    )
  ) {
    const reasons = [
      statuses.includes("leave") ? "approved leave" : "",
      statuses.includes("comp_off") ? "compensatory off" : "",
      statuses.includes("weekly_off") ? "weekly off" : "",
      statuses.includes("holiday") ? "holiday" : "",
      statuses.includes("missing") ? "missing schedule" : "",
    ].filter(Boolean);
    return `All authorized people are unavailable: ${reasons.join(", ")}.`;
  }
  const hasAvailableLoad = candidates.some((candidate) => {
    const day = schedule.get(`${candidate.employeeId}|${date}`);
    return (
      (day?.status === "work" || day?.status === "holiday") &&
        (dayLoad.get(`${candidate.employeeId}|${date}`) ?? 0) +
          candidate.load <=
          1 + Number.EPSILON
    );
  });
  if (!hasAvailableLoad) {
    return "Authorized people would exceed the 1.00 daily load limit.";
  }
  return `No available person can fill the remaining ${requiredStaff(brandProcess, date)}-person demand.`;
}

interface OffMove {
  days: RosterDay[];
  coverage: CoverageEntry[];
  compOffCredits: CompOffCredit[];
}

function findOffMove(
  input: RosterInput,
  plan: RosterPlan,
  dates: string[],
  previousGapCount: number,
): OffMove | undefined {
  const gaps = plan.coverage.filter((entry) => entry.source === "gap");
  for (const gap of gaps) {
    const brandProcess = input.brandProcesses.find(
      (item) => item.id === gap.brandProcessId,
    );
    if (!brandProcess) continue;

    for (const candidate of candidatesFor(input, brandProcess)) {
      const offDay = dayFor(plan.days, candidate.employeeId, gap.date);
      if (offDay?.status !== "weekly_off") continue;
      const week = mondayOfWeek(gap.date);
      const alternatives = dates.filter(
        (date) =>
          mondayOfWeek(date) === week &&
          date !== gap.date &&
          dayFor(plan.days, candidate.employeeId, date)?.status === "work" &&
          !isHoliday(input.holidays, date),
      );

      for (const alternative of alternatives) {
        const trialDays = plan.days.map((day) => ({ ...day }));
        const trialOff = dayFor(trialDays, candidate.employeeId, gap.date);
        const trialWork = dayFor(trialDays, candidate.employeeId, alternative);
        if (!trialOff || !trialWork) continue;
        trialOff.status = "work";
        trialWork.status = "weekly_off";

        const trialPlan: RosterPlan = { ...plan, days: trialDays };
        if (
          exceedsMaxConsecutiveDays(
            candidate.employeeId,
            input.employees.find((employee) => employee.id === candidate.employeeId)
              ?.maxConsecutiveDays ?? 6,
            plan.previousDays ?? [],
            trialDays,
          )
        ) {
          continue;
        }
        const trialAllocation = allocate(input, trialPlan, dates);
        if (shortfall(trialAllocation.coverage) < previousGapCount) {
          return {
            days: trialDays,
            coverage: trialAllocation.coverage,
            compOffCredits: trialAllocation.compOffCredits,
          };
        }
      }
    }
  }
  return undefined;
}

function restoreUnassignedHolidayStatuses(
  input: RosterInput,
  plan: RosterPlan,
): void {
  for (const day of plan.days) {
    if (
      day.status === "work" &&
      isHoliday(input.holidays, day.date) &&
      !input.leaves.some(
        (leave) =>
          leave.employeeId === day.employeeId &&
          leave.status === "approved" &&
          leave.startDate <= day.date &&
          leave.endDate >= day.date,
      )
    ) {
      day.status = "holiday";
    }
  }
}

function shortfall(coverage: CoverageEntry[]): number {
  return coverage
    .filter((entry) => entry.source === "gap")
    .reduce((total, entry) => total + 1, 0);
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

function weekdayOf(date: string): number {
  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

function sundayOffCount(plan: RosterPlan, employeeId: string): number {
  return [...(plan.previousDays ?? []), ...plan.days].filter(
    (day) =>
      day.employeeId === employeeId &&
      day.status === "weekly_off" &&
      weekdayOf(day.date) === 7,
  ).length;
}

