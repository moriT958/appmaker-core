import { exec } from "child_process";
import { promisify } from "util";

export interface TSError {
  file: string;
  line: number;
  column: number;
  code: string;
  message: string;
  fullText: string;
}

/**
 * TypeScript コンパイラを使ってコードを検証
 */
export class TypeScriptValidator {
  /**
   * TypeScript コンパイラで検証
   * @returns エラー配列（空ならバリデーション成功）
   */
  async validate(projectDir: string): Promise<TSError[]> {
    const execAsync = promisify(exec);

    try {
      // tsc --noEmit で型チェックのみ実行
      await execAsync("npx tsc --noEmit", { cwd: projectDir });
      return []; // エラーなし
    } catch (error: any) {
      // stdout/stderr からエラーを解析
      const output = error.stdout || error.stderr || "";
      const errors = this.parseTypeScriptErrors(output);
      return errors;
    }
  }

  /**
   * tsc のエラー出力をパース
   */
  private parseTypeScriptErrors(output: string): TSError[] {
    const errors: TSError[] = [];
    const lines = output.split("\n");

    // 正規表現で解析:
    // app/blog/[id]/page.tsx(1,1): error TS1208: 'file.ts' cannot be compiled...
    const errorRegex = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.+)$/;

    for (const line of lines) {
      const match = line.match(errorRegex);
      if (match) {
        errors.push({
          file: match[1],
          line: parseInt(match[2]),
          column: parseInt(match[3]),
          code: match[4],
          message: match[5],
          fullText: line,
        });
      }
    }

    return errors;
  }

  /**
   * ファイルごとにエラーをグループ化
   */
  groupErrorsByFile(errors: TSError[]): Map<string, TSError[]> {
    const grouped = new Map<string, TSError[]>();

    for (const error of errors) {
      const existing = grouped.get(error.file) || [];
      existing.push(error);
      grouped.set(error.file, existing);
    }

    return grouped;
  }
}
