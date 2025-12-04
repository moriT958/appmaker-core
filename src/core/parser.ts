import {
  GherkinClassicTokenMatcher,
  Parser,
  AstBuilder,
} from "@cucumber/gherkin";
import { IdGenerator } from "@cucumber/messages";
import type * as messages from "@cucumber/messages";
import { readFile } from "fs/promises";
import { ParsedFeature, Step, Scenario, FeatureFile } from "../types.js";
import { GeneratorError } from "../utils.js";

const uuidFn = IdGenerator.uuid();
const parser = new Parser(
  new AstBuilder(uuidFn),
  new GherkinClassicTokenMatcher(),
);

export async function parseFeatureFile(
  filePath: string,
): Promise<ParsedFeature> {
  try {
    const content = await readFile(filePath, "utf-8");
    return parseFeatureContent(content);
  } catch (error) {
    throw new GeneratorError(
      `Failed to read feature file: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}

export function parseFeatureContent(content: string): ParsedFeature {
  try {
    const gherkinDocument = parser.parse(content);

    if (!gherkinDocument.feature) {
      throw new GeneratorError("No feature found in Gherkin document");
    }

    const feature = gherkinDocument.feature;

    const background = feature.children
      .filter((child) => child.background)
      .flatMap((child) => child.background!.steps)
      .map(mapStep);

    const scenarios = feature.children
      .filter((child) => child.scenario)
      .map((child) => {
        const scenario = child.scenario!;
        return {
          id: scenario.id,
          name: scenario.name,
          tags: scenario.tags.map((tag) => tag.name),
          steps: scenario.steps.map(mapStep),
        } as Scenario;
      });

    return {
      name: feature.name,
      description: feature.description || undefined,
      tags: feature.tags.map((tag) => tag.name),
      background: background.length > 0 ? background : undefined,
      scenarios,
    };
  } catch (error) {
    throw new GeneratorError(
      `Failed to parse Gherkin content: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}

export async function parseFeatureFiles(
  files: FeatureFile[],
): Promise<ParsedFeature[]> {
  return Promise.all(files.map((file) => parseFeatureContent(file.content)));
}

function mapStep(step: messages.Step): Step {
  // Map keywordType to our Step keyword
  const keywordMap: Record<string, Step["keyword"]> = {
    CONTEXT: "Given",
    ACTION: "When",
    OUTCOME: "Then",
    CONJUNCTION: "And",
    UNKNOWN: "And",
  };

  const keyword = step.keywordType
    ? keywordMap[step.keywordType] || "And"
    : "And";

  return {
    keyword,
    text: step.text,
  };
}
