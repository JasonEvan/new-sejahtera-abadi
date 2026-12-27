import { Mastra } from "@mastra/core";
import { analystAgent } from "./agents/analyst.agent";

export const mastra = new Mastra({
  agents: { analystAgent },
});
