import { Context } from "hono";
import { UserService } from "../services/user.service";
import { type Variables } from "../types";

export class UserController {
    static async register(c: Context) {
        try {
        const { name, email, password, age } = await c.req.json();

        if (!name || !email || !password || !age) {
            return c.json({ message: "All fields are required" }, 400);
        }

        const result = await UserService.createUser(name, email, password, age);

        return c.json(
            {
            message: "User registered successfully",
            user: result.user,
            token: result.token,
            },
            201
        );
        } catch (error) {
        console.error("Registration error:", error);
        const errorMessage =
            error instanceof Error ? error.message : "Something went wrong";

        if (errorMessage === "User already exists") {
            return c.json({ message: errorMessage }, 409);
        }

        return c.json({ message: errorMessage }, 500);
        }
    }

    static async login(c: Context) {
        try {
        const { email, password } = await c.req.json();

        if (!email || !password) {
            return c.json({ message: "Email and password are required" }, 400);
        }

        const result = await UserService.loginUser(email, password);

        return c.json({
            message: "Login successful",
            user: result.user,
            token: result.token,
        });
        } catch (error) {
        console.error("Login error:", error);
        const errorMessage =
            error instanceof Error ? error.message : "Something went wrong";

        if (errorMessage === "Invalid credentials") {
            return c.json({ message: errorMessage }, 401);
        }

        return c.json({ message: errorMessage }, 500);
        }
    }

    static async changePassword(c: Context<{ Variables: Variables }>) {
        try {
        const { oldPassword, newPassword } = await c.req.json();
        const userPayload = c.get("user");

        if (!oldPassword || !newPassword) {
            return c.json({ message: "Old and new passwords are required" }, 400);
        }

        const userObj = await UserService.changePassword(
            userPayload.id,
            oldPassword,
            newPassword
        );

        return c.json({
            message: "Password changed successfully",
            user: userObj,
        });
        } catch (error) {
        console.error("Change password error:", error);
        const errorMessage =
            error instanceof Error ? error.message : "Something went wrong";

        if (errorMessage === "User not found") {
            return c.json({ message: errorMessage }, 404);
        }

        if (
            errorMessage === "Old password is incorrect" ||
            errorMessage === "New password must be different" ||
            errorMessage === "New password must be at least 6 characters"
        ) {
            return c.json({ message: errorMessage }, 400);
        }

        return c.json({ message: errorMessage }, 500);
        }
    }

    static async deleteUser(c: Context<{ Variables: Variables }>) {
        try {
        const id = c.req.param("id");
        const userPayload = c.get("user");

        await UserService.deleteUser(id, userPayload.id);

        return c.json({ message: "User deleted successfully" });
        } catch (error) {
        console.error("Delete user error:", error);
        const errorMessage =
            error instanceof Error ? error.message : "Something went wrong";

        if (errorMessage === "Unauthorized to delete this user") {
            return c.json({ message: errorMessage }, 403);
        }

        if (errorMessage === "User not found") {
            return c.json({ message: errorMessage }, 404);
        }

        return c.json({ message: errorMessage }, 500);
        }
    }
    }
