import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";

interface BarcodeProps {
  value: string;
  width?: number;
  height?: number;
  displayValue?: boolean;
  className?: string;
}

export function Barcode({ value, width = 2, height = 60, displayValue = true, className }: BarcodeProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (svgRef.current && value) {
      JsBarcode(svgRef.current, value, {
        format: "CODE128",
        width,
        height,
        displayValue,
        background: "transparent",
        lineColor: "currentColor",
        margin: 0,
      });
    }
  }, [value, width, height, displayValue]);

  return <svg ref={svgRef} className={className} />;
}
