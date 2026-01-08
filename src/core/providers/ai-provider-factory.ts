import { IAIProvider } from "../interfaces/ai-provider.interface.js";
import { OpenAIProvider } from "./openai-provider.js";
import { MockAIProvider } from "./mock-provider.js";
import { BedrockProvider } from "./bedrock-provider.js";
import { AIProviderType, BedrockConfig } from "../../types.js";
import { GeneratorError } from "../../utils.js";

export class AIProviderFactory {
  static create(
    type: AIProviderType,
    apiKey?: string,
    bedrockConfig?: BedrockConfig
  ): IAIProvider {
    switch (type) {
      case "openai":
        if (!apiKey) {
          throw new GeneratorError(
            "API key is required for OpenAI provider. Set OPENAI_API_KEY environment variable.",
          );
        }
        return new OpenAIProvider(apiKey);

      case "bedrock":
        return new BedrockProvider(bedrockConfig || {});

      case "mock":
        return new MockAIProvider();

      default:
        throw new GeneratorError(`Unknown provider type: ${type}`);
    }
  }
}
