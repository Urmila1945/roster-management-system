import { describe, expect, it } from "vitest";
import { generate } from "./generate";
import { monthDates } from "./rules";
import { repair } from "./repair";
import { suggest } from "./suggest";
import type {
  BrandProcess,
  RosterInput,
  RosterPlan,
  RosterDay,
} from "./types";
import { validate } from "./validate";

const month = "2027-01-01";
const monday = "2027-01-04";

function baseInput(): RosterInput {
  return {
    employees: [
      {
        id: "owner",
        podId: "pod-a",
        role: "agent",
        preferredOff: 7,
        maxConsecutiveDays: 6,
      },
      {
        id: "floater",
        podId: "pod-a",
        role: "floater",
        preferredOff: 7,
        maxConsecutiveDays: 6,
      },
      {
        id: "lead",
        podId: "pod-a",
        role: "lead",
        preferredOff: 7,
        maxConsecutiveDays: 6,
      },
    ],
    brands: [{ id: "brand-a", podId: "pod-a", name: "Brand A" }],
    processes: [{ id: "cs", name: "CS" }],
    brandProcesses: [
      {
        id: "brand-a-cs",
        brandId: "brand-a",
        processId: "cs",
        calendarType: "ALL_365",
        minStaff: 1,
      },
    ],
    assignments: [
      {
        id: "owner-primary",
        brandProcessId: "brand-a-cs",
        employeeId: "owner",
        type: "primary",
        load: 1,
      },
    ],
    holidays: [],
    leaves: [],
  };
}

function manualPlan(input: RosterInput, targetMonth = month): RosterPlan {
  const dates = monthDates(targetMonth);
  const days: RosterDay[] = dates.flatMap((date) =>
    input.employees
      .filter((employee) => employee.active !== false)
      .map((employee) => {
        const leave = input.leaves.find(
          (item) =>
            item.employeeId === employee.id &&
            item.status === "approved" &&
            item.startDate <= date &&
            item.endDate >= date,
        );
        return {
          employeeId: employee.id,
          date,
          status: leave
            ? leave.type
            : input.holidays.some((holiday) => holiday.date === date)
              ? "holiday"
              : "work",
        };
      }),
  );

  const weeks = new Map<string, string[]>();
  for (const date of dates) {
    const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
    const mondayDate = new Date(`${date}T00:00:00.000Z`);
    mondayDate.setUTCDate(mondayDate.getUTCDate() - ((weekday + 6) % 7));
    const key = mondayDate.toISOString().slice(0, 10);
    weeks.set(key, [...(weeks.get(key) ?? []), date]);
  }
  for (const employee of input.employees) {
    for (const week of weeks.values()) {
      const offDate = week.find((date) =>
        days.some(
          (day) =>
            day.employeeId === employee.id &&
            day.date === date &&
            day.status === "work",
        ),
      );
      const day = days.find(
        (item) => item.employeeId === employee.id && item.date === offDate,
      );
      if (day) day.status = "weekly_off";
    }
  }

  return {
    month: dates[0],
    days,
    coverage: [],
    compOffCredits: [],
  };
}

function entry(
  date: string,
  brandProcessId: string,
  employeeId: string,
  source: "primary" | "teammate" | "floater" | "lead" = "primary",
  load?: number,
) {
  return { date, brandProcessId, employeeId, source, load };
}

function issue(
  input: RosterInput,
  plan: RosterPlan,
  type: string,
  date: string,
) {
  return validate(input, plan).find(
    (item) => item.type === type && item.date === date,
  );
}

