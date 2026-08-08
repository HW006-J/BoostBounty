import { describe, expect, it } from "vitest";
import { normalizePhoneNumber } from "@/lib/phone";

describe("normalizePhoneNumber", () => {
  it("accepts an already-E.164 number", () => {
    expect(normalizePhoneNumber("+447123456789")).toBe("+447123456789");
  });

  it("accepts E.164 with human-friendly spacing", () => {
    expect(normalizePhoneNumber("+44 7123 456789")).toBe("+447123456789");
  });

  it("normalizes a UK local mobile number to E.164", () => {
    expect(normalizePhoneNumber("07123456789")).toBe("+447123456789");
  });

  it("normalizes a spaced UK local number", () => {
    expect(normalizePhoneNumber("07123 456 789")).toBe("+447123456789");
  });

  it("rejects an empty string", () => {
    expect(normalizePhoneNumber("")).toBeNull();
    expect(normalizePhoneNumber("   ")).toBeNull();
  });

  it("rejects numbers without a country code or leading zero", () => {
    expect(normalizePhoneNumber("7123456789")).toBeNull();
  });

  it("rejects non-numeric input", () => {
    expect(normalizePhoneNumber("not-a-phone-number")).toBeNull();
  });

  it("rejects input that could break out of the AppleScript argv", () => {
    expect(normalizePhoneNumber('+447123456789"; do shell script "rm -rf /"')).toBeNull();
  });
});
