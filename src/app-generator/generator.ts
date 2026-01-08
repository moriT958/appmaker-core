import { spawn } from "child_process";
import { ParsedFeature } from "../types.js";
import { IAppAIProvider } from "../core/interfaces/app-ai-provider.interface.js";
import { GherkinAnalyzer } from "./analyzer.js";
import { AppFileWriter } from "./writer.js";
import { AppGenerationResult, GeneratedFile } from "./types.js";
import { GeneratorError, logInfo, logError } from "../utils.js";

export interface AppGeneratorConfig {
  outputDir?: string;
  appName?: string;
  skipCreateNextApp?: boolean; // テスト用
}

/**
 * Next.jsアプリケーションジェネレーター
 */
export class AppGenerator {
  private outputDir: string;
  private appName: string;
  private skipCreateNextApp: boolean;

  constructor(
    private aiProvider: IAppAIProvider,
    private config: AppGeneratorConfig = {}
  ) {
    this.outputDir = config.outputDir || "./generated";
    this.appName = config.appName || "";
    this.skipCreateNextApp = config.skipCreateNextApp || false;
  }

  /**
   * アプリケーションを生成
   */
  async generate(features: ParsedFeature[]): Promise<AppGenerationResult> {
    try {
      // 1. create-next-app を実行（スキップオプションがない場合）
      if (!this.skipCreateNextApp) {
        logInfo("Running create-next-app...");
        await this.runCreateNextApp();
      }

      // 2. フィーチャーを解析
      logInfo("Analyzing Gherkin features...");
      const analyzer = new GherkinAnalyzer(features, this.aiProvider);
      const appStructure = await analyzer.analyze();

      // アプリ名が指定されていない場合は解析結果から使用
      if (!this.appName) {
        this.appName = appStructure.appName;
      }

      // 3. 型定義を生成
      logInfo("\n📝 Generating type definitions...");
      const typeDefinitions = await this.aiProvider.generateTypeDefinitions(
        features
      );
      logInfo("  ✓ Type definitions generated");

      // 4. コンポーネントを生成
      logInfo(`\n🔨 Generating ${appStructure.components.length} components...`);
      const componentFiles: GeneratedFile[] = [];
      let componentIndex = 1;
      for (const componentSpec of appStructure.components) {
        logInfo(`  [${componentIndex}/${appStructure.components.length}] Generating ${componentSpec.name}...`);
        const componentCode = await this.aiProvider.generateComponent(
          componentSpec,
          { appName: this.appName }
        );
        componentFiles.push({
          path: `app/components/${componentSpec.name}.tsx`,
          content: componentCode,
        });
        logInfo(`  ✓ ${componentSpec.name} completed`);
        componentIndex++;
      }

      // 5. ページを生成
      logInfo("\n📄 Generating pages...");
      const pageFiles: GeneratedFile[] = [];
      for (const pageSpec of appStructure.pages) {
        logInfo(`  Generating page: ${pageSpec.name} (${pageSpec.route})`);
        const pageCode = await this.aiProvider.generatePage(pageSpec, {
          appName: this.appName,
        });
        const pagePath = this.routeToFilePath(pageSpec.route);
        pageFiles.push({
          path: pagePath,
          content: pageCode,
        });
        logInfo(`  ✓ Page generated at ${pagePath}`);
      }

      // 6. すべてのファイルを書き込み
      logInfo("\n💾 Writing files to disk...");
      const writer = new AppFileWriter(this.outputDir);
      const allFiles = [
        { path: "lib/types.ts", content: typeDefinitions },
        ...componentFiles,
        ...pageFiles,
      ];

      await writer.writeFiles(allFiles);

      logInfo(`\n✓ Successfully generated ${allFiles.length} files`);

      return {
        outputDir: this.outputDir,
        files: allFiles,
        components: componentFiles.length,
        pages: pageFiles.length,
      };
    } catch (error) {
      if (error instanceof Error) {
        logError(`Generation failed: ${error.message}`);
        throw new GeneratorError(`Failed to generate app: ${error.message}`);
      }
      throw new GeneratorError("Failed to generate app: Unknown error");
    }
  }

  /**
   * Next.jsのルートをファイルパスに変換
   * 例: "/" → "app/page.tsx"
   *     "/blog" → "app/blog/page.tsx"
   *     "/blog/[id]" → "app/blog/[id]/page.tsx"
   */
  private routeToFilePath(route: string): string {
    // ルートが "/" の場合
    if (route === "/") {
      return "app/page.tsx";
    }

    // 先頭の "/" を削除して、パスを構築
    const cleanRoute = route.startsWith("/") ? route.slice(1) : route;
    return `app/${cleanRoute}/page.tsx`;
  }

  /**
   * create-next-app を実行
   */
  private async runCreateNextApp(): Promise<void> {
    return new Promise((resolve, reject) => {
      const args = [
        "--yes", // インストールプロンプトをスキップ
        "create-next-app@latest",
        this.outputDir,
        "--typescript",
        "--tailwind",
        "--app",
        "--no-git",
        "--import-alias",
        "@/*",
        "--eslint", // ESLintを有効化
      ];

      logInfo(`Running: npx ${args.join(" ")}`);

      const child = spawn("npx", args, {
        stdio: "inherit",
        env: {
          ...process.env,
          // 環境変数で非インタラクティブモードを強制
          CI: "true",
        },
      });

      child.on("error", (error) => {
        logError(`create-next-app process error: ${error.message}`);
        reject(
          new GeneratorError(`Failed to run create-next-app: ${error.message}`)
        );
      });

      child.on("close", (code) => {
        if (code === 0) {
          logInfo("✓ create-next-app completed successfully");
          resolve();
        } else {
          const errorMsg = `create-next-app exited with code ${code}. This usually means:\n  - The output directory already exists (delete it first)\n  - Network issues preventing package download\n  - npm/node version incompatibility`;
          logError(errorMsg);
          reject(new GeneratorError(errorMsg));
        }
      });
    });
  }
}
