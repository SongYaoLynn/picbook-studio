import { describe, expect, it } from "vitest";
import { parseFetchMagazineArgs } from "./cli";

describe("parseFetchMagazineArgs", () => {
  it("parses the required source URL with defaults", () => {
    const options = parseFetchMagazineArgs([
      "https://example.com/reader.html?page=0",
    ]);

    expect(options).toEqual({
      sourceUrl: "https://example.com/reader.html?page=0",
      maxPages: 300,
      headful: false,
      resume: false,
    });
  });

  it("parses optional flags", () => {
    const options = parseFetchMagazineArgs([
      "https://example.com/reader.html?page=0",
      "--out",
      "downloads/book.pdf",
      "--name",
      "book-name",
      "--max-pages",
      "42",
      "--headful",
      "--resume",
    ]);

    expect(options).toEqual({
      sourceUrl: "https://example.com/reader.html?page=0",
      out: "downloads/book.pdf",
      name: "book-name",
      maxPages: 42,
      headful: true,
      resume: true,
    });
  });

  it("rejects missing source URL", () => {
    expect(() => parseFetchMagazineArgs([])).toThrow("Usage:");
  });

  it("rejects invalid max page count", () => {
    expect(() =>
      parseFetchMagazineArgs(["https://example.com", "--max-pages", "0"]),
    ).toThrow("--max-pages must be a positive integer");
  });
});
