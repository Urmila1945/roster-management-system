import {
  candidatesFor,
  isHoliday,
  monthDates,
  operatesOnDate,
  requiredStaff,
  toDate,
} from "./rules";
import type {
  CoverageEntry,
  RosterInput,
  RosterIssue,
  RosterIssueType,
  RosterPlan,
  RosterDay,
} from "./types";

interface IssueContext {
  date: string;
  employeeId?: string | null;
  brandProcessId?: string;
  shortfall?: number;
}

export function validate(
  input: RosterInput,
  plan: RosterPlan,
): RosterIssue[] {
  const issues: RosterIssue[] = [];
  const currentDates = monthDates(plan.month);
  const employees = input.employees.filter((employee) => employee.active !== false);
  const brands = new Map(input.brands.map((brand) => [brand.id, brand]));
  const processes = new Map(
    input.processes.map((process) => [process.id, process]),
  );
  const brandProcesses = new Map(
    input.brandProcesses.map((item) => [item.id, item]),
  );
  const schedule = new Map<string, RosterDay>();
  const fullSchedule = [...(plan.previousDays ?? []), ...plan.days];

  for (const day of fullSchedule) {
    schedule.set(`${day.employeeId}|${day.date}`, day);
  }

  const addIssue = (
    type: RosterIssueType,
    severity: RosterIssue["severity"],
    context: IssueContext,
    reason: string,
  ): void => {
    const brandProcess = context.brandProcessId
      ? brandProcesses.get(context.brandProcessId)
      : undefined;
    const brand = brandProcess
      ? brands.get(brandProcess.brandId)
      : undefined;
    const process = brandProcess
      ? processes.get(brandProcess.processId)
      : undefined;
    const employeeId = context.employeeId ?? null;
    issues.push({
      id: [
        type,
        context.date,
        employeeId ?? "none",
        context.brandProcessId ?? "none",
      ].join(":"),
      type,
      severity,
      date: context.date,
      employeeId,
      brandId: brand?.id ?? null,
      brandName: brand?.name ?? null,
      processId: process?.id ?? null,
      processName: process?.name ?? null,
      shortfall: context.shortfall ?? 0,
      reason,
    });
  };

  for (const date of currentDates) {
    for (const employee of employees) {
      const day = schedule.get(`${employee.id}|${date}`);
      if (!day) {
        addIssue(
          "missing_schedule",
          "blocker",
          { date, employeeId: employee.id },
          `${employee.id} has no roster status for this date.`,
        );
        continue;
      }

      const approvedLeave = input.leaves.find(
        (leave) =>
          leave.employeeId === employee.id &&
          leave.status === "approved" &&
          leave.startDate <= date &&
          leave.endDate >= date,
      );
      if (day.status === "work" && approvedLeave) {
        addIssue(
          "leave_conflict",
          "blocker",
          { date, employeeId: employee.id },
          `Scheduled to work during approved ${approvedLeave.type.replace("_", " ")}.`,
        );
      }
    }
  }

  validateWeeklyOffs(input, plan, currentDates, addIssue);
  validateConsecutiveDays(input, plan, addIssue);

  const coverageByKey = new Map<string, CoverageEntry[]>();
  const uniqueCoverage = new Set<string>();
  const dailyLoad = new Map<string, number>();
  const candidateLookup = new Map(
    input.brandProcesses.map((brandProcess) => [
      brandProcess.id,
      new Map(
        candidatesFor(input, brandProcess).map((candidate) => [
          candidate.employeeId,
          candidate,
        ]),
      ),
    ]),
  );

  for (const entry of plan.coverage) {
    const brandProcess = brandProcesses.get(entry.brandProcessId);
    if (!brandProcess) {
      addIssue(
        "unauthorized_cover",
        "blocker",
        { date: entry.date, shortfall: 1 },
        "Coverage references an unknown brand process.",
      );
      continue;
    }
    if (!operatesOnDate(brandProcess, entry.date, input.holidays)) {
      addIssue(
        "closed_day_coverage",
        "blocker",
        { date: entry.date, brandProcessId: entry.brandProcessId },
        "Coverage is assigned while this process is closed by its calendar.",
      );
    }

    const key = `${entry.date}|${entry.brandProcessId}`;
    coverageByKey.set(key, [...(coverageByKey.get(key) ?? []), entry]);
    if (entry.source === "gap") {
      if (entry.employeeId !== null) {
        addIssue(
          "unauthorized_cover",
          "blocker",
          { date: entry.date, brandProcessId: entry.brandProcessId },
          "A gap entry cannot name an employee.",
        );
      }
      continue;
    }
    if (entry.employeeId === null) {
      addIssue(
        "unauthorized_cover",
        "blocker",
        { date: entry.date, brandProcessId: entry.brandProcessId },
        "Assigned coverage has no employee.",
      );
      continue;
    }

    const employee = employees.find((item) => item.id === entry.employeeId);
    const candidate = candidateLookup
      .get(entry.brandProcessId)
      ?.get(entry.employeeId);
    if (
      !employee ||
      !candidate ||
      !candidate.sources.has(entry.source)
    ) {
      addIssue(
        "unauthorized_cover",
        "blocker",
        {
          date: entry.date,
          employeeId: entry.employeeId,
          brandProcessId: entry.brandProcessId,
        },
        "This employee is not assigned to the brand, listed as its backup, or the brand's pod lead.",
      );
    }

    const employeeDay = schedule.get(`${entry.employeeId}|${entry.date}`);
    if (!employeeDay || employeeDay.status !== "work") {
      addIssue(
        "leave_conflict",
        "blocker",
        {
          date: entry.date,
          employeeId: entry.employeeId,
          brandProcessId: entry.brandProcessId,
        },
        employeeDay
          ? `Assigned coverage while roster status is ${employeeDay.status}.`
          : "Assigned coverage without a roster status.",
      );
    }

    const uniqueKey = `${entry.date}|${entry.brandProcessId}|${entry.employeeId}`;
    if (uniqueCoverage.has(uniqueKey)) {
      addIssue(
        "duplicate_coverage",
        "blocker",
        {
          date: entry.date,
          employeeId: entry.employeeId,
          brandProcessId: entry.brandProcessId,
        },
        "An employee is counted more than once for the same brand process.",
      );
    }
    uniqueCoverage.add(uniqueKey);

    const load = candidate?.load ?? 1;
    const loadKey = `${entry.date}|${entry.employeeId}`;
    dailyLoad.set(loadKey, (dailyLoad.get(loadKey) ?? 0) + load);

    if (employee?.role === "floater") {
      addIssue(
        "floater_used",
        "warning",
        {
          date: entry.date,
          employeeId: entry.employeeId,
          brandProcessId: entry.brandProcessId,
        },
        "A floater is covering this process.",
      );
    } else if (employee?.role === "lead") {
      addIssue(
        "lead_used",
        "warning",
        {
          date: entry.date,
          employeeId: entry.employeeId,
          brandProcessId: entry.brandProcessId,
        },
        "The pod lead is covering this process as a last resort.",
      );
    }
  }

  for (const [key, load] of dailyLoad) {
    if (load > 1 + Number.EPSILON) {
      const [date, employeeId] = key.split("|");
      addIssue(
        "daily_load",
        "blocker",
        { date, employeeId, shortfall: Number((load - 1).toFixed(2)) },
        `Assigned daily load is ${load.toFixed(2)}, above the 1.00 limit.`,
      );
    }
  }

  for (const date of currentDates) {
    for (const brandProcess of input.brandProcesses) {
      if (!operatesOnDate(brandProcess, date, input.holidays)) continue;
      const entries =
        coverageByKey.get(`${date}|${brandProcess.id}`) ?? [];
      const staffed = new Set(
        entries
          .filter(
            (entry) =>
              entry.source !== "gap" && entry.employeeId !== null,
          )
          .map((entry) => entry.employeeId),
      ).size;
      const required = requiredStaff(brandProcess, date);
      if (staffed < required) {
        const missing = required - staffed;
        const reason =
          entries.find((entry) => entry.gapReason)?.gapReason ??
          gapReason(input, plan, brandProcess.id, date);
        addIssue(
          "minimum_staff",
          "blocker",
          {
            date,
            brandProcessId: brandProcess.id,
            shortfall: missing,
          },
          `Requires ${required} staff; ${staffed} assigned. ${reason}`,
        );
      }
    }
  }

  validatePreferredOff(input, plan, currentDates, addIssue);
  validateSundayFairness(input, plan, currentDates, addIssue);
  validateHolidayCredits(input, plan, currentDates, addIssue);

  return issues.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.severity === b.severity ? 0 : a.severity === "blocker" ? -1 : 1) ||
      a.id.localeCompare(b.id),
  );
}

