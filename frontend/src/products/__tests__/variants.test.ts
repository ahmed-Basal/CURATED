import { describe, expect, it } from "vitest";
import {
  ACCESSORY_SIZES,
  CLOTHING_SIZES,
  SHOE_SIZES,
  getAllColorOptions,
  getAllSizeOptions,
  getCategorySizes,
  getColorName,
} from "@/products/variants";

describe("Product variant helpers", () => {
  it("maps known hex codes to editorial color names and falls back for custom hexes", () => {
    expect(getColorName("#1a1c1e")).toBe("Obsidian Black");
    expect(getColorName(" #d14949 ")).toBe("Terracotta");
    expect(getColorName("#00ffaa")).toBe("#00FFAA");
  });

  it("selects category-aware size presets", () => {
    expect(getCategorySizes("Footwear")).toEqual(SHOE_SIZES);
    expect(getCategorySizes("Leather Bags & Accessories")).toEqual(ACCESSORY_SIZES);
    expect(getCategorySizes("Outerwear")).toEqual(CLOTHING_SIZES);
  });

  it("appends unique custom product colors and sizes without duplicates", () => {
    const colors = getAllColorOptions(["#1a1c1e", "#123456", "#123456"]);
    expect(colors.filter((c) => c.hex === "#123456")).toHaveLength(1);
    expect(colors.filter((c) => c.hex === "#1A1C1E")).toHaveLength(1);

    const sizes = getAllSizeOptions("Outerwear", ["m", "3XL", "3xl"]);
    expect(sizes.filter((s) => s.toUpperCase() === "M")).toHaveLength(1);
    expect(sizes.filter((s) => s.toUpperCase() === "3XL")).toHaveLength(1);
  });
});
