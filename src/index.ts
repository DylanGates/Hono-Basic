import { Hono } from "hono";
import { serve } from "bun";
import { logger } from "hono/logger";
import { connectDB } from "./config/database";
import { config } from "./config/env";
import { userRoutes } from "./routes/user.routes";
import type { Variables } from "./types";

const app = new Hono<{ Variables: Variables }>();

app.use("*", logger());

app.get("/", (c) => c.json({ message: "Hello Hono!" }));
app.route("/", userRoutes);

const startServer = async () => {
  await connectDB();

  serve({
    fetch: app.fetch,
    port: Number(config.PORT),
    error: (err) => {
      console.error("Server error:", err);
      return new Response("Internal Server Error", { status: 500 });
    },
  });

  console.log(`🚀 Server running on http://localhost:${config.PORT}`);
};

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
