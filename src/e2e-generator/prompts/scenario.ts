import { ParsedFeature, Scenario } from "../../types.js";
import { E2EGenerationContext } from "../types.js";

/**
 * E2E テストファイル生成用プロンプトを構築
 */
export function buildE2ETestPrompt(
  feature: ParsedFeature,
  context: E2EGenerationContext
): string {
  const scenariosText = feature.scenarios
    .map((s) => {
      const steps = s.steps.map((st) => `  ${st.keyword} ${st.text}`).join("\n");
      return `Scenario: ${s.name}\n${steps}`;
    })
    .join("\n\n");

  const backgroundText = feature.background
    ? `Background:\n${feature.background.map((s) => `  ${s.keyword} ${s.text}`).join("\n")}`
    : "";

  return `Generate Playwright E2E tests for:

Feature: ${feature.name}
${feature.description || ""}

${backgroundText}

${scenariosText}

Base URL: ${context.baseUrl}

Requirements:
- Generate complete test file with imports
- Use describe/test structure
- Implement all scenarios as individual tests
- Extract Background to beforeEach if present
- Use semantic selectors (getByRole, getByLabel, getByText)
- Include proper assertions with expect()
- Handle Japanese text in selectors (use regex for partial matching)
- Use page.goto() in beforeEach for navigation

Output the complete TypeScript test file.`;
}

/**
 * セレクタ抽出用プロンプトを構築
 */
export function buildSelectorExtractionPrompt(scenarios: Scenario[]): string {
  const stepsText = scenarios
    .flatMap((s) => s.steps.map((st) => `- ${st.keyword} ${st.text}`))
    .join("\n");

  return `Analyze these Gherkin steps and extract all UI elements that need selectors:

${stepsText}

Identify:
1. Input fields (textbox, checkbox, etc.)
2. Buttons and clickable elements
3. Lists and containers
4. Text elements to verify

Return ONLY a JSON array of selector hints. No explanation.`;
}
