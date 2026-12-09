<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Project rules

- Store reads go through the public `getStore` server function (`storeQuery`); admin writes go through the browser Supabase client in `src/lib/admin.ts`, so RLS (`has_role(auth.uid(), 'admin')`) is the only gate. Why: one enforcement point, no service-role code for edits.
- Admin pages live under `src/routes/_authenticated/`; sign-in is email and password or Google at `/auth`, with password reset at `/reset-password`. The admin role is granted only by the `grant_first_admin` database trigger, never from app code. Why: the UI must not be able to mint admins.
- Uploaded wear pictures are prepared in the browser (`src/lib/image-prep.ts`), stored in the private `wears` bucket as `<uuid>.webp`, and saved on the row as `UPLOAD_PREFIX + name`; delete the file when its wear is deleted or its picture replaced. Why: the public image route only serves names of that shape.
- A picture link is downloaded by the admin-only `fetchPictureLink` server function (public https hosts only, each redirect re-checked) and then prepared and uploaded like a chosen file; never store a remote picture URL on a wear. Why: one picture pipeline, no open fetch proxy.
- Buy now goes through `buyUrl` (`src/lib/links.ts`): the wear's `affiliate_url`, else the fallback search. The affiliate disclaimer text is `AFFILIATE_NOTE` in `src/lib/brand.ts`.
- Wear and category form rules live in `src/lib/wear-form.ts` with tests in `src/test/wear-form.test.ts`.
- The start screen (`src/components/store/Start.tsx`) is the first section of the Stage scroller; its category tiles come from the same groups as the rows. A category's picture is `categories.image_url`, uploaded through the same `wears` bucket pipeline (`prepareCover`, `saveCategoryPicture`) and deleted with its category. Why: one picture pipeline and one source of category order.
- Keep the opening photo and category strip in separate vertical regions; category rows include empty categories with a coming-soon state. Why: photos remain unobstructed and every owner-created category has a working destination.
