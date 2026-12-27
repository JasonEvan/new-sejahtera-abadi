import { Agent } from "@mastra/core/agent";
import { readAnalystContext } from "@/modules/analyst/analyst.context";
import { buildAnalystInstructions } from "@/modules/analyst/analyst.prompt";
import {
  analystTools,
  getAllowedAnalystTools,
} from "@/mastra/tools/analyst.tools";

export const ANALYST_AGENT_ID = "analyst-agent";

const DEFAULT_ANALYST_MODEL = "groq/openai/gpt-oss-120b";

export const analystAgent = new Agent({
  id: ANALYST_AGENT_ID,
  name: "AI Analyst",
  description:
    "Read-only business analyst for Sejahtera Abadi sales, inventory, and finance data.",
  instructions: ({ requestContext }) =>
    buildAnalystInstructions(readAnalystContext(requestContext)),
  model: process.env.AI_ANALYST_MODEL?.trim() || DEFAULT_ANALYST_MODEL,
  tools: ({ requestContext }) =>
    getAllowedAnalystTools(readAnalystContext(requestContext).permissions),
});

export { analystTools };
