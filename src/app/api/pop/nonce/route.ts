import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClaimChallenge } from "@/lib/web3/hmac";
import { isValidSolanaAddress } from "@/lib/web3/solana";

export const dynamic = "force-dynamic";

const NonceBodySchema = z.object({
  address: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = NonceBodySchema.safeParse(raw);
    if (!parsed.success || !isValidSolanaAddress(parsed.data.address.trim())) {
      return NextResponse.json(
        { error: "Enter a valid Solana wallet address." },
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
