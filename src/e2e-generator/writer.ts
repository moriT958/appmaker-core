import * as fs from "fs/promises";
import * as path from "path";
import {
  E2EGenerationResult,
  GeneratedE2EFile,
  SelectorManifest,
  SelectorHint,
} from "./types.js";
import { logInfo, logError } from "../utils.js";

/**
 * E2E テストファイルライター
 */
export class E2EFileWriter {
  private outputDir: string;

  constructor(outputDir: string) {
    this.outputDir = outputDir;
  }

  /**
   * E2E テストファイルを書き込む
   */
  async writeFiles(result: E2EGenerationResult): Promise<void> {
    // 出力ディレクトリを作成
    await fs.mkdir(this.outputDir, { recursive: true });

    logInfo(`Writing ${result.files.length} E2E test files to ${this.outputDir}...`);

    for (const file of result.files) {
      await this.writeFile(file);
    }

    logInfo("E2E test files written successfully");
  }

  /**
   * 個別のファイルを書き込む
   */
  private async writeFile(file: GeneratedE2EFile): Promise<void> {
    const filePath = path.join(this.outputDir, file.path);
    await fs.writeFile(filePath, file.content, "utf-8");
    logInfo(`  Written: ${file.path} (${file.scenarioCount} scenarios)`);
  }

  /**
   * セレクタマニフェストを書き込む
   */
  async writeSelectorManifest(selectors: SelectorHint[]): Promise<void> {
    const manifest: SelectorManifest = {
      version: "1.0",
      generatedAt: new Date().toISOString(),
      selectors,
    };

    const manifestPath = path.join(this.outputDir, ".e2e-selectors.json");
    await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf-8");
    logInfo(`Selector manifest written: ${manifestPath}`);
  }

  /**
   * Playwright 設定ファイルを生成（存在しない場合）
   */
  async writePlaywrightConfig(baseUrl: string): Promise<void> {
    const configPath = path.join(this.outputDir, "playwright.config.ts");

    try {
      await fs.access(configPath);
      logInfo("Playwright config already exists, skipping...");
      return;
    } catch {
      // ファイルが存在しない場合は作成
    }

    const config = `import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: '${baseUrl}',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: '${baseUrl}',
    reuseExistingServer: !process.env.CI,
  },
});
`;

    await fs.writeFile(configPath, config, "utf-8");
    logInfo(`Playwright config written: ${configPath}`);
  }
}
