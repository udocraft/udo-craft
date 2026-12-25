import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/authz/guard";
import { fetchImageBytes, ProxyError } from "@/lib/net/safe-fetch";

/** Hosts the storefront's proxy allows (apps/client/src/app/api/proxy-image/route.ts). */
const DEFAULT_ALLOWED_HOSTS = ["*.supabase.co", "images.unsplash.com", "*.keycrm.app"];

/** IMAGE_PROXY_ALLOWED_HOSTS overrides the default; unset or empty uses it, so photos never silently fail. */
function allowedHosts(): string[] {
  const configured = (process.env.IMAGE_PROXY_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);
  return configured.length > 0 ? configured : DEFAULT_ALLOWED_HOSTS;
}

export async function GET(request: NextRequest) {
  const authz = await requireAdminPermission("uploads.manage");
  if (!authz.ok) return authz.response;

  const rawUrl = request.nextUrl.searchParams.get("url");
  if (!rawUrl) return new NextResponse("Missing url", { status: 400 });

  try {
    const { contentType, body } = await fetchImageBytes(rawUrl, allowedHosts());
    return new NextResponse(body, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    if (error instanceof ProxyError) {
      return new NextResponse(error.message, { status: error.status });
    }
    console.error("[proxy-image] request failed", error);
    return new NextResponse("Proxy error", { status: 400 });
  }
}
