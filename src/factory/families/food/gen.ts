import { foodSite } from "../../food";
import type { ForgeNode } from "@/lib/ast/types";
export const build = (brand: any): ForgeNode => foodSite(brand);
