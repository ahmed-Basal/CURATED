import { Platform } from "react-native";

export const colors = {
  canvas: "#FFFFFF",
  surface: "#FAFAF8",
  stone: "#F3F0EB",
  hero: "#3E352B",
  taupe: "#B29F8B",
  heroEyebrow: "#D8C5AF",
  heroCopy: "#E7DED3",
  inkPrimary: "#1A1C1E",
  inkSecondary: "#52525B",
  inkMuted: "#71717A",
  borderHairline: "#EAEAE6",
  borderHover: "#D4D4CE",
  terracotta: "#D14949",
  terracottaBg: "#FEF2F2",
  sage: "#16A34A",
  sageBg: "#F0FDF4",
  amber: "#B45309",
  amberBg: "#FFFBEB",
  white: "#FFFFFF",
  black: "#000000",
  overlay: "rgba(26, 28, 30, 0.45)",
} as const;

export const fonts = {
  editorialRegular: "BodoniModa_400Regular",
  editorialMedium: "BodoniModa_500Medium",
  editorialSemiBold: "BodoniModa_600SemiBold",
  sansRegular: "Manrope_400Regular",
  sansMedium: "Manrope_500Medium",
  sansSemiBold: "Manrope_600SemiBold",
  sansBold: "Manrope_700Bold",
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 9999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const shadows = {
  card: Platform.select({
    ios: {
      shadowColor: "#1A1C1E",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
    },
    android: { elevation: 2 },
    default: {
      boxShadow: "0 2px 8px rgba(26, 28, 30, 0.05)",
    },
  }),
  floatingNav: Platform.select({
    ios: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.25,
      shadowRadius: 20,
    },
    android: { elevation: 12 },
    default: {
      boxShadow: "0 12px 28px rgba(0, 0, 0, 0.28)",
    },
  }),
} as const;

export const COLOR_PALETTE_PRESETS = [
  { name: "Obsidian", hex: "#1A1C1E" },
  { name: "Espresso", hex: "#3E352B" },
  { name: "Taupe", hex: "#B29F8B" },
  { name: "Stone", hex: "#D6CFC4" },
  { name: "Ivory", hex: "#FFFFFF" },
  { name: "Terracotta", hex: "#D14949" },
  { name: "Olive", hex: "#4D5D48" },
  { name: "Navy", hex: "#1E293B" },
] as const;

export const SIZE_PRESETS = ["XS", "S", "M", "L", "XL", "ONE SIZE"] as const;
