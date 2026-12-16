// @ts-nocheck
import { getOpenAI } from "../ai/openai.js";
import { AI_VERSIONS } from "../ai/versions.js";
import { prisma } from "../db.js";
import { getOrCreateProfile } from "../services/profile.js";
import { executeTool, toolDefinitions } from "./tools.js";

const MAX_ROUNDS = 5;
const MEMORY_LIMIT = 20;

type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: unknown;
  tool_call_id?: string;
};

function systemPrompt(profileJson: string): string {
  return `You are RoleCompass, a concise AI career assistant for a portfolio demo.
Help the user clarify career goals, update preferences, and find real jobs from the database via tools.

Rules:
- Ask one focused question at a time when information is missing.
- Remember prior answers; do not repeat questions already answered.
- Prefer tools for preference updates, job search, job details, comparison, and feedback.
- Distinguish explicit preferences (user said clearly) from inferred ones.
- Never invent job listings. Only discuss jobs returned by tools.
- Never claim a tool succeeded unless the tool result says ok=true.
- Keep replies short and practical.
- Current structured profile JSON: ${profileJson}

Model: ${AI_VERSIONS.model}
Prompt version: ${AI_VERSIONS.promptVersion}`;
}

export async function runCareerAgent(userId: string, message: string, conversationId?: string) {
  const profile = await getOrCreateProfile(userId);

  let conversation = conversationId
    ? await prisma.conversation.findFirst({ where: { id: conversationId, userId } })
    : null;

  if (!conversation) {
    conversation = await prisma.conversation.create({ data: { userId } });
  }

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: "user",
      content: message,
    },
  });

  const history = await prisma.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
    take: MEMORY_LIMIT,
  });

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt(JSON.stringify(profile)) },
    ...history.map((m) => ({
      role: m.role as "user" | "assistant" | "system",
      content: m.content,
    })),
  ];

  const openai = getOpenAI();
  let rounds = 0;
  let finalText = "";

  while (rounds < MAX_ROUNDS) {
    rounds += 1;
    const completion = await openai.chat.completions.create({
      model: AI_VERSIONS.model,
      temperature: 0.4,
      // Cast: ChatMessage is a runtime-compatible subset of OpenAI message params.
      messages: messages as never,
      tools: toolDefinitions as never,
      tool_choice: "auto",
    });

    const choice = completion.choices[0];
    const assistantMessage = choice.message;
    messages.push(assistantMessage as ChatMessage);

    const toolCalls = assistantMessage.tool_calls;
    if (!toolCalls || toolCalls.length === 0) {
      finalText = assistantMessage.content?.trim() || "How else can I help with your search?";
      break;
    }

    for (const call of toolCalls) {
      const execution = await executeTool(userId, call.function.name, call.function.arguments);
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(execution),
      });
    }

    if (choice.finish_reason === "stop" && assistantMessage.content) {
      finalText = assistantMessage.content.trim();
      break;
    }
  }

  if (!finalText) {
    finalText =
      "I updated what I could from your message. Tell me more about the roles you want, or ask me to search jobs.";
  }

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: "assistant",
      content: finalText,
    },
  });

  await prisma.conversation.update({
    where: { id: conversation.id },
    data: { updatedAt: new Date() },
  });

  return {
    conversationId: conversation.id,
    message: finalText,
    profile: await getOrCreateProfile(userId),
  };
}
