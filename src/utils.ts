import chalk from "chalk";

export class GeneratorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeneratorError";
  }
}

export function logError(message: string): void {
  console.error(chalk.red("✗"), message);
}

export function logSuccess(message: string): void {
  console.log(chalk.green("✓"), message);
}

export function logInfo(message: string): void {
  console.log(chalk.blue("ℹ"), message);
}

export function logWarning(message: string): void {
  console.log(chalk.yellow("⚠"), message);
}

export function sanitizeFileName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
