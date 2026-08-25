/**
 * MongoDB Connection Singleton
 *
 * Manages a single MongoDB connection across the application.
 * Prevents multiple connections in development due to hot-reloading.
 *
 * Usage:
 *   import { connectDB } from "@/lib/db/connection";
 *   await connectDB();
 */

import mongoose from "mongoose";
import dns from "dns";

// Force IPv4 resolution — fixes Atlas connectivity on networks
// that resolve DNS to IPv6 but block IPv6 traffic.
dns.setDefaultResultOrder("ipv4first");

const MONGODB_URI = process.env.MONGODB_URI;

/**
 * Global variable to cache the connection across hot-reloads in development.
 */
interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}


/* eslint-disable no-var */
declare global {
  var mongooseCache: MongooseCache | undefined;
}
/* eslint-enable no-var */

const cached: MongooseCache = global.mongooseCache ?? { conn: null, promise: null };

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

/**
 * Connect to MongoDB Atlas.
 * Returns a cached connection if one already exists.
 *
 * @throws Error if MONGODB_URI is not configured
 */
export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn) {
    return cached.conn;
  }

  if (!MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is not defined. Add it to your .env.local file.\n" +
      "See .env.local.example for the expected format."
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 15000,
      socketTimeoutMS: 45000,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;

    // Provide actionable error messages for common Atlas issues
    const msg = error instanceof Error ? error.message : String(error);

    if (msg.includes("querySrv") || msg.includes("ECONNREFUSED") || msg.includes("ENOTFOUND")) {
      throw new Error(
        `MongoDB DNS resolution failed: ${msg}\n\n` +
        "Possible fixes:\n" +
        "1. Check your internet connection\n" +
        "2. Verify the cluster hostname in your MONGODB_URI is correct\n" +
        "3. Check that your Atlas cluster is active at https://cloud.mongodb.com\n" +
        "4. Make sure your IP is whitelisted in Atlas Network Access"
      );
    }

    if (msg.includes("ETIMEDOUT")) {
      throw new Error(
        `MongoDB connection timed out: ${msg}\n\n` +
        "Possible fixes:\n" +
        "1. Check your IP is whitelisted in Atlas → Network Access\n" +
        "   (or add 0.0.0.0/0 to allow access from anywhere)\n" +
        "2. If on a restrictive network, try a different network or VPN\n" +
        "3. Check that your Atlas cluster is active"
      );
    }

    if (msg.includes("Authentication") || msg.includes("auth")) {
      throw new Error(
        `MongoDB authentication failed: ${msg}\n\n` +
        "Check your username and password in MONGODB_URI."
      );
    }

    throw error;
  }

  console.log("[GAPAS] MongoDB connected successfully.");
  return cached.conn;
}
