import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RotateCcw } from "lucide-react-native";
import { formatErrorBoundaryState } from "@/services/errorFormatting";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: unknown;
}

export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    if (typeof console !== "undefined" && typeof console.error === "function") {
      console.error("[CURATED ErrorBoundary]", error, info.componentStack);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const formatted = formatErrorBoundaryState(this.state.error);

    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>CURATED RUNTIME GUARD</Text>
          <Text style={styles.title}>{formatted.title}</Text>
          <Text style={styles.detail}>{formatted.detail}</Text>
          <Pressable
            onPress={this.handleReset}
            style={styles.reloadBtn}
            accessibilityRole="button"
            accessibilityLabel="Reload Atelier"
          >
            <RotateCcw size={15} color={colors.white} />
            <Text style={styles.reloadText}>Reload Atelier</Text>
          </Pressable>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xxl,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: spacing.xxl,
    gap: 12,
    alignItems: "center",
  },
  eyebrow: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10.5,
    letterSpacing: 1.4,
    color: colors.inkMuted,
  },
  title: {
    fontFamily: fonts.editorialSemiBold,
    fontSize: 22,
    color: colors.inkPrimary,
    textAlign: "center",
  },
  detail: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    lineHeight: 20,
    color: colors.inkSecondary,
    textAlign: "center",
  },
  reloadBtn: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  reloadText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.white,
  },
});
