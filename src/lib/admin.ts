// Browser-side store management. Every write goes through the signed-in browser client, so the
// database's admin-only rules decide what is allowed; nothing here grants access by itself.
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PreparedImage } from "./image-prep";
import type { WearInput } from "./wear-form";
import { UPLOAD_PREFIX } from "./wears";

async function fetchIsAdmin(): Promise<boolean> {
  const { data: session } = await supabase.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) return false;
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data !== null;
}

export const adminQuery = queryOptions({
  queryKey: ["is-admin"],
  queryFn: fetchIsAdmin,
  staleTime: 60_000,
});

function fail(message: string, code?: string): never {
  if (code === "23505") throw new Error("That name is already in use.");
  if (code === "42501") throw new Error("Only the store's admin can change this.");
  throw new Error(message);
}

const uploadedName = (url: string) =>
  url.startsWith(UPLOAD_PREFIX) ? url.slice(UPLOAD_PREFIX.length) : null;

async function removeUpload(url: string) {
  const name = uploadedName(url);
  if (name) await supabase.storage.from("wears").remove([name]);
}

async function uploadPicture(blob: Blob): Promise<string> {
  const name = `${crypto.randomUUID()}.webp`;
  const { error } = await supabase.storage
    .from("wears")
    .upload(name, blob, { contentType: "image/webp" });
  if (error) fail("The picture could not be uploaded. Please try again.");
  return `${UPLOAD_PREFIX}${name}`;
}

export interface SaveWear {
  /** Missing for a new wear. */
  id?: string;
  /** The picture the wear has now; replaced when `image` is given. */
  currentImageUrl?: string;
  /** A freshly chosen picture. Required for a new wear. */
  image?: PreparedImage;
  input: WearInput;
}

export async function saveWear({ id, currentImageUrl, image, input }: SaveWear): Promise<void> {
  const fields = {
    name: input.name,
    brand: input.brand,
    affiliate_url: input.affiliateUrl,
    category_id: input.categoryId,
    price: input.price,
    description: input.description,
    color: input.color,
    details: input.details,
  };

  if (!id) {
    if (!image) throw new Error("Choose a picture of the wear.");
    const last = await supabase
      .from("wears")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const imageUrl = await uploadPicture(image.blob);
    const { error } = await supabase.from("wears").insert({
      ...fields,
      image_url: imageUrl,
      image_ratio: image.ratio,
      sort_order: (last.data?.sort_order ?? 0) + 1,
    });
    if (error) {
      await removeUpload(imageUrl);
      fail("The wear could not be saved. Please try again.", error.code);
    }
    return;
  }

  const imageUrl = image ? await uploadPicture(image.blob) : undefined;
  const { data, error } = await supabase
    .from("wears")
    .update({
      ...fields,
      ...(image && imageUrl ? { image_url: imageUrl, image_ratio: image.ratio } : {}),
    })
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) {
    if (imageUrl) await removeUpload(imageUrl);
    fail("The wear could not be saved. Please try again.", error?.code ?? "42501");
  }
  if (imageUrl && currentImageUrl) await removeUpload(currentImageUrl);
}

export async function deleteWear(wear: { id: string; imageUrl: string }): Promise<void> {
  const { data, error } = await supabase.from("wears").delete().eq("id", wear.id).select("id");
  if (error || data.length === 0) {
    fail("The wear could not be deleted. Please try again.", error?.code ?? "42501");
  }
  await removeUpload(wear.imageUrl);
}

export async function saveCategory(category: { id?: string; name: string }): Promise<void> {
  if (category.id) {
    const { data, error } = await supabase
      .from("categories")
      .update({ name: category.name })
      .eq("id", category.id)
      .select("id");
    if (error || data.length === 0) {
      fail("The category could not be saved. Please try again.", error?.code ?? "42501");
    }
    return;
  }
  const last = await supabase
    .from("categories")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase
    .from("categories")
    .insert({ name: category.name, sort_order: (last.data?.sort_order ?? 0) + 1 });
  if (error) fail("The category could not be added. Please try again.", error.code);
}

/** Sets or replaces the picture shown on the category's tile on the start screen. */
export async function saveCategoryPicture(category: {
  id: string;
  currentImageUrl: string;
  blob: Blob;
}): Promise<void> {
  const imageUrl = await uploadPicture(category.blob);
  const { data, error } = await supabase
    .from("categories")
    .update({ image_url: imageUrl })
    .eq("id", category.id)
    .select("id");
  if (error || data.length === 0) {
    await removeUpload(imageUrl);
    fail("The picture could not be saved. Please try again.", error?.code ?? "42501");
  }
  await removeUpload(category.currentImageUrl);
}

/** Wears in a deleted category stay in the store, without a category. */
export async function deleteCategory(category: { id: string; imageUrl: string }): Promise<void> {
  const { data, error } = await supabase
    .from("categories")
    .delete()
    .eq("id", category.id)
    .select("id");
  if (error || data.length === 0) {
    fail("The category could not be deleted. Please try again.", error?.code ?? "42501");
  }
  await removeUpload(category.imageUrl);
}
