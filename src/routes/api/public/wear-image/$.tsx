import { createFileRoute } from "@tanstack/react-router";

// Serves admin-uploaded garment pictures from private storage. They are public catalogue
// pictures, so no sign-in is needed; the file name is validated so nothing else can be read.
export const Route = createFileRoute("/api/public/wear-image/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const name = params._splat ?? "";
        if (!/^[a-z0-9-]{8,80}\.webp$/.test(name)) {
          return new Response("Not found", { status: 404 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage.from("wears").download(name);
        if (error || !data) return new Response("Not found", { status: 404 });
        return new Response(data, {
          headers: {
            "Content-Type": "image/webp",
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      },
    },
  },
});
