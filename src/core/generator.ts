import Handlebars from "handlebars";
import { readFile } from "fs/promises";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import prettier from "prettier";
import { ParsedFeature, TemplateData, GenerationContext } from "../types.js";
import { IAIProvider } from "./interfaces/ai-provider.interface.js";
import { GeneratorError, logInfo } from "../utils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class CodeGenerator {
  private aiProvider: IAIProvider;
  private template: HandlebarsTemplateDelegate | null = null;

  constructor(aiProvider: IAIProvider) {
    this.aiProvider = aiProvider;
  }

  async initialize(): Promise<void> {
    const templatePath = join(__dirname, "../templates/test-file.hbs");
    const templateContent = await readFile(templatePath, "utf-8");
    this.template = Handlebars.compile(templateContent);
  }

  async generateTestCode(
    feature: ParsedFeature,
    context: GenerationContext,
  ): Promise<string> {
    if (!this.template) {
      throw new GeneratorError(
        "Template not initialized. Call initialize() first.",
      );
    }

    logInfo(`Generating test for feature: ${feature.name}`);

    // Generate background implementation if exists
    let backgroundCode: string | undefined;
    if (feature.background && feature.background.length > 0) {
      logInfo("Generating background implementation...");
      backgroundCode = await this.aiProvider.generateBackgroundImplementation(
        feature.background,
        context,
      );
      backgroundCode = this.indentCode(backgroundCode, 4);
    }

    // Generate scenario implementations
    const scenarios = [];
    for (const scenario of feature.scenarios) {
      logInfo(`Generating scenario: ${scenario.name}`);
      const implementation =
        await this.aiProvider.generateScenarioImplementation(scenario, context);
      scenarios.push({
        name: scenario.name,
        implementation: this.indentCode(implementation, 4),
      });
    }

    const templateData: TemplateData = {
      featureName: feature.name,
      background: backgroundCode,
      scenarios,
    };

    const code = this.template(templateData);

    // Format with Prettier
    return this.formatCode(code);
  }

  private indentCode(code: string, spaces: number): string {
    const indent = " ".repeat(spaces);
    return code
      .split("\n")
      .map((line) => (line.trim() ? indent + line : line))
      .join("\n");
  }

  private async formatCode(code: string): Promise<string> {
    try {
      return await prettier.format(code, {
        parser: "typescript",
        singleQuote: true,
        trailingComma: "es5",
        printWidth: 100,
      });
    } catch (error) {
      // If formatting fails, return unformatted code
      logInfo("Warning: Could not format code with Prettier");
      return code;
    }
  }
}
