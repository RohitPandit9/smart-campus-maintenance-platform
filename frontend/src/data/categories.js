import { CATEGORIES, CATEGORY_DEPARTMENT } from "../constants";

function categoryId(name) {
  const slug = name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `cat-${slug}`;
}

export const seedCategories = CATEGORIES.map((name) => ({
  id: categoryId(name),
  name,
  description: "",
  departmentId: CATEGORY_DEPARTMENT[name] || null,
}));
