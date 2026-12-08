import { OrderDetailPage } from "@/orders/pages/OrderDetailPage";

export default async function OrderDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrderDetailPage orderId={Number(id)} />;
}
