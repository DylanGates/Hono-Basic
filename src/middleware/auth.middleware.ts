import { Context } from "hono";
import { verify } from "hono/jwt";
import { config } from "../config/env";
import { type Variables, type CustomJWTPayload } from "../types";

export const authMiddleware = async (
    c: Context<{ Variables: Variables }>,
    next: () => Promise<void>
    ) => {
    const authHeader = c.req.header("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return c.json(
        { message: "Authorization header missing or malformed" },
        401
        );
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
        return c.json({ message: "Token not provided" }, 401);
    }

    try {
        const payload = (await verify(token, config.JWT_SECRET)) as any;

        if (!payload.id || typeof payload.id !== "string") {
        return c.json({ message: "Invalid token payload" }, 401);
        }

        c.set("user", payload as CustomJWTPayload);
        await next();
    } catch (error) {
        console.error("JWT verification error:", error);
        return c.json({ message: "Invalid or expired token" }, 401);
    }
};
