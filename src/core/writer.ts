import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { access, constants } from "fs/promises";
import { sanitizeFileName, GeneratorError, logSuccess } from "../utils.js";

export class TestFileWriter {
  private outputDir: string;

  constructor(outputDir: string = "./tests") {
    this.outputDir = outputDir;
  }

  async writeTestFile(featureName: string, code: string): Promise<string> {
    await this.ensureOutputDir();

    const fileName = `${sanitizeFileName(featureName)}.spec.ts`;
    const filePath = join(this.outputDir, fileName);

    try {
      await writeFile(filePath, code, "utf-8");
      logSuccess(`Test file created: ${filePath}`);
      return filePath;
    } catch (error) {
      throw new GeneratorError(
        `Failed to write test file: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  async writeTestFiles(
    features: Array<{ name: string; code: string }>,
  ): Promise<string[]> {
    const paths = [];
    for (const feature of features) {
      const path = await this.writeTestFile(feature.name, feature.code);
      paths.push(path);
    }
    return paths;
  }

  private async ensureOutputDir(): Promise<void> {
    try {
      await access(this.outputDir, constants.F_OK);
    } catch {
      // ディレクトリが存在しない場合は作成する
      await mkdir(this.outputDir, { recursive: true });
    }
  }
}
