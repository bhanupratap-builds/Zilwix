import { isPublicHttpsLink } from "./wear-form";

const MAX_BYTES = 8 * 1024 * 1024;

export type PictureDownload =
  { ok: true; base64: string; type: string } | { ok: false; error: string };

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** Downloads a picture from a public https link. Every redirect hop is checked again. */
export async function downloadPicture(link: string): Promise<PictureDownload> {
  const failed: PictureDownload = {
    ok: false,
    error: "That link did not give a picture. Save the picture and upload it instead.",
  };
  try {
    let url = link;
    let response: Response | undefined;
    for (let hop = 0; hop < 4; hop++) {
      if (!isPublicHttpsLink(url)) return failed;
      response = await fetch(url, {
        redirect: "manual",
        headers: { accept: "image/*", "user-agent": "Mozilla/5.0 (compatible; StorePicture/1.0)" },
        signal: AbortSignal.timeout(12_000),
      });
      const next = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && next) {
        url = new URL(next, url).toString();
        response = undefined;
        continue;
      }
      break;
    }
    if (!response?.ok) return failed;
    const type = (response.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
    if (!type.startsWith("image/")) return failed;
    if (Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) {
      return { ok: false, error: "That picture is too large. Use one under 8 MB." };
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length > MAX_BYTES) {
      return { ok: false, error: "That picture is too large. Use one under 8 MB." };
    }
    return { ok: true, base64: toBase64(bytes), type };
  } catch (error) {
    console.error("picture link download failed", error);
    return failed;
  }
}
