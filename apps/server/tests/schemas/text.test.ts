import { describe, expect, it } from "vitest";
import { hasControlCharacter } from "../../src/schemas/text.js";

describe("hasControlCharacter", () => {
  it.each([
    { value: "", expected: false },
    { value: "plain-id", expected: false },
    { value: "space is allowed", expected: false },
    { value: "caf\u00e9", expected: false },
    { value: "\u0000", expected: true },
    { value: "a\u001fb", expected: true },
    { value: "a\u007fb", expected: true },
    { value: "a\tb", expected: true },
    { value: "line\nbreak", expected: true },
    { value: "carriage\rreturn", expected: true },
  ])("returns $expected for $value", ({ value, expected }) => {
    expect(hasControlCharacter(value)).toBe(expected);
  });

  it.each([
    { value: "a\tb", expected: false },
    { value: "line\nbreak", expected: false },
    { value: "carriage\rreturn", expected: false },
    { value: "a\u0000b", expected: true },
    { value: "a\u001fb", expected: true },
    { value: "a\u007fb", expected: true },
  ])("returns $expected for $value when whitespace is allowed", ({ value, expected }) => {
    expect(hasControlCharacter(value, { allowWhitespace: true })).toBe(expected);
  });
});
