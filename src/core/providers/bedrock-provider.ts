import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { fromIni } from "@aws-sdk/credential-providers";
import { Scenario, Step, GenerationContext, ParsedFeature } from "../../types.js";
import {
  IAppAIProvider,
  ComponentSpec,
  PageSpec,
} from "../interfaces/app-ai-provider.interface.js";
import { GeneratorError, logInfo, logError } from "../../utils.js";

export interface BedrockProviderConfig {
  region?: string;
  model?: string;
  profile?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  maxTokens?: number;
  temperature?: number;
}

/**
 * AWS Bedrock を使用したAIプロバイダー
 * テスト生成とアプリ生成の両方に対応
 */
export class BedrockProvider implements IAppAIProvider {
  private client: BedrockRuntimeClient;
  private model: string;
  private maxTokens: number;
  private temperature: number;

  constructor(config: BedrockProviderConfig = {}) {
    const region = config.region || process.env.AWS_REGION || "us-east-1";
    const profile = config.profile || process.env.AWS_PROFILE;
    const accessKeyId = config.accessKeyId || process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = config.secretAccessKey || process.env.AWS_SECRET_ACCESS_KEY;

    // AWS クレデンシャルの設定
    const clientConfig: any = { region };

    if (accessKeyId && secretAccessKey) {
      // 明示的なクレデンシャル（.envまたは引数から）
      clientConfig.credentials = {
        accessKeyId,
        secretAccessKey,
      };
    } else if (profile) {
      // AWSプロファイルを使用
      clientConfig.credentials = fromIni({ profile });
    }
    // それ以外の場合は、デフォルトのクレデンシャルプロバイダーチェーンを使用

    this.client = new BedrockRuntimeClient(clientConfig);
    this.model =
      config.model ||
      process.env.BEDROCK_MODEL ||
      "us.anthropic.claude-3-5-sonnet-20240620-v1:0"; // リージョンプレフィックス付き
    this.maxTokens = config.maxTokens || 4096;
    this.temperature = config.temperature ?? 0.3;
  }

  /**
   * Bedrock APIを呼び出してテキストを生成
   */
  private async invokeModel(
    systemPrompt: string,
    userPrompt: string,
    maxTokens?: number
  ): Promise<string> {
    try {
      const payload = {
        anthropic_version: "bedrock-2023-05-31",
        max_tokens: maxTokens || this.maxTokens,
        temperature: this.temperature,
        system: systemPrompt,
        messages: [
          {
            role: "user",
            content: userPrompt,
          },
        ],
      };

      const command = new InvokeModelCommand({
        modelId: this.model,
        body: JSON.stringify(payload),
        contentType: "application/json",
        accept: "application/json",
      });

      const response = await this.client.send(command);
      const responseBody = JSON.parse(
        new TextDecoder().decode(response.body)
      );

      if (
        responseBody.content &&
        responseBody.content.length > 0 &&
        responseBody.content[0].text
      ) {
        return responseBody.content[0].text;
      }

      throw new GeneratorError(
        "Unexpected response format from Bedrock"
      );
    } catch (error) {
      if (error instanceof Error) {
        throw new GeneratorError(
          `Bedrock API error: ${error.message}`
        );
      }
      throw new GeneratorError("Unknown error calling Bedrock API");
    }
  }

  /**
   * コードブロックから実際のコードを抽出
   */
  private extractCode(text: string): string {
    // コードブロック（```で囲まれている）を抽出
    const codeBlockMatch = text.match(/```(?:typescript|tsx|ts|javascript|jsx|js)?\n([\s\S]*?)```/);
    if (codeBlockMatch) {
      return codeBlockMatch[1].trim();
    }

    // コードブロックがない場合はそのまま返す
    return text.trim();
  }

