export interface Step {
  keyword: "Given" | "When" | "Then" | "And" | "But";
  text: string;
}

export interface Scenario {
  id: string;
  name: string;
  tags: string[];
  steps: Step[];
}

export interface ParsedFeature {
  name: string;
  description?: string;
  tags: string[];
  background?: Step[];
  scenarios: Scenario[];
}

export interface FeatureFile {
  name: string;
  content: string;
}

export type AIProviderType = "openai" | "mock";

export interface GeneratorConfig {
  apiKey?: string; // Optional since mock doesn't need it
  outputDir?: string;
  baseUrl?: string;
  providerType?: AIProviderType; // Default to 'openai' for backwards compatibility
}

export interface GenerationContext {
  featureName: string;
  baseUrl?: string;
  applicationInfo?: {
    name: string;
    description: string;
  };
}

export interface GenerationResult {
  files: string[];
  scenarios: number;
  errors?: string[];
}

export interface TemplateData {
  featureName: string;
  background?: string;
  scenarios: {
    name: string;
    implementation: string;
  }[];
}
