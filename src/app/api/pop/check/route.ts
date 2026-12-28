import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkWalletEligibility } from "@/lib/web3/eligibility";

export const dynamic = "force-dynamic";

const CheckBodySchema = z.object({
  address: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = CheckBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Missing wallet address." },
        { status: 400 }
      );
    }

    const result = await checkWalletEligibility(parsed.data.address);
    return NextResponse.json(result, { status: result.valid ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { error: "Could not process eligibility check." },
      { status: 500 }
    );
  }
}
