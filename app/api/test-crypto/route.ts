import { NextResponse } from "next/server";

export async function GET() {
  try {
    const hasCrypto = typeof crypto !== "undefined";
    const hasSubtle = hasCrypto && !!crypto.subtle;
    
    return NextResponse.json({
      hasCrypto,
      hasSubtle
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Unknown error" }, { status: 500 });
  }
}
