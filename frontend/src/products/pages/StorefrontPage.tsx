"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { CategoryDto, categoriesApi } from "@/categories/api";
import { favoritesApi } from "@/favorites/api";
import { PagedProducts, productsApi } from "@/products/api";
import { EditorialHero } from "@/products/components/EditorialHero";
import { ProductCard } from "@/products/components/ProductCard";
import { AppFooter } from "@/shared/ui/AppFooter";
import { AppHeader } from "@/shared/ui/AppHeader";

interface StorefrontPageProps {
  initialCategories: CategoryDto[];
  initialProducts: PagedProducts;
}

export function StorefrontPage({ initialCategories, initialProducts }: StorefrontPageProps) {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [sort, setSort] = useState<string>("name");
  const [pageNumber, setPageNumber] = useState(1);
  const pageSize = 8;
  const catalogRef = useRef<HTMLDivElement>(null);

  const { data: user } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
    staleTime: 60_000,
  });

  const { data: categories = initialCategories } = useQuery({
    queryKey: ["categories"],
    queryFn: categoriesApi.list,
    initialData: initialCategories.length > 0 ? initialCategories : undefined,
    staleTime: 60_000,
  });

  const isDefaultQuery = !search && !categoryId && sort === "name" && pageNumber === 1;

  const { data: paged, isFetching } = useQuery({
    queryKey: ["products", { search, categoryId, sort, pageNumber, pageSize }],
    queryFn: () => productsApi.list({ search, categoryId, sort, pageNumber, pageSize }),
    initialData: isDefaultQuery && initialProducts.data.length > 0 ? initialProducts : undefined,
  });

  const { data: favorites = [] } = useQuery({
    queryKey: ["favorites"],
    queryFn: favoritesApi.list,
    enabled: Boolean(user),
    retry: false,
  });

  const favoriteIds = new Set(favorites.map((f) => f.productId));
  const items = paged?.data ?? [];
  const totalCount = paged?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const selectCategory = (id?: number) => {
    setCategoryId(id);
    setPageNumber(1);
  };

  const scrollToCatalog = () => {
    catalogRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-white pb-20 md:pb-0">
      <AppHeader
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPageNumber(1);
        }}
        activeCategoryId={categoryId}
        onSelectCategory={selectCategory}
      />

      <EditorialHero onExplore={scrollToCatalog} />

      <main ref={catalogRef} className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectCategory(undefined)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                categoryId === undefined
                  ? "bg-[#1A1C1E] text-white"
                  : "border border-[#EAEAE6] bg-[#FAFAF8] text-[#52525B] hover:text-[#1A1C1E]"
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectCategory(cat.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  categoryId === cat.id
                    ? "bg-[#1A1C1E] text-white"
                    : "border border-[#EAEAE6] bg-[#FAFAF8] text-[#52525B] hover:text-[#1A1C1E]"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 md:hidden">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPageNumber(1);
                }}
                placeholder="Search pieces..."
                className="h-9 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] pl-9 pr-4 text-xs text-[#1A1C1E]"
              />
            </div>

            <span className="text-xs text-[#71717A]">
              Showing {items.length} of {totalCount} pieces
            </span>

            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPageNumber(1);
              }}
              className="h-9 rounded-full border border-[#EAEAE6] bg-white px-4 text-xs font-medium text-[#1A1C1E] focus:border-[#1A1C1E] focus:outline-none"
            >
              <option value="name">Sort: Name</option>
              <option value="priceasc">Price: Low to High</option>
              <option value="pricedesc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {isFetching && items.length === 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-2xl border border-[#EAEAE6] bg-[#FAFAF8]"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#EAEAE6] bg-[#FAFAF8] px-6 py-16 text-center">
            <p className="text-sm font-medium text-[#1A1C1E]">No pieces match your selection.</p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategoryId(undefined);
                setSort("name");
                setPageNumber(1);
              }}
              className="mt-4 rounded-full bg-[#1A1C1E] px-5 py-2 text-xs font-semibold text-white"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isAuthenticated={Boolean(user)}
                isFavorited={favoriteIds.has(product.id)}
              />
            ))}
          </div>
        )}

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[#EAEAE6] pt-6 sm:flex-row">
          <p className="text-xs text-[#71717A]">
            Page {pageNumber} of {totalPages} · {totalCount} total items
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#EAEAE6] px-3.5 text-xs font-medium text-[#1A1C1E] transition hover:bg-[#F3F0EB] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            {Array.from({ length: totalPages }).map((_, idx) => {
              const page = idx + 1;
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => setPageNumber(page)}
                  className={`h-8 w-8 rounded-full text-xs font-semibold transition ${
                    page === pageNumber
                      ? "bg-[#1A1C1E] text-white"
                      : "border border-[#EAEAE6] text-[#52525B] hover:bg-[#F3F0EB]"
                  }`}
                >
                  {page}
                </button>
              );
            })}
            <button
              type="button"
              disabled={pageNumber >= totalPages}
              onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#EAEAE6] px-3.5 text-xs font-medium text-[#1A1C1E] transition hover:bg-[#F3F0EB] disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
