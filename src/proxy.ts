import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions, shouldRenew, verifySessionToken } from "@/lib/session";
import { needsSetup } from "@/lib/users";

/**
 * บังคับ login ทุกหน้า ยกเว้น /login, /setup และไฟล์ static
 * ถ้ายังไม่มีบัญชีใดเลย จะพาไปหน้า /setup เพื่อสร้างผู้ดูแลคนแรก
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const redirectTo = (path: string) => NextResponse.redirect(new URL(path, request.url));

  if (pathname === "/setup") return needsSetup() ? NextResponse.next() : redirectTo("/login");
  if (pathname === "/login") return needsSetup() ? redirectTo("/setup") : NextResponse.next();

  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) {
    const response = NextResponse.next();
    // จอมอนิเตอร์: ต่ออายุ session ให้เองระหว่างที่ยังเปิดใช้งาน จะได้ไม่เด้งไปหน้า login
    if (shouldRenew(session)) {
      response.cookies.set(SESSION_COOKIE, createSessionToken(session), sessionCookieOptions(session.role));
    }
    return response;
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return redirectTo(needsSetup() ? "/setup" : "/login");
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
