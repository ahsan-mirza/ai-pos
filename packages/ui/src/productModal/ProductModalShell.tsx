import { useEffect, useId, useState, type ReactNode } from "react";
import { ProductLiveSummary } from "./ProductLiveSummary";
import { ProductModalFooter } from "./ProductModalFooter";
import { ProductModalHeader } from "./ProductModalHeader";
import { ProductSectionNavigation } from "./ProductSectionNavigation";
import type { ProductLiveSummaryModel, ProductSectionNavItem } from "./types";

/** Structured product create/edit chrome: header, section rail, scroll body, live summary, footer. */
export function ProductModalShell({
  title,
  subtitle,
  stateLabel,
  stateTone,
  onClose,
  sections,
  activeSectionId,
  onSectionSelect,
  summary,
  formId = "product-form",
  children,
  footerLeading,
  cancelLabel,
  submitLabel,
  onCancel,
  onSubmit,
  busy,
  submitDisabled,
  bodyTop,
}: {
  title: string;
  subtitle?: string;
  stateLabel?: string;
  stateTone?: "neutral" | "success" | "warning";
  onClose: () => void;
  sections: readonly ProductSectionNavItem[];
  activeSectionId: string;
  onSectionSelect: (id: string) => void;
  summary: ProductLiveSummaryModel;
  formId?: string;
  children: ReactNode;
  footerLeading?: ReactNode;
  cancelLabel?: string;
  submitLabel: string;
  onCancel: () => void;
  onSubmit?: () => void;
  busy?: boolean;
  submitDisabled?: boolean;
  bodyTop?: ReactNode;
}) {
  const titleId = useId();
  const [summaryOpen, setSummaryOpen] = useState(false);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A191D]/60 p-2 sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      data-product-modal="shell"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex h-[min(96dvh,56rem)] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-zinc-950"
      >
        <div id={titleId} className="sr-only">
          {title}
        </div>
        <ProductModalHeader
          title={title}
          subtitle={subtitle}
          stateLabel={stateLabel}
          stateTone={stateTone}
          onClose={onClose}
        />
        <ProductSectionNavigation
          sections={sections}
          activeId={activeSectionId}
          onSelect={onSectionSelect}
          orientation="horizontal"
        />
        <ProductLiveSummary
          model={summary}
          collapsible
          open={summaryOpen}
          onToggle={() => setSummaryOpen((value) => !value)}
        />
        <div className="flex min-h-0 min-w-0 flex-1">
          <ProductSectionNavigation
            sections={sections}
            activeId={activeSectionId}
            onSelect={onSectionSelect}
            orientation="vertical"
          />
          <div className="custom-scrollbar min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5">
            {bodyTop}
            {children}
          </div>
          <ProductLiveSummary model={summary} />
        </div>
        <ProductModalFooter
          leading={footerLeading}
          onCancel={onCancel}
          cancelLabel={cancelLabel}
          submitLabel={submitLabel}
          submitFormId={onSubmit ? undefined : formId}
          onSubmit={onSubmit}
          busy={busy}
          submitDisabled={submitDisabled}
        />
      </div>
    </div>
  );
}