describe("validate", () => {
  it("reports a solo-owner leave gap when the pod lead is also unavailable", () => {
    const input = baseInput();
    input.leaves = [
      {
        employeeId: "owner",
        startDate: monday,
        endDate: monday,
        type: "leave",
        status: "approved",
      },
      {
        employeeId: "lead",
        startDate: monday,
        endDate: monday,
        type: "comp_off",
        status: "approved",
      },
    ];
    const plan = manualPlan(input);

    const gap = issue(input, plan, "minimum_staff", monday);

    expect(gap?.shortfall).toBe(1);
    expect(gap?.reason).toContain("Requires 1 staff; 0 assigned");
    expect(gap?.reason).toContain("unavailable");
    expect(issue(input, plan, "leave_conflict", monday)).toBeUndefined();
  });

  it("finds a gap introduced by a manual coverage edit", () => {
    const input = baseInput();
    const plan = manualPlan(input);
    plan.coverage = [];

    expect(issue(input, plan, "minimum_staff", monday)?.shortfall).toBe(1);
  });

  it("rejects unauthorized coverage and a daily load above one", () => {
    const input = baseInput();
    input.employees.push({
      id: "unassigned",
      podId: "pod-a",
      role: "agent",
      preferredOff: 7,
      maxConsecutiveDays: 6,
    });
    const second: BrandProcess = {
      id: "brand-a-retention",
      brandId: "brand-a",
      processId: "retention",
      calendarType: "ALL_365",
      minStaff: 1,
    };
    input.processes.push({ id: "retention", name: "Retention" });
    input.brandProcesses.push(second);
    input.assignments.push({
      id: "owner-retention",
      brandProcessId: second.id,
      employeeId: "owner",
      type: "primary",
      load: 1,
    });
    const plan = manualPlan(input);
    plan.coverage = [
      entry(monday, "brand-a-cs", "owner", "primary", 1),
      entry(monday, "brand-a-cs", "unassigned", "primary", 0.1),
      entry(monday, second.id, "owner", "primary", 1),
    ];

    expect(issue(input, plan, "unauthorized_cover", monday)).toBeDefined();
    expect(issue(input, plan, "daily_load", monday)?.shortfall).toBe(1);
  });

  it("applies each brand calendar independently on a public holiday", () => {
    const input = baseInput();
    input.brands.push(
      { id: "brand-b", podId: "pod-a", name: "Brand B" },
      { id: "brand-c", podId: "pod-a", name: "Brand C" },
    );
    input.brandProcesses.push(
      {
        id: "brand-b-cs",
        brandId: "brand-b",
        processId: "cs",
        calendarType: "HOLIDAYS_OFF",
        minStaff: 1,
      },
      {
        id: "brand-c-cs",
        brandId: "brand-c",
        processId: "cs",
        calendarType: "SUNDAY_HOLIDAYS_OFF",
        minStaff: 1,
      },
    );
    input.assignments.push(
      {
        id: "owner-b",
        brandProcessId: "brand-b-cs",
        employeeId: "owner",
        type: "primary",
        load: 0.2,
      },
      {
        id: "owner-c",
        brandProcessId: "brand-c-cs",
        employeeId: "owner",
        type: "primary",
        load: 0.2,
      },
    );
    input.holidays = [{ date: "2027-01-26", name: "Republic Day" }];
    const plan = manualPlan(input);
    const ownerDay = plan.days.find(
      (day) => day.employeeId === "owner" && day.date === "2027-01-26",
    );
    if (ownerDay) ownerDay.status = "work";
    plan.coverage = [
      entry("2027-01-26", "brand-a-cs", "owner", "primary", 1),
    ];
    plan.compOffCredits = [
      { employeeId: "owner", workDate: "2027-01-26", holidayName: "Republic Day" },
    ];

    const issues = validate(input, plan);

    expect(
      issues.some(
        (item) =>
          item.type === "minimum_staff" &&
          item.date === "2027-01-26" &&
          item.brandId !== "brand-a",
      ),
    ).toBe(false);
    expect(
      issues.some(
        (item) =>
          item.type === "closed_day_coverage" &&
          item.date === "2027-01-26",
      ),
    ).toBe(false);
  });

  it("counts previous-month work when enforcing consecutive days", () => {
    const input = baseInput();
    const plan = manualPlan(input);
    plan.previousDays = [
      "2026-12-26",
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
    ].map((date) => ({ employeeId: "owner", date, status: "work" }));
    const first = plan.days.find(
      (day) => day.employeeId === "owner" && day.date === "2027-01-01",
    );
    if (first) first.status = "work";

    expect(
      issue(input, plan, "max_consecutive_days", "2027-01-01")?.shortfall,
    ).toBe(1);
  });
});

