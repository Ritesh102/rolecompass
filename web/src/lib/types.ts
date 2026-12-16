export type WorkMode = "remote" | "onsite" | "hybrid" | "any";

export interface Profile {
  currentRole: string | null;
  preferredRoles: string[];
  preferredSkills: string[];
  excludedSkills: string[];
  preferredResponsibilities: string[];
  excludedResponsibilities: string[];
  careerGoals: string[];
  location: string | null;
  workMode: WorkMode | string | null;
  experience: string | null;
}

export type ProfileUpdate = Partial<Profile>;

export interface RecommendationExplanation {
  summary: string;
  matched_skills: string[];
  matched_responsibilities: string[];
  potential_mismatches: string[];
  evidence: string[];
}

export interface RecommendationJob {
  id?: string;
  title: string;
  company: string;
  location: string | null;
  workMode: string | null;
  experience: string | null;
  applyUrl: string;
  source: string;
  skills: string[];
}

export interface Recommendation {
  id: string;
  jobId: string;
  matchScore: number;
  explanation: RecommendationExplanation;
  job: RecommendationJob;
}

export interface ChatResponse {
  conversationId: string;
  message: string;
  profile?: Profile;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}
