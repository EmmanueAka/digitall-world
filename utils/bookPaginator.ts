export function paginateHtmlByDom(
    htmlContent: string,
    contentWidth: number,
    firstPageContentHeight: number,
    otherPageContentHeight: number,
    fontSizePx: number,
    lineHeightPx: number,
    textAlignment: "left" | "center" | "right" | "justify" = "justify",
    hasDropCap = false
): string[] {
        if (typeof document === "undefined") return [htmlContent || ""];
        if (!htmlContent || !htmlContent.trim()) return [""];

        const measurer = document.createElement("div");

        measurer.className = `text-slate-800 whitespace-pre-wrap break-words text-justify [&_p]:mb-2.5 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:mt-3 [&_h2]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-1.5 [&_li]:my-0.5 [&_blockquote]:ml-6 [&_blockquote]:pl-3 [&_blockquote]:border-l-2 ${
            hasDropCap
                ? "first-letter:text-4xl first-letter:font-bold first-letter:mr-1"
                : ""
        }`;
        measurer.style.cssText = `
		position: fixed;
		top: -99999px;
		left: -99999px;
		display: flow-root;
		box-sizing: border-box;
		width: ${contentWidth}px;
		font-size: ${fontSizePx}px;
		line-height: ${lineHeightPx}px;
		font-family: 'Lora', Georgia, serif;
		text-align: ${textAlignment};
		white-space: pre-wrap;
		word-break: break-word;
		overflow-wrap: anywhere;
		visibility: hidden;
		pointer-events: none;
	`;
        document.body.appendChild(measurer);

        const sourceContainer = document.createElement("div");
        sourceContainer.innerHTML = htmlContent;

        const safeFirstHeight = Math.max(
            lineHeightPx * 2,
            firstPageContentHeight - lineHeightPx * 1.25
        );
        const safeOtherHeight = Math.max(
            lineHeightPx * 2,
            otherPageContentHeight - lineHeightPx * 1.25
        );

        const pages: string[] = [];
        let currentPageLimit = safeFirstHeight;
        let clonedNodes = new WeakMap<Node, HTMLElement>();

        const finalizePage = () => {
            pages.push(measurer.innerHTML);
            measurer.innerHTML = "";
            measurer.classList.remove(
                "first-letter:text-4xl",
                "first-letter:font-bold",
                "first-letter:mr-1"
            );
            currentPageLimit = safeOtherHeight;
            clonedNodes = new WeakMap<Node, HTMLElement>();

        };

        const measureHeight = () => measurer.getBoundingClientRect().height;
        const pageHasContent = () =>
            Boolean(
                measurer.textContent?.trim() ||
                measurer.querySelector("img, figure, table, br, hr")
            );
        const removeEmptyAncestors = (sourceParent: Node) => {
            let current: Node | null = sourceParent;
            while (current && current !== sourceContainer) {
                const clone = clonedNodes.get(current);
                if (!clone || clone.innerHTML) break;
                clone.parentNode?.removeChild(clone);
                clonedNodes.delete(current);
                current = current.parentNode;
            }
        };
        const getTargetParent = (sourceParent: Node): HTMLElement => {

            const ancestors: Element[] = [];
            let current: Node | null = sourceParent;
            while (current && current !== sourceContainer) {
                if (current.nodeType === Node.ELEMENT_NODE) {
                    ancestors.unshift(current as Element);
                }
                current = current.parentNode;
            }

            let parent: HTMLElement = measurer;
            for (const ancestor of ancestors) {
                let clone = clonedNodes.get(ancestor);
                if (!clone || clone.parentElement !== parent) {
                    clone = ancestor.cloneNode(false) as HTMLElement;

                    // Continue <ol> numbering accurately when a list splits across pages
                    if (ancestor.tagName === "OL" && sourceParent instanceof Element) {
                        const activeLi = sourceParent.closest("li");
                        if (activeLi && activeLi.parentElement === ancestor) {
                            const allItems = Array.from(ancestor.children).filter(
                                (el) => el.tagName === "LI"
                            );
                            const itemIndex = allItems.indexOf(activeLi);
                            const baseStart = parseInt(ancestor.getAttribute("start") || "1", 10);
                            if (itemIndex > 0) {
                                clone.setAttribute("start", String(baseStart + itemIndex));
                            }
                        }
                    }

                    parent.appendChild(clone);
                    clonedNodes.set(ancestor, clone);
                }
                parent = clone;
            }

            return parent;
        };

        const splitTextOnCurrentPage = (source: Text, value: string): void => {
            const parent = source.parentNode;
            if (!parent || !value) return;

            let target = getTargetParent(parent);
            const candidate = document.createTextNode(value);
            target.appendChild(candidate);
            if (measureHeight() <= currentPageLimit) return;
            target.removeChild(candidate);
            removeEmptyAncestors(parent);
            target = getTargetParent(parent);

            const tokens = value.split(/(\s+)/).filter(Boolean);
            let low = 0;
            let high = tokens.length;
            let bestFit = 0;
            while (low <= high) {
                const middle = Math.floor((low + high) / 2);
                const trial = document.createTextNode(tokens.slice(0, middle).join(""));
                target.appendChild(trial);
                const fits = measureHeight() <= currentPageLimit;
                target.removeChild(trial);
                if (fits) {
                    bestFit = middle;
                    low = middle + 1;
                } else {
                    high = middle - 1;
                }
            }

            if (bestFit === 0 && pageHasContent()) {
                finalizePage();
                splitTextOnCurrentPage(source, value);
                return;
            }

            let fitText = tokens.slice(0, bestFit).join("");
            let overflowText = tokens.slice(bestFit).join("");
            if (bestFit === 0) {
                const firstToken = tokens[0] || value;
                low = 1;
                high = firstToken.length;
                let fitCharacters = 0;
                while (low <= high) {
                    const middle = Math.floor((low + high) / 2);
                    const trial = document.createTextNode(firstToken.slice(0, middle));
                    target.appendChild(trial);
                    const fits = measureHeight() <= currentPageLimit;
                    target.removeChild(trial);
                    if (fits) {
                        fitCharacters = middle;
                        low = middle + 1;
                    } else {
                        high = middle - 1;
                    }
                }
                fitCharacters = Math.max(1, fitCharacters);
                fitText = firstToken.slice(0, fitCharacters);
                overflowText = value.slice(fitText.length);
            }

            if (fitText) target.appendChild(document.createTextNode(fitText));
            if (overflowText) {
                finalizePage();
                splitTextOnCurrentPage(source, overflowText);
            }
        };

        const appendNode = (node: Node): void => {
            if (node.nodeType === Node.TEXT_NODE) {
                splitTextOnCurrentPage(node as Text, node.textContent || "");
                return;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) return;

            const element = node as HTMLElement;
            if (
                element.dataset?.pageBreak === "true" ||
                element.dataset?.chapterHeading === "true" ||
                element.tagName === "H1"
            ) {
                if (pageHasContent()) {
                    finalizePage();
                }
                if (element.dataset?.pageBreak === "true") return;
                if(element.dataset?.chapterBlock === "true" || element.tagName === "HEADER"){
                    const parent = getTargetParent(element.parentNode || sourceContainer);
                    parent.appendChild(element.cloneNode(true));
                    return;
                }
            }

            if (element.dataset?.frontMatter === "true" || element.dataset?.tocBlock === "true"){
                if (pageHasContent()){
                    finalizePage();
                }
                const parent = getTargetParent(element.parentNode || sourceContainer);
                parent.appendChild(element.cloneNode(true));
                finalizePage();
                return;
            }


            if (["IMG", "FIGURE", "TABLE", "BR", "HR"].includes(element.tagName)) {
                const parent = getTargetParent(element.parentNode || sourceContainer);
                const hadPageContent = pageHasContent();
                const clone = element.cloneNode(true);
                parent.appendChild(clone);
                if (measureHeight() > currentPageLimit && hadPageContent) {
                    parent.removeChild(clone);
                    removeEmptyAncestors(element.parentNode || sourceContainer);
                    finalizePage();
                    getTargetParent(element.parentNode || sourceContainer).appendChild(clone);
                }
                return;
            }

            if (element.childNodes.length === 0) {
                const parent = getTargetParent(element.parentNode || sourceContainer);
                const hadPageContent = pageHasContent();
                const clone = element.cloneNode(false) as HTMLElement;
                parent.appendChild(clone);
                if (measureHeight() > currentPageLimit && hadPageContent) {
                    parent.removeChild(clone);
                    removeEmptyAncestors(element.parentNode || sourceContainer);
                    finalizePage();
                    getTargetParent(element.parentNode || sourceContainer).appendChild(
                        element.cloneNode(false)
                    );
                }
                return;
            }

            for (const child of Array.from(element.childNodes)) appendNode(child);
        };

        for (const child of Array.from(sourceContainer.childNodes)) appendNode(child);

        if (measurer.innerHTML.trim() || pages.length === 0) {
            pages.push(measurer.innerHTML);
        }

        document.body.removeChild(measurer);
        return pages;
}