import { queryOptions } from "@tanstack/react-query";
import { getStore } from "./wears.functions";

export interface DetailPoint {
  x: number;
  y: number;
  label: string;
  note: string;
}

export interface Category {
  id: string;
  name: string;
  /** Picture for the category's tile on the start screen; empty when none is set. */
  imageUrl: string;
}

export interface Wear {
  id: string;
  name: string;
  brand: string;
  /** Where Buy now sends the shopper; empty when no link is set. */
  affiliateUrl: string;
  categoryId: string | null;
  price: number;
  description: string;
  imageUrl: string;
  imageRatio: number;
  color: string;
  fontStyle: string;
  details: DetailPoint[];
}

export interface Store {
  categories: Category[];
  wears: Wear[];
}

export const storeQuery = queryOptions({
  queryKey: ["store"],
  queryFn: () => getStore(),
});

/** Uploaded pictures live in private storage and are served through this path. */
export const UPLOAD_PREFIX = "/api/public/wear-image/";