describe("generate", () => {
  it("covers a solo owner’s weekly off with the pod lead", () => {
    const input = baseInput();

    const plan = generate(input, month);
    const ownerOffs = plan.days.filter(
      (day) => day.employeeId === "owner" && day.status === "weekly_off",
    );

    expect(ownerOffs.length).toBeGreaterThanOrEqual(4);
    for (const off of ownerOffs) {
      expect(
        plan.coverage.some(
          (item) =>
            item.date === off.date &&
            item.brandProcessId === "brand-a-cs" &&
            item.source === "lead",
        ),
      ).toBe(true);
    }
    expect(
      validate(input, plan).filter((item) => item.severity === "blocker"),
    ).toHaveLength(0);
  });

  it("applies a Monday minimum-staff override", () => {
    const input = baseInput();
    input.brandProcesses[0].weekdayOverrides = { 1: 2 };

    const plan = generate(input, month);
    const mondayStaff = plan.coverage.filter(
      (item) =>
        item.date === monday &&
        item.brandProcessId === "brand-a-cs" &&
        item.employeeId !== null,
    );

    expect(mondayStaff).toHaveLength(2);
  });

  it("adds rest days for employees with a shorter streak limit", () => {
    const input = baseInput();
    input.employees[0].maxConsecutiveDays = 3;

    const plan = generate(input, month);

    expect(
      validate(input, plan).filter(
        (item) =>
          item.type === "max_consecutive_days" &&
          item.employeeId === "owner",
      ),
    ).toHaveLength(0);
  });

  it("keeps a shared team covered when one of three owners is absent", () => {
    const input = baseInput();
    input.employees = input.employees.filter(
      (employee) => employee.id !== "floater",
    );
    input.employees.push(
      {
        id: "owner-2",
        podId: "pod-a",
        role: "agent",
        preferredOff: 7,
        maxConsecutiveDays: 6,
      },
      {
        id: "owner-3",
        podId: "pod-a",
        role: "agent",
        preferredOff: 7,
        maxConsecutiveDays: 6,
      },
    );
    input.brandProcesses[0].minStaff = 2;
    input.assignments[0].load = 0.5;
    input.assignments.push(
      {
        id: "owner-2-primary",
        brandProcessId: "brand-a-cs",
        employeeId: "owner-2",
        type: "primary",
        load: 0.5,
      },
      {
        id: "owner-3-primary",
        brandProcessId: "brand-a-cs",
        employeeId: "owner-3",
        type: "primary",
        load: 0.5,
      },
    );
    input.leaves = [
      {
        employeeId: "owner-3",
        startDate: monday,
        endDate: monday,
        type: "leave",
        status: "approved",
      },
    ];

    const plan = generate(input, month);
    const staffed = new Set(
      plan.coverage
        .filter(
          (item) =>
            item.date === monday &&
            item.brandProcessId === "brand-a-cs" &&
            item.employeeId !== null,
        )
        .map((item) => item.employeeId),
    );

    expect(staffed.size).toBeGreaterThanOrEqual(2);
  });

  it("does not overbook a floater requested by two brands", () => {
    const input = baseInput();
    input.brands.push({ id: "brand-b", podId: "pod-a", name: "Brand B" });
    input.brandProcesses.push({
      id: "brand-b-cs",
      brandId: "brand-b",
      processId: "cs",
      calendarType: "ALL_365",
      minStaff: 1,
    });
    input.assignments.push(
      {
        id: "brand-a-floater",
        brandProcessId: "brand-a-cs",
        employeeId: "floater",
        type: "backup",
        load: 0.6,
      },
      {
        id: "brand-b-owner",
        brandProcessId: "brand-b-cs",
        employeeId: "owner",
        type: "primary",
        load: 1,
      },
      {
        id: "brand-b-floater",
        brandProcessId: "brand-b-cs",
        employeeId: "floater",
        type: "backup",
        load: 0.6,
      },
    );
    input.employees.push({
      id: "owner-b",
      podId: "pod-a",
      role: "agent",
      preferredOff: 7,
      maxConsecutiveDays: 6,
    });
    input.assignments[0].load = 1;
    input.assignments.push({
      id: "brand-b-owner-primary",
      brandProcessId: "brand-b-cs",
      employeeId: "owner-b",
      type: "primary",
      load: 1,
    });
    input.leaves = ["owner", "owner-b"].map((employeeId) => ({
      employeeId,
      startDate: monday,
      endDate: monday,
      type: "leave" as const,
      status: "approved" as const,
    }));

    const plan = generate(input, month);
    const floaterCoverage = plan.coverage.filter(
      (item) =>
        item.date === monday &&
        item.employeeId === "floater" &&
        item.source === "floater",
    );
    const dailyFloaterLoad = floaterCoverage.reduce(
      (total, item) => total + (item.load ?? 0),
      0,
    );
    const coveredBrands = new Set(
      plan.coverage
        .filter(
          (item) =>
            item.date === monday &&
            item.employeeId !== null &&
            item.source !== "gap",
        )
        .map((item) => item.brandProcessId),
    );

    expect(dailyFloaterLoad).toBeLessThanOrEqual(1);
    expect(coveredBrands).toEqual(new Set(["brand-a-cs", "brand-b-cs"]));
    expect(
      plan.coverage.some(
        (item) =>
          item.date === monday &&
          item.brandProcessId === "brand-b-cs" &&
          item.source === "lead",
      ),
    ).toBe(true);
  });

  it("preserves an explicit gap when neither owner nor pod lead is available", () => {
    const input = baseInput();
    input.leaves = ["owner", "lead"].map((employeeId) => ({
      employeeId,
      startDate: monday,
      endDate: monday,
      type: "leave" as const,
      status: "approved" as const,
    }));

    const plan = generate(input, month);

    expect(
      plan.coverage.some(
        (item) =>
          item.date === monday &&
          item.brandProcessId === "brand-a-cs" &&
          item.source === "gap" &&
          item.employeeId === null &&
          item.gapReason,
      ),
    ).toBe(true);
  });

  it("keeps the three calendar types separate on a holiday and credits work", () => {
    const input = baseInput();
    input.brands.push(
      { id: "brand-b", podId: "pod-a", name: "Brand B" },
      { id: "brand-c", podId: "pod-a", name: "Brand C" },
    );
    input.brandProcesses.push(
      {
        id: "brand-b-cs",
        brandId: "brand-b",
        processId: "cs",
        calendarType: "HOLIDAYS_OFF",
        minStaff: 1,
      },
      {
        id: "brand-c-cs",
        brandId: "brand-c",
        processId: "cs",
        calendarType: "SUNDAY_HOLIDAYS_OFF",
        minStaff: 1,
      },
    );
    input.assignments.push(
      {
        id: "owner-b",
        brandProcessId: "brand-b-cs",
        employeeId: "owner",
        type: "primary",
        load: 0.2,
      },
      {
        id: "owner-c",
        brandProcessId: "brand-c-cs",
        employeeId: "owner",
        type: "primary",
        load: 0.2,
      },
    );
    input.holidays = [{ date: "2027-01-26", name: "Republic Day" }];

    const plan = generate(input, month);
    const holidayCoverage = plan.coverage.filter(
      (item) => item.date === "2027-01-26",
    );

    expect(holidayCoverage.map((item) => item.brandProcessId)).toEqual([
      "brand-a-cs",
    ]);
    expect(plan.compOffCredits).toContainEqual({
      employeeId: "owner",
      workDate: "2027-01-26",
      holidayName: "Republic Day",
    });
  });
});

