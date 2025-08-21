"use client";
import React, { useEffect, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import HTMLFlipBook from 'react-pageflip';
import type { PDFDocumentProxy } from "pdfjs-dist"

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

const PageComponent = React.forwardRef<HTMLDivElement, { pageNumber: number; pageWidth: number }>(
  ({ pageNumber, pageWidth }, ref) => {
    return (
      <div ref={ref} className="h-full w-full flex items-center justify-center bg-white">
        <Page
          pageNumber={pageNumber}
          renderTextLayer={false}
          renderAnnotationLayer={false}
          width={pageWidth}
        />
      </div>
    );
  }
);
PageComponent.displayName = 'PageComponent';

interface PdfFlipViewerProps {
  file: string | File;
  onLoadSuccess?: (pdf: PDFDocumentProxy) => void;
  flipBookRef?: React.Ref<any>;
  onPageChange?: (page: number) => void;
}

export const PdfFlipViewer = ({ file, onLoadSuccess, flipBookRef, onPageChange }: PdfFlipViewerProps) => {
  const [numPages, setNumPages] = useState<number | null>(null);
  const pdfRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [pageSize, setPageSize] = useState<{ width: number; height: number } | null>(null);

  function onDocumentLoadSuccess(pdf: any): void {
    setNumPages(pdf.numPages);
    pdfRef.current = pdf;
    onLoadSuccess?.(pdf);
  }

  useEffect(() => {
    const calcSize = () => {
      if (!containerRef.current) return;
      const padding = 0;
      const availW = containerRef.current.clientWidth - padding;
      const availH = containerRef.current.clientHeight - padding;
      const aspect = 1.4142; // A4 size
      let pageHeight = Math.min(availH, 1400);
      let pageWidth = pageHeight / aspect;
      if (pageWidth * 2 > availW) {
        pageWidth = availW / 2;
        pageHeight = pageWidth * aspect;
      }
      pageWidth = Math.max(360, Math.min(pageWidth, 1100));
      pageHeight = pageWidth * aspect;
      setPageSize({ width: Math.round(pageWidth), height: Math.round(pageHeight) });
    };

    calcSize();
    window.addEventListener('resize', calcSize);
    return () => window.removeEventListener('resize', calcSize);
  }, []);

  // Handle flip book events
  useEffect(() => {
    if (!flipBookRef || typeof flipBookRef === 'function') return;
    
    const timer = setTimeout(() => {
      const flipBook = (flipBookRef as React.RefObject<any>)?.current;
      if (!flipBook) return;
      
      const api = flipBook.pageFlip();
      if (!api) return;

      const onFlip = (e: any) => {
        const currentPageIndex = api.getCurrentPageIndex();
        const currentPage = currentPageIndex + 1;
        console.log(e, 'Flip event - Page changed to:', currentPage);
        onPageChange?.(currentPage);
      };

      const onChangeState = (e: any) => {
        if (e.data === 'read') {
          const currentPageIndex = api.getCurrentPageIndex();
          const currentPage = currentPageIndex + 1;
          console.log(e, 'State change event - Page changed to:', currentPage);
          onPageChange?.(currentPage);
        }
      };

      api.on('flip', onFlip);
      api.on('changeState', onChangeState);

      return () => {
        api.off('flip', onFlip);
        api.off('changeState', onChangeState);
      };
    }, 200);

    return () => clearTimeout(timer);
  }, [flipBookRef, onPageChange, numPages]);

  return (
    <div ref={containerRef} className="pdf-viewer-container w-full h-full flex justify-center items-center overflow-hidden bg-neutral-200">
      <Document file={file} onLoadSuccess={onDocumentLoadSuccess} loading={<div>Loading PDF...</div>}>
        {numPages && pageSize && (
          <HTMLFlipBook
            width={pageSize.width}
            height={pageSize.height}
            showCover={false}
            ref={flipBookRef}
            startPage={0}
            size="fixed"
            minWidth={pageSize.width}
            maxWidth={pageSize.width}
            minHeight={pageSize.height}
            maxHeight={pageSize.height}
            drawShadow={true}
            flippingTime={500}
            usePortrait={false}
            startZIndex={0}
            autoSize={false}
            maxShadowOpacity={0.5}
            mobileScrollSupport={false}
            clickEventForward={true}
            useMouseEvents={true}
            swipeDistance={20}
            showPageCorners={false}
            disableFlipByClick={false}
            className="flip-book shadow-2xl"
            style={{ touchAction: 'none' }}
          >
            {Array.from(new Array(numPages), (_el, index) => (
              <PageComponent key={`page_${index + 1}`} pageNumber={index + 1} pageWidth={pageSize.width} />
            ))}
            {numPages % 2 === 1 && <div className="bg-white" />}
          </HTMLFlipBook>
        )}
      </Document>
    </div>
  );
};