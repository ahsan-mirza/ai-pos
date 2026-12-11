import { CatalogueWorkbookActions } from "../CatalogueWorkbookActions";

/** Catalogue workbook is the supported Excel path for product and portion prices. */
export function PricingImportExport({
  online,
  query = "",
  onNotice,
  onChanged,
}: {
  online: boolean;
  query?: string;
  onNotice: (text: string) => void;
  onChanged: () => void;
}) {
  return <CatalogueWorkbookActions online={online} query={query} onNotice={onNotice} onChanged={onChanged} />;
}
