import { CatalogueWorkbookActions } from "../CatalogueWorkbookActions";

/** POS and Business Pro share the same catalogue workbook endpoints and wizard. */
export function MenuItemImportExport({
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
