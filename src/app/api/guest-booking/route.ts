import { NextResponse } from "next/server";

/**
 * Legacy endpoint retained so older clients fail safely instead of creating a
 * parent account with credentials the parent cannot know. Guests now preserve
 * only a non-personal session/count intent and authenticate before submitting.
 */
export async function POST() {
  return NextResponse.json(
    {
      message:
        "Sign in or create a parent account to continue. Your selected session and participant count can be restored on this device.",
      next: "/signup",
    },
    { status: 410 },
  );
}
