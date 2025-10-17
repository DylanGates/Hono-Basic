import * as bcrypt from "bcryptjs";
import { sign } from "hono/jwt";
import { User, type IUser } from "../models/user.model";
import { config } from "../config/env";

export class UserService {
  static async createUser(
    name: string,
    email: string,
    password: string,
    age: number
  ) {
    const existingUser = await User.findOne({ email }).select("+password");
    if (existingUser) {
      throw new Error("User already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = new User({ name, email, password: hashedPassword, age });
    await user.save();

    const token = await sign({ id: String(user._id) }, config.JWT_SECRET);

    return {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        age: user.age,
      },
      token,
    };
  }

  static async loginUser(email: string, password: string) {
    const existingUser = await User.findOne({ email }).select("+password");

    if (!existingUser) {
      throw new Error("Invalid credentials");
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      existingUser.password
    );

    if (!isPasswordValid) {
      throw new Error("Invalid credentials");
    }

    const token = await sign(
      { id: String(existingUser._id) },
      config.JWT_SECRET
    );

    return {
      user: {
        id: existingUser._id,
        name: existingUser.name,
        email: existingUser.email,
        age: existingUser.age,
      },
      token,
    };
  }

  static async changePassword(
    userId: string,
    oldPassword: string,
    newPassword: string
  ) {
    if (oldPassword === newPassword) {
      throw new Error("New password must be different");
    }

    if (newPassword.length < 6) {
      throw new Error("New password must be at least 6 characters");
    }

    const existingUser = await User.findById(userId).select("+password");
    if (!existingUser) {
      throw new Error("User not found");
    }

    const isMatch = await bcrypt.compare(oldPassword, existingUser.password);
    if (!isMatch) {
      throw new Error("Old password is incorrect");
    }

    existingUser.password = await bcrypt.hash(newPassword, 12);
    await existingUser.save();

    const { password, ...userObj } = existingUser.toObject();
    return userObj;
  }

  static async deleteUser(userId: string, requesterId: string) {
    if (requesterId !== userId) {
      throw new Error("Unauthorized to delete this user");
    }

    const deletedUser = await User.findByIdAndDelete(userId);
    if (!deletedUser) {
      throw new Error("User not found");
    }

    return { success: true };
  }
}
