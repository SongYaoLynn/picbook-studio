import type { FetchMagazineOptions } from "./types";

const usage = `Usage: npm run fetch-magazine -- <reader-url> [--out file.pdf] [--name title] [--max-pages count] [--headful] [--resume]`;

export function parseFetchMagazineArgs(argv: string[]): FetchMagazineOptions {
  const sourceUrl = argv[0];
  if (!sourceUrl || sourceUrl.startsWith("--")) {
    throw new Error(usage);
  }

  const options: FetchMagazineOptions = {
    sourceUrl,
    maxPages: 300,
    headful: false,
    resume: false,
  };

  for (let index = 1; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--out") {
      options.out = readValue(argv, index, arg);
      index += 1;
    } else if (arg === "--name") {
      options.name = readValue(argv, index, arg);
      index += 1;
    } else if (arg === "--max-pages") {
      const value = Number.parseInt(readValue(argv, index, arg), 10);
      if (!Number.isInteger(value) || value < 1) {
        throw new Error("--max-pages must be a positive integer");
      }
      options.maxPages = value;
      index += 1;
    } else if (arg === "--headful") {
      options.headful = true;
    } else if (arg === "--resume") {
      options.resume = true;
    } else {
      throw new Error(`Unknown argument: ${arg}\n${usage}`);
    }
  }

  return options;
}

function readValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}
