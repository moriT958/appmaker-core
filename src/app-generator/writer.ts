import { writeFile, mkdir, readFile } from "fs/promises";
import { join, dirname } from "path";
import prettier from "prettier";
import { GeneratedFile } from "./types.js";
import { GeneratorError, logInfo, logError } from "../utils.js";
import { TypeScriptValidator, TSError } from "./validator/typescript-validator.js";
import { ESLintValidator } from "./validator/eslint-validator.js";
import { IAppAIProvider } from "../core/interfaces/app-ai-provider.interface.js";

/**
 * 書き込み結果
 */
export interface WriteResult {
  filesWritten: number;
  errors: TSError[];
  fixed: string[];
}

/**
 * アプリケーションファイルライター
 * 生成されたファイルをNext.jsプロジェクトに書き込む
 */
export class AppFileWriter {
  constructor(
    private outputDir: string,
    private aiProvider?: IAppAIProvider
  ) {}

  /**
   * 複数のファイルを書き込み、検証・修正
   */
  async writeFiles(files: GeneratedFile[]): Promise<WriteResult> {
    // 1. 全ファイルを一旦書き込む
    for (const file of files) {
      await this.writeFile(file);
    }

    // 2. AI provider がなければ検証スキップ
    if (!this.aiProvider) {
      logInfo("\n✓ Files written (validation skipped - no AI provider)");
      return { filesWritten: files.length, errors: [], fixed: [] };
    }

    // 3. ESLint 検証 (Next.js ルールチェック)
    logInfo("\n🔍 Running ESLint validation...");
    const eslintValidator = new ESLintValidator();
    const eslintErrors = await eslintValidator.validate(this.outputDir);

    if (eslintErrors.length === 0) {
      logInfo("  ✓ No ESLint errors found");
      return { filesWritten: files.length, errors: [], fixed: [] };
    }

    // 4. ESLint エラーを TypeScript エラー形式に変換
    const errors = eslintValidator.convertToTSErrors(eslintErrors);

    logInfo(`  ⚠ Found ${errors.length} ESLint errors`);
    logInfo("  🔧 Attempting auto-fix with AI...\n");

    const validator = new TypeScriptValidator(); // fixErrors メソッド用
    const fixed = await this.fixErrors(validator, errors);

    // 5. 再検証
    logInfo("\n🔍 Re-validating after fixes...");
    const remainingESLintErrors = await eslintValidator.validate(this.outputDir);
    const remainingErrors = eslintValidator.convertToTSErrors(remainingESLintErrors);

    if (remainingErrors.length === 0) {
      logInfo("  ✓ All errors fixed!");
    } else {
      logInfo(
        `  ⚠ ${remainingErrors.length} errors remain (manual fix required)`
      );
    }

    return {
      filesWritten: files.length,
      errors: remainingErrors,
      fixed,
    };
  }

  /**
   * 単一ファイルを書き込む
   */
  async writeFile(file: GeneratedFile): Promise<void> {
    try {
      const fullPath = join(this.outputDir, file.path);

      // ディレクトリを作成
      const dir = dirname(fullPath);
      await mkdir(dir, { recursive: true });

      // コードをフォーマット
      const formattedContent = await this.formatCode(file.content, file.path);

      // ファイルを書き込み
      await writeFile(fullPath, formattedContent, "utf-8");
      logInfo(`  ✓ ${file.path}`);
    } catch (error) {
      if (error instanceof Error) {
        throw new GeneratorError(
          `Failed to write file ${file.path}: ${error.message}`
        );
      }
      throw new GeneratorError(`Failed to write file ${file.path}`);
    }
  }

  /**
   * コードをPrettierでフォーマット
   */
  private async formatCode(code: string, filePath: string): Promise<string> {
    try {
      // ファイルパスから言語を判定
      const parser = this.getParser(filePath);

      return await prettier.format(code, {
        parser,
        singleQuote: true,
        trailingComma: "es5",
        printWidth: 100,
        semi: true,
        tabWidth: 2,
      });
    } catch (error) {
      // フォーマット失敗時はそのまま返す
      logInfo(`  ⚠ Could not format ${filePath}, using original code`);
      return code;
    }
  }

  /**
   * ファイルパスからPrettierのparserを判定
   */
  private getParser(filePath: string): string {
    if (filePath.endsWith(".tsx") || filePath.endsWith(".jsx")) {
      return "typescript";
    }
    if (filePath.endsWith(".ts")) {
      return "typescript";
    }
    if (filePath.endsWith(".js")) {
      return "babel";
    }
    if (filePath.endsWith(".json")) {
      return "json";
    }
    if (filePath.endsWith(".css")) {
      return "css";
    }
    return "typescript"; // デフォルト
  }

  /**
   * エラーを AI で修正（最大3回試行）
   */
  private async fixErrors(
    validator: TypeScriptValidator,
    errors: TSError[]
  ): Promise<string[]> {
    const fixed: string[] = [];
    const errorsByFile = validator.groupErrorsByFile(errors);
    const maxRetries = 3;

    for (const [filePath, fileErrors] of errorsByFile) {
      logInfo(`  Fixing ${filePath} (${fileErrors.length} errors)...`);

      let attempt = 0;
      let currentErrors = fileErrors;

      while (attempt < maxRetries && currentErrors.length > 0) {
        try {
          // 現在のコードを読む
          const fullPath = join(this.outputDir, filePath);
          const currentCode = await readFile(fullPath, "utf-8");

          // AI に修正を依頼
          const fixedCode = await this.aiProvider!.fixTypeScriptErrors({
            filePath,
            currentCode,
            errors: currentErrors.map((e) => ({
              line: e.line,
              column: e.column,
              code: e.code,
              message: e.message,
            })),
          });

          // 修正されたコードを書き込む
          const formatted = await this.formatCode(fixedCode, filePath);
          await writeFile(fullPath, formatted, "utf-8");

          // 再検証（このファイルのみ）
          const allErrors = await validator.validate(this.outputDir);
          currentErrors = allErrors.filter((e) => e.file.includes(filePath));

          if (currentErrors.length === 0) {
            logInfo(`    ✓ Fixed successfully`);
            fixed.push(filePath);
            break;
          }

          attempt++;
          logInfo(
            `    ⚠ Retry ${attempt}/${maxRetries} (${currentErrors.length} errors remain)`
          );
        } catch (error) {
          logError(`    ✗ Fix attempt ${attempt + 1} failed: ${error}`);
          attempt++;
        }
      }

      if (currentErrors.length > 0) {
        logInfo(`    ⚠ Could not fix all errors in ${filePath}`);
      }
    }

    return fixed;
  }
}
