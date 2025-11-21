import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

const applicationTables = {
  submissions: defineTable({
    userId: v.optional(v.id("users")),
    email: v.string(),
    websiteUrl: v.optional(v.string()),
    description: v.string(),
    fileIds: v.array(v.id("_storage")),
    status: v.union(v.literal("pending"), v.literal("analyzing"), v.literal("completed")),
    priority: v.union(v.literal("standard"), v.literal("priority"), v.literal("urgent")),
  }).index("by_user", ["userId"]),
  
  reports: defineTable({
    submissionId: v.id("submissions"),
    issues: v.array(v.object({
      type: v.string(),
      severity: v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("critical")),
      description: v.string(),
      file: v.optional(v.string()),
      line: v.optional(v.number()),
      solution: v.string(),
    })),
    summary: v.string(),
    estimatedFixTime: v.string(),
  }).index("by_submission", ["submissionId"]),

  chatMessages: defineTable({
    userId: v.optional(v.id("users")),
    sessionId: v.string(),
    message: v.string(),
    isBot: v.boolean(),
  }).index("by_session", ["sessionId"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
