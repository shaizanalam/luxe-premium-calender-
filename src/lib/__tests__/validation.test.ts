import { describe, it, expect } from "vitest";
import {
  isValidIsoDate,
  pickAllowedFields,
  validateFestivalFields,
  validateMemberFields,
  validateTaskFields,
} from "@/lib/validation";
import { formatPhoneNumber } from "@/lib/utils";
import { getScheduleGroup } from "@/lib/date";

describe("API field whitelisting and validation", () => {
  it("strips disallowed keys like auth_user_id and prep_start_date", () => {
    const cleanFestival = pickAllowedFields(
      {
        festival_name: "Diwali",
        prep_start_date: "2026-10-01", // generated column
        id: "hacked",
      },
      ["festival_name", "festival_date", "prep_status"]
    );
    expect(cleanFestival).toEqual({ festival_name: "Diwali" });

    const cleanMember = pickAllowedFields(
      {
        name: "Aarav",
        auth_user_id: "spoofed-uid",
        role: "Team Member",
      },
      ["name", "email", "department", "role", "active"]
    );
    expect(cleanMember).toEqual({ name: "Aarav", role: "Team Member" });
  });

  it("validates task, festival, and member enums", () => {
    expect(validateTaskFields({ department: "Social Media", status: "Done" })).toBeNull();
    expect(validateTaskFields({ department: "InvalidDept" })).toMatch(/Invalid department/);
    expect(validateTaskFields({ task_date: "2026-02-30" })).toMatch(/YYYY-MM-DD/);
    expect(validateFestivalFields({ prep_status: "Planning" })).toBeNull();
    expect(validateFestivalFields({ festival_date: "bad-date" })).toMatch(/YYYY-MM-DD/);
    expect(isValidIsoDate("2026-12-03")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(validateFestivalFields({ prep_status: "Bogus" })).toMatch(/Invalid preparation/);
    expect(validateMemberFields({ email: "invalid-email" })).toMatch(/Valid email/);
    expect(validateMemberFields({ role: "Owner", email: "a@b.com" })).toBeNull();
  });

  it("formats Indian phone numbers and groups relative task dates cleanly", () => {
    expect(formatPhoneNumber("919800000003")).toBe("+91 98000 00003");
    expect(formatPhoneNumber("9876543210")).toBe("+91 98765 43210");
    expect(formatPhoneNumber(null)).toBe("");

    expect(getScheduleGroup("2026-12-01", "2026-12-03")).toBe("Overdue");
    expect(getScheduleGroup("2026-12-01", "2026-12-03", false)).toBe("Earlier");
    expect(getScheduleGroup("2026-12-03", "2026-12-03")).toBe("Today");
    expect(getScheduleGroup("2026-12-04", "2026-12-03")).toBe("Tomorrow");
    expect(getScheduleGroup("2026-12-07", "2026-12-03")).toBe("This week");
    expect(getScheduleGroup("2026-12-15", "2026-12-03")).toBe("Later");
  });
});
