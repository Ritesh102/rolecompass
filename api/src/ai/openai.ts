// @ts-nocheck
import OpenAI from "openai";
import { requireOpenAIKey } from "../config.js";

let client: OpenAI | null = null;

export function getOpenAI(): OpenAI {
  if (!client) {
    client = new OpenAI({ apiKey: requireOpenAIKey() });
  }
  return client;
}
