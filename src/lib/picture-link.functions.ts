import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { downloadPicture } from "./picture-link.server";
import { pictureLinkSchema } from "./wear-form";

/** Admin only: fetches a picture from a link so the browser can prepare it like an upload. */
export const fetchPictureLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ link: pictureLinkSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: role } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) return { ok: false as const, error: "Only the store's admin can do this." };
    return downloadPicture(data.link);
  });
