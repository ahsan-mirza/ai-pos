import { Banner } from "../../ui";

export function StockValidationMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return <Banner tone="error">{message}</Banner>;
}
