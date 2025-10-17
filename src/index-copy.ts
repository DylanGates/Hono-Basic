import { Hono } from "hono";
import { serve } from "bun";
import { logger } from "hono/logger";
import mongoose, { Schema, Document } from "mongoose";
import * as bcrypt from "bcryptjs";
import { sign } from 'hono/jwt';
import { verify } from 'hono/jwt';

const app = new Hono();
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

const userSchema = new Schema<IUser>({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, select: false },
    age: { type: Number, required: true },
}, {
    timestamps: true,
});

const User = mongoose.model<IUser>("User", userSchema);

app.get("/", (c) => c.text("Hello Hono!"));

app.post("/register", async (c) => {
    try {
        const { name, email, password, age } = await c.req.json();

        if (!name || !email || !password || !age) {
            return c.text("All fields are required", 400);
        }

        const existingUser = await User.findOne({ email }).select("+password");

        if (existingUser) {
            return c.text("User already exists", 409);
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = new User({
            name,
            email,
            password: hashedPassword,
            age,
        });

        await user.save();
        return c.text("User registered successfully", 201);

    } catch (error) {
        console.error("Registration error:", error);
        return c.text("Something went wrong", 500);
    }
})

app.post ("login", async (c) => {
    // Ensuring the user email and password are provided in the request body
    const { email, password } = await c.req.json();

    // Error handling for missing/incorrect email or password
    if (!email || !password) {
        return c.json({ message: "Email and password are required" }, 400);
    }

    // Finding the user by email and selecting the password field explicitly
    const existingUser = await User.findOne({ email }).select("+password");

    // Validating the existence of a user and the correctness og their password
    if (!existingUser || !(await bcrypt.compare(password, existingUser.password))) {
        return c.json({ message: "Invalid credentials" }, 401);
    }

    // Generating a JWT token for the authenticated user
    const token = await sign({ id: existingUser._id }, JWT_SECRET);
    
    // Declaring a user object without the password for response
    const userObj = { id: existingUser._id, name: existingUser.name, email: existingUser.email, age: existingUser.age };
    
    // Response with success message, user details and JWT token
    return c.json({ message: "Login successful", user: userObj, token });
})

app.put("/change-password", async (c) => {
  try {
    const { oldPassword, newPassword } = await c.req.json();

    if (!oldPassword || !newPassword) {
      return c.json({ message: "Old and new passwords are required" }, 400);
    }

    if (oldPassword === newPassword) {
      return c.json({ message: "New password must be different from old password" }, 400);
    }

    if (newPassword.length < 6) {
      return c.json({ message: "New password must be at least 6 characters long" }, 400);
    }

    const authHeader = c.req.header("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return c.json({ message: "Authorization header missing or malformed" }, 401);
    }

    const token = authHeader.split(" ")[1];

    let payload: any;
    try {
      payload = await verify(token, JWT_SECRET);
    } catch (error) {
      return c.json({ message: "Invalid or expired token" }, 401);
    }

    const existingUser = await User.findById(payload.id).select("+password");
    if (!existingUser) {
      return c.json({ message: "User not found" }, 404);
    }

    const isMatch = await bcrypt.compare(oldPassword, existingUser.password);
    if (!isMatch) {
      return c.json({ message: "Old password is incorrect" }, 401);
    }

    const newHashedPassword = await bcrypt.hash(newPassword, 12);
    existingUser.password = newHashedPassword;
    await existingUser.save();

    const { password, ...userObj } = existingUser.toObject();

    return c.json({ message: "Password changed successfully", user: userObj });
  } catch (err) {
    console.error(err);
    const errorMessage = err instanceof Error ? err.message : "An unknown error occurred";
    return c.json({ message: "Something went wrong", error: errorMessage }, 500);
  }
});

app.delete("/user/:id", async (c) => {
   const authHeader = c.req.header("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return c.json({ message: "Authorization header missing or malformed" }, 401);
    }

    const token = authHeader.split(" ")[1];

    let payload: any;
    try {
        payload = await verify(token, JWT_SECRET);
    } catch (error) {
        return c.json({ message: "Invalid or expired token" }, 401);
    }

    // const id = c.req.param('id');
    
    const existingUser = await User.findById(payload.id).select("+password");

    if (!existingUser) {
        return c.json({ message: "User not found" }, 404);
    }

    if (!payload.id || (existingUser._id as mongoose.Types.ObjectId).toString() !== id) {
        return c.json({ message: "User ID is required" }, 400);
    }

    try {
        const deletedUser = await User.findByIdAndDelete(payload.id);
        if (!deletedUser) {
            return c.json({ message: "User not found" }, 404);
        }
        return c.json({ message: "User deleted successfully" });
    } catch (err) {
        console.error(err);
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred";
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
        }
    });

    console.log(`Server is running on http://localhost:${PORT}`);
};

startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
});