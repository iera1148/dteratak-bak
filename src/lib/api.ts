import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { type Lang } from "./i18n";
import { LANG_COOKIE } from "./utils";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function getLang(): Promise<Lang> {
  const jar = await cookies();
  const v = jar.get(LANG_COOKIE)?.value;
  return v === "en" ? "en" : "bm";
}

export function isUuidOrCuid(id: string): boolean {
  return /^[a-zA-Z0-9_-]{10,40}$/.test(id);
}
