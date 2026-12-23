import { createServiceClient } from "@/lib/supabase/service";

export interface CmsPage {
  title?: string;
  html?: string;
}

/**
 * Body of a text page (privacy, terms) once it is published in the admin.
 * The editor saves while the author types, so a draft must never be returned.
 */
export async function getPublishedPage(slug: "page_privacy" | "page_terms"): Promise<CmsPage | null> {
  try {
    const { data, error } = await createServiceClient()
      .from("cms_content")
      .select("body")
      .eq("slug", slug)
      .eq("published", true)
      .maybeSingle();
    if (error) console.error(`cms page ${slug}: query failed:`, error.message);
    return (data?.body as CmsPage | undefined) ?? null;
  } catch (err: unknown) {
    const e = err as { digest?: string; message?: string };
    if (e?.digest === "DYNAMIC_SERVER_USAGE" || e?.message?.includes("DYNAMIC_SERVER_USAGE")) throw err;
    return null;
  }
}
