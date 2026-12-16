import { getSupabase } from "@/lib/supabase/client";
import type {
  ChatResponse,
  Profile,
  ProfileUpdate,
  Recommendation,
} from "@/lib/types";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function getAccessToken(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      `Could not reach the API at ${API_URL}. Is the server running?`,
      0,
    );
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const body = data as { error?: unknown; message?: unknown } | null;
    const raw = body?.message ?? body?.error;
    const message =
      typeof raw === "string"
        ? raw
        : res.status === 401
          ? "Your session has expired. Please sign in again."
          : `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }

  return data as T;
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Something went wrong. Please try again.";
}

export const api = {
  chat: (message: string, conversationId?: string) =>
    request<ChatResponse>("/api/v1/chat", {
      method: "POST",
      body: JSON.stringify({ message, ...(conversationId ? { conversationId } : {}) }),
    }),

  getProfile: async () => {
    const res = await request<{ profile: Profile }>("/api/v1/profile");
    return res.profile;
  },

  updateProfile: async (update: ProfileUpdate) => {
    const res = await request<{ profile: Profile }>("/api/v1/profile", {
      method: "PATCH",
      body: JSON.stringify(update),
    });
    return res.profile;
  },

  getRecommendations: async () => {
    const res = await request<{ recommendations: Recommendation[] }>(
      "/api/v1/recommendations",
    );
    return res.recommendations ?? [];
  },

  generateRecommendations: async () => {
    const res = await request<{ recommendations: Recommendation[] }>(
      "/api/v1/recommendations/generate",
      { method: "POST", body: JSON.stringify({}) },
    );
    return res.recommendations ?? [];
  },

  sendFeedback: (
    jobId: string,
    feedbackType: "like" | "not_interested" | "save",
    reason?: string,
  ) =>
    request<unknown>("/api/v1/feedback", {
      method: "POST",
      body: JSON.stringify({ jobId, feedbackType, ...(reason ? { reason } : {}) }),
    }),

  saveJob: (jobId: string) =>
    request<unknown>(`/api/v1/jobs/${encodeURIComponent(jobId)}/save`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  unsaveJob: (jobId: string) =>
    request<unknown>(`/api/v1/jobs/${encodeURIComponent(jobId)}/save`, {
      method: "DELETE",
    }),
};
