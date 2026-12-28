import { NextRequest, NextResponse } from "next/server";
import { isAddress } from "viem";
import { z } from "zod";
import { createClaimChallenge } from "@/lib/web3/hmac";

export const dynamic = "force-dynamic";

const NonceBodySchema = z.object({
  address: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = NonceBodySchema.safeParse(raw);
    if (!parsed.success || !isAddress(parsed.data.address.trim())) {
      return NextResponse.json(
        { error: "Enter a valid 0x Robinhood Chain wallet address." },
        { status: 400 }
      );
    }

    const challenge = createClaimChallenge(parsed.data.address.trim());
    return NextResponse.json(challenge);
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
