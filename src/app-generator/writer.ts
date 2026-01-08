import { writeFile, mkdir } from "fs/promises";
import { join, dirname } from "path";
import prettier from "prettier";
import { GeneratedFile } from "./types.js";
import { GeneratorError, logInfo } from "../utils.js";

/**
 * アプリケーションファイルライター
 * 生成されたファイルをNext.jsプロジェクトに書き込む
 */
export class AppFileWriter {
  constructor(private outputDir: string) {}

  /**
   * 複数のファイルを書き込む
   */
  async writeFiles(files: GeneratedFile[]): Promise<void> {
    for (const file of files) {
      await this.writeFile(file);
    }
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
}
