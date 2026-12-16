// @ts-nocheck
import { sleep } from "../utils/text.js";
import {
  normalizeArbeitnowJob,
  normalizeRemotiveJob,
  type NormalizedJob,
} from "./normalize.js";

const ARBEITNOW_ENDPOINTS = [
  "https://www.arbeitnow.com/api/job-board-api",
  "https://www.arbeitnow.co.uk/api/job-board-api",
];

export async function fetchArbeitnowJobs(maxPages = 8): Promise<NormalizedJob[]> {
  const jobs: NormalizedJob[] = [];
  const seen = new Set<string>();

  for (const base of ARBEITNOW_ENDPOINTS) {
    let url: string | null = base;
    let page = 0;

    while (url && page < maxPages) {
      page += 1;
      const res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "RoleCompass/1.0" },
      });
      if (!res.ok) {
        throw new Error(`Arbeitnow fetch failed (${res.status}) for ${url}`);
      }
      const body = (await res.json()) as {
        data: Array<Parameters<typeof normalizeArbeitnowJob>[0]>;
        links?: { next?: string | null };
      };

      for (const item of body.data ?? []) {
        if (!item?.slug || seen.has(item.slug)) continue;
        seen.add(item.slug);
        jobs.push(normalizeArbeitnowJob(item));
      }

      url = body.links?.next ?? null;
      if (url) await sleep(400);
    }
  }

  return jobs;
}

export async function fetchRemotiveJobs(): Promise<NormalizedJob[]> {
  // Full board once per ingest (Remotive asks for at most ~4 requests/day)
  const url = "https://remotive.com/api/remote-jobs";
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "RoleCompass/1.0" },
  });
  if (!res.ok) {
    throw new Error(`Remotive fetch failed (${res.status})`);
  }
  const body = (await res.json()) as {
    jobs: Array<Parameters<typeof normalizeRemotiveJob>[0]>;
  };
  return (body.jobs ?? []).map(normalizeRemotiveJob);
}