describe("suggest", () => {
    it("ranks an available primary before the pod lead", () => {
      const input = baseInput();
      const plan = generate(input, month);
      plan.coverage = plan.coverage.filter(
        (item) =>
          item.date !== monday || item.brandProcessId !== "brand-a-cs",
      );

      const options = suggest(input, plan, monday, "brand-a-cs");

      expect(options[0]).toMatchObject({
        employeeId: "owner",
        source: "primary",
        action: "assign",
        sideEffects: [],
      });
      expect(options.some((option) => option.source === "lead")).toBe(true);
    });

    it("reports the floater usage side effect", () => {
      const input = baseInput();
      input.assignments.push({
        id: "floater-backup",
        brandProcessId: "brand-a-cs",
        employeeId: "floater",
        type: "backup",
        load: 1,
      });
      input.leaves = ["owner", "lead"].map((employeeId) => ({
        employeeId,
        startDate: monday,
        endDate: monday,
        type: "leave" as const,
        status: "approved" as const,
      }));
      input.employees.forEach((employee) => {
        employee.maxConsecutiveDays = 30;
      });
      const plan = manualPlan(input);
      const floaterMonday = plan.days.find(
        (day) => day.employeeId === "floater" && day.date === monday,
      );
      if (floaterMonday) floaterMonday.status = "work";
      const floaterSunday = plan.days.find(
        (day) =>
          day.employeeId === "floater" && day.date === "2027-01-10",
      );
      if (floaterSunday) floaterSunday.status = "weekly_off";

      const options = suggest(input, plan, monday, "brand-a-cs");

      expect(options[0]).toMatchObject({
        employeeId: "floater",
        source: "floater",
        action: "assign",
        sideEffects: ["Uses the pod floater."],
      });
    });
  });

