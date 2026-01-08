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
      const analyzer = new GherkinAnalyzer(features);
      const appStructure = analyzer.analyze();

      // アプリ名が指定されていない場合は解析結果から使用
      if (!this.appName) {
        this.appName = appStructure.appName;
      }

      // 3. 型定義を生成
      logInfo("Generating type definitions...");
      const typeDefinitions = await this.aiProvider.generateTypeDefinitions(
        features
      );

      // 4. コンポーネントを生成
      logInfo(`Generating ${appStructure.components.length} components...`);
      const componentFiles: GeneratedFile[] = [];
      for (const componentSpec of appStructure.components) {
        const componentCode = await this.aiProvider.generateComponent(
          componentSpec,
          { appName: this.appName }
        );
        componentFiles.push({
          path: `app/components/${componentSpec.name}.tsx`,
          content: componentCode,
        });
      }

      // 5. メインページを生成
      logInfo("Generating main page...");
      const pageFiles: GeneratedFile[] = [];
      for (const pageSpec of appStructure.pages) {
        const pageCode = await this.aiProvider.generatePage(pageSpec, {
          appName: this.appName,
        });
        pageFiles.push({
          path: "app/page.tsx",
          content: pageCode,
        });
      }

      // 6. すべてのファイルを書き込み
      logInfo("Writing files...");
      const writer = new AppFileWriter(this.outputDir);
      const allFiles = [
        { path: "lib/types.ts", content: typeDefinitions },
        ...componentFiles,
        ...pageFiles,
      ];

      await writer.writeFiles(allFiles);

      logInfo(`✓ Successfully generated ${allFiles.length} files`);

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
   * create-next-app を実行
   */
  private async runCreateNextApp(): Promise<void> {
    return new Promise((resolve, reject) => {
      const args = [
        "create-next-app@latest",
        this.outputDir,
        "--typescript",
        "--tailwind",
        "--app",
        "--no-git",
        "--import-alias",
        "@/*",
      ];

      logInfo(`Running: npx ${args.join(" ")}`);

      const child = spawn("npx", args, {
        stdio: "inherit",
        shell: true,
      });

      child.on("error", (error) => {
        reject(
          new GeneratorError(`Failed to run create-next-app: ${error.message}`)
        );
      });

      child.on("close", (code) => {
        if (code === 0) {
          logInfo("✓ create-next-app completed successfully");
          resolve();
        } else {
          reject(
            new GeneratorError(
              `create-next-app exited with code ${code}`
            )
          );
        }
      });
    });
  }
}
