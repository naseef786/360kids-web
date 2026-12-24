import type { NextRequest } from "next/server";
import { POST as postToBackend } from "../backend/[...path]/route";

export function POST(request: NextRequest) {
  return postToBackend(request, { params: Promise.resolve({ path: ["guest-bookings"] }) });
}
