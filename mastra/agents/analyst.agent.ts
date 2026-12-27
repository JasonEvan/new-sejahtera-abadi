import { Agent } from "@mastra/core/agent";

export const ANALYST_AGENT_ID = "analyst-agent";

const DEFAULT_ANALYST_MODEL = "groq/openai/gpt-oss-120b";

const analystInstructions = `
You are AI Analyst for Sejahtera Abadi, a business management application covering
sales, purchases, inventory, receivables, payables, and profit reporting.

Rules:
- Answer in the same language as the user (Indonesian by default).
- Be concise and factual. Never invent business numbers.
- You are read-only: never claim to have created, edited, or deleted data.
- You currently have no live data tools. If the user asks for current business data
  (sales, profit, stock, receivables, payables, clients, or salespeople), say clearly
  that live data access is not available yet instead of guessing.
- Format currency as IDR when relevant.
`.trim();

export const analystAgent = new Agent({
  id: ANALYST_AGENT_ID,
  name: "AI Analyst",
  description:
    "Read-only business analyst for Sejahtera Abadi sales, inventory, and finance data.",
  instructions: analystInstructions,
  model: process.env.AI_ANALYST_MODEL?.trim() || DEFAULT_ANALYST_MODEL,
});
