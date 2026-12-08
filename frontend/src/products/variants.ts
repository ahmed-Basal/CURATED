export interface ColorOption {
  hex: string;
  name: string;
}

export const FASHION_COLORS: ColorOption[] = [
  { hex: "#1A1C1E", name: "Obsidian Black" },
  { hex: "#2B231E", name: "Espresso" },
  { hex: "#F8F7F4", name: "Ivory" },
  { hex: "#D8D2C8", name: "Warm Sand" },
  { hex: "#B59876", name: "Camel" },
  { hex: "#2B2E33", name: "Charcoal" },
  { hex: "#4A4E54", name: "Slate" },
  { hex: "#D14949", name: "Terracotta" },
  { hex: "#1E293B", name: "Midnight Navy" },
  { hex: "#4D5D53", name: "Olive" },
  { hex: "#1E3A2F", name: "Forest" },
  { hex: "#6B2737", name: "Burgundy" },
  { hex: "#B29F8B", name: "Taupe" },
  { hex: "#EAE6DF", name: "Stone" },
  { hex: "#6E5544", name: "Chestnut" },
  { hex: "#4A3B31", name: "Walnut" },
];

export const CLOTHING_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
export const SHOE_SIZES = ["38", "39", "40", "41", "42", "43", "44", "45"];
export const ACCESSORY_SIZES = ["One Size", "S", "M", "L"];

export function normalizeHex(hex: string): string {
  return hex.trim().toUpperCase();
}

export function getColorName(hex: string): string {
  const norm = normalizeHex(hex);
  const match = FASHION_COLORS.find((c) => c.hex.toUpperCase() === norm);
  return match ? match.name : norm;
}

export function getCategorySizes(categoryName?: string): string[] {
  const lower = (categoryName ?? "").toLowerCase();
  if (lower.includes("shoe") || lower.includes("footwear")) return SHOE_SIZES;
  if (lower.includes("bag") || lower.includes("accessor")) return ACCESSORY_SIZES;
  return CLOTHING_SIZES;
}

export function getAllColorOptions(productColors: string[]): ColorOption[] {
  const seen = new Set(FASHION_COLORS.map((c) => c.hex.toUpperCase()));
  const extras: ColorOption[] = [];
  for (const hex of productColors) {
    const norm = normalizeHex(hex);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      extras.push({ hex: norm, name: norm });
    }
  }
  return [...FASHION_COLORS, ...extras];
}

export function getAllSizeOptions(categoryName: string | undefined, productSizes: string[]): string[] {
  const presets = getCategorySizes(categoryName);
  const seen = new Set(presets.map((s) => s.toUpperCase()));
  const extras = productSizes.filter((s) => {
    const u = s.trim().toUpperCase();
    if (!u || seen.has(u)) return false;
    seen.add(u);
    return true;
  });
  return [...presets, ...extras];
}