function validateWeeklyOffs(
  input: RosterInput,
  plan: RosterPlan,
  currentDates: string[],
  addIssue: (
    type: RosterIssueType,
    severity: RosterIssue["severity"],
    context: IssueContext,
    reason: string,
  ) => void,
): void {
  const datesByWeek = new Map<string, string[]>();
  for (const date of currentDates) {
    const monday = toDate(date);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const weekKey = monday.toISOString().slice(0, 10);
    datesByWeek.set(weekKey, [...(datesByWeek.get(weekKey) ?? []), date]);
  }

  for (const employee of input.employees.filter(
    (item) => item.active !== false,
  )) {
    for (const dates of datesByWeek.values()) {
      const hasWeeklyOff = dates.some((date) =>
        [...(plan.previousDays ?? []), ...plan.days].some(
          (day) =>
            day.employeeId === employee.id &&
            day.date === date &&
            day.status === "weekly_off",
        ),
      ) || (plan.previousDays ?? []).some(
        (day) =>
          day.employeeId === employee.id &&
          isSameWeek(day.date, dates[0]) &&
          day.status === "weekly_off",
      );
      if (!hasWeeklyOff) {
        addIssue(
          "weekly_off_missing",
          "blocker",
          { date: dates[0], employeeId: employee.id },
          "No weekly off is scheduled in this calendar week.",
        );
      }
    }
  }
}

