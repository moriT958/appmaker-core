import OpenAI from 'openai';
import { Scenario, Step, GenerationContext } from '../../types.js';
import { GeneratorError } from '../../utils.js';
import { IAIProvider } from '../interfaces/ai-provider.interface.js';

const SYSTEM_PROMPT = `You are a Playwright test automation expert.
Generate TypeScript test code that:
1. Uses Playwright best practices (getByRole, getByLabel, getByText, etc.)
2. Includes proper assertions with expect()
3. Handles async/await correctly
4. Adds clear comments for each Gherkin step in the format: // {keyword} {text}
5. Returns ONLY the test implementation code without any markdown formatting or explanations
6. Uses semantic selectors whenever possible
7. Includes appropriate waits and error handling

Important: Return ONLY executable TypeScript code. Do not include \`\`\`typescript or any other markdown formatting.`;

export class OpenAIProvider implements IAIProvider {
  private client: OpenAI;

  constructor(apiKey: string) {
    if (!apiKey) {
      throw new GeneratorError(
        'OpenAI API key is required. Set OPENAI_API_KEY environment variable or provide via config.'
      );
    }
    this.client = new OpenAI({ apiKey });
  }

  async generateScenarioImplementation(
    scenario: Scenario,
    context: GenerationContext
  ): Promise<string> {
    const stepsText = scenario.steps
      .map((step) => `${step.keyword} ${step.text}`)
      .join('\n');

    const userPrompt = this.buildPrompt(scenario.name, stepsText, context);

    try {
      const completion = await this.client.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: 2000,
      });

      const code = completion.choices[0]?.message?.content;

      if (!code) {
        throw new GeneratorError('No code generated from AI');
      }

      return this.cleanGeneratedCode(code);
    } catch (error) {
      if (error instanceof OpenAI.APIError) {
        throw new GeneratorError(`OpenAI API error: ${error.message}`);
      }
      throw error;
    }
  }

  async generateBackgroundImplementation(
    steps: Step[],
    context: GenerationContext
  ): Promise<string> {
    const stepsText = steps.map((step) => `${step.keyword} ${step.text}`).join('\n');

    const userPrompt = this.buildBackgroundPrompt(stepsText, context);

    try {
      const completion = await this.client.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: 1000,
      });

      const code = completion.choices[0]?.message?.content;

      if (!code) {
        throw new GeneratorError('No code generated from AI');
      }

      return this.cleanGeneratedCode(code);
    } catch (error) {
      if (error instanceof OpenAI.APIError) {
        throw new GeneratorError(`OpenAI API error: ${error.message}`);
      }
      throw error;
    }
  }

  private buildPrompt(scenarioName: string, stepsText: string, context: GenerationContext): string {
    let prompt = `Generate Playwright TypeScript test code for the following scenario:\n\n`;
    prompt += `Scenario: ${scenarioName}\n${stepsText}\n\n`;

    if (context.baseUrl) {
      prompt += `Base URL: ${context.baseUrl}\n\n`;
    }

    if (context.applicationInfo) {
      prompt += `Application: ${context.applicationInfo.name}\n`;
      prompt += `Description: ${context.applicationInfo.description}\n\n`;
    }

    prompt += `Requirements:
- Use async/await with Playwright page object
- Add a comment for each Gherkin step before the implementation
- Use semantic selectors (getByRole, getByLabel, getByText)
- Include proper assertions
- Return only the code inside the test function body
- Do NOT include the test() wrapper itself
- Do NOT include any markdown formatting`;

    return prompt;
  }

  private buildBackgroundPrompt(stepsText: string, context: GenerationContext): string {
    let prompt = `Generate Playwright TypeScript code for the following Background steps:\n\n`;
    prompt += `${stepsText}\n\n`;

    if (context.baseUrl) {
      prompt += `Base URL: ${context.baseUrl}\n\n`;
    }

    prompt += `Requirements:
- Use async/await with Playwright page object
- Add a comment for each Gherkin step
- Use semantic selectors
- Return only the code for the beforeEach function body
- Do NOT include the beforeEach wrapper itself
- Do NOT include any markdown formatting`;

    return prompt;
  }

  private cleanGeneratedCode(code: string): string {
    let cleaned = code.trim();

    // Remove markdown code blocks
    cleaned = cleaned.replace(/```typescript\n?/g, '');
    cleaned = cleaned.replace(/```javascript\n?/g, '');
    cleaned = cleaned.replace(/```ts\n?/g, '');
    cleaned = cleaned.replace(/```js\n?/g, '');
    cleaned = cleaned.replace(/```\n?/g, '');

    // Remove test() wrapper if present
    cleaned = cleaned.replace(/^test\(['"`].*?['"`],\s*async\s*\(\s*\{\s*page\s*\}\s*\)\s*=>\s*\{/m, '');
    cleaned = cleaned.replace(/^\}\);?\s*$/m, '');

    // Remove beforeEach wrapper if present
    cleaned = cleaned.replace(/^test\.beforeEach\(async\s*\(\s*\{\s*page\s*\}\s*\)\s*=>\s*\{/m, '');
    cleaned = cleaned.replace(/^\}\);?\s*$/m, '');

    return cleaned.trim();
  }
}
