import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Send } from "lucide-react-native";
import { AppHeader } from "@/components/AppHeader";
import { formatTime } from "@/config/env";
import { chatHubService } from "@/services/signalRClient";
import { useGetChatMessagesQuery } from "@/store/api/curatedApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { store } from "@/store/index";
import { selectCurrentUser, selectIsAuthenticated } from "@/store/slices/authSlice";
import {
  hydrateConversation,
  selectHubConnectionState,
  selectMessagesForConversation,
} from "@/store/slices/chatSlice";
import { showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export default function ConciergeChatScreen() {
  const params = useLocalSearchParams<{ userId?: string; name?: string }>();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const listRef = useRef<FlatList>(null);

  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);
  const connectionState = useAppSelector(selectHubConnectionState);

  const targetConversationId = params.userId ?? currentUser?.id ?? null;
  const messages = useAppSelector(selectMessagesForConversation(targetConversationId));

  const { data: history } = useGetChatMessagesQuery(params.userId, {
    skip: !isAuthenticated,
  });

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      void chatHubService.connect(store);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (history && targetConversationId) {
      dispatch(
        hydrateConversation({
          conversationUserId: targetConversationId,
          messages: history,
        })
      );
    }
  }, [history, targetConversationId, dispatch]);

  useEffect(() => {
    if (targetConversationId && connectionState === "connected") {
      void chatHubService.markAsRead(targetConversationId);
    }
  }, [targetConversationId, connectionState, messages.length]);

  const handleSend = async () => {
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      await chatHubService.sendMessage(content, params.userId ?? null);
      setDraft("");
    } catch (err) {
      dispatch(
        showToast({
          message: err instanceof Error ? err.message : "Failed to send message.",
          tone: "error",
        })
      );
    } finally {
      setSending(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <AppHeader showBack title="Concierge" />
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Sign in to chat with our concierge</Text>
          <Pressable
            onPress={() => router.push("/auth/login")}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Sign In</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const statusColor =
    connectionState === "connected"
      ? colors.sage
      : connectionState === "connecting" || connectionState === "reconnecting"
        ? colors.amber
        : colors.terracotta;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <AppHeader showBack title={params.name ? `Chat · ${params.name}` : "Atelier Concierge"} />

      <View style={styles.statusBar}>
        <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
        <Text style={styles.statusText}>
          SignalR Live Hub · {connectionState.toUpperCase()}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={10}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Text style={styles.emptyTitle}>Private Concierge</Text>
              <Text style={styles.emptyCopy}>
                Ask about sizing, Italian fabric care, order delivery, or private styling.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const mine = item.senderId === currentUser?.id;
            return (
              <View style={[styles.bubbleWrap, mine ? styles.bubbleMine : styles.bubbleOther]}>
                <View style={[styles.bubble, mine ? styles.bubbleBgMine : styles.bubbleBgOther]}>
                  <Text
                    style={[
                      styles.sender,
                      mine ? { color: colors.heroEyebrow } : { color: colors.inkMuted },
                    ]}
                  >
                    {item.senderName} · {item.senderRole}
                  </Text>
                  <Text style={[styles.msgText, mine && { color: colors.white }]}>
                    {item.content}
                  </Text>
                  <Text
                    style={[
                      styles.time,
                      mine ? { color: colors.heroCopy } : { color: colors.inkMuted },
                    ]}
                  >
                    {formatTime(item.sentAt)}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Message our atelier concierge..."
            placeholderTextColor={colors.inkMuted}
            style={styles.input}
            multiline
            textAlignVertical="top"
          />
          <Pressable
            onPress={handleSend}
            disabled={!draft.trim() || sending}
            style={[styles.sendBtn, (!draft.trim() || sending) && { opacity: 0.45 }]}
          >
            <Send size={16} color={colors.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  statusBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  statusDot: { width: 8, height: 8, borderRadius: radii.pill },
  statusText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10.5,
    letterSpacing: 1.1,
    color: colors.inkSecondary,
  },
  messagesList: { padding: spacing.lg, gap: 10, flexGrow: 1 },
  emptyChat: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 64,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: { fontFamily: fonts.editorialMedium, fontSize: 20, color: colors.inkPrimary },
  emptyCopy: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.inkSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  primaryBtn: {
    backgroundColor: colors.inkPrimary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: radii.pill,
  },
  primaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.white },
  bubbleWrap: { flexDirection: "row" },
  bubbleMine: { justifyContent: "flex-end" },
  bubbleOther: { justifyContent: "flex-start" },
  bubble: { maxWidth: "82%", borderRadius: radii.lg, padding: 12, gap: 4 },
  bubbleBgMine: { backgroundColor: colors.hero, borderBottomRightRadius: 4 },
  bubbleBgOther: {
    backgroundColor: colors.stone,
    borderBottomLeftRadius: 4,
  },
  sender: { fontFamily: fonts.sansSemiBold, fontSize: 10.5 },
  msgText: { fontFamily: fonts.sansRegular, fontSize: 13.5, lineHeight: 19, color: colors.inkPrimary },
  time: { fontFamily: fonts.sansRegular, fontSize: 10, alignSelf: "flex-end" },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderHairline,
    backgroundColor: colors.canvas,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: fonts.sansRegular,
    fontSize: 13.5,
    color: colors.inkPrimary,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: colors.inkPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
});
