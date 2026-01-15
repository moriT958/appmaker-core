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
  CodeFixRequest,
} from "../interfaces/app-ai-provider.interface.js";
import { IE2EAIProvider } from "../interfaces/e2e-ai-provider.interface.js";
import { APIRouteSpec, TypeDefinition } from "../../app-generator/types.js";
import { SelectorHint, E2EGenerationContext } from "../../e2e-generator/types.js";
import { GeneratorError, logInfo, logError } from "../../utils.js";
import { PromptBuilder } from "../../app-generator/prompts/index.js";
import {
  E2E_SYSTEM_PROMPT,
  SELECTOR_EXTRACTION_PROMPT,
  buildE2ETestPrompt,
  buildSelectorExtractionPrompt,
} from "../../e2e-generator/prompts/index.js";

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
 * テスト生成、アプリ生成、E2E生成に対応
 */
export class BedrockProvider implements IAppAIProvider, IE2EAIProvider {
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
    logInfo(`    Calling Bedrock API for ${spec.name}...`);

    // PromptBuilderを使用してプロンプトを構築
    const prompt = PromptBuilder.buildComponentPrompt(spec, context);

    // システムプロンプトとユーザープロンプトに分割
    // （PromptBuilderは統合プロンプトを返すので、システム側に配置）
    const systemPrompt = prompt;
    const userPrompt = `Generate the ${spec.name} component.`;

