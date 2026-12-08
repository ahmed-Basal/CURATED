import { apiFetch } from "@/shared/apiClient";

export interface CategoryDto {
  id: number;
  name: string;
  description: string;
}

export const categoriesApi = {
  list: () => apiFetch<CategoryDto[]>("/api/v1/categories"),
  getById: (id: number) => apiFetch<CategoryDto>(`/api/v1/categories/${id}`),
  create: (payload: { name: string; description: string }) =>
    apiFetch<CategoryDto>("/api/v1/categories", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: number, payload: { name: string; description: string }) =>
    apiFetch<{ statusCode: number; message: string }>(`/api/v1/categories/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (id: number) =>
    apiFetch<{ statusCode: number; message: string }>(`/api/v1/categories/${id}`, {
      method: "DELETE",
    }),
};
