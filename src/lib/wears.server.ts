import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { DetailPoint, Store } from "./wears";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    // Opaque sb_ keys aren't JWTs; send only apikey, not the default Authorization bearer.
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

function parseDetails(value: unknown): DetailPoint[] {
  if (!Array.isArray(value)) return [];
  const out: DetailPoint[] = [];
  for (const item of value) {
    if (item === null || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const x = Number(r["x"]);
    const y = Number(r["y"]);
    const label = typeof r["label"] === "string" ? r["label"] : "";
    if (!Number.isFinite(x) || !Number.isFinite(y) || !label) continue;
    out.push({ x, y, label, note: typeof r["note"] === "string" ? r["note"] : "" });
  }
  return out;
}

export async function fetchStore(): Promise<Store> {
  const db = publicClient();
  const [cats, wears] = await Promise.all([
    db.from("categories").select("id, name, image_url").order("sort_order").order("created_at"),
    db
      .from("wears")
      .select(
        "id, name, brand, affiliate_url, category_id, price, description, image_url, image_ratio, color, font_style, details",
      )
      .order("sort_order")
      .order("created_at"),
  ]);
  if (cats.error) throw new Error(cats.error.message);
  if (wears.error) throw new Error(wears.error.message);
  return {
    categories: cats.data.map((c) => ({ id: c.id, name: c.name, imageUrl: c.image_url })),
    wears: wears.data.map((w) => ({
      id: w.id,
      name: w.name,
      brand: w.brand,
      affiliateUrl: w.affiliate_url,
      categoryId: w.category_id,
      price: Number(w.price),
      description: w.description,
      imageUrl: w.image_url,
      imageRatio: Number(w.image_ratio) || 0.85,
      color: w.color,
      fontStyle: w.font_style,
      details: parseDetails(w.details),
    })),
  };
}
