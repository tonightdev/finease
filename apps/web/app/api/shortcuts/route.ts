import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface ApiAccount {
  type?: string;
  balance?: number | string;
  isClosed?: boolean;
}

interface ApiExpiry {
  name?: string;
  type?: string;
  expiryDate: string;
  renewalAmount?: number | string;
}

/**
 * GET /api/shortcuts
 * Fetches real-time financial snapshot for:
 * 1. Apple Shortcuts app & Siri
 * 2. iOS Scriptable & Widgy widgets
 * 3. Android KWGT / WebWidget
 */
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const token =
      req.nextUrl.searchParams.get("token") ||
      (authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : null);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    // Attempt to fetch live stats from API if token is provided
    let netWorth = 0;
    let liquidReserves = 0;
    let upcomingExpiries: Array<{
      name: string;
      type: string;
      daysLeft: number;
      renewalAmount: number;
    }> = [];

    if (token) {
      try {
        const [accountsRes, expiriesRes] = await Promise.all([
          fetch(`${API_BASE_URL}/finance/accounts`, {
            headers,
            next: { revalidate: 30 },
          }),
          fetch(`${API_BASE_URL}/finance/expiries`, {
            headers,
            next: { revalidate: 30 },
          }),
        ]);

        if (accountsRes.ok) {
          const accounts = await accountsRes.json();
          if (Array.isArray(accounts)) {
            let assets = 0;
            let liabilities = 0;
            let liquid = 0;
            for (const item of accounts) {
              const acc = item as ApiAccount;
              if (acc.isClosed) continue;
              const bal = Number(acc.balance) || 0;
              if (acc.type === "card" || acc.type === "debt") {
                liabilities += Math.abs(bal);
              } else {
                assets += bal;
                if (acc.type === "bank" || acc.type === "cash") {
                  liquid += bal;
                }
              }
            }
            netWorth = assets - liabilities;
            liquidReserves = liquid;
          }
        }

        if (expiriesRes.ok) {
          const expiries = await expiriesRes.json();
          if (Array.isArray(expiries)) {
            const now = Date.now();
            upcomingExpiries = expiries
              .map((item: unknown) => {
                const exp = item as ApiExpiry;
                const diff = new Date(exp.expiryDate).getTime() - now;
                const daysLeft = Math.ceil(diff / (1000 * 60 * 60 * 24));
                return {
                  name: exp.name || "Commitment",
                  type: exp.type || "policy",
                  daysLeft,
                  renewalAmount: Number(exp.renewalAmount) || 0,
                };
              })
              .filter((exp) => exp.daysLeft >= 0 && exp.daysLeft <= 45)
              .sort((a, b) => a.daysLeft - b.daysLeft)
              .slice(0, 3);
          }
        }
      } catch (err) {
        console.warn("Shortcut API proxy error:", err);
      }
    }

    const netWorthFormatted = `₹${netWorth.toLocaleString("en-IN")}`;
    const liquidReservesFormatted = `₹${liquidReserves.toLocaleString("en-IN")}`;

    const siriSpeechText =
      upcomingExpiries.length > 0
        ? `Your Net Worth is ${netWorthFormatted}, with ${liquidReservesFormatted} in liquid reserves. Next expiry is ${upcomingExpiries[0]!.name} in ${upcomingExpiries[0]!.daysLeft} days.`
        : `Your Net Worth is ${netWorthFormatted}, with ${liquidReservesFormatted} in liquid reserves. All commitments are clear.`;

    return NextResponse.json({
      status: "success",
      netWorth,
      netWorthFormatted,
      liquidReserves,
      liquidReservesFormatted,
      upcomingExpiries,
      siriSpeechText,
      updatedAt: new Date().toISOString(),
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to generate shortcuts payload";
    return NextResponse.json(
      {
        status: "error",
        message,
      },
      { status: 500 },
    );
  }
}

/**
 * POST /api/shortcuts
 * Allows logging an expense or income transaction directly from an iOS Shortcut or Siri.
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;

    if (!token) {
      return NextResponse.json(
        { status: "error", message: "Unauthorized. Missing bearer token." },
        { status: 401 },
      );
    }

    const body = await req.json();
    const {
      amount,
      description,
      type = "expense",
      accountId,
      categoryId,
    } = body;

    if (!amount || !description) {
      return NextResponse.json(
        { status: "error", message: "Amount and description are required." },
        { status: 400 },
      );
    }

    const res = await fetch(`${API_BASE_URL}/finance/transactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        amount: Number(amount),
        description: String(description).trim(),
        type,
        accountId: accountId || undefined,
        categoryId: categoryId || undefined,
        date: new Date().toISOString(),
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return NextResponse.json(
        {
          status: "error",
          message: err.message || "Failed to record transaction.",
        },
        { status: res.status },
      );
    }

    const result = await res.json();
    return NextResponse.json({
      status: "success",
      message: `Recorded ₹${Number(amount).toLocaleString("en-IN")} for ${description}.`,
      data: result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Server error";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
