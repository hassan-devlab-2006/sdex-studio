import { CATALOG_META, type CatalogMeta } from "./catalog-meta.gen";
import { CATEGORY_LABELS, type TemplateCategory } from "./catalog-types";

export { CATEGORY_LABELS, type TemplateCategory };

export type CatalogTemplate = Omit<CatalogMeta, "category" | "archetype" | "src"> & {
  category: TemplateCategory;
  archetype: "workspace" | "dashboard" | "landing" | "gallery" | "menu" | "settings" | "playground" | "trace";
};

/** Light catalog: metadata only. Build functions load on demand via loadTemplateBuild/buildCatalogTemplate in ./loaders. */
export const TEMPLATE_CATALOG: CatalogTemplate[] = CATALOG_META as unknown as CatalogTemplate[];

export const CATALOG_CATEGORIES: { id: TemplateCategory; label: string; count: number }[] = (
  Object.keys(CATEGORY_LABELS) as TemplateCategory[]
)
  .map((id) => ({
    id,
    label: CATEGORY_LABELS[id],
    count: TEMPLATE_CATALOG.filter((template) => template.category === id).length,
  }))
  .filter((entry) => entry.count > 0);
