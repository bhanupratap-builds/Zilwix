import { Link } from "@tanstack/react-router";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatPrice } from "@/lib/brand";
import type { Wear } from "@/lib/wears";

export interface BagLine {
  wear: Wear;
  qty: number;
}

interface BagSheetProps {
  open: boolean;
  lines: BagLine[];
  onOpenChange: (open: boolean) => void;
  onQty: (id: string, qty: number) => void;
}

export function bagTotal(lines: { wear: { price: number }; qty: number }[]): number {
  return lines.reduce((sum, l) => sum + l.wear.price * l.qty, 0);
}

export function BagSheet({ open, lines, onOpenChange, onQty }: BagSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Your bag</SheetTitle>
          <SheetDescription>
            {lines.length === 0 ? "Nothing in your bag yet." : "Wears you have picked."}
          </SheetDescription>
        </SheetHeader>
        <ul className="min-h-0 flex-1 space-y-3 overflow-y-auto py-2">
          {lines.map(({ wear, qty }) => (
            <li
              key={wear.id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border p-2"
            >
              <img
                src={wear.imageUrl}
                alt=""
                loading="lazy"
                width={56}
                height={56}
                className="size-14 rounded-md object-contain"
                style={{ backgroundColor: wear.color }}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{wear.name}</p>
                <p className="text-xs text-muted-foreground">{formatPrice(wear.price)}</p>
                <div className="mt-1 flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-6"
                    aria-label={`One less ${wear.name}`}
                    onClick={() => onQty(wear.id, qty - 1)}
                  >
                    <Minus className="size-3" />
                  </Button>
                  <span className="w-4 text-center text-xs font-semibold">{qty}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-6"
                    aria-label={`One more ${wear.name}`}
                    onClick={() => onQty(wear.id, qty + 1)}
                  >
                    <Plus className="size-3" />
                  </Button>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${wear.name}`}
                onClick={() => onQty(wear.id, 0)}
              >
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
        <div className="space-y-3 border-t pt-4">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span>Total</span>
            <span>{formatPrice(bagTotal(lines))}</span>
          </div>
          <Button className="w-full" disabled>
            Checkout coming soon
          </Button>
          <Link to="/admin" className="block text-center text-xs text-muted-foreground underline-offset-4 hover:underline">
            Store admin
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