function validateConsecutiveDays(
  input: RosterInput,
  plan: RosterPlan,
  addIssue: (
    type: RosterIssueType,
    severity: RosterIssue["severity"],
    context: IssueContext,
    reason: string,
  ) => void,
): void {
  for (const employee of input.employees.filter(
    (item) => item.active !== false,
  )) {
    const days = [...(plan.previousDays ?? []), ...plan.days]
      .filter((day) => day.employeeId === employee.id)
      .sort((a, b) => a.date.localeCompare(b.date));
    let streak = 0;
    let previousDate: string | undefined;
    let reported = false;
    for (const day of days) {
      if (previousDate && day.date !== `${previousDate}`) {
        const expectedNext = new Date(`${previousDate}T00:00:00.000Z`);
        expectedNext.setUTCDate(expectedNext.getUTCDate() + 1);
        if (day.date !== expectedNext.toISOString().slice(0, 10)) streak = 0;
      }
      if (day.status === "work") {
        streak += 1;
        if (!reported && streak > employee.maxConsecutiveDays) {
          addIssue(
            "max_consecutive_days",
            "blocker",
            {
              date: day.date,
              employeeId: employee.id,
              shortfall: streak - employee.maxConsecutiveDays,
            },
            `Works ${streak} consecutive days; maximum is ${employee.maxConsecutiveDays}.`,
          );
          reported = true;
        }
      } else {
        streak = 0;
        reported = false;
      }
      previousDate = day.date;
    }
  }
}

function validatePreferredOff(
  input: RosterInput,
  plan: RosterPlan,
  currentDates: string[],
  addIssue: (
    type: RosterIssueType,
    severity: RosterIssue["severity"],
    context: IssueContext,
    reason: string,
  ) => void,
): void {
  for (const employee of input.employees.filter(
    (item) => item.active !== false,
  )) {
    for (const day of plan.days) {
      if (
        day.employeeId === employee.id &&
        day.status === "weekly_off" &&
        currentDates.includes(day.date) &&
        weekdayOf(day.date) !== employee.preferredOff
      ) {
        addIssue(
          "preferred_off_missed",
          "warning",
          { date: day.date, employeeId: employee.id },
          `Preferred weekday off was missed; scheduled off is weekday ${weekdayOf(day.date)}.`,
        );
      }
    }
  }
}