describe("repair", () => {
    it("moves an unlocked weekly off and returns a diff without mutating the input", () => {
      const input = baseInput();
      input.employees[0].maxConsecutiveDays = 30;
      const plan = manualPlan(input);
      plan.coverage = [
        {
          date: monday,
          brandProcessId: "brand-a-cs",
          employeeId: null,
          source: "gap",
          gapReason: "No available owner.",
        },
      ];

      const result = repair(input, plan, [monday]);

      expect(result.plan.days).toContainEqual({
        employeeId: "owner",
        date: monday,
        status: "work",
      });
      expect(
        result.plan.days.find(
          (day) => day.employeeId === "owner" && day.date === "2027-01-10",
        )?.status,
      ).toBe("weekly_off");
      expect(result.plan.coverage).toContainEqual(
        entry(monday, "brand-a-cs", "owner", "primary", 1),
      );
      expect(result.diff.coverage.removed).toEqual([
        expect.objectContaining({ source: "gap", date: monday }),
      ]);
      expect(result.diff.days).toHaveLength(2);
      expect(
        plan.days.find(
          (day) => day.employeeId === "owner" && day.date === monday,
        )?.status,
      ).toBe("weekly_off");
    });

    it("preserves locked gaps and does not change locked schedule or coverage cells", () => {
      const input = baseInput();
      const plan = manualPlan(input);
      const ownerOff = plan.days.find(
        (day) => day.employeeId === "owner" && day.date === monday,
      );
      if (ownerOff) ownerOff.locked = true;
      plan.coverage = [
        {
          date: monday,
          brandProcessId: "brand-a-cs",
          employeeId: null,
          source: "gap",
          locked: true,
          gapReason: "Locked uncovered slot.",
        },
        {
          date: "2027-01-05",
          brandProcessId: "brand-a-cs",
          employeeId: "owner",
          source: "primary",
          load: 1,
          locked: true,
        },
      ];

      const result = repair(input, plan, [monday]);

      expect(result.diff.days).not.toContainEqual(
        expect.objectContaining({
          before: expect.objectContaining({
            employeeId: "owner",
            date: monday,
            locked: true,
          }),
        }),
      );
      expect(result.plan.coverage).toContainEqual(
        expect.objectContaining({
          date: monday,
          employeeId: null,
          source: "gap",
          locked: true,
        }),
      );
      expect(result.plan.coverage).toContainEqual(
        expect.objectContaining({
          date: "2027-01-05",
          employeeId: "owner",
          locked: true,
        }),
      );
      expect(result.diff.coverage.removed).toHaveLength(0);
    });

    it("repairs only the requested date", () => {
      const input = baseInput();
      input.employees.forEach((employee) => {
        employee.maxConsecutiveDays = 30;
      });
      const plan = manualPlan(input);
      plan.coverage = [
        {
          date: monday,
          brandProcessId: "brand-a-cs",
          employeeId: null,
          source: "gap",
        },
        {
          date: "2027-01-05",
          brandProcessId: "brand-a-cs",
          employeeId: null,
          source: "gap",
        },
      ];

      const result = repair(input, plan, [monday]);

      expect(
        result.plan.coverage.some(
          (item) =>
            item.date === monday &&
            item.brandProcessId === "brand-a-cs" &&
            item.employeeId !== null,
        ),
      ).toBe(true);
      expect(
        result.plan.coverage.some(
          (item) =>
            item.date === "2027-01-05" &&
            item.brandProcessId === "brand-a-cs" &&
            item.source === "gap",
        ),
      ).toBe(true);
      expect(
        result.diff.coverage.added.every((item) => item.date === monday),
      ).toBe(true);
  });
});
