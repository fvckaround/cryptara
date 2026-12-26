import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import connectDB from "@/lib/db";
import User from "@/models/User";
import { createSession } from "@/lib/session";

export const maxDuration = 30;

export async function POST(request) {
  try {
    const { email, password, referredByName } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    if (user.isFrozen) {
      return NextResponse.json(
        { error: "This account has been frozen. Contact support for assistance." },
        { status: 403 }
      );
    }

    // Admins skip this question. Everyone else must answer, and whatever
    // they type replaces the saved answer shown to admins.
    if (user.role !== "admin") {
      if (!referredByName || !referredByName.trim()) {
        return NextResponse.json(
          { error: "This space is empty" },
          { status: 400 }
        );
      }

      await User.updateOne(
        { _id: user._id },
        { $set: { referredByName: referredByName.trim().slice(0, 100) } }
      );
    }

    await createSession({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    });

    return NextResponse.json(
      {
        user: {
          id: user._id.toString(),
          fullName: user.fullName,
          email: user.email,
          role: user.role,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}