  /**
   * Playwrightテストシナリオ実装を生成
   */
  async generateScenarioImplementation(
    scenario: Scenario,
    context: GenerationContext
  ): Promise<string> {
    const systemPrompt = `You are an expert Playwright test automation engineer. Generate Playwright test code for the given Gherkin scenario.

Requirements:
- Use semantic selectors (getByRole, getByLabel, getByText, etc.)
- Write clean, maintainable TypeScript code
- Include proper error handling
- Follow Playwright best practices
- Output ONLY the code inside the test function body, no function declaration
- Do not include any explanations or markdown formatting`;

    const steps = scenario.steps
      .map((s) => `${s.keyword} ${s.text}`)
      .join("\n");

    const userPrompt = `Generate Playwright test code for this scenario:

Scenario: ${scenario.name}
${steps}

Base URL: ${context.baseUrl || "http://localhost:3000"}
${context.applicationInfo ? `Application: ${context.applicationInfo.name}` : ""}

Output only the test implementation code (inside the test function), no explanations.`;

    logInfo(`Generating test for scenario: ${scenario.name}`);
    const code = await this.invokeModel(systemPrompt, userPrompt, 2000);
    return this.extractCode(code);
  }

  /**
   * Playwrightバックグラウンドステップ実装を生成
   */
  async generateBackgroundImplementation(
    steps: Step[],
    context: GenerationContext
  ): Promise<string> {
    const systemPrompt = `You are an expert Playwright test automation engineer. Generate Playwright beforeEach hook code for the given Gherkin background steps.

Requirements:
- Use semantic selectors (getByRole, getByLabel, getByText, etc.)
- Write clean TypeScript code
- Output ONLY the code inside the beforeEach function body
- Do not include any explanations or markdown formatting`;

    const stepsText = steps.map((s) => `${s.keyword} ${s.text}`).join("\n");

    const userPrompt = `Generate beforeEach setup code for these background steps:

${stepsText}

Base URL: ${context.baseUrl || "http://localhost:3000"}
${context.applicationInfo ? `Application: ${context.applicationInfo.name}` : ""}

Output only the implementation code, no explanations.`;

    logInfo("Generating background implementation");
    const code = await this.invokeModel(systemPrompt, userPrompt, 1000);
    return this.extractCode(code);
  }

  /**
   * Reactコンポーネントを生成
   */
  async generateComponent(
    spec: ComponentSpec,
    context: any
  ): Promise<string> {
    const systemPrompt = `You are an expert Next.js and React developer. Generate a TypeScript React component based on the given Gherkin steps.

Requirements:
- Use 'use client' directive for client components
- TypeScript with proper type definitions
- Clean, semantic HTML
- Tailwind CSS for styling
- Follow React best practices
- Use modern React patterns (hooks, functional components)
- Include proper prop types
- Output ONLY the complete component code
- Do not include any explanations`;

    const stepsText = spec.gherkinSteps.join("\n");
    const propsHint = spec.suggestedProps
      ? `\nSuggested props: ${spec.suggestedProps.join(", ")}`
      : "";

    const userPrompt = `Generate a React component based on these Gherkin steps:

Component name: ${spec.name}
Purpose: ${spec.purpose}
${propsHint}

Gherkin steps:
${stepsText}

Output the complete TypeScript component code.`;

    logInfo(`    Calling Bedrock API for ${spec.name}...`);
    const code = await this.invokeModel(systemPrompt, userPrompt);
    return this.extractCode(code);
  }

  /**
   * Next.jsページを生成
   */
  async generatePage(spec: PageSpec, context: any): Promise<string> {
    // 動的ルートかどうかを判定
    const isDynamicRoute = /\[[\w]+\]/.test(spec.route);
    const dynamicParams = isDynamicRoute
      ? spec.route.match(/\[([\w]+)\]/g)?.map(p => p.slice(1, -1)) || []
      : [];

    const systemPrompt = `You are an expert Next.js developer. Generate a Next.js App Router page component based on the given scenarios.

Requirements:
- Use Next.js 15+ App Router conventions
- TypeScript with proper types
- Use 'use client' if client-side features are needed
- Tailwind CSS for styling
- Follow Next.js best practices
- Output ONLY the complete page component code
- Do not include any explanations${isDynamicRoute ? `
- This is a DYNAMIC ROUTE page
- IMPORTANT: In Next.js 15, params is a Promise that must be awaited
- Make the page component an async function
- Define proper types for params: { params: Promise<{ ${dynamicParams.map(p => `${p}: string`).join(', ')} }> }
- Await params before accessing: const { ${dynamicParams[0] || 'id'} } = await params
- Example:
  export default async function Page({ params }: { params: Promise<{ ${dynamicParams[0] || 'id'}: string }> }) {
    const { ${dynamicParams[0] || 'id'} } = await params;
    // use ${dynamicParams[0] || 'id'} here
  }` : ''}`;

    const scenariosText = spec.scenarios
      .map(
        (s) =>
          `Scenario: ${s.name}\n${s.steps.map((step) => `  ${step}`).join("\n")}`
      )
      .join("\n\n");

    const userPrompt = `Generate a Next.js page component for:

Page name: ${spec.name}
Route: ${spec.route}${isDynamicRoute ? ` (Dynamic route - await params to extract ${dynamicParams.join(', ')})` : ''}

Scenarios:
${scenariosText}

Output the complete TypeScript page component code.`;

    logInfo(`    Calling Bedrock API for page...`);
    const code = await this.invokeModel(systemPrompt, userPrompt);
    return this.extractCode(code);
  }

