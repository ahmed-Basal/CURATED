import { apiFetch } from "@/shared/apiClient";

export interface CommentReply {
  id: number;
  content: string;
  userId: string;
  userDisplayName: string;
  createdAt: string;
}

export interface ProductComment {
  id: number;
  content: string;
  productId: number;
  userId: string;
  userDisplayName: string;
  createdAt: string;
  replies: CommentReply[];
}

export const commentsApi = {
  listByProduct: (productId: number) =>
    apiFetch<ProductComment[]>(`/api/v1/products/${productId}/comments`),
  add: (payload: { content: string; productId: number; parentCommentId?: number | null }) =>
    apiFetch("/api/v1/comments", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  edit: (commentId: number, content: string) =>
    apiFetch(`/api/v1/comments/${commentId}`, {
      method: "PUT",
      body: JSON.stringify({ content }),
    }),
  remove: (commentId: number) =>
    apiFetch(`/api/v1/comments/${commentId}`, {
      method: "DELETE",
    }),
};
