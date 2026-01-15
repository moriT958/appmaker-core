import { spawn } from "child_process";
import { ParsedFeature } from "../types.js";
import { IAppAIProvider } from "../core/interfaces/app-ai-provider.interface.js";
import { GherkinAnalyzer } from "./analyzer.js";
import { AppFileWriter } from "./writer.js";
import { AppGenerationResult, GeneratedFile, E2EIntegrationContext } from "./types.js";
import { GeneratorError, logInfo, logError } from "../utils.js";

export interface AppGeneratorConfig {
  outputDir?: string;
  appName?: string;
  skipCreateNextApp?: boolean; // テスト用
  e2eContext?: E2EIntegrationContext; // E2E連携コンテキスト
}

/**
 * Next.jsアプリケーションジェネレーター
 */
export class AppGenerator {
  private outputDir: string;
  private appName: string;
  private skipCreateNextApp: boolean;
  private e2eContext?: E2EIntegrationContext;

  constructor(
    private aiProvider: IAppAIProvider,
    private config: AppGeneratorConfig = {}
  ) {
    this.outputDir = config.outputDir || "./generated";
    this.appName = config.appName || "";
    this.skipCreateNextApp = config.skipCreateNextApp || false;
    this.e2eContext = config.e2eContext;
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
      if (this.e2eContext) {
        logInfo(`  📋 Using ${this.e2eContext.selectors.length} E2E selectors for compatibility`);
      }
      const componentFiles: GeneratedFile[] = [];
      let componentIndex = 1;
      for (const componentSpec of appStructure.components) {
        logInfo(`  [${componentIndex}/${appStructure.components.length}] Generating ${componentSpec.name}...`);
        const componentCode = await this.aiProvider.generateComponent(
          componentSpec,
          {
            appName: this.appName,
            e2eSelectors: this.e2eContext?.selectors,
          }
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

      // 6. API Routes を生成
      logInfo("\n📡 Generating API Routes...");
      const apiRouteFiles: GeneratedFile[] = [];
      for (const routeSpec of appStructure.apiRoutes) {
        logInfo(`  Generating ${routeSpec.method} ${routeSpec.path}`);
        const routeCode = await this.aiProvider.generateAPIRoute(routeSpec, {
          entityName: appStructure.appName,
          sharedTypes: appStructure.sharedTypes,
        });
        const routePath = this.routeToAPIFilePath(routeSpec.path);
        apiRouteFiles.push({
          path: routePath,
          content: routeCode,
        });
        logInfo(`  ✓ API route generated at ${routePath}`);
      }

      // 7. すべてのファイルを書き込み（検証・修正含む）
      logInfo("\n💾 Writing files to disk...");
      const writer = new AppFileWriter(this.outputDir, this.aiProvider);
      const allFiles = [
        { path: "lib/types.ts", content: typeDefinitions },
        ...componentFiles,
        ...pageFiles,
        ...apiRouteFiles,
      ];

      const writeResult = await writer.writeFiles(allFiles);

      logInfo(`\n✓ Successfully generated ${allFiles.length} files`);

      if (writeResult.errors.length > 0) {
        logInfo(
          `\n⚠ Warning: ${writeResult.errors.length} TypeScript errors remain`
        );
        logInfo("  Manual fixes may be required. See errors above.\n");
      }

      return {
        outputDir: this.outputDir,
        files: allFiles,
        components: componentFiles.length,
        pages: pageFiles.length,
        apiRoutes: apiRouteFiles.length,
        validationErrors: writeResult.errors,
        fixedFiles: writeResult.fixed,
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
   * API Route パスをファイルパスに変換
   * 例: "/api/blog" → "app/api/blog/route.ts"
   *     "/api/blog/[id]" → "app/api/blog/[id]/route.ts"
   */
  private routeToAPIFilePath(path: string): string {
    // 先頭の "/" を削除
    const cleanPath = path.startsWith("/") ? path.slice(1) : path;
    return `app/${cleanPath}/route.ts`;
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
