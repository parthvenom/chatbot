import { mutation, query, action, internalMutation, internalQuery, internalAction } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";

export const sendMessage = mutation({
  args: {
    message: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    
    const messageId = await ctx.db.insert("chatMessages", {
      userId: userId || undefined,
      sessionId: args.sessionId,
      message: args.message,
      isBot: false,
    });

    // Schedule AI response
    await ctx.scheduler.runAfter(0, internal.chat.generateResponse, {
      sessionId: args.sessionId,
      userMessage: args.message,
    });

    return messageId;
  },
});

export const getChatHistory = internalQuery({
  args: {
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("chatMessages")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .order("asc")
      .collect();
  },
});

export const getPublicChatHistory = query({
  args: {
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("chatMessages")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .order("asc")
      .collect();
  },
});

export const generateResponse = internalAction({
  args: {
    sessionId: v.string(),
    userMessage: v.string(),
  },
  handler: async (ctx, args): Promise<string> => {
    const openai = await import("openai").then(m => m.default);
    
    const client = new openai({
      baseURL: process.env.CONVEX_OPENAI_BASE_URL,
      apiKey: process.env.CONVEX_OPENAI_API_KEY,
    });

    // Get recent chat history for context
    const recentMessages: any[] = await ctx.runQuery(internal.chat.getChatHistory, {
      sessionId: args.sessionId,
    });

    const messages: any[] = [
      {
        role: "system" as const,
        content: `You are BugFix Pro Assistant, an expert web developer and bug fixing specialist. You help users identify and fix website issues including:

- HTML/CSS layout problems
- JavaScript errors and bugs  
- Performance optimization
- Accessibility issues
- Security vulnerabilities
- Cross-browser compatibility
- Mobile responsiveness
- SEO problems
- Code quality improvements

Provide clear, actionable advice with specific code examples when helpful. Be concise but thorough. Always suggest best practices and modern web development standards.

If users ask about uploading files for analysis, mention that they can use the file upload feature on the main dashboard for comprehensive AI analysis.`
      },
      ...recentMessages.slice(-10).map((msg: any) => ({
        role: msg.isBot ? "assistant" as const : "user" as const,
        content: msg.message,
      })),
      {
        role: "user" as const,
        content: args.userMessage,
      }
    ];

    try {
      const completion: any = await client.chat.completions.create({
        model: "gpt-4.1-nano",
        messages,
        max_tokens: 500,
        temperature: 0.7,
      });

      const response: string = completion.choices[0]?.message?.content || "I'm sorry, I couldn't generate a response. Please try again.";

      // Save bot response
      await ctx.runMutation(internal.chat.saveBotMessage, {
        sessionId: args.sessionId,
        message: response,
      });

      return response;
    } catch (error) {
      console.error("OpenAI API error:", error);
      const fallbackResponse = "I'm experiencing technical difficulties. Please try again in a moment or use our file upload feature for detailed analysis.";
      
      await ctx.runMutation(internal.chat.saveBotMessage, {
        sessionId: args.sessionId,
        message: fallbackResponse,
      });

      return fallbackResponse;
    }
  },
});

export const saveBotMessage = internalMutation({
  args: {
    sessionId: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("chatMessages", {
      sessionId: args.sessionId,
      message: args.message,
      isBot: true,
    });
  },
});
