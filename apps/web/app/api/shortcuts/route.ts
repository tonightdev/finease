import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface ApiAccount {
  type?: string;
  balance?: number | string;
  isClosed?: boolean;
  excludeFromAnalytics?: boolean;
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

    // Without a valid sign-in there is nothing to show. Answering "₹0" would
    // look like a real balance on a widget or when read out by Siri.
    if (!token) {
      return NextResponse.json(
        { status: "error", message: "Sign-in token missing." },
        { status: 401 },
      );
    }

    const request = {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store" as const,
    };
    const [accountsRes, expiriesRes] = await Promise.all([
      fetch(`${API_BASE_URL}/finance/accounts`, request),
      fetch(`${API_BASE_URL}/finance/expiries`, request),
    ]);
    const failed = [accountsRes, expiriesRes].find((res) => !res.ok);
    if (failed) {
      const signedOut = failed.status === 401 || failed.status === 403;
      return NextResponse.json(
        {
          status: "error",
          message: signedOut
            ? "Sign-in expired. Copy a new token from FinEase settings."
            : "FinEase could not load your figures. Please try again.",
        },
        { status: signedOut ? 401 : 502 },
      );
    }

    const accounts = (await accountsRes.json()) as ApiAccount[];
    const expiries = (await expiriesRes.json()) as ApiExpiry[];

    // Same rules as the dashboard, so both show the same net worth.
    let assets = 0;
    let liabilities = 0;
    let liquidReserves = 0;
    for (const acc of accounts) {
      if (acc.isClosed || acc.excludeFromAnalytics) continue;
      const balance = Number(acc.balance) || 0;
      if (acc.type === "card" || acc.type === "debt") {
        liabilities += Math.abs(balance);
        continue;
      }
      assets += Math.max(0, balance);
      if (acc.type === "bank" || acc.type === "cash") liquidReserves += balance;
    }
    const netWorth = assets - liabilities;

    const now = Date.now();
    const upcomingExpiries = expiries
      .map((exp) => ({
        name: exp.name || "Renewal",
        type: exp.type || "policy",
        daysLeft: Math.ceil(
          (new Date(exp.expiryDate).getTime() - now) / (1000 * 60 * 60 * 24),
        ),
        renewalAmount: Number(exp.renewalAmount) || 0,
      }))
      .filter((exp) => exp.daysLeft >= 0 && exp.daysLeft <= 45)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 3);

    const netWorthFormatted = `₹${netWorth.toLocaleString("en-IN")}`;
    const liquidReservesFormatted = `₹${liquidReserves.toLocaleString("en-IN")}`;

    const siriSpeechText =
      upcomingExpiries.length > 0
        ? `Your net worth is ${netWorthFormatted}, with ${liquidReservesFormatted} in cash and bank. Next renewal is ${upcomingExpiries[0]!.name} in ${upcomingExpiries[0]!.daysLeft} days.`
        : `Your net worth is ${netWorthFormatted}, with ${liquidReservesFormatted} in cash and bank. Nothing to renew soon.`;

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
