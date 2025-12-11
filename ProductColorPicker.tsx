import React, { useRef, useEffect, useState } from 'react';

interface ProductColorPickerProps {
  imageSrc: string; // Base64
  onColorPick: (color: string) => void;
}

export const ProductColorPicker: React.FC<ProductColorPickerProps> = ({ imageSrc, onColorPick }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [markerPos, setMarkerPos] = useState<{x: number, y: number} | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "Anonymous";
    
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      // AUTOMATIC COLOR EXTRACTION
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      let r = 0, g = 0, b = 0, count = 0;
      
      // Sample every 40th pixel for performance optimization
      for (let i = 0; i < data.length; i += 40) {
        if (data[i + 3] > 0) { // Skip transparent pixels
           r += data[i];
           g += data[i + 1];
           b += data[i + 2];
           count++;
        }
      }

      if (count > 0) {
        r = Math.round(r / count);
        g = Math.round(g / count);
        b = Math.round(b / count);
        const hex = "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
        
        onColorPick(hex);
        // Clear marker since this is an auto-pick average
        setMarkerPos(null);
      }
    };

    // Handle both raw base64 and data URL
    img.src = imageSrc.startsWith('data:') ? imageSrc : `data:image/png;base64,${imageSrc}`;
  }, [imageSrc, onColorPick]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Get pixel data
    const pixel = ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    // Convert RGB to Hex
    const hex = "#" + ((1 << 24) + (pixel[0] << 16) + (pixel[1] << 8) + pixel[2]).toString(16).slice(1);
    
    // Set visual marker position
    setMarkerPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    
    onColorPick(hex);
  };

  return (
    <div className="relative w-full rounded-lg overflow-hidden bg-slate-100 ring-1 ring-slate-200 group">
      <canvas 
        ref={canvasRef}
        onClick={handleClick}
        className="w-full h-auto cursor-crosshair block"
      />
      
      {/* Visual Marker for Selection */}
      {markerPos && (
        <div 
          className="absolute w-6 h-6 rounded-full border-2 border-white shadow-[0_2px_5px_rgba(0,0,0,0.3)] transform -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10"
          style={{ left: markerPos.x, top: markerPos.y }}
        >
           <div className="absolute inset-0 rounded-full border border-black/30"></div>
           <div className="w-1.5 h-1.5 bg-white rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 shadow-sm"></div>
        </div>
      )}

      <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md text-white text-[10px] uppercase font-bold px-2.5 py-1 rounded-full pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
        Auto-Detected • Tap to Edit
      </div>
    </div>
  );
};