    const code = await this.invokeModel(systemPrompt, userPrompt);
    return this.extractCode(code);
  }

  /**
   * Next.jsページを生成
   */
  async generatePage(spec: PageSpec, context: any): Promise<string> {
    logInfo(`    Calling Bedrock API for page...`);

    // PromptBuilderを使用してプロンプトを構築
    const prompt = PromptBuilder.buildPagePrompt(spec, context);

    // システムプロンプトとユーザープロンプトに分割
    const systemPrompt = prompt;
    const userPrompt = `Generate the ${spec.name} page for route: ${spec.route}`;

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

    // PromptBuilderを使用してプロンプトを構築
    const prompt = PromptBuilder.buildTypeDefinitionsPrompt(features);

    // システムプロンプトとユーザープロンプトに分割
    const systemPrompt = prompt;
    const userPrompt = "Generate TypeScript type definitions for the data entities.";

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

IMPORTANT RULES:
1. The main/home page MUST have route: "/"
2. The primary application functionality should be at "/" (not /resource)
3. Detail/show pages should use dynamic routes like /resource/[id]
4. For a blog app: "/" shows blog list, "/blog/[id]" shows detail
5. For a todo app: "/" shows todo list, no separate /todo route needed

Output a JSON array of page specifications. Identify which scenarios require detail/show pages (use dynamic routes like /resource/[id]) vs. list/index pages (use static routes like /). Consider scenarios that mention "詳細ページ", "detail", "show", "open specific item" as indicators for dynamic routes.`;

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

  /**
   * フィーチャーを分析して必要な API Routes を抽出
   */
  async analyzeAPIRoutes(features: ParsedFeature[]): Promise<APIRouteSpec[]> {
    logInfo("    Analyzing features to extract API routes...");

    const systemPrompt = `You are an expert in Next.js 15 App Router API Routes. Analyze Gherkin features and extract required API endpoints.

Requirements:
- Identify all API endpoints needed based on scenarios
- Map user actions to HTTP methods (GET/POST/PUT/DELETE)
- Use Next.js dynamic route syntax for paths (e.g., /api/blog/[id])
- Return ONLY a valid JSON array of APIRouteSpec objects
- No explanations or markdown formatting

APIRouteSpec structure:
{
  "method": "GET" | "POST" | "PUT" | "DELETE",
  "path": "/api/resource/[id]",
  "params": ["id"],
  "purpose": "Brief description",
  "requestType": "TypeName" (optional),
  "responseType": "TypeName",
  "gherkinSteps": ["Step 1", "Step 2"]
}`;

    const featuresText = features
      .map(
        (f) =>
          `Feature: ${f.name}\n${f.scenarios
            .map(
              (s) =>
                `  Scenario: ${s.name}\n${s.steps.map((step) => `    ${step.keyword} ${step.text}`).join("\n")}`
            )
            .join("\n")}`
      )
      .join("\n\n");

    const userPrompt = `Analyze these Gherkin features and identify all necessary API endpoints:

${featuresText}

Output a JSON array of APIRouteSpec objects.`;

    const result = await this.invokeModel(systemPrompt, userPrompt, 2000);

    try {
      const jsonMatch = result.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/);
      const jsonText = jsonMatch ? jsonMatch[1] : result.trim();

      const routes = JSON.parse(jsonText) as APIRouteSpec[];
      logInfo(`    Found ${routes.length} API routes: ${routes.map(r => `${r.method} ${r.path}`).join(", ")}`);
      return routes;
    } catch (error) {
      logError(`    Failed to parse API route specifications: ${error instanceof Error ? error.message : "Unknown error"}`);
      logError(`    Raw response: ${result}`);
      return [];
    }
  }

  /**
   * API Route handler コードを生成
   */
  async generateAPIRoute(
    spec: APIRouteSpec,
    context: { entityName: string; sharedTypes: TypeDefinition[] }
  ): Promise<string> {
    logInfo(`    Generating ${spec.method} ${spec.path}...`);

    // PromptBuilderを使用してプロンプトを構築
    const prompt = PromptBuilder.buildAPIRoutePrompt(spec, context);

    // システムプロンプトとユーザープロンプトに分割
    const systemPrompt = prompt;
    const userPrompt = `Generate the ${spec.method} API route handler for ${spec.path}`;

    const code = await this.invokeModel(systemPrompt, userPrompt, 2500);
    return this.extractCode(code);
  }

  /**
   * TypeScript エラーを修正
   */
  async fixTypeScriptErrors(request: CodeFixRequest): Promise<string> {
    logInfo(`    Fixing TypeScript errors in ${request.filePath}...`);

    const systemPrompt = `You are an expert TypeScript and Next.js developer. Fix TypeScript compilation errors in the provided code.

Requirements:
- Fix ONLY the reported errors
- Maintain the original functionality
- Use Next.js 15+ best practices
- For async + 'use client' conflicts:
  - If hooks are used: Remove async keyword, use React.use() for params Promise
  - If no hooks: Remove 'use client', keep async (Server Component)
- For 'use client' components with async operations:
  - Use React.use() to unwrap Promises
  - Import use from 'react'
- Output ONLY the fixed code
- Do not include explanations or markdown`;

    const errorsText = request.errors
      .map((e) => `Line ${e.line}, Col ${e.column}: [${e.code}] ${e.message}`)
      .join("\n");

    const userPrompt = `Fix the TypeScript errors in this file:

File: ${request.filePath}

Errors:
${errorsText}

Current Code:
\`\`\`typescript
${request.currentCode}
\`\`\`

Output the complete fixed code.`;

    const code = await this.invokeModel(systemPrompt, userPrompt, 3000);
    return this.extractCode(code);
  }

  // ==================== IE2EAIProvider 実装 ====================

  /**
   * フィーチャー全体からE2Eテストファイルを生成
   */
  async generateE2ETestFile(
    feature: ParsedFeature,
    context: E2EGenerationContext
  ): Promise<string> {
    logInfo(`  Generating E2E test for feature: ${feature.name}`);

    const userPrompt = buildE2ETestPrompt(feature, context);

    const code = await this.invokeModel(E2E_SYSTEM_PROMPT, userPrompt, 4000);
    return this.extractCode(code);
  }

  /**
   * シナリオから使用されるセレクタを抽出
   * (generate-app との連携用)
   */
  async extractSelectors(scenarios: Scenario[]): Promise<SelectorHint[]> {
    logInfo("  Extracting selectors from scenarios...");

    const userPrompt = buildSelectorExtractionPrompt(scenarios);

    const result = await this.invokeModel(
      SELECTOR_EXTRACTION_PROMPT,
      userPrompt,
      2000
    );

    try {
      // JSONブロックから抽出を試みる
      const jsonMatch = result.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/);
      const jsonText = jsonMatch ? jsonMatch[1] : result.trim();

      const selectors = JSON.parse(jsonText) as SelectorHint[];
      logInfo(`  Found ${selectors.length} selectors`);
      return selectors;
    } catch (error) {
      logError(
        `  Failed to parse selectors: ${error instanceof Error ? error.message : "Unknown error"}`
      );
      logError(`  Raw response: ${result}`);
      return [];
    }
  }
}
