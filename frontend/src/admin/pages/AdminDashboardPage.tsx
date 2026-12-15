"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  Radio,
  Search,
  Send,
  Shield,
  Tag,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { accountApi, adminUsersApi } from "@/account/api";
import { categoriesApi } from "@/categories/api";
import { ChatMessageDto, chatApi } from "@/chat/api";
import { useChatHub } from "@/chat/useChatHub";
import { emailsApi } from "@/emails/api";
import { ProductItem, productsApi } from "@/products/api";
import {
  FASHION_COLORS,
  getCategorySizes,
  getColorName,
  normalizeHex,
} from "@/products/variants";
import { ApiError, formatUsd } from "@/shared/apiClient";
import { useUiStore } from "@/shared/store";
import { AppHeader } from "@/shared/ui/AppHeader";

type AdminTab = "products" | "categories" | "users" | "chat" | "emails";

export function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const { sseConnected, emailEvents } = useUiStore();
  const [tab, setTab] = useState<AdminTab>("products");

  // Product Form (Create & Edit)
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [pName, setPName] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [pBrand, setPBrand] = useState("Curated");
  const [pMaterial, setPMaterial] = useState("100% Cotton");
  const [pNewPrice, setPNewPrice] = useState("120");
  const [pOldPrice, setPOldPrice] = useState("0");
  const [pStock, setPStock] = useState("10");
  const [selectedColors, setSelectedColors] = useState<string[]>(["#1A1C1E", "#2B231E"]);
  const [customColorHex, setCustomColorHex] = useState("#8B6F4E");
  const [selectedSizes, setSelectedSizes] = useState<string[]>(["S", "M", "L", "XL"]);
  const [customSizeInput, setCustomSizeInput] = useState("");
  const [pCouponCode, setPCouponCode] = useState("");
  const [pCouponDiscount, setPCouponDiscount] = useState("0");
  const [pCategoryId, setPCategoryId] = useState("");
  const [pPhotos, setPPhotos] = useState<FileList | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Category Form
  const [cName, setCName] = useState("");
  const [cDesc, setCDesc] = useState("");

  // Users Search
  const [userSearch, setUserSearch] = useState("");

  // Email Form
  const [eTo, setETo] = useState("");
  const [eSubject, setESubject] = useState("Curated Atelier Update");
  const [eBody, setEBody] = useState("<p>New seasonal pieces are live.</p>");

  // Admin Live Chat
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessageDto[]>([]);
  const [chatInput, setChatInput] = useState("");
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const { data: user, isLoading: loadingUser } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
  });

  const isAdmin = user?.roles.includes("Admin") ?? false;

  const { data: productsData } = useQuery({
    queryKey: ["products", "admin"],
    queryFn: () => productsApi.list({ pageNumber: 1, pageSize: 50 }),
    enabled: isAdmin,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: categoriesApi.list,
    enabled: isAdmin,
  });

  const { data: adminUsersData } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: adminUsersApi.list,
    enabled: isAdmin && tab === "users",
  });
  const adminUsers = adminUsersData ?? [];

  const { data: conversations = [], refetch: refetchConversations } = useQuery({
    queryKey: ["chat", "conversations"],
    queryFn: chatApi.conversations,
    enabled: isAdmin && tab === "chat",
  });

  const selectedTargetChatId = activeConversationId ?? conversations[0]?.userId ?? null;

  const { data: activeChatHistory } = useQuery({
    queryKey: ["chat", "messages", "admin", selectedTargetChatId],
    queryFn: () => chatApi.messages(selectedTargetChatId!),
    enabled: Boolean(isAdmin && tab === "chat" && selectedTargetChatId),
  });

  useEffect(() => {
    if (activeChatHistory) {
      setChatMessages(activeChatHistory);
    }
  }, [activeChatHistory]);

  const handleIncomingChat = useCallback(
    (msg: ChatMessageDto) => {
      refetchConversations();
      if (msg.conversationUserId === selectedTargetChatId) {
        setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    },
    [refetchConversations, selectedTargetChatId]
  );

  const {
    connected: chatConnected,
    sendMessage: sendSignalRMessage,
    markAsRead,
  } = useChatHub({
    enabled: isAdmin && tab === "chat",
    onMessage: handleIncomingChat,
  });

  useEffect(() => {
    if (tab === "chat" && selectedTargetChatId && chatConnected) {
      markAsRead(selectedTargetChatId).catch(() => undefined);
    }
  }, [tab, selectedTargetChatId, chatConnected, markAsRead]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, tab]);

  const activeCategoryName = useMemo(() => {
    const id = Number(pCategoryId || categories[0]?.id || 0);
    return categories.find((c) => c.id === id)?.name;
  }, [pCategoryId, categories]);

  const sizePresets = useMemo(
    () => getCategorySizes(activeCategoryName),
    [activeCategoryName]
  );

  const toggleColor = (hex: string) => {
    const norm = normalizeHex(hex);
    setSelectedColors((prev) =>
      prev.some((c) => normalizeHex(c) === norm)
        ? prev.filter((c) => normalizeHex(c) !== norm)
        : [...prev, norm]
    );
  };

  const toggleSize = (size: string) => {
    const trimmed = size.trim();
    if (!trimmed) return;
    setSelectedSizes((prev) =>
      prev.some((s) => s.toUpperCase() === trimmed.toUpperCase())
        ? prev.filter((s) => s.toUpperCase() !== trimmed.toUpperCase())
        : [...prev, trimmed]
    );
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setPName("");
    setPDesc("");
    setPBrand("Curated");
    setPMaterial("100% Cotton");
    setPNewPrice("120");
    setPOldPrice("0");
    setPStock("10");
    setSelectedColors(["#1A1C1E", "#2B231E"]);
    setSelectedSizes(["S", "M", "L", "XL"]);
    setPCouponCode("");
    setPCouponDiscount("0");
    setPPhotos(null);
  };

  const startEditProduct = (p: ProductItem) => {
    setEditingProductId(p.id);
    setPName(p.name);
    setPDesc(p.description);
    setPBrand(p.brand);
    setPMaterial(p.material);
    setPNewPrice(String(p.newPrice));
    setPOldPrice(String(p.oldPrice));
    setPStock(String(p.stockQuantity));
    setPCategoryId(String(p.categoryId));
    setSelectedColors(p.colors);
    setSelectedSizes(p.sizes);
    setPCouponCode(p.couponCode ?? "");
    setPCouponDiscount(String(p.couponDiscountPercent ?? 0));
    setPPhotos(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveProductMutation = useMutation({
    mutationFn: async (): Promise<string> => {
      const fd = new FormData();
      fd.append("Name", pName);
      fd.append("Description", pDesc);
      fd.append("Brand", pBrand);
      fd.append("Material", pMaterial);
      fd.append("NewPrice", pNewPrice);
      fd.append("OldPrice", pOldPrice || "0");
      fd.append("StockQuantity", pStock || "0");
      fd.append("CategoryId", pCategoryId || String(categories[0]?.id ?? 1));
      fd.append("CouponCode", pCouponCode.trim().toUpperCase());
      fd.append("CouponDiscountPercent", pCouponCode.trim() ? pCouponDiscount || "0" : "0");

      selectedColors.forEach((c) => fd.append("Colors", c));
      selectedSizes.forEach((s) => fd.append("Sizes", s));

      if (editingProductId) {
        if (pPhotos && pPhotos[0]) {
          fd.append("Photo", pPhotos[0]);
        }
        const res = await productsApi.update(editingProductId, fd);
        return res.message;
      }

      if (pPhotos) {
        Array.from(pPhotos).forEach((f) => fd.append("Photos", f));
      }
      const created = await productsApi.create(fd);
      return `Created product "${created.name}" (#${created.id}).`;
    },
    onSuccess: (label) => {
      setFeedback(label);
      resetProductForm();
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err) =>
      setFeedback(err instanceof ApiError ? err.message : "Failed to save product."),
  });

  const deleteProductMutation = useMutation({
    mutationFn: productsApi.remove,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["products"] }),
  });

  const createCategoryMutation = useMutation({
    mutationFn: () => categoriesApi.create({ name: cName, description: cDesc }),
    onSuccess: () => {
      setCName("");
      setCDesc("");
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: categoriesApi.remove,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categories"] }),
  });

  const updateUserRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: "Admin" | "Customer" }) =>
      adminUsersApi.updateRole(userId, role),
    onSuccess: (res) => {
      setFeedback(res.message);
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (err) =>
      setFeedback(err instanceof ApiError ? err.message : "Failed to update user role."),
  });

  const sendEmailMutation = useMutation({
    mutationFn: () => emailsApi.send({ to: eTo, subject: eSubject, htmlBody: eBody }),
    onSuccess: (res) => {
      setFeedback(`Email queued in Hangfire (${res.trackingId.slice(0, 8)}). Watch SSE feed!`);
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : "Failed to queue email."),
  });

  const handleAdminChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTargetChatId || !chatInput.trim()) return;
    try {
      await sendSignalRMessage(chatInput.trim(), selectedTargetChatId);
      setChatInput("");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to send SignalR message.");
    }
  };

  const products = productsData?.data ?? [];
  const liveEmailLogs = emailEvents.filter((e) => e.status !== "connected");
  const filteredUsers = adminUsers.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.userName.toLowerCase().includes(q)
    );
  });

  const totalUnreadChat = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

  return (
    <div className="min-h-screen bg-[#FAFAF8] pb-20 md:pb-0">
      <AppHeader />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {loadingUser ? (
          <p className="text-xs text-[#71717A]">Checking admin access...</p>
        ) : !isAdmin ? (
          <div className="rounded-3xl border border-[#EAEAE6] bg-white p-10 text-center">
            <h1 className="font-editorial text-3xl text-[#1A1C1E]">Admin Access Required</h1>
            <p className="mt-2 text-xs text-[#71717A]">
              Sign in with an Admin account to manage catalog pieces, users, and live client chat.
            </p>
            <Link
              href="/auth/login?next=/admin"
              className="mt-4 inline-block rounded-full bg-[#1A1C1E] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Sign in as Admin
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            <aside className="h-fit rounded-3xl border border-[#EAEAE6] bg-white p-5 lg:col-span-3">
              <p className="font-editorial text-xl tracking-[0.14em] text-[#1A1C1E]">
                CURATED ADMIN
              </p>
              <nav className="mt-5 space-y-1.5">
                {(
                  [
                    { key: "products", label: "Products" },
                    { key: "categories", label: "Categories" },
                    { key: "users", label: adminUsersData ? `Users (${adminUsers.length})` : "Users" },
                    {
                      key: "chat",
                      label: totalUnreadChat > 0 ? `Live Chat (${totalUnreadChat})` : "Live Chat",
                    },
                    { key: "emails", label: "Email SSE Stream" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    className={`flex w-full items-center justify-between rounded-full px-4 py-2.5 text-xs font-semibold transition ${
                      tab === item.key
                        ? "bg-[#1A1C1E] text-white"
                        : "text-[#52525B] hover:bg-[#F3F0EB] hover:text-[#1A1C1E]"
                    }`}
                  >
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>
              <Link
                href="/"
                className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A] hover:text-[#1A1C1E]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Store
              </Link>
            </aside>

            <section className="space-y-6 lg:col-span-9">
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-2xl border border-[#EAEAE6] bg-white p-4">
                  <p className="text-[11px] font-medium text-[#71717A]">Total Products</p>
                  <p className="tabular-price mt-1 text-2xl font-semibold text-[#1A1C1E]">
                    {productsData?.totalCount ?? products.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#EAEAE6] bg-white p-4">
                  <p className="text-[11px] font-medium text-[#71717A]">Registered Users</p>
                  <p className="tabular-price mt-1 text-2xl font-semibold text-[#1A1C1E]">
                    {adminUsersData ? adminUsers.length : "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#EAEAE6] bg-white p-4">
                  <p className="text-[11px] font-medium text-[#71717A]">SignalR Chat</p>
                  <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-[#1A1C1E]">
                    <MessageCircle
                      className={`h-4 w-4 ${chatConnected ? "text-[#16A34A]" : "text-amber-500"}`}
                    />
                    {chatConnected ? "Hub Connected" : tab === "chat" ? "Connecting" : "Standby"}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#EAEAE6] bg-white p-4">
                  <p className="text-[11px] font-medium text-[#71717A]">Email SSE Stream</p>
                  <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-[#1A1C1E]">
                    <Radio
                      className={`h-4 w-4 ${sseConnected ? "text-[#16A34A]" : "text-amber-500"}`}
                    />
                    {sseConnected ? "Live" : "Reconnecting"}
                  </p>
                </div>
              </div>

              {feedback && (
                <div className="flex items-center justify-between rounded-2xl border border-[#EAEAE6] bg-white px-4 py-3 text-xs text-[#1A1C1E]">
                  <span>{feedback}</span>
                  <button
                    type="button"
                    onClick={() => setFeedback(null)}
                    className="text-[#71717A] hover:text-[#1A1C1E]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {tab === "products" && (
                <div className="space-y-6">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveProductMutation.mutate();
                    }}
                    className="rounded-3xl border border-[#EAEAE6] bg-white p-6"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-[#1A1C1E]">
                        {editingProductId ? `Edit Product #${editingProductId}` : "Add New Product"}
                      </h2>
                      {editingProductId && (
                        <button
                          type="button"
                          onClick={resetProductForm}
                          className="rounded-full border border-[#EAEAE6] px-3 py-1 text-[11px] font-medium text-[#52525B] hover:bg-[#F3F0EB]"
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      <input
                        required
                        value={pName}
                        onChange={(e) => setPName(e.target.value)}
                        placeholder="Product Name"
                        className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                      />
                      <input
                        value={pBrand}
                        onChange={(e) => setPBrand(e.target.value)}
                        placeholder="Brand"
                        className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                      />
                      <select
                        value={pCategoryId || categories[0]?.id || ""}
                        onChange={(e) => setPCategoryId(e.target.value)}
                        className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={pNewPrice}
                        onChange={(e) => setPNewPrice(e.target.value)}
                        placeholder="New Price"
                        className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={pOldPrice}
                        onChange={(e) => setPOldPrice(e.target.value)}
                        placeholder="Old Price"
                        className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                      />
                      <input
                        type="number"
                        required
                        value={pStock}
                        onChange={(e) => setPStock(e.target.value)}
                        placeholder="Stock Qty"
                        className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                      />
                      <input
                        value={pMaterial}
                        onChange={(e) => setPMaterial(e.target.value)}
                        placeholder="Material"
                        className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                      />
                      <input
                        value={pCouponCode}
                        onChange={(e) => setPCouponCode(e.target.value)}
                        placeholder="Coupon Code (e.g. WINTER15)"
                        className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs uppercase"
                      />
                      <input
                        type="number"
                        min="0"
                        max="90"
                        step="1"
                        value={pCouponDiscount}
                        onChange={(e) => setPCouponDiscount(e.target.value)}
                        placeholder="Coupon Discount %"
                        className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                      />
                      <input
                        required
                        value={pDesc}
                        onChange={(e) => setPDesc(e.target.value)}
                        placeholder="Description"
                        className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs sm:col-span-2"
                      />
                      <input
                        type="file"
                        multiple={!editingProductId}
                        accept="image/*"
                        onChange={(e) => setPPhotos(e.target.files)}
                        className="text-xs text-[#52525B] file:mr-3 file:rounded-full file:border-0 file:bg-[#F3F0EB] file:px-4 file:py-2 file:text-xs file:font-semibold"
                      />
                    </div>

                    {/* Interactive Full Color Palette Picker */}
                    <div className="mt-5 rounded-2xl border border-[#EAEAE6] bg-[#FAFAF8] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1A1C1E]">
                          Available Colors ({selectedColors.length} selected)
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={customColorHex}
                            onChange={(e) => setCustomColorHex(e.target.value)}
                            className="h-7 w-7 cursor-pointer rounded-full border border-[#EAEAE6] bg-white p-0.5"
                          />
                          <button
                            type="button"
                            onClick={() => toggleColor(customColorHex)}
                            className="rounded-full border border-[#EAEAE6] bg-white px-3 py-1 text-[11px] font-medium text-[#1A1C1E] hover:bg-[#F3F0EB]"
                          >
                            + Add Custom Color
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedColors(FASHION_COLORS.map((c) => c.hex))}
                            className="text-[11px] font-medium text-[#52525B] underline"
                          >
                            Select All
                          </button>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {FASHION_COLORS.map((c) => {
                          const active = selectedColors.some(
                            (x) => normalizeHex(x) === normalizeHex(c.hex)
                          );
                          return (
                            <button
                              key={c.hex}
                              type="button"
                              onClick={() => toggleColor(c.hex)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                                active
                                  ? "border-[#1A1C1E] bg-[#1A1C1E] text-white"
                                  : "border-[#EAEAE6] bg-white text-[#52525B] hover:border-[#1A1C1E]"
                              }`}
                            >
                              <span
                                className="h-3 w-3 rounded-full border border-black/20"
                                style={{ backgroundColor: c.hex }}
                              />
                              <span>{c.name}</span>
                              {active && <Check className="h-3 w-3" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Interactive Category-Aware Size Picker */}
                    <div className="mt-4 rounded-2xl border border-[#EAEAE6] bg-[#FAFAF8] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1A1C1E]">
                          Available Sizes ({selectedSizes.length} selected)
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            value={customSizeInput}
                            onChange={(e) => setCustomSizeInput(e.target.value)}
                            placeholder="Custom size"
                            className="h-7 w-24 rounded-full border border-[#EAEAE6] bg-white px-3 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              toggleSize(customSizeInput);
                              setCustomSizeInput("");
                            }}
                            className="rounded-full border border-[#EAEAE6] bg-white px-3 py-1 text-[11px] font-medium text-[#1A1C1E] hover:bg-[#F3F0EB]"
                          >
                            + Add
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedSizes(sizePresets)}
                            className="text-[11px] font-medium text-[#52525B] underline"
                          >
                            Select All ({activeCategoryName ?? "Category"})
                          </button>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {Array.from(new Set([...sizePresets, ...selectedSizes])).map((sz) => {
                          const active = selectedSizes.some(
                            (s) => s.toUpperCase() === sz.toUpperCase()
                          );
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => toggleSize(sz)}
                              className={`h-8 min-w-11 rounded-full px-3 text-xs font-semibold transition ${
                                active
                                  ? "bg-[#1A1C1E] text-white"
                                  : "border border-[#EAEAE6] bg-white text-[#52525B] hover:border-[#1A1C1E]"
                              }`}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={saveProductMutation.isPending}
                      className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1A1C1E] px-6 text-xs font-semibold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {editingProductId ? "Save Changes" : "Create Product"}
                    </button>
                  </form>

                  <div className="overflow-x-auto rounded-3xl border border-[#EAEAE6] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#EAEAE6] bg-[#FAFAF8] text-[11px] uppercase tracking-wider text-[#71717A]">
                        <tr>
                          <th className="px-4 py-3">Piece</th>
                          <th className="px-4 py-3">Category</th>
                          <th className="px-4 py-3">Price</th>
                          <th className="px-4 py-3">Variants</th>
                          <th className="px-4 py-3">Coupon</th>
                          <th className="px-4 py-3">Stock</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAEAE6]">
                        {products.map((p) => (
                          <tr key={p.id}>
                            <td className="flex items-center gap-3 px-4 py-3 font-medium text-[#1A1C1E]">
                              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[#F3F0EB]">
                                {p.photos[0] && (
                                  <img
                                    src={p.photos[0]}
                                    alt={p.name}
                                    className="h-full w-full object-cover"
                                  />
                                )}
                              </div>
                              <span>{p.name}</span>
                            </td>
                            <td className="px-4 py-3 text-[#52525B]">{p.categoryName}</td>
                            <td className="tabular-price px-4 py-3 font-semibold">
                              {formatUsd(p.newPrice)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1">
                                {p.colors.slice(0, 4).map((hex) => (
                                  <span
                                    key={hex}
                                    title={getColorName(hex)}
                                    className="h-3 w-3 rounded-full border border-black/15"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                                <span className="ml-1 text-[11px] text-[#71717A]">
                                  · {p.sizes.length} sizes
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {p.couponCode && p.couponDiscountPercent > 0 ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F0EB] px-2.5 py-0.5 text-[10px] font-semibold text-[#1A1C1E]">
                                  <Tag className="h-2.5 w-2.5" />
                                  {p.couponCode} ({p.couponDiscountPercent}%)
                                </span>
                              ) : (
                                <span className="text-[#71717A]">—</span>
                              )}
                            </td>
                            <td className="tabular-price px-4 py-3">{p.stockQuantity}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  aria-label={`Edit ${p.name}`}
                                  onClick={() => startEditProduct(p)}
                                  className="rounded-full p-1.5 text-[#52525B] hover:bg-[#F3F0EB] hover:text-[#1A1C1E]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${p.name}`}
                                  onClick={() => deleteProductMutation.mutate(p.id)}
                                  className="rounded-full p-1.5 text-[#71717A] hover:bg-red-50 hover:text-[#D14949]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === "categories" && (
                <div className="space-y-6">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      createCategoryMutation.mutate();
                    }}
                    className="flex flex-wrap gap-3 rounded-3xl border border-[#EAEAE6] bg-white p-6"
                  >
                    <input
                      required
                      value={cName}
                      onChange={(e) => setCName(e.target.value)}
                      placeholder="Category Name"
                      className="h-10 flex-1 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                    />
                    <input
                      required
                      value={cDesc}
                      onChange={(e) => setCDesc(e.target.value)}
                      placeholder="Description"
                      className="h-10 flex-[2] rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                    />
                    <button
                      type="submit"
                      className="h-10 rounded-full bg-[#1A1C1E] px-6 text-xs font-semibold text-white"
                    >
                      Add Category
                    </button>
                  </form>

                  <ul className="space-y-2">
                    {categories.map((cat) => (
                      <li
                        key={cat.id}
                        className="flex items-center justify-between rounded-2xl border border-[#EAEAE6] bg-white px-5 py-3.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#1A1C1E]">{cat.name}</p>
                          <p className="text-[#71717A]">{cat.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteCategoryMutation.mutate(cat.id)}
                          className="text-[#71717A] hover:text-[#D14949]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tab === "users" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#EAEAE6] bg-white p-5">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-[#1A1C1E]" />
                      <h2 className="text-sm font-semibold text-[#1A1C1E]">
                        All Registered Users ({filteredUsers.length})
                      </h2>
                    </div>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
                      <input
                        type="search"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search by name or email..."
                        className="h-9 w-64 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] pl-9 pr-4 text-xs"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-3xl border border-[#EAEAE6] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#EAEAE6] bg-[#FAFAF8] text-[11px] uppercase tracking-wider text-[#71717A]">
                        <tr>
                          <th className="px-4 py-3">User</th>
                          <th className="px-4 py-3">Email Status</th>
                          <th className="px-4 py-3">Orders</th>
                          <th className="px-4 py-3">Favorites</th>
                          <th className="px-4 py-3">Role</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAEAE6]">
                        {filteredUsers.map((u) => {
                          const userIsAdmin = u.roles.includes("Admin");
                          const nextRole = userIsAdmin ? "Customer" : "Admin";
                          const isSelf = u.id === user?.id;
                          return (
                            <tr key={u.id}>
                              <td className="px-4 py-3">
                                <p className="font-semibold text-[#1A1C1E]">{u.displayName}</p>
                                <p className="text-[11px] text-[#71717A]">
                                  {u.email} · @{u.userName}
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                    u.emailConfirmed
                                      ? "bg-emerald-50 text-[#16A34A]"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {u.emailConfirmed ? "Verified" : "Pending"}
                                </span>
                              </td>
                              <td className="tabular-price px-4 py-3">{u.ordersCount}</td>
                              <td className="tabular-price px-4 py-3">{u.favoritesCount}</td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                    userIsAdmin
                                      ? "bg-[#1A1C1E] text-white"
                                      : "border border-[#EAEAE6] bg-[#FAFAF8] text-[#52525B]"
                                  }`}
                                >
                                  {userIsAdmin && <Shield className="h-2.5 w-2.5" />}
                                  {u.roles.join(", ") || "Customer"}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  disabled={isSelf || updateUserRoleMutation.isPending}
                                  onClick={() =>
                                    updateUserRoleMutation.mutate({
                                      userId: u.id,
                                      role: nextRole,
                                    })
                                  }
                                  className="rounded-full border border-[#EAEAE6] px-3 py-1 text-[11px] font-semibold text-[#1A1C1E] transition hover:bg-[#1A1C1E] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  {isSelf ? "Current Admin" : `Make ${nextRole}`}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === "chat" && (
                <div className="grid min-h-[500px] gap-4 rounded-3xl border border-[#EAEAE6] bg-white p-5 md:grid-cols-12">
                  <div className="border-b border-[#EAEAE6] pb-4 md:col-span-4 md:border-r md:border-b-0 md:pr-4 md:pb-0">
                    <h2 className="text-sm font-semibold text-[#1A1C1E]">Client Conversations</h2>
                    {conversations.length === 0 ? (
                      <p className="mt-8 text-center text-xs text-[#71717A]">
                        No client messages yet.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {conversations.map((conv) => {
                          const active = conv.userId === selectedTargetChatId;
                          return (
                            <li key={conv.userId}>
                              <button
                                type="button"
                                onClick={() => setActiveConversationId(conv.userId)}
                                className={`w-full rounded-2xl border p-3 text-left transition ${
                                  active
                                    ? "border-[#1A1C1E] bg-[#1A1C1E] text-white"
                                    : "border-[#EAEAE6] bg-[#FAFAF8] text-[#1A1C1E] hover:bg-[#F3F0EB]"
                                }`}
                              >
                                <div className="flex items-center justify-between text-xs font-semibold">
                                  <span className="truncate">{conv.displayName}</span>
                                  {conv.unreadCount > 0 && (
                                    <span className="rounded-full bg-[#D14949] px-2 py-0.5 text-[10px] text-white">
                                      {conv.unreadCount}
                                    </span>
                                  )}
                                </div>
                                <p
                                  className={`mt-0.5 truncate text-[11px] ${
                                    active ? "text-zinc-300" : "text-[#71717A]"
                                  }`}
                                >
                                  {conv.lastMessage}
                                </p>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div className="flex flex-col md:col-span-8">
                    {!selectedTargetChatId ? (
                      <div className="flex flex-1 items-center justify-center text-xs text-[#71717A]">
                        Select a conversation to reply via SignalR.
                      </div>
                    ) : (
                      <>
                        <div className="flex-1 space-y-2.5 overflow-y-auto rounded-2xl bg-[#FAFAF8] p-4 max-h-[380px]">
                          {chatMessages.map((m) => {
                            const isAdminSender = m.senderRole === "Admin";
                            return (
                              <div
                                key={m.id}
                                className={`flex flex-col ${
                                  isAdminSender ? "items-end" : "items-start"
                                }`}
                              >
                                <div
                                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs ${
                                    isAdminSender
                                      ? "bg-[#1A1C1E] text-white"
                                      : "border border-[#EAEAE6] bg-white text-[#1A1C1E]"
                                  }`}
                                >
                                  <p>{m.content}</p>
                                </div>
                                <span className="mt-0.5 text-[10px] text-[#71717A]">
                                  {m.senderName} ·{" "}
                                  {new Date(m.sentAt).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                            );
                          })}
                          <div ref={chatBottomRef} />
                        </div>

                        <form onSubmit={handleAdminChatSubmit} className="mt-3 flex gap-2">
                          <input
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            placeholder="Reply to client..."
                            className="h-10 flex-1 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs focus:border-[#1A1C1E] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={!chatConnected || !chatInput.trim()}
                            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1A1C1E] px-5 text-xs font-semibold text-white disabled:opacity-40"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Send
                          </button>
                        </form>
                      </>
                    )}
                  </div>
                </div>
              )}

              {tab === "emails" && (
                <div className="grid gap-6 md:grid-cols-2">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendEmailMutation.mutate();
                    }}
                    className="rounded-3xl border border-[#EAEAE6] bg-white p-6"
                  >
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-[#1A1C1E]" />
                      <h2 className="text-sm font-semibold text-[#1A1C1E]">
                        Dispatch Hangfire Email
                      </h2>
                    </div>
                    <div className="mt-4 space-y-3">
                      <input
                        type="email"
                        required
                        value={eTo}
                        onChange={(e) => setETo(e.target.value)}
                        placeholder="recipient@example.com"
                        className="h-10 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                      />
                      <input
                        required
                        value={eSubject}
                        onChange={(e) => setESubject(e.target.value)}
                        placeholder="Subject"
                        className="h-10 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                      />
                      <textarea
                        required
                        rows={4}
                        value={eBody}
                        onChange={(e) => setEBody(e.target.value)}
                        className="w-full rounded-2xl border border-[#EAEAE6] bg-[#FAFAF8] p-4 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={sendEmailMutation.isPending}
                      className="mt-4 h-10 rounded-full bg-[#1A1C1E] px-6 text-xs font-semibold text-white"
                    >
                      Queue Email Job
                    </button>
                  </form>

                  <div className="rounded-3xl border border-[#EAEAE6] bg-white p-6">
                    <h2 className="text-sm font-semibold text-[#1A1C1E]">Live Email SSE Feed</h2>
                    {liveEmailLogs.length === 0 ? (
                      <p className="py-10 text-center text-xs text-[#71717A]">
                        Waiting for Hangfire email events...
                      </p>
                    ) : (
                      <ul className="mt-4 max-h-80 space-y-2 overflow-y-auto">
                        {liveEmailLogs.map((evt, idx) => (
                          <li
                            key={`${evt.jobId}-${evt.status}-${idx}`}
                            className="rounded-2xl border border-[#EAEAE6] bg-[#FAFAF8] p-3 text-xs"
                          >
                            <div className="flex items-center justify-between font-semibold">
                              <span>{evt.subject}</span>
                              <span className="uppercase text-[#16A34A]">{evt.status}</span>
                            </div>
                            <p className="mt-0.5 text-[#52525B]">{evt.to}</p>
                            {evt.message && (
                              <p className="mt-1 text-[11px] text-[#71717A]">{evt.message}</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
