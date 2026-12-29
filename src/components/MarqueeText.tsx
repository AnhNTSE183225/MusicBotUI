import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

export interface MarqueeTextProps {
  text: string;
  className?: string;
  contentClassName?: string;
  style?: CSSProperties;
  speed?: number; // Pixels per second
  active?: boolean | undefined;
  hoverOnly?: boolean;
  as?: "div" | "span";
  children?: ReactNode;
}

export function MarqueeText({
  text,
  className = "",
  contentClassName = "",
  style,
  speed = 26,
  active = true,
  hoverOnly = false,
  as = "div",
}: MarqueeTextProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLSpanElement>(null);
  const [overflowDistance, setOverflowDistance] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const setContainerNode = useCallback((node: HTMLElement | null) => {
    containerRef.current = node;
  }, []);

  useEffect(() => {
    if (!text) {
      return undefined;
    }
    const updateOverflow = () => {
      const container = containerRef.current;
      const content = contentRef.current;
      if (!container || !content) return;

      const diff = content.scrollWidth - container.clientWidth;
      setOverflowDistance(diff > 4 ? diff : 0);
    };

    const rafId = window.requestAnimationFrame(updateOverflow);

    const container = containerRef.current;
    if (!container) {
      return () => window.cancelAnimationFrame(rafId);
    }

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateOverflow);
      observer.observe(container);
      return () => {
        window.cancelAnimationFrame(rafId);
        observer.disconnect();
      };
    }
    window.addEventListener("resize", updateOverflow);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updateOverflow);
    };
  }, [text]);

  const effectiveOverflow = text ? overflowDistance : 0;
  const isOverflowing = effectiveOverflow > 0;
  const shouldAnimate = isOverflowing && active && (!hoverOnly || isHovered);

  // Time to scroll across distance at `speed` px/sec, with 20% pause at each end
  const scrollSeconds = effectiveOverflow / speed;
  const duration = Math.max(5, Math.round(scrollSeconds / 0.55));

  const dynamicStyle: CSSProperties & { "--marquee-dist": string; "--marquee-dur": string } = {
    ...style,
    "--marquee-dist": `${effectiveOverflow}px`,
    "--marquee-dur": `${duration}s`,
  };

  const sharedProps = {
    className: `marquee-container ${shouldAnimate ? "is-marquee" : ""} ${className}`,
    style: dynamicStyle,
    onMouseEnter: () => setIsHovered(true),
    onMouseLeave: () => setIsHovered(false),
    title: text,
  };

  const innerContent = (
    <span ref={contentRef} className={`marquee-content ${contentClassName}`}>
      {text}
    </span>
  );

  if (as === "span") {
    return (
      <span ref={setContainerNode} {...sharedProps}>
        {innerContent}
      </span>
    );
  }

  return (
    <div ref={setContainerNode} {...sharedProps}>
      {innerContent}
    </div>
  );
}
