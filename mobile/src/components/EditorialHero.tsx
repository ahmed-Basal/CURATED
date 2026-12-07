import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { resolveImageUrl } from "@/config/env";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

interface EditorialHeroProps {
  onExplore?: () => void;
}

export function EditorialHero({ onExplore }: EditorialHeroProps) {
  return (
    <View style={styles.hero}>
      <View style={styles.copyBlock}>
        <Text style={styles.eyebrow}>AUTUMN / WINTER COLLECTION</Text>
        <Text style={styles.title}>{"CURATED\nFASHION"}</Text>
        <Text style={styles.description}>
          Essential silhouettes &amp; studio craft. Tailored outerwear, Italian suede footwear, and
          architectural leather goods.
        </Text>
        <Pressable onPress={onExplore} style={styles.cta}>
          <Text style={styles.ctaText}>Explore Collection</Text>
        </Pressable>
      </View>

      <View style={styles.imageContainer}>
        <Image
          source={{ uri: resolveImageUrl("/images/products/hero-editorial.jpg") }}
          style={styles.heroImage}
          resizeMode="cover"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.hero,
    overflow: "hidden",
  },
  copyBlock: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
  },
  eyebrow: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10.5,
    letterSpacing: 2.4,
    color: colors.heroEyebrow,
  },
  title: {
    fontFamily: fonts.editorialRegular,
    fontSize: 40,
    lineHeight: 42,
    letterSpacing: 1.8,
    color: colors.white,
    marginTop: spacing.md,
  },
  description: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    lineHeight: 20,
    color: colors.heroCopy,
    marginTop: spacing.md,
  },
  cta: {
    alignSelf: "flex-start",
    marginTop: spacing.xl,
    backgroundColor: colors.white,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: radii.pill,
  },
  ctaText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12.5,
    color: colors.inkPrimary,
  },
  imageContainer: {
    width: "100%",
    height: 230,
    backgroundColor: "#2F2820",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
});
