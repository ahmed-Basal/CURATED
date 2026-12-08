"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Edit2, MessageSquare, Reply, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { commentsApi } from "@/comments/api";
import { ApiError } from "@/shared/apiClient";

export function ProductComments({ productId }: { productId: number }) {
  const [content, setContent] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
    staleTime: 60_000,
  });

  const { data: comments = [], isLoading } = useQuery({
    queryKey: ["comments", productId],
    queryFn: () => commentsApi.listByProduct(productId),
  });

  const addMutation = useMutation({
    mutationFn: (payload: { content: string; parentCommentId?: number | null }) =>
      commentsApi.add({ ...payload, productId }),
    onSuccess: () => {
      setContent("");
      setReplyTo(null);
      setReplyContent("");
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ["comments", productId] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : "Could not post comment."),
  });

  const editMutation = useMutation({
    mutationFn: ({ id, text }: { id: number; text: string }) => commentsApi.edit(id, text),
    onSuccess: () => {
      setEditingId(null);
      setEditContent("");
      queryClient.invalidateQueries({ queryKey: ["comments", productId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => commentsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["comments", productId] });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent(pathname || "/")}`);
      return;
    }
    if (!content.trim()) return;
    addMutation.mutate({ content: content.trim(), parentCommentId: null });
  };

  return (
    <section className="mt-14 border-t border-[#EAEAE6] pt-10">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#1A1C1E]" />
          <h2 className="text-base font-semibold text-[#1A1C1E]">
            Customer Reviews ({comments.length})
          </h2>
        </div>
        {!user && (
          <Link
            href={`/auth/login?next=${encodeURIComponent(pathname || "/")}`}
            className="text-xs font-medium text-[#52525B] underline hover:text-[#1A1C1E]"
          >
            Sign in to write a review
          </Link>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Share your thoughts on fit, fabric, and craftsmanship..."
          className="h-11 flex-1 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-5 text-xs text-[#1A1C1E] placeholder:text-[#71717A] focus:border-[#1A1C1E] focus:outline-none"
        />
        <button
          type="submit"
          disabled={addMutation.isPending}
          className="h-11 rounded-full bg-[#1A1C1E] px-6 text-xs font-semibold text-white transition hover:bg-black disabled:opacity-50"
        >
          {addMutation.isPending ? "Posting..." : "Post Review"}
        </button>
      </form>
      {errorMsg && <p className="mt-2 text-xs text-[#D14949]">{errorMsg}</p>}

      {isLoading ? (
        <p className="py-8 text-xs text-[#71717A]">Loading reviews...</p>
      ) : comments.length === 0 ? (
        <p className="py-8 text-xs text-[#71717A]">No reviews yet. Be the first to review this piece.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-2xl border border-[#EAEAE6] bg-[#FAFAF8] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-[#1A1C1E]">
                    {comment.userDisplayName}
                  </span>
                  <span className="ml-2 text-[11px] text-[#71717A]">
                    {new Date(comment.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {user && (
                    <button
                      type="button"
                      onClick={() => setReplyTo(replyTo === comment.id ? null : comment.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52525B] hover:text-[#1A1C1E]"
                    >
                      <Reply className="h-3 w-3" /> Reply
                    </button>
                  )}
                  {user?.id === comment.userId && (
                    <>
                      <button
                        type="button"
                        aria-label="Edit review"
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditContent(comment.content);
                        }}
                        className="text-[#52525B] hover:text-[#1A1C1E]"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete review"
                        onClick={() => deleteMutation.mutate(comment.id)}
                        className="text-[#52525B] hover:text-[#D14949]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {editingId === comment.id ? (
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="h-9 flex-1 rounded-full border border-[#EAEAE6] bg-white px-4 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => editMutation.mutate({ id: comment.id, text: editContent })}
                    className="rounded-full bg-[#1A1C1E] px-4 text-xs font-semibold text-white"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-[#3F3F46]">{comment.content}</p>
              )}

              {replyTo === comment.id && (
                <div className="mt-3 flex gap-2 pl-4">
                  <input
                    type="text"
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    placeholder="Write a reply..."
                    className="h-9 flex-1 rounded-full border border-[#EAEAE6] bg-white px-4 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!replyContent.trim()) return;
                      addMutation.mutate({
                        content: replyContent.trim(),
                        parentCommentId: comment.id,
                      });
                    }}
                    className="rounded-full bg-[#1A1C1E] px-4 text-xs font-semibold text-white"
                  >
                    Send
                  </button>
                </div>
              )}

              {comment.replies.length > 0 && (
                <ul className="mt-3 space-y-2 border-l-2 border-[#EAEAE6] pl-4">
                  {comment.replies.map((reply) => (
                    <li key={reply.id} className="rounded-xl bg-white p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#1A1C1E]">{reply.userDisplayName}</span>
                        <span className="text-[10px] text-[#71717A]">
                          {new Date(reply.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-1 text-[#52525B]">{reply.content}</p>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
