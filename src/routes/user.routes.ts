import { Hono } from "hono";
import { UserController } from "../controllers/user.controller";
import { authMiddleware } from "../middleware/auth.middleware";

export const userRoutes = new Hono();

userRoutes.post("/register", UserController.register);
userRoutes.post("/login", UserController.login);

userRoutes.post("/change-password", authMiddleware, UserController.changePassword);
userRoutes.delete("/user/:id", authMiddleware, UserController.deleteUser);
