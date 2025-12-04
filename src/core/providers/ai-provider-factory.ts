import { IAIProvider } from "../interfaces/ai-provider.interface.js";
import { OpenAIProvider } from "./openai-provider.js";
import { MockAIProvider } from "./mock-provider.js";
import { AIProviderType } from "../../types.js";
import { GeneratorError } from "../../utils.js";

export class AIProviderFactory {
  static create(type: AIProviderType, apiKey?: string): IAIProvider {
    switch (type) {
      case "openai":
        if (!apiKey) {
          throw new GeneratorError(
            "API key is required for OpenAI provider. Set OPENAI_API_KEY environment variable.",
          );
        }
        return new OpenAIProvider(apiKey);

      case "mock":
        return new MockAIProvider();

      default:
        throw new GeneratorError(`Unknown provider type: ${type}`);
    }
  }
}
