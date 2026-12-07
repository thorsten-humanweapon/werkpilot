import { describe, expect, it } from "vitest";
import { csvCell, detectDelimiter, parseCsv } from "./csv";

describe("parseCsv", () => {
  it("detects semicolon, comma and tab", () => {
    expect(detectDelimiter("a;b;c\n1;2;3")).toBe(";");
    expect(detectDelimiter("a,b,c")).toBe(",");
    expect(detectDelimiter("a\tb")).toBe("\t");
    expect(detectDelimiter('"x;y",b,c')).toBe(",");
  });
  it("handles BOM, quotes, escaped quotes, line breaks and CRLF", () => {
    const text = '﻿Nummer;Name\r\n"A-1";"Presse ""groß"""\r\nA-2;"zwei\nZeilen"\r\n\r\n';
    expect(parseCsv(text)).toEqual([
      ["Nummer", "Name"],
      ["A-1", 'Presse "groß"'],
      ["A-2", "zwei\nZeilen"],
    ]);
  });
  it("keeps empty cells and a last line without newline", () => {
    expect(parseCsv("a;b;c\n1;;3")).toEqual([["a", "b", "c"], ["1", "", "3"]]);
  });
  it("quotes cells when needed", () => {
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvCell('x"y')).toBe('"x""y"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(5)).toBe("5");
  });
});