function validateSundayFairness(
  input: RosterInput,
  plan: RosterPlan,
  currentDates: string[],
  addIssue: (
    type: RosterIssueType,
    severity: RosterIssue["severity"],
    context: IssueContext,
    reason: string,
  ) => void,
): void {
  const sundayDates = currentDates.filter((date) => weekdayOf(date) === 7);
  if (sundayDates.length === 0) return;

  const byPod = new Map<string, Array<{ id: string; count: number }>>();
  for (const employee of input.employees.filter(
    (item) => item.active !== false,
  )) {
    const count = plan.days.filter(
      (day) =>
        day.employeeId === employee.id &&
        day.status === "weekly_off" &&
        sundayDates.includes(day.date),
    ).length;
    byPod.set(employee.podId, [
      ...(byPod.get(employee.podId) ?? []),
      { id: employee.id, count },
    ]);
  }

  for (const employees of byPod.values()) {
    const most = Math.max(...employees.map((employee) => employee.count));
    if (most <= 1) continue;
    for (const employee of employees) {
      if (most - employee.count > 1) {
        addIssue(
          "unfair_sunday_off",
          "warning",
          {
            date: sundayDates[0],
            employeeId: employee.id,
            shortfall: most - employee.count,
          },
          `Received ${employee.count} Sunday off(s); the highest count in the pod is ${most}.`,
        );
      }
    }
  }
}

function validateHolidayCredits(
  input: RosterInput,
  plan: RosterPlan,
  currentDates: string[],
  addIssue: (
    type: RosterIssueType,
    severity: RosterIssue["severity"],
    context: IssueContext,
    reason: string,
  ) => void,
): void {
  for (const day of plan.days) {
    if (!currentDates.includes(day.date) || day.status !== "work") continue;
    const holiday = isHoliday(input.holidays, day.date);
    if (!holiday) continue;
    const credited = plan.compOffCredits.some(
      (credit) =>
        credit.employeeId === day.employeeId &&
        credit.workDate === day.date,
    );
    if (!credited) {
      addIssue(
        "missing_comp_off_credit",
        "blocker",
        { date: day.date, employeeId: day.employeeId },
        `Worked public holiday "${holiday.name}" without a compensatory-off credit.`,
      );
    }
  }
}

function gapReason(
  input: RosterInput,
  plan: RosterPlan,
  brandProcessId: string,
  date: string,
): string {
  const brandProcess = input.brandProcesses.find(
    (item) => item.id === brandProcessId,
  );
  if (!brandProcess) return "The brand process no longer exists.";

  const candidates = candidatesFor(input, brandProcess);
  if (candidates.length === 0) {
    return "No assigned primary, teammate, backup, or pod lead is configured.";
  }
  const schedule = new Map(
    [...(plan.previousDays ?? []), ...plan.days].map((day) => [
      `${day.employeeId}|${day.date}`,
      day,
    ]),
  );
  const available = candidates.filter((candidate) => {
    const day = schedule.get(`${candidate.employeeId}|${date}`);
    return day?.status === "work";
  });
  if (available.length === 0) {
    return "All authorized people are on leave, weekly off, or otherwise unavailable.";
  }
  return "Authorized people are unavailable within the 1.00 daily load limit.";
}

function weekdayOf(date: string): number {
  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

function isSameWeek(first: string, second: string): boolean {
  const firstDate = new Date(`${first}T00:00:00.000Z`);
  const secondDate = new Date(`${second}T00:00:00.000Z`);
  firstDate.setUTCDate(
    firstDate.getUTCDate() - ((firstDate.getUTCDay() + 6) % 7),
  );
  secondDate.setUTCDate(
    secondDate.getUTCDate() - ((secondDate.getUTCDay() + 6) % 7),
  );
  return firstDate.getTime() === secondDate.getTime();
}
