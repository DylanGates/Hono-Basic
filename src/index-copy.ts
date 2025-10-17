import { Hono } from "hono";
import { serve } from "bun";
import { logger } from "hono/logger";
import mongoose, { Schema, Document } from "mongoose";
import * as bcrypt from "bcryptjs";
import { sign, verify, type JWTPayload } from "hono/jwt";

// Type for context variables
type Variables = {
  user: CustomJWTPayload;
};

// Create Hono app with typed variables
const app = new Hono<{ Variables: Variables }>();
app.use("*", logger());

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/mydb";
const JWT_SECRET = process.env.JWT_SECRET || "xwoueownoinxowixonwoxiwnoxwxe";


const connectDB = async () => {
    try {
        await mongoose.connect(MONGO_URI);
        console.log("MongoDB connected");
    } catch (error) {
        console.error("MongoDB connection error:", error);
        process.exit(1);
    }
};

interface IUser extends Document {
    name: string;
    email: string;
    password: string;
    age: number;
}

const userSchema = new Schema<IUser>(
    {
        name: { type: String, required: true },
        email: { type: String, required: true, unique: true },
        password: { type: String, required: true, select: false },
        age: { type: Number, required: true },
    },
    { timestamps: true }
);

const User = mongoose.model<IUser>("User", userSchema);

interface CustomJWTPayload extends JWTPayload {
    id: string;
}


const authMiddleware = async (c: any, next: () => Promise<void>) => {
    const authHeader = c.req.header("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return c.json({ message: "Authorization header missing or malformed" }, 401);
    }

    try {
        const token = authHeader.split(" ")[1];
        const payload = (await verify(token, JWT_SECRET)) as CustomJWTPayload;
        c.set("user", payload);
        await next();
    } catch (error) {
        return c.json({ message: "Invalid or expired token" }, 401);
    }
};

    // Routes
    app.get("/", (c) => c.json({ message: "Hello Hono!" }));

    app.post("/register", async (c) => {
    try {
        const { name, email, password, age } = await c.req.json();

        if (!name || !email || !password || !age) {
        return c.json({ message: "All fields are required" }, 400);
        }

        const existingUser = await User.findOne({ email }).select("+password");
        if (existingUser) return c.json({ message: "User already exists" }, 409);

        const hashedPassword = await bcrypt.hash(password, 12);
        const user = new User({ name, email, password: hashedPassword, age });
        await user.save();

        const token = await sign({ id: user._id }, JWT_SECRET);
        return c.json(
        {
            message: "User registered successfully",
            user: { id: user._id, name, email, age },
            token,
        },
        201
        );
    } catch (error) {
        console.error("Registration error:", error);
        return c.json({ message: "Something went wrong" }, 500);
    }
});

app.post("/login", async (c) => {
    try {
        const { email, password } = await c.req.json();
        if (!email || !password) {
        return c.json({ message: "Email and password are required" }, 400);
        }

        const existingUser = await User.findOne({ email }).select("+password");
        if (!existingUser || !(await bcrypt.compare(password, existingUser.password))) {
        return c.json({ message: "Invalid credentials" }, 401);
        }

        const token = await sign({ id: existingUser._id }, JWT_SECRET);
        const userObj = {
        id: existingUser._id,
        name: existingUser.name,
        email: existingUser.email,
        age: existingUser.age,
        };

        return c.json({ message: "Login successful", user: userObj, token });
    } catch (err) {
        console.error("Login error:", err);
        return c.json({ message: "Something went wrong" }, 500);
    }
});

app.post("/change-password", authMiddleware, async (c) => {
    try {
        const { oldPassword, newPassword } = await c.req.json();
        const userPayload = c.get("user");

        if (!oldPassword || !newPassword) {
        return c.json({ message: "Old and new passwords are required" }, 400);
        }

        if (oldPassword === newPassword) {
        return c.json({ message: "New password must be different" }, 400);
        }

        if (newPassword.length < 6) {
        return c.json({ message: "New password must be at least 6 characters" }, 400);
        }

        const existingUser = await User.findById(userPayload.id).select("+password");
        if (!existingUser) {
        return c.json({ message: "User not found" }, 404);
        }

        const isMatch = await bcrypt.compare(oldPassword, existingUser.password);
        if (!isMatch) {
        return c.json({ message: "Old password is incorrect" }, 401);
        }

        existingUser.password = await bcrypt.hash(newPassword, 12);
        await existingUser.save();

        const { password, ...userObj } = existingUser.toObject();
        return c.json({ message: "Password changed successfully", user: userObj });
    } catch (err) {
        console.error(err);
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        return c.json({ message: "Something went wrong", error: errorMessage }, 500);
    }
});

app.delete("/user/:id", authMiddleware, async (c) => {
    try {
        const id = c.req.param("id");
        const userPayload = c.get("user");

        if (userPayload.id !== id) {
        return c.json({ message: "Unauthorized to delete this user" }, 403);
        }

        const deletedUser = await User.findByIdAndDelete(id);
        if (!deletedUser) {
        return c.json({ message: "User not found" }, 404);
        }

        return c.json({ message: "User deleted successfully" });
    } catch (err) {
        console.error(err);
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        return c.json({ message: "Something went wrong", error: errorMessage }, 500);
    }
});

const startServer = async () => {
    await connectDB();
    serve({
        fetch: app.fetch,
        port: Number(PORT),
        error: (err) => {
        console.error("Server error:", err);
        return new Response("Internal Server Error", { status: 500 });
        },
    });

    console.log(`🚀 Server running on http://localhost:${PORT}`);
    };

    startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
});
