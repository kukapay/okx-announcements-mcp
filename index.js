// okx-announcements-mcp.js
// OKX Announcements MCP Server (pure JavaScript + stdio transport)
// Provides 5 tools for different announcement categories
// No resources, only tools + one optional prompt

const { McpServer } = require("@modelcontextprotocol/sdk/server/mcp.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");

// OKX Public API endpoints
const ANNOUNCEMENTS_API = "https://www.okx.com/api/v5/support/announcements";

// Human-readable mapping (hard-coded, no extra request needed)
const TYPE_NAMES = {
  "announcements-new-listings": "New Listings",
  "announcements-delistings": "Delistings & Suspensions",
  "announcements-earn": "Earn / Staking / Savings",
  "announcements-jumpstart": "Jumpstart (Token Launch)",
};

// Helper: fetch announcements (public endpoint, no auth required)
async function fetchAnnouncements(annType, limit = 20) {
  const params = new URLSearchParams({
    page: "1",
    limit: limit.toString(),
  });
  if (annType) params.append("annType", annType);

  const url = `${ANNOUNCEMENTS_API}?${params.toString()}`;
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const json = await res.json();
  if (json.code !== "0") {
    throw new Error(json.msg || "API error");
  }

  const page = json.data?.[0];
  if (!page || !Array.isArray(page.details)) {
    return [];
  }

  return page.details.map(item => ({
    title: item.title,
    type: item.annType,
    typeName: TYPE_NAMES[item.annType] || item.annType,
    url: item.url,
    publishedAt: new Date(Number(item.businessPTime)).toISOString(),
  }));
}

// Create MCP server
const server = new McpServer({
  name: "OKX Announcements",
  version: "1.0.0",
});

// Tool: get_latest – mixed recent announcements
server.registerTool(
  "get_latest",
  {
    title: "Latest OKX Announcements",
    description: "Get the most recent OKX announcements (all categories)",
    inputSchema: {
      limit: { type: "number", minimum: 1, maximum: 100, default: 20 },
    },
  },
  async ({ limit = 20 }) => {
    const items = await fetchAnnouncements(undefined, limit);

    return {
      content: [
        {
          type: "text",
          text:
            `Latest ${items.length} OKX announcements:\n\n` +
            items
              .map(
                i =>
                  `• [${i.publishedAt.split("T")[0]}] ${i.title}\n  ${i.url}`
              )
              .join("\n"),
        },
      ],
      structuredContent: {
        announcements: items,
        total: items.length,
      },
    };
  }
);

// Tool: get_new_listings
server.registerTool(
  "get_new_listings",
  {
    title: "OKX New Token Listings",
    description: "Recent spot & perpetual contract listing announcements",
    inputSchema: {
      limit: { type: "number", minimum: 1, maximum: 50, default: 15 },
    },
  },
  async ({ limit = 15 }) => {
    const items = await fetchAnnouncements("announcements-new-listings", limit);

    return {
      content: [
        {
          type: "text",
          text: `Found ${items.length} recent new listing announcement(s).`,
        },
      ],
      structuredContent: { announcements: items },
    };
  }
);

// Tool: get_delistings
server.registerTool(
  "get_delistings",
  {
    title: "OKX Delistings & Suspensions",
    description: "Recent token delisting and trading suspension announcements",
    inputSchema: {
      limit: { type: "number", minimum: 1, maximum: 50, default: 15 },
    },
  },
  async ({ limit = 15 }) => {
    const items = await fetchAnnouncements("announcements-delistings", limit);

    return {
      content: [
        {
          type: "text",
          text: `Found ${items.length} recent delisting/suspension announcement(s).`,
        },
      ],
      structuredContent: { announcements: items },
    };
  }
);

// Tool: get_earn
server.registerTool(
  "get_earn",
  {
    title: "OKX Earn & Staking Announcements",
    description: "Latest On-chain Earn, Simple Earn, staking promotions, etc.",
    inputSchema: {
      limit: { type: "number", minimum: 1, maximum: 50, default: 15 },
    },
  },
  async ({ limit = 15 }) => {
    const items = await fetchAnnouncements("announcements-earn", limit);

    return {
      content: [
        {
          type: "text",
          text: `Found ${items.length} recent Earn/Staking announcement(s).`,
        },
      ],
      structuredContent: { announcements: items },
    };
  }
);

// Tool: get_jumpstart
server.registerTool(
  "get_jumpstart",
  {
    title: "OKX Jumpstart Announcements",
    description: "Latest Jumpstart (token sale / launchpad) events",
    inputSchema: {
      limit: { type: "number", minimum: 1, maximum: 50, default: 15 },
    },
  },
  async ({ limit = 15 }) => {
    const items = await fetchAnnouncements("announcements-jumpstart", limit);

    return {
      content: [
        {
          type: "text",
          text: `Found ${items.length} recent Jumpstart announcement(s).`,
        },
      ],
      structuredContent: { announcements: items },
    };
  }
);

// Optional prompt (nice slash-command style entry point)
server.registerPrompt(
  "okx_announcements",
  {
    title: "OKX Announcements",
    description: "Ask about the latest OKX announcements",
    argsSchema: {
      category: {
        type: "string",
        enum: ["all", "listings", "delistings", "earn", "jumpstart"],
        default: "all",
      },
      count: { type: "number", minimum: 1, maximum: 30, default: 10 },
    },
  },
  ({ category, count }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: `Show me the ${count} latest OKX ${category === "all" ? "announcements" : category} announcements.`,
        },
      },
    ],
  })
);

async function main(){
  // Start server using stdio transport (works with Cursor, Claude Desktop, VS Code, Continue.dev, etc.)
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(console.error);