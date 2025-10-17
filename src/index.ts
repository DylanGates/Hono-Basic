import { Hono } from "hono";
import { serve } from "bun";
import { logger } from "hono/logger";
import mongoose, { Schema, Document } from "mongoose";
import * as bcrypt from "bcryptjs";
import { sign } from 'hono/jwt';

const app = new Hono();
app.use("*", logger());
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/mydb";
const JWT_SECRET = process.env.JWT_SECRET || "your-default-secret-key";

const connectDB = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("✅ MongoDB connected");
  } catch (error) {
    console.error("❌ MongoDB connection error:", error);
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
    password: { type: String, required: true },
    age: { type: Number, required: true },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model<IUser>("User", userSchema);

app.get("/", (c) => c.text("Hello Hono!"));

app.post("/login", async (c) => {
  const { email, password } = await c.req.json();
  if (!email || !password) {
    return c.json({ message: "Email and password are required" }, 400);
  }

  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return c.json({ message: "Invalid credentials" }, 401);
  }
  const { password: _, ...userObj } = user.toObject();
  const token = await sign({ id: user._id, email: user.email }, JWT_SECRET);
  return c.json({ message: "Login successful", user: userObj, token });
  return c.json({ message: "Login successful", user: userObj });
});

app.post("/register", async (c) => {
  try {
    const { name, email, password, age } = await c.req.json();

    const existingUser = await User.findOne({ email });
    if (
      existingUser &&
      (await bcrypt.compare(password, existingUser.password))
    ) {
      return c.json({ message: "User already exists" }, 409);
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({ name, email, password: hashedPassword, age });
    await user.save();

    const { password: _, ...userObj } = user.toObject({ getters: true });

    return c.json({ message: "User registered successfully", user });
  } catch (error) {
    console.error("❌ Registration error:", error);
    return c.json({ message: "Registration failed" }, 500);
  }
});

app.get("/users", async (c) => {
  const users = await User.find().select("-password");
  return c.json(users);
});

app.get("/user/:id", async (c) => {
  const { id } = c.req.param();
  const user = await User.findById(id).select("-password");
  if (user) {
    return c.json(user);
  }
  return c.json({ message: "User not found" }, 404);
});

app.put("/user/:id", async (c) => {
  const { id } = c.req.param();
  const { name, email, password, age } = await c.req.json();
  const user = await User.findByIdAndUpdate(
    id,
    { name, email, password, age },
    { new: true }
  );
  if (user) {
    return c.json({ message: "User updated successfully", user });
  }
  return c.json({ message: "User not found" }, 404);
});

app.delete("/user/:id", async (c) => {
  const { id } = c.req.param();
  const user = await User.findByIdAndDelete(id);
  if (user) {
    return c.json({ message: "User deleted successfully" });
  }
  return c.json({ message: "User not found" }, 404);
});

const startServer = async () => {
  await connectDB();
  Bun.serve({
    port: PORT,
    fetch: async (req) => {
      if (req.method === "OPTIONS") {
        return new Response(null, { status: 204 });
      }
      return app.fetch(req);
    },
    error: (error) => {
      console.error("❌ Error:", error);
      return new Response("Internal Server Error", { status: 500 });
    },
  });
  console.log(`🚀 Server running at http://localhost:${PORT}`);
};

startServer().catch((err) => {
  console.error("❌ Server startup failed:", err);
  process.exit(1);
});
