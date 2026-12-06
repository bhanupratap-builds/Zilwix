import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { ImagePlus, Link2, Loader2, MapPin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveWear } from "@/lib/admin";
import { CURRENCY } from "@/lib/brand";
import { prepareImage, type PreparedImage } from "@/lib/image-prep";
import { normalizeHex, paletteFor } from "@/lib/palette";
import { fetchPictureLink } from "@/lib/picture-link.functions";
import { firstIssue, pictureLinkSchema, wearInputSchema } from "@/lib/wear-form";
import { storeQuery, type Category, type DetailPoint, type Wear } from "@/lib/wears";
import { cn } from "@/lib/utils";

const NO_CATEGORY = "none";
const MAX_POINTS = 6;

interface WearDialogProps {
  open: boolean;
  /** The wear being edited, or null to add a new one. */
  wear: Wear | null;
  categories: Category[];
  onClose: () => void;
}

export function WearDialog({ open, wear, categories, onClose }: WearDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <DialogHeader className="border-b px-5 py-4 text-left">
          <DialogTitle className="font-serif text-2xl font-normal">
            {wear ? "Edit wear" : "Add a wear"}
          </DialogTitle>
          <DialogDescription>
            The store's background and lettering follow the colour of the picture.
          </DialogDescription>
        </DialogHeader>
        <WearForm key={wear?.id ?? "new"} wear={wear} categories={categories} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function WearForm({ wear, categories, onClose }: Omit<WearDialogProps, "open">) {
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const loadLink = useServerFn(fetchPictureLink);
  const [pictureLink, setPictureLink] = useState("");
  const [name, setName] = useState(wear?.name ?? "");
  const [brand, setBrand] = useState(wear?.brand ?? "");
  const [affiliateUrl, setAffiliateUrl] = useState(wear?.affiliateUrl ?? "");
  const [categoryId, setCategoryId] = useState(wear?.categoryId ?? NO_CATEGORY);
  const [price, setPrice] = useState(wear ? String(wear.price) : "");
  const [description, setDescription] = useState(wear?.description ?? "");
  const [color, setColor] = useState(normalizeHex(wear?.color ?? "#888888"));
  const [details, setDetails] = useState<DetailPoint[]>(wear?.details ?? []);
  const [active, setActive] = useState<number | null>(null);
  const [image, setImage] = useState<PreparedImage | null>(null);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    const url = image?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [image]);

  const save = useMutation({
    mutationFn: saveWear,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: storeQuery.queryKey });
      toast.success(wear ? "Wear updated" : "Wear added to the store");
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setReading(true);
    try {
      const prepared = await prepareImage(file);
      setImage(prepared);
      setColor(normalizeHex(prepared.color));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "This picture could not be read.");
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const onLink = async () => {
    const parsed = pictureLinkSchema.safeParse(pictureLink);
    if (!parsed.success) {
      toast.error(firstIssue(parsed.error));
      return;
    }
    setReading(true);
    try {
      const result = await loadLink({ data: { link: parsed.data } });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const bytes = Uint8Array.from(atob(result.base64), (c) => c.charCodeAt(0));
      await onFile(new File([bytes], "picture", { type: result.type }));
      setPictureLink("");
    } catch {
      toast.error("That link could not be opened. Save the picture and upload it instead.");
    } finally {
      setReading(false);
    }
  };

  const patchPoint = (index: number, patch: Partial<DetailPoint>) =>
    setDetails((points) => points.map((p, i) => (i === index ? { ...p, ...patch } : p)));

  const onPicture = (e: MouseEvent<HTMLDivElement>) => {
    if (active === null) return;
    const box = e.currentTarget.getBoundingClientRect();
    patchPoint(active, {
      x: Math.round(Math.min(100, Math.max(0, ((e.clientX - box.left) / box.width) * 100))),
      y: Math.round(Math.min(100, Math.max(0, ((e.clientY - box.top) / box.height) * 100))),
    });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = wearInputSchema.safeParse({
      name,
      brand,
      affiliateUrl,
      categoryId: categoryId === NO_CATEGORY ? null : categoryId,
      price: price.trim() === "" ? Number.NaN : Number(price),
      description,
      color,
      details,
    });
    if (!parsed.success) {
      toast.error(firstIssue(parsed.error));
      return;
    }
    if (!wear && !image) {
      toast.error("Choose a picture of the wear.");
      return;
    }
    save.mutate({
      input: parsed.data,
      ...(wear ? { id: wear.id, currentImageUrl: wear.imageUrl } : {}),
      ...(image ? { image } : {}),
    });
  };

  const picture = image?.previewUrl ?? wear?.imageUrl;
  const ratio = image?.ratio ?? wear?.imageRatio ?? 0.85;
  const look = paletteFor(color);

  return (
    <form onSubmit={onSubmit} className="grid gap-5 px-5 py-5">
      <div className="grid gap-2">
        <Label htmlFor="wear-picture">Picture</Label>
        <div
          className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-xl p-5"
          style={{
            background: `radial-gradient(circle at 50% 40%, ${look.glow}, ${look.bg} 60%, ${look.edge})`,
          }}
        >
          {picture ? (
            <div
              data-testid="picture-preview"
              onClick={onPicture}
              className={cn("relative h-64 max-w-full", active !== null && "cursor-crosshair")}
              style={{ aspectRatio: String(ratio) }}
            >
              <img
                src={picture}
                alt="Preview of the wear"
                className="size-full object-contain drop-shadow-xl"
                draggable={false}
              />
              {details.map((p, i) => (
                <span
                  key={i}
                  className={cn(
                    "pointer-events-none absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-background bg-foreground text-[11px] font-bold text-background shadow-md",
                    active === i && "size-7 bg-destructive text-destructive-foreground",
                  )}
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                >
                  {i + 1}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm font-medium" style={{ color: look.ink }}>
              No picture yet
            </p>
          )}
        </div>
        <input
          ref={fileInput}
          id="wear-picture"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={reading}
            onClick={() => fileInput.current?.click()}
          >
            {reading ? <Loader2 className="animate-spin" /> : <ImagePlus />}
            {picture ? "Change picture" : "Choose picture"}
          </Button>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Colour
            <input
              type="color"
              aria-label="Background colour"
              value={color}
              onChange={(e) => setColor(normalizeHex(e.target.value))}
              className="size-9 cursor-pointer rounded-md border bg-transparent p-0.5"
            />
          </label>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <Input
            type="url"
            inputMode="url"
            aria-label="Picture link"
            value={pictureLink}
            placeholder="Or paste a picture link (https://…)"
            onChange={(e) => setPictureLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void onLink();
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            disabled={reading || pictureLink.trim() === ""}
            onClick={() => void onLink()}
          >
            <Link2 />
            Use link
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Use a photo of the wear on a plain backdrop. The backdrop is removed and the colour is
          read from the wear; change it here if it looks off.
        </p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="wear-name">Name</Label>
        <Input
          id="wear-name"
          value={name}
          maxLength={40}
          placeholder="Ember Hoodie"
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="wear-brand">Brand</Label>
        <Input
          id="wear-brand"
          value={brand}
          maxLength={40}
          placeholder="Nike"
          onChange={(e) => setBrand(e.target.value)}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="wear-affiliate">Affiliate link</Label>
        <Input
          id="wear-affiliate"
          type="url"
          inputMode="url"
          value={affiliateUrl}
          maxLength={2000}
          placeholder="https://…"
          onChange={(e) => setAffiliateUrl(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          Buy now opens this link. Without one, it opens an Amazon search for the wear.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-2">
          <Label htmlFor="wear-category">Category</Label>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger id="wear-category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_CATEGORY}>No category</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="wear-price">Approx. price ({CURRENCY})</Label>
          <Input
            id="wear-price"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={price}
            placeholder="2499"
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="wear-description">Description</Label>
        <Textarea
          id="wear-description"
          rows={3}
          maxLength={600}
          value={description}
          placeholder="What makes this wear special?"
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <fieldset className="grid gap-3">
        <legend className="text-sm font-medium">Close-up points</legend>
        <p className="text-xs text-muted-foreground">
          Shoppers tap these dots to zoom into a part of the wear. Pick a point, then tap the
          picture above to place it.
        </p>
        {details.map((p, i) => (
          <div key={i} className="grid gap-2 rounded-lg border p-3">
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
              <Button
                type="button"
                size="icon"
                variant={active === i ? "default" : "outline"}
                aria-label={`Place point ${i + 1} on the picture`}
                aria-pressed={active === i}
                onClick={() => setActive(active === i ? null : i)}
              >
                <MapPin />
              </Button>
              <Input
                aria-label={`Point ${i + 1} title`}
                value={p.label}
                maxLength={40}
                placeholder="Ribbed cuffs"
                onChange={(e) => patchPoint(i, { label: e.target.value })}
              />
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Remove point ${i + 1}`}
                onClick={() => {
                  setDetails((points) => points.filter((_, n) => n !== i));
                  setActive(null);
                }}
              >
                <Trash2 />
              </Button>
            </div>
            <Input
              aria-label={`Point ${i + 1} note`}
              value={p.note}
              maxLength={200}
              placeholder="A short note about this part"
              onChange={(e) => patchPoint(i, { note: e.target.value })}
            />
          </div>
        ))}
        {details.length < MAX_POINTS && (
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            onClick={() => {
              setDetails((points) => [...points, { x: 50, y: 50, label: "", note: "" }]);
              setActive(details.length);
            }}
          >
            <Plus />
            Add a point
          </Button>
        )}
      </fieldset>

      <div className="sticky bottom-0 -mx-5 -mb-5 flex justify-end gap-2 border-t bg-background px-5 py-3">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending || reading}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {wear ? "Save" : "Save wear"}
        </Button>
      </div>
    </form>
  );
}
