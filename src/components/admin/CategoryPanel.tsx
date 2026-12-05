import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveCategory } from "@/lib/admin";
import { categoryNameSchema, firstIssue } from "@/lib/wear-form";
import { storeQuery, type Store } from "@/lib/wears";

interface CategoryPanelProps {
  store: Store;
  onDelete: (category: { id: string; name: string }) => void;
}

export function CategoryPanel({ store, onDelete }: CategoryPanelProps) {
  const queryClient = useQueryClient();
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);

  const save = useMutation({
    mutationFn: saveCategory,
    onSuccess: async (_, sent) => {
      await queryClient.invalidateQueries({ queryKey: storeQuery.queryKey });
      toast.success(sent.id ? "Category renamed" : "Category added");
      if (sent.id) setEditing(null);
      else setNewName("");
    },
    onError: (error) => toast.error(error.message),
  });

  const submit = (e: FormEvent, id: string | undefined, raw: string) => {
    e.preventDefault();
    const parsed = categoryNameSchema.safeParse(raw);
    if (!parsed.success) {
      toast.error(firstIssue(parsed.error));
      return;
    }
    save.mutate(id ? { id, name: parsed.data } : { name: parsed.data });
  };

  return (
    <div className="grid gap-4">
      <form
        onSubmit={(e) => submit(e, undefined, newName)}
        className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"
      >
        <Input
          aria-label="New category name"
          value={newName}
          maxLength={30}
          placeholder="New category, e.g. Shirts"
          onChange={(e) => setNewName(e.target.value)}
        />
        <Button type="submit" disabled={save.isPending}>
          <Plus />
          Add
        </Button>
      </form>

      {store.categories.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No categories yet. Add your first one above.
        </p>
      ) : (
        <ul className="grid gap-2">
          {store.categories.map((c) => {
            const count = store.wears.filter((w) => w.categoryId === c.id).length;
            return (
              <li key={c.id} className="rounded-xl border bg-card p-3">
                {editing?.id === c.id ? (
                  <form
                    onSubmit={(e) => submit(e, c.id, editing.name)}
                    className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2"
                  >
                    <Input
                      autoFocus
                      aria-label={`New name for ${c.name}`}
                      value={editing.name}
                      maxLength={30}
                      onChange={(e) => setEditing({ id: c.id, name: e.target.value })}
                    />
                    <Button
                      type="submit"
                      size="icon"
                      aria-label="Save name"
                      disabled={save.isPending}
                    >
                      <Check />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Cancel renaming"
                      onClick={() => setEditing(null)}
                    >
                      <X />
                    </Button>
                  </form>
                ) : (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{c.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {count} {count === 1 ? "wear" : "wears"}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Rename ${c.name}`}
                      onClick={() => setEditing({ id: c.id, name: c.name })}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => onDelete(c)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
