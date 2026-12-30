import { NextResponse } from "next/server";
import { getPublicAppConfig } from "@/lib/web3/solana";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getPublicAppConfig());
}
