/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PageSlice {
  pageIndex: number;
  startOffset: number;
  endOffset: number;
  content: string;
  paragraphs: {
    paragraphIndex: number;
    text: string;
    globalCharStart: number;
  }[];
}

export interface PaginationConfig {
  containerWidth: number;
  containerHeight: number;
  fontSize: number;
  lineHeight: number; // e.g. 1.95
  letterSpacing: number; // e.g. 0.04em in px
}

/**
 * Calculates virtual pages based on viewport dimensions, typography and text content.
 * Guarantees zero progress loss via absolute character offsets.
 */
export function calculateVirtualPages(
  rawContent: string,
  config: PaginationConfig
): PageSlice[] {
  if (!rawContent || rawContent.length === 0) {
    return [
      {
        pageIndex: 0,
        startOffset: 0,
        endOffset: 0,
        content: '',
        paragraphs: []
      }
    ];
  }

  const { containerWidth, containerHeight, fontSize, lineHeight } = config;

  // Usable area with standard ancient margins
  const horizontalPadding = Math.min(32, Math.max(16, containerWidth * 0.05));
  const verticalPadding = Math.min(36, Math.max(16, containerHeight * 0.05));

  const availableWidth = Math.max(200, containerWidth - horizontalPadding * 2);
  const availableHeight = Math.max(250, containerHeight - verticalPadding * 2);

  // Approximate character metrics
  // CJK characters are monospace roughly equal to fontSize
  const charWidth = fontSize * 1.05;
  const charsPerLine = Math.max(10, Math.floor(availableWidth / charWidth));
  const singleLineHeight = fontSize * lineHeight;
  const maxLinesPerPage = Math.max(4, Math.floor(availableHeight / singleLineHeight));

  // Split into paragraphs while tracking global character start positions
  const rawParagraphs = rawContent.split(/\r?\n/);
  const paragraphsWithOffsets: { paragraphIndex: number; text: string; globalCharStart: number; length: number }[] = [];
  
  let currentOffset = 0;
  rawParagraphs.forEach((para, idx) => {
    paragraphsWithOffsets.push({
      paragraphIndex: idx,
      text: para,
      globalCharStart: currentOffset,
      length: para.length
    });
    // +1 for newline character
    currentOffset += para.length + 1;
  });

  const pages: PageSlice[] = [];
  let currentPageLines = 0;
  let currentPageParagraphs: PageSlice['paragraphs'] = [];
  let currentPageStart = 0;
  let pageIdx = 0;

  for (let i = 0; i < paragraphsWithOffsets.length; i++) {
    const p = paragraphsWithOffsets[i];
    const pText = p.text.trim();
    if (pText.length === 0) {
      // Empty line spacer
      currentPageLines += 0.5;
      if (currentPageLines >= maxLinesPerPage && currentPageParagraphs.length > 0) {
        const lastP = currentPageParagraphs[currentPageParagraphs.length - 1];
        const pageEnd = lastP.globalCharStart + lastP.text.length;
        pages.push({
          pageIndex: pageIdx++,
          startOffset: currentPageStart,
          endOffset: pageEnd,
          content: currentPageParagraphs.map(cp => cp.text).join('\n'),
          paragraphs: [...currentPageParagraphs]
        });
        currentPageParagraphs = [];
        currentPageLines = 0;
        currentPageStart = p.globalCharStart;
      }
      continue;
    }

    // Estimate lines for this paragraph (including 2-em indent)
    const pLines = Math.max(1, Math.ceil((pText.length + 2) / charsPerLine));

    // Check if whole paragraph fits on current page
    if (currentPageLines + pLines <= maxLinesPerPage) {
      currentPageParagraphs.push({
        paragraphIndex: p.paragraphIndex,
        text: p.text,
        globalCharStart: p.globalCharStart
      });
      currentPageLines += pLines + 0.3; // extra paragraph gap
    } else {
      // If the paragraph is very long or doesn't fit, flush what we have first
      if (currentPageParagraphs.length > 0) {
        const lastP = currentPageParagraphs[currentPageParagraphs.length - 1];
        const pageEnd = lastP.globalCharStart + lastP.text.length;
        pages.push({
          pageIndex: pageIdx++,
          startOffset: currentPageStart,
          endOffset: pageEnd,
          content: currentPageParagraphs.map(cp => cp.text).join('\n'),
          paragraphs: [...currentPageParagraphs]
        });
        currentPageParagraphs = [];
        currentPageLines = 0;
        currentPageStart = p.globalCharStart;
      }

      // If the paragraph itself exceeds a full page, slice it into chunks
      if (pLines > maxLinesPerPage) {
        const maxChars = maxLinesPerPage * charsPerLine;
        let pCharIdx = 0;
        while (pCharIdx < p.text.length) {
          const sliceText = p.text.slice(pCharIdx, pCharIdx + maxChars);
          const sliceStart = p.globalCharStart + pCharIdx;
          pages.push({
            pageIndex: pageIdx++,
            startOffset: sliceStart,
            endOffset: sliceStart + sliceText.length,
            content: sliceText,
            paragraphs: [
              {
                paragraphIndex: p.paragraphIndex,
                text: sliceText,
                globalCharStart: sliceStart
              }
            ]
          });
          pCharIdx += maxChars;
        }
        currentPageStart = p.globalCharStart + p.text.length;
      } else {
        currentPageParagraphs.push({
          paragraphIndex: p.paragraphIndex,
          text: p.text,
          globalCharStart: p.globalCharStart
        });
        currentPageLines += pLines + 0.3;
      }
    }
  }

  // Push final page if remaining
  if (currentPageParagraphs.length > 0) {
    const lastP = currentPageParagraphs[currentPageParagraphs.length - 1];
    pages.push({
      pageIndex: pageIdx,
      startOffset: currentPageStart,
      endOffset: lastP.globalCharStart + lastP.text.length,
      content: currentPageParagraphs.map(cp => cp.text).join('\n'),
      paragraphs: [...currentPageParagraphs]
    });
  }

  if (pages.length === 0) {
    pages.push({
      pageIndex: 0,
      startOffset: 0,
      endOffset: rawContent.length,
      content: rawContent,
      paragraphs: []
    });
  }

  return pages;
}

/**
 * Given an absolute character offset, find which virtual page it lands on.
 */
export function findPageIndexByOffset(pages: PageSlice[], targetOffset: number): number {
  if (!pages || pages.length === 0) return 0;
  if (targetOffset <= 0) return 0;

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    if (targetOffset >= page.startOffset && targetOffset <= page.endOffset) {
      return i;
    }
  }

  // If beyond last page, return last page
  if (targetOffset >= pages[pages.length - 1].endOffset) {
    return pages.length - 1;
  }

  return 0;
}
