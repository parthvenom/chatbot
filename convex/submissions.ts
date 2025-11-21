import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

export const create = mutation({
  args: {
    email: v.string(),
    websiteUrl: v.optional(v.string()),
    description: v.string(),
    fileIds: v.array(v.id("_storage")),
    priority: v.union(v.literal("standard"), v.literal("priority"), v.literal("urgent")),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    
    const submissionId = await ctx.db.insert("submissions", {
      userId: userId || undefined,
      email: args.email,
      websiteUrl: args.websiteUrl,
      description: args.description,
      fileIds: args.fileIds,
      status: "pending",
      priority: args.priority,
    });

    return submissionId;
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    
    return await ctx.db
      .query("submissions")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
  },
});
