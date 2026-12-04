import { createServerFn } from "@tanstack/react-start";
import { fetchStore } from "./wears.server";

export const getStore = createServerFn({ method: "GET" }).handler(async () => fetchStore());
