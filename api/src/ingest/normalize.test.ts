// @ts-nocheck
import { describe, expect, it } from "vitest";
import { normalizeArbeitnowJob, normalizeRemotiveJob } from "./normalize.js";

describe("normalizeArbeitnowJob", () => {
  it("strips html and hashes content", () => {
    const job = normalizeArbeitnowJob({
      slug: "backend-1",
      title: "Backend Engineer",
      company_name: "Acme",
      description: "<p>Build <strong>APIs</strong> with Node</p>",
      remote: true,
      url: "https://www.arbeitnow.com/jobs/example",
      tags: ["Node"],
      location: "Berlin",
      created_at: 1700000000,
    });
    expect(job.source).toBe("arbeitnow");
    expect(job.description).toContain("Build");
    expect(job.description).not.toContain("<p>");
    expect(job.workMode).toBe("remote");
    expect(job.contentHash).toHaveLength(64);
  });
});

describe("normalizeRemotiveJob", () => {
  it("marks remotive jobs as remote", () => {
    const job = normalizeRemotiveJob({
      id: 42,
      url: "https://remotive.com/remote-jobs/software-dev/example-42",
      title: "Full Stack Developer",
      company_name: "Remotive",
      description: "<p>React and Node</p>",
      tags: ["React", "Node"],
      category: "Software Development",
      publication_date: "2024-01-01T00:00:00",
    });
    expect(job.source).toBe("remotive");
    expect(job.workMode).toBe("remote");
    expect(job.applyUrl).toContain("remotive.com");
  });
});