  /**
   * TypeScript型定義を生成
   */
  async generateTypeDefinitions(
    features: ParsedFeature[]
  ): Promise<string> {
    logInfo("    Calling Bedrock API for type definitions...");

    const systemPrompt = `You are an expert TypeScript developer. Generate TypeScript type definitions based on Gherkin feature files.

Requirements:
- Analyze the features to identify data entities
- Create clean, reusable TypeScript interfaces
- Use descriptive names
- Include JSDoc comments for clarity
- Output ONLY the TypeScript type definitions
- Do not include any explanations`;

    const featuresText = features
      .map((f) => {
        const scenarios = f.scenarios
          .map((s) => {
            const steps = s.steps.map((st) => `    ${st.keyword} ${st.text}`).join("\n");
            return `  Scenario: ${s.name}\n${steps}`;
          })
          .join("\n\n");
        return `Feature: ${f.name}\n${scenarios}`;
      })
      .join("\n\n");

    const userPrompt = `Analyze these Gherkin features and generate appropriate TypeScript type definitions:

${featuresText}

Generate TypeScript interfaces for the data entities mentioned in these features.`;

    const code = await this.invokeModel(systemPrompt, userPrompt);
    return this.extractCode(code);
  }

  /**
   * フィーチャーから主要なエンティティ名を抽出
   */
  async extractEntityName(features: ParsedFeature[]): Promise<string> {
    logInfo("    Extracting entity name from features...");

    const systemPrompt = `You are an expert at analyzing software requirements. Extract the main domain entity name from Gherkin feature files.

Requirements:
- Return ONLY a single word in PascalCase (e.g., "Todo", "User", "Product", "Article")
- The entity should be the main subject of the application
- Do not include any explanations or additional text
- Output format: just the entity name, nothing else`;

    const featuresText = features
      .map((f) => {
        const scenarios = f.scenarios
          .map((s) => {
            const steps = s.steps.map((st) => `    ${st.keyword} ${st.text}`).join("\n");
            return `  Scenario: ${s.name}\n${steps}`;
          })
          .join("\n\n");
        return `Feature: ${f.name}\n${scenarios}`;
      })
      .join("\n\n");

    const userPrompt = `Extract the main domain entity name from these Gherkin features:

${featuresText}

What is the main entity? Output only the entity name in PascalCase (e.g., "Todo", "User", "Product"):`;

    const result = await this.invokeModel(systemPrompt, userPrompt, 100);
    const entityName = result.trim().replace(/[^a-zA-Z]/g, ""); // 英数字のみ

    logInfo(`    Extracted entity name: ${entityName}`);
    return entityName || "Item"; // フォールバック
  }

