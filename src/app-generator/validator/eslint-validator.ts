import { exec } from "child_process";
import { promisify } from "util";
import { relative } from "path";
import { TSError } from "./typescript-validator.js";

export interface ESLintError {
  file: string;
  line: number;
  column: number;
  ruleId: string;
  message: string;
  severity: number;
}

/**
 * ESLint を使ってNext.js特有のルールを検証
 */
export class ESLintValidator {
  /**
   * ESLint で検証
   */
  async validate(projectDir: string): Promise<ESLintError[]> {
    const execAsync = promisify(exec);

    try {
      // ESLint を JSON 形式で実行
      const { stdout } = await execAsync(
        "npx eslint . --format json --ext .ts,.tsx",
        { cwd: projectDir }
      );

      return this.parseESLintOutput(stdout, projectDir);
    } catch (error: any) {
      // ESLint はエラーがあると exit code 1 を返す
      if (error.stdout) {
        return this.parseESLintOutput(error.stdout, projectDir);
      }
      throw error;
    }
  }

  /**
   * ESLint JSON 出力をパース
   */
  private parseESLintOutput(
    output: string,
    projectDir: string
  ): ESLintError[] {
    const errors: ESLintError[] = [];

    try {
      const results = JSON.parse(output);

      for (const result of results) {
        if (result.messages && result.messages.length > 0) {
          for (const msg of result.messages) {
            // 絶対パスを相対パスに変換
            const relativePath = relative(projectDir, result.filePath);

            errors.push({
              file: relativePath,
              line: msg.line,
              column: msg.column,
              ruleId: msg.ruleId || "ESLINT",
              message: msg.message,
              severity: msg.severity,
            });
          }
        }
      }
    } catch (e) {
      console.error("Failed to parse ESLint output:", e);
    }

    return errors;
  }

  /**
   * ESLint エラーを TypeScript Validator 形式に変換
   */
  convertToTSErrors(eslintErrors: ESLintError[]): TSError[] {
    return eslintErrors.map((e) => ({
      file: e.file,
      line: e.line,
      column: e.column,
      code: e.ruleId,
      message: e.message,
      fullText: `${e.file}(${e.line},${e.column}): ${e.ruleId}: ${e.message}`,
    }));
  }
}
