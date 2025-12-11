import React, { useCallback, useState } from 'react';
import { fileToBase64 } from '../files';

interface UploaderProps {
  label: string;
  onImageSelected: (base64: string) => void;
  heightClass?: string;
  icon?: React.ReactNode;
}

export const Uploader: React.FC<UploaderProps> = ({ label, onImageSelected, heightClass = "h-64", icon }) => {
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const base64 = await fileToBase64(file);
        setPreview(`data:image/png;base64,${base64}`); // Just for preview
        onImageSelected(base64);
      } catch (err) {
        console.error("Error reading file", err);
      }
    }
  };

  const handleClear = () => {
    setPreview(null);
    onImageSelected('');
  };

  return (
    <div className={`relative w-full border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors group overflow-hidden ${heightClass}`}>
      {preview ? (
        <div className="relative w-full h-full">
          <img src={preview} alt="Upload preview" className="w-full h-full object-cover" />
          <button 
            onClick={handleClear}
            className="absolute top-2 right-2 bg-white/80 backdrop-blur text-slate-700 p-1.5 rounded-full shadow-sm hover:bg-white hover:text-red-600 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center w-full h-full cursor-pointer p-4 text-center">
          <div className="text-slate-400 group-hover:text-indigo-500 transition-colors mb-3">
            {icon || (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            )}
          </div>
          <p className="text-sm font-medium text-slate-700">{label}</p>
          <p className="text-xs text-slate-500 mt-1">Click to upload image</p>
          <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
        </label>
      )}
    </div>
  );
};