  /**
   * フィーチャーを分析して必要なコンポーネント仕様を抽出
   */
  async analyzeComponents(features: ParsedFeature[]): Promise<ComponentSpec[]> {
    logInfo("    Analyzing features to extract component specifications...");

    const systemPrompt = `You are an expert React architect. Analyze Gherkin feature files and identify the React components needed to build the application.

Requirements:
- Identify all necessary UI components based on the features
- Each component should have a clear, single responsibility
- Component names should be in PascalCase (e.g., "TodoForm", "UserList", "ProductCard")
- Return ONLY a valid JSON array of component specifications
- Do not include any explanations or markdown formatting
- Output format: JSON array only

Each component specification should have this structure:
{
  "name": "ComponentName",
  "purpose": "Brief description of what this component does",
  "gherkinSteps": ["array", "of", "related", "gherkin", "steps"],
  "suggestedProps": ["prop1", "prop2"]
}`;

    const featuresText = features
      .map((f) => {
        const scenarios = f.scenarios
          .map((s) => {
            const steps = s.steps.map((st) => `    ${st.keyword} ${st.text}`).join("\n");
            return `  Scenario: ${s.name}\n${steps}`;
          })
          .join("\n\n");
        return `Feature: ${f.name}\n${scenarios}`;
      })
      .join("\n\n");

    const userPrompt = `Analyze these Gherkin features and identify all necessary React components:

${featuresText}

Output a JSON array of component specifications. Each component should represent a distinct UI element or functionality. Consider forms, lists, items, filters, cards, modals, etc.`;

    const result = await this.invokeModel(systemPrompt, userPrompt, 2000);

    try {
      // JSONブロックから抽出を試みる
      const jsonMatch = result.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/);
      const jsonText = jsonMatch ? jsonMatch[1] : result.trim();

      const components = JSON.parse(jsonText) as ComponentSpec[];
      logInfo(`    Found ${components.length} components: ${components.map(c => c.name).join(", ")}`);
      return components;
    } catch (error) {
      logError(`    Failed to parse component specifications: ${error instanceof Error ? error.message : "Unknown error"}`);
      logError(`    Raw response: ${result}`);
      // フォールバック: 空配列を返す
      return [];
    }
  }

  /**
   * フィーチャーを分析して必要なページ構造を抽出
   */
  async analyzePages(features: ParsedFeature[]): Promise<PageSpec[]> {
    logInfo("    Analyzing features to extract page structure...");

    const systemPrompt = `You are an expert Next.js architect. Analyze Gherkin feature files and identify the page structure needed for the application.

Requirements:
- Identify all necessary pages and routes based on the features
- Support both static routes (e.g., "/") and dynamic routes (e.g., "/blog/[id]", "/users/[userId]")
- Use Next.js 13+ App Router conventions for dynamic routes with square brackets
- Return ONLY a valid JSON array of page specifications
- Do not include any explanations or markdown formatting
- Output format: JSON array only

Each page specification should have this structure:
{
  "name": "PageName",
  "route": "/path or /path/[param]",
  "scenarios": [
    {
      "name": "Scenario name",
      "steps": ["Given ...", "When ...", "Then ..."]
    }
  ]
}

Examples:
- Home page: { "name": "Home", "route": "/", "scenarios": [...] }
- Blog list: { "name": "BlogList", "route": "/blog", "scenarios": [...] }
- Blog detail: { "name": "BlogDetail", "route": "/blog/[id]", "scenarios": [...] }
- User profile: { "name": "UserProfile", "route": "/users/[userId]", "scenarios": [...] }`;

    const featuresText = features
      .map((f) => {
        const scenarios = f.scenarios
          .map((s) => {
            const steps = s.steps.map((st) => `    ${st.keyword} ${st.text}`).join("\n");
            return `  Scenario: ${s.name}\n${steps}`;
          })
          .join("\n\n");
        return `Feature: ${f.name}\n${scenarios}`;
      })
      .join("\n\n");

    const userPrompt = `Analyze these Gherkin features and identify all necessary pages with their routes:

${featuresText}

Output a JSON array of page specifications. Identify which scenarios require detail/show pages (use dynamic routes like /resource/[id]) vs. list/index pages (use static routes like / or /resource). Consider scenarios that mention "詳細ページ", "detail", "show", "open specific item" as indicators for dynamic routes.`;

    const result = await this.invokeModel(systemPrompt, userPrompt, 2000);

    try {
      // JSONブロックから抽出を試みる
      const jsonMatch = result.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/);
      const jsonText = jsonMatch ? jsonMatch[1] : result.trim();

      const pages = JSON.parse(jsonText) as PageSpec[];
      logInfo(`    Found ${pages.length} pages: ${pages.map(p => `${p.name} (${p.route})`).join(", ")}`);
      return pages;
    } catch (error) {
      logError(`    Failed to parse page specifications: ${error instanceof Error ? error.message : "Unknown error"}`);
      logError(`    Raw response: ${result}`);
      // フォールバック: 空配列を返す
      return [];
    }
  }
}
