import { Scenario, Step, GenerationContext } from "../../types.js";
import { IAIProvider } from "../interfaces/ai-provider.interface.js";

export class MockAIProvider implements IAIProvider {
  async generateScenarioImplementation(
    scenario: Scenario,
    context: GenerationContext,
  ): Promise<string> {
    const lines: string[] = [];

    // BaseURL を追加
    if (context.baseUrl) {
      lines.push(`// Base URL: ${context.baseUrl}`);
      lines.push("");
    }

    // Generate comment for each step
    for (const step of scenario.steps) {
      const stepComment = `// ${step.keyword} ${step.text}`;
      lines.push(stepComment);
      lines.push("// TODO: Implement this step");
      lines.push("");
    }

    return lines.join("\n");
  }

  async generateBackgroundImplementation(
    steps: Step[],
    _: GenerationContext,
  ): Promise<string> {
    const lines: string[] = [];

    lines.push("// Background setup");
    lines.push("");

    for (const step of steps) {
      const stepComment = `// ${step.keyword} ${step.text}`;
      lines.push(stepComment);
      lines.push("// TODO: Implement this step");
      lines.push("");
    }

    return lines.join("\n");
  }
}
