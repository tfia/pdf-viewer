"use client";
import React, { useRef, useState, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { PdfFlipViewer } from './pdf-flip-viewer';
import { Button } from './ui/button';
import { Input } from './ui/input';
import type { PDFDocumentProxy } from 'pdfjs-dist';

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

type ViewMode = 'scroll' | 'flip';

export const Viewer = () => {
    const [file] = useState('/V2.pdf');
    const [viewMode, setViewMode] = useState<ViewMode>('flip');
    const [numPages, setNumPages] = useState<number | null>(null);
    const [outline, setOutline] = useState<any[]>([]);
    const [pageInput, setPageInput] = useState<string>('');
    const [currentPage, setCurrentPage] = useState<number>(1);
    const flipBookRef = useRef<any>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const pdfRef = useRef<any>(null);

    function onDocumentLoadSuccess(pdf: PDFDocumentProxy): void {
        pdfRef.current = pdf;
        setNumPages(pdf.numPages);
        pdf.getOutline().then((outline: any[]) => {
            setOutline(outline);
        });
        setCurrentPage(1);
    }

    const handleTocClick = async (item: any) => {
        if (!pdfRef.current) return;

        const pdf = pdfRef.current;
        let pageNumber: number;
        if (typeof item.dest === 'string') {
            const dest = await pdf.getDestination(item.dest);
            const pageIndex = await pdf.getPageIndex(dest[0]);
            pageNumber = pageIndex + 1;
        } else if (Array.isArray(item.dest)) {
            const pageRef = item.dest[0];
            const pageIndex = await pdf.getPageIndex(pageRef);
            pageNumber = pageIndex + 1;
        }
        else {
            console.log('dest type not supported', item.dest);
            return;
        }


        if (viewMode === 'flip' && flipBookRef.current) {
            flipBookRef.current.pageFlip().turnToPage(pageNumber - 1);
        } else if (viewMode === 'scroll' && scrollContainerRef.current) {
            const pageElement = scrollContainerRef.current.querySelector(`[data-page-number="${pageNumber}"]`);
            if (pageElement) {
                pageElement.scrollIntoView({ behavior: 'smooth' });
            }
            setCurrentPage(pageNumber);
        }
    };

    const handleJump = () => {
        if (!numPages) return;
        const target = parseInt(pageInput, 10);
        if (isNaN(target) || target < 1 || target > numPages) return;
        if (viewMode === 'flip' && flipBookRef.current) {
            flipBookRef.current.pageFlip().turnToPage(target - 1);
        } else if (viewMode === 'scroll' && scrollContainerRef.current) {
            const pageElement = scrollContainerRef.current.querySelector(`[data-page-number="${target}"]`);
            if (pageElement) pageElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setCurrentPage(target);
        }
    };

    // For scroll mode, calculate current page based on scroll position
    const updateCurrentPageFromScroll = () => {
        if (viewMode !== 'scroll' || !scrollContainerRef.current) return;
        const container = scrollContainerRef.current;
        const centerY = container.scrollTop + container.clientHeight / 2;
        const pages = Array.from(container.querySelectorAll('[data-page-number]')) as HTMLElement[];
        let bestPage = currentPage;
        let bestDiff = Infinity;
        pages.forEach(p => {
            const rect = p.getBoundingClientRect();
            const top = rect.top + container.scrollTop - container.getBoundingClientRect().top;
            const pageCenter = top + rect.height / 2;
            const diff = Math.abs(pageCenter - centerY);
            if (diff < bestDiff) {
                bestDiff = diff;
                bestPage = parseInt(p.getAttribute('data-page-number') || '1', 10);
            }
        });
        if (bestPage !== currentPage) setCurrentPage(bestPage);
    };

    useEffect(() => {
        if (viewMode === 'flip' && flipBookRef.current && numPages) {
            // Add a small delay to ensure the flip book is fully initialized
            const timer = setTimeout(() => {
                const api = flipBookRef.current?.pageFlip();
                if (!api) return;

                const onFlip = (e: any) => {
                    console.log('Page flipped, event:', e);
                    const currentNum = api.getCurrentPageIndex();
                    console.log('Page changed to:', currentNum + 1);
                    setCurrentPage(currentNum + 1);
                };

                const onChangeState = (e: any) => {
                    console.log('State changed:', e.data);
                    if (e.data === 'read') {
                        const currentNum = api.getCurrentPageIndex();
                        console.log('Page changed to:', currentNum + 1);
                        setCurrentPage(currentNum + 1);
                    }
                };

                api.on('flip', onFlip);
                api.on('changeState', onChangeState);
                
                const initialPage = api.getCurrentPageIndex() + 1;
                console.log('Initial page set to:', initialPage);
                setCurrentPage(initialPage);

                return () => {
                    if (api) {
                        api.off('flip', onFlip);
                        api.off('changeState', onChangeState);
                    }
                };
            }, 100);

            return () => clearTimeout(timer);
        } else if (viewMode === 'scroll') {
            setTimeout(updateCurrentPageFromScroll, 50);
        }
    }, [viewMode, numPages]);

    useEffect(() => {
        if (viewMode !== 'scroll') return;
        const el = scrollContainerRef.current;
        if (!el) return;
        const handler = () => updateCurrentPageFromScroll();
        el.addEventListener('scroll', handler, { passive: true });
        return () => el.removeEventListener('scroll', handler);
    }, [viewMode, numPages]);

    const renderOutline = (outlineItems: any[]) => {
        if (!outlineItems) return null;
        return (
            <ul className="pl-4">
                {outlineItems.map((item, index) => (
                    <li key={index}>
                        <a href="#" onClick={(e) => { e.preventDefault(); handleTocClick(item); }} className="hover:underline">
                            {item.title}
                        </a>
                        {item.items && item.items.length > 0 && renderOutline(item.items)}
                    </li>
                ))}
            </ul>
        );
    };

    return (
        <div className="flex h-screen">
            <aside className="w-64 bg-gray-200 p-4 overflow-y-auto">
                <h2 className="text-lg font-bold mb-4">Table of Contents</h2>
                {renderOutline(outline)}
            </aside>
            <main className="flex-1 flex flex-col">
                <div className="p-2 bg-gray-300 flex items-center gap-2">
                    <Button onClick={() => setViewMode('scroll')} variant={viewMode === 'scroll' ? 'secondary' : 'ghost'}>Scroll</Button>
                    <Button onClick={() => setViewMode('flip')} variant={viewMode === 'flip' ? 'secondary' : 'ghost'}>Flip</Button>
                    <div className="flex items-center gap-1 ml-4">
                        <Input
                            placeholder={numPages ? `1 - ${numPages}` : 'Page'}
                            value={pageInput}
                            onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ''))}
                            onKeyDown={(e) => { if (e.key === 'Enter') { handleJump(); } }}
                            className="w-24 h-8"
                            inputMode="numeric"
                        />
                        <Button size="sm" variant="secondary" onClick={handleJump}>Go</Button>
                    </div>
                    <span className="ml-4 text-sm text-gray-700 select-none">
                        {currentPage}{numPages ? ` / ${numPages}` : ''}
                    </span>
                </div>
                <div className="flex-1 overflow-auto" ref={scrollContainerRef}>
                    {viewMode === 'flip' ? (
                        <PdfFlipViewer 
                            file={file} 
                            onLoadSuccess={onDocumentLoadSuccess} 
                            flipBookRef={flipBookRef} 
                            onPageChange={(page) => setCurrentPage(page)}
                        />
                    ) : (
                        <div className="w-full h-full flex justify-center">
                            <Document file={file} onLoadSuccess={onDocumentLoadSuccess}>
                                {Array.from(new Array(numPages), (el, index) => (
                                    <div key={`page_scroll_${index + 1}`} className="my-4 shadow-lg" data-page-number={index + 1}>
                                        <Page pageNumber={index + 1} />
                                    </div>
                                ))}
                            </Document>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};
