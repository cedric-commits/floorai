import React, { useState, useEffect, useCallback } from 'react';
import { FloorPreset, AppState } from './types';
import { FLOOR_PRESETS } from './constants';
import { generateFloorSimulation } from './gemini';
import { Button } from './components/Button';
import { Uploader } from './components/Uploader';
import { ComparisonSlider } from './components/ComparisonSlider';
import { ProductColorPicker } from './components/ProductColorPicker';
import { urlToBase64, fetchShopifyProductData } from './files';

function App() {
  const [hasKey, setHasKey] = useState<boolean>(false);
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [roomImage, setRoomImage] = useState<string>('');
  const [productImage, setProductImage] = useState<string>('');
  const [productTitle, setProductTitle] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string>('');
  const [selectedPreset, setSelectedPreset] = useState<FloorPreset | null>(null);
  const [activeTab, setActiveTab] = useState<'presets' | 'custom'>('presets');
  const [capturedColor, setCapturedColor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Embedded State
  const [isEmbedded, setIsEmbedded] = useState<boolean>(false);

  // Shopify Fetch State
  const [shopifyUrl, setShopifyUrl] = useState<string>('');
  const [isFetchingProduct, setIsFetchingProduct] = useState<boolean>(false);

  // Check for API Key on mount
  useEffect(() => {
    const checkKey = async () => {
      // Use type assertion to avoid conflict with global types
      const aistudio = (window as any).aistudio;
      if (aistudio) {
        try {
          const has = await aistudio.hasSelectedApiKey();
          setHasKey(has);
        } catch (e) {
          console.error(e);
          setHasKey(false);
        }
      } else {
        // If not in the specific environment, assume key is provided via env vars
        setHasKey(true);
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    const aistudio = (window as any).aistudio;
    if (aistudio) {
      try {
        await aistudio.openSelectKey();
        // Assume success to avoid race conditions
        setHasKey(true);
      } catch (err) {
        console.error("Failed to select key:", err);
      }
    }
  };

  // Check for URL parameters (embedded mode, product images)
  useEffect(() => {
    const initFromParams = async () => {
      const params = new URLSearchParams(window.location.search);
      
      // Check for embedded mode
      if (params.get('embedded') === 'true') {
        setIsEmbedded(true);
      }

      const productImageUrl = params.get('product_image_url');
      if (productImageUrl) {
        setActiveTab('custom');
        try {
          const base64 = await urlToBase64(productImageUrl);
          setProductImage(base64);
        } catch (err) {
          console.error("Failed to load product image from URL:", err);
          setError("Could not automatically load the product image. Please upload it manually.");
        }
      }
    };

    initFromParams();
  }, []);

  const handleFetchProduct = async () => {
    if (!shopifyUrl) return;
    
    setIsFetchingProduct(true);
    setError(null);
    
    try {
      const { title, imageUrl } = await fetchShopifyProductData(shopifyUrl);
      const base64 = await urlToBase64(imageUrl);
      setProductImage(base64);
      setProductTitle(title);
      setCapturedColor(null);
      setShopifyUrl(''); // Clear input on success
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to fetch Shopify product. Please check the URL or upload an image manually.");
    } finally {
      setIsFetchingProduct(false);
    }
  };

  const handleSimulate = async () => {
    if (!roomImage) {
      setError("Please upload a room image first.");
      return;
    }
    if (activeTab === 'presets' && !selectedPreset) {
      setError("Please select a floor style.");
      return;
    }
    if (activeTab === 'custom' && !productImage) {
      setError("Please upload a product sample image.");
      return;
    }

    setAppState(AppState.GENERATING);
    setError(null);

    try {
      const resultBase64 = await generateFloorSimulation({
        roomImage,
        productImage: activeTab === 'custom' ? productImage : undefined,
        preset: activeTab === 'presets' && selectedPreset ? selectedPreset : undefined,
        colorHint: activeTab === 'custom' ? (capturedColor || undefined) : undefined
      });
      setGeneratedImage(resultBase64);
      setAppState(AppState.SUCCESS);
    } catch (err: any) {
      // Handle missing entity error which implies lost API key context
      if (err.message && err.message.includes("Requested entity was not found")) {
        setHasKey(false);
        setError("API Key session expired or invalid. Please reconnect your API key.");
        return;
      }
      
      setError(err.message || "Failed to generate simulation. Please try again.");
      setAppState(AppState.ERROR);
    }
  };

  const handleReset = () => {
    setAppState(AppState.IDLE);
    setGeneratedImage('');
    setError(null);
  };

  const handleClearProduct = () => {
    setProductImage('');
    setProductTitle(null);
    setCapturedColor(null);
  };

  // Stable callback for the color picker to prevent infinite loops
  const handleColorPick = useCallback((color: string) => {
    setCapturedColor(color);
  }, []);

  // If we are waiting for a key (and running in aistudio env), show the key selector
  if (!hasKey) {
    return (
      <div className="h-screen bg-slate-50 flex flex-col items-center justify-center p-4 font-sans">
         <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100 max-w-md w-full text-center space-y-8 animate-fade-in">
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg transform rotate-3 mb-6">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                 </svg>
              </div>
              <h1 className="text-2xl font-bold text-slate-900">Welcome to FloorGenius AI</h1>
              <p className="text-slate-500 mt-3 leading-relaxed">
                To generate photorealistic floor simulations, this app requires a paid Gemini API key.
              </p>
            </div>
            
            <div className="space-y-4">
              <Button onClick={handleSelectKey} className="w-full justify-center py-3 text-lg shadow-indigo-200 shadow-md">
                Connect API Key
              </Button>
              <div className="text-xs text-slate-400">
                Uses paid tier features. <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="text-indigo-600 hover:text-indigo-800 font-medium underline transition-colors">View billing documentation</a>
              </div>
            </div>
         </div>
      </div>
    );
  }

  return (
    // Layout Logic:
    // If embedded, we remove the extra height constraints on the outer wrapper so it fits the iframe
    <div className={`bg-slate-50 flex flex-col font-sans overflow-x-hidden ${isEmbedded ? 'h-full' : 'min-h-screen lg:h-screen lg:overflow-hidden'}`}>
      
      {/* Header - Hidden if embedded */}
      {!isEmbedded && (
        <header className="bg-white border-b border-slate-200 flex-shrink-0 sticky top-0 z-30 lg:static">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="bg-indigo-600 p-1.5 rounded-lg">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">FloorGenius<span className="text-indigo-600">AI</span></h1>
            </div>
            <div className="text-sm text-slate-500 hidden sm:block">Powered by Gemini 2.5</div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className={`flex-1 w-full max-w-[1600px] mx-auto p-4 lg:p-6 overflow-hidden ${isEmbedded ? 'h-full' : 'lg:h-[calc(100vh-64px)]'}`}>
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
          
          {/* LEFT COLUMN: Controls */}
          <div className="lg:col-span-4 flex flex-col gap-4 h-full overflow-hidden">
            
            {/* Step 1: Room Upload */}
            <div className="bg-white p-4 lg:p-5 rounded-2xl shadow-sm border border-slate-100 flex-shrink-0">
              <h2 className="text-base lg:text-lg font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">1</span>
                Upload Room
              </h2>
              <Uploader 
                label="Photo of your room" 
                onImageSelected={(base64) => {
                  setRoomImage(base64);
                  if (appState === AppState.SUCCESS) handleReset(); 
                }}
                heightClass="h-32 lg:h-40"
              />
            </div>

            {/* Step 2: Select Floor */}
            <div className="bg-white p-4 lg:p-5 rounded-2xl shadow-sm border border-slate-100 flex-1 flex flex-col min-h-0">
              <h2 className="text-base lg:text-lg font-semibold text-slate-900 mb-3 flex items-center gap-2 flex-shrink-0">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">2</span>
                Choose Flooring
              </h2>

              {/* Tabs */}
              <div className="flex bg-slate-100 p-1 rounded-lg mb-4 flex-shrink-0">
                <button 
                  onClick={() => setActiveTab('presets')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'presets' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  Presets
                </button>
                <button 
                  onClick={() => setActiveTab('custom')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'custom' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  Shopify Match
                </button>
              </div>

              {/* Tab Content - SCROLLABLE AREA */}
              <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 min-h-[200px]">
                {activeTab === 'presets' ? (
                  <div className="grid grid-cols-2 gap-3 pb-2">
                    {FLOOR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => setSelectedPreset(preset)}
                        className={`group relative p-3 rounded-xl border-2 text-left transition-all ${selectedPreset?.id === preset.id ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-100 hover:border-slate-200 bg-slate-50'}`}
                      >
                        <div 
                          className="w-10 h-12 lg:h-16 rounded-lg mb-2 shadow-inner" 
                          style={{ backgroundColor: preset.colorHex }}
                        />
                        <h3 className="text-xs lg:text-sm font-medium text-slate-900 leading-tight">{preset.name}</h3>
                        <p className="text-[10px] lg:text-xs text-slate-500 mt-1 capitalize">{preset.category}</p>
                        
                        {selectedPreset?.id === preset.id && (
                          <div className="absolute top-2 right-2 w-4 h-4 bg-indigo-500 rounded-full flex items-center justify-center">
                            <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4 pb-2">
                     
                     {/* Shopify URL Input */}
                     <div className="space-y-2">
                       <label className="text-sm font-medium text-slate-700">Shopify Product URL</label>
                       <div className="flex gap-2">
                         <input
                           type="url"
                           value={shopifyUrl}
                           onChange={(e) => setShopifyUrl(e.target.value)}
                           placeholder="https://store.com/products/..."
                           className="flex-1 rounded-lg border-slate-300 border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                         />
                         <Button
                           variant="secondary"
                           onClick={handleFetchProduct}
                           disabled={!shopifyUrl || isFetchingProduct}
                           isLoading={isFetchingProduct}
                           className="shrink-0"
                         >
                           Fetch
                         </Button>
                       </div>
                     </div>

                     <div className="relative">
                        <div className="absolute inset-0 flex items-center" aria-hidden="true">
                          <div className="w-full border-t border-slate-200" />
                        </div>
                        <div className="relative flex justify-center">
                          <span className="bg-slate-50 px-2 text-xs text-slate-500 uppercase">Or upload image</span>
                        </div>
                     </div>
                     
                     {productImage ? (
                       <div className="space-y-3">
                         <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Source Product</span>
                            <button 
                              onClick={handleClearProduct} 
                              className="text-xs text-red-500 hover:text-red-700 font-medium flex items-center gap-1 transition-colors"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                              Remove
                            </button>
                         </div>
                         
                         {productTitle && (
                           <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm">
                             <h3 className="font-semibold text-slate-900 text-sm leading-tight">{productTitle}</h3>
                           </div>
                         )}
                         
                         <ProductColorPicker 
                           imageSrc={productImage}
                           onColorPick={handleColorPick}
                         />

                         <div className={`flex items-center gap-3 p-3 rounded-xl border transition-all duration-300 ${capturedColor ? 'bg-indigo-50 border-indigo-200' : 'bg-slate-50 border-slate-200'}`}>
                            <div className="relative">
                                <div 
                                    className="w-10 h-10 rounded-full shadow-sm ring-2 ring-white" 
                                    style={{ 
                                      backgroundColor: capturedColor || '#ffffff', 
                                      backgroundImage: !capturedColor ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%, transparent 75%, #cbd5e1 75%, #cbd5e1), linear-gradient(45deg, #cbd5e1 25%, transparent 25%, transparent 75%, #cbd5e1 75%, #cbd5e1)' : 'none', 
                                      backgroundSize: '8px 8px', 
                                      backgroundPosition: '0 0, 4px 4px' 
                                    }}
                                />
                                {capturedColor && (
                                  <div className="absolute -bottom-1 -right-1 bg-indigo-600 text-white rounded-full p-0.5 shadow-sm">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                  </div>
                                )}
                            </div>
                            <div className="flex-1">
                                <p className={`text-sm font-semibold ${capturedColor ? 'text-indigo-900' : 'text-slate-700'}`}>
                                  {capturedColor ? "Color Detected" : "Analyzing Color..."}
                                </p>
                                <p className={`text-xs ${capturedColor ? 'text-indigo-600 font-mono' : 'text-slate-500'}`}>
                                  {capturedColor ? capturedColor : "Processing image..."}
                                </p>
                            </div>
                         </div>
                       </div>
                     ) : (
                       <Uploader 
                          label="Upload Product Screenshot" 
                          onImageSelected={(base64) => {
                             setProductImage(base64);
                             setProductTitle(null);
                          }}
                          heightClass="h-48"
                          icon={
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                          }
                        />
                     )}
                  </div>
                )}
              </div>

               {/* Action Area (Fixed at bottom of Card) */}
               <div className="pt-4 mt-auto border-t border-slate-100 flex-shrink-0">
                  {error && (
                    <div className="bg-red-50 text-red-700 text-xs p-2 rounded-lg border border-red-100 animate-pulse break-words mb-2">
                      <span className="font-bold">Error: </span>
                      {error}
                    </div>
                  )}
                  
                  <Button 
                    onClick={handleSimulate} 
                    isLoading={appState === AppState.GENERATING}
                    disabled={appState === AppState.GENERATING}
                    className="w-full py-3 text-base shadow-lg shadow-indigo-200"
                  >
                    {appState === AppState.GENERATING ? 'Transforming Space...' : 'Simulate Floor'}
                  </Button>
               </div>
            </div>
            
          </div>

          {/* RIGHT COLUMN: Visualization */}
          <div className="lg:col-span-8 h-[500px] lg:h-full bg-slate-900 rounded-3xl overflow-hidden shadow-2xl relative border border-slate-800 ring-1 ring-white/10">
            {appState === AppState.SUCCESS && generatedImage && roomImage ? (
               <ComparisonSlider 
                 beforeImage={roomImage}
                 afterImage={generatedImage}
               />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-900 to-slate-800">
                {appState === AppState.GENERATING ? (
                  <div className="flex flex-col items-center animate-pulse">
                     <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-6"></div>
                     <h3 className="text-xl font-medium text-white">Redesigning your room...</h3>
                     <p className="text-slate-400 mt-2 text-sm max-w-xs">AI is analyzing geometry, lighting, and textures to apply your new floor.</p>
                  </div>
                ) : roomImage ? (
                   <>
                    <img 
                      src={`data:image/png;base64,${roomImage}`} 
                      className="absolute inset-0 w-full h-full object-cover opacity-30 blur-sm" 
                      alt="Background" 
                    />
                    <div className="relative z-10 bg-black/60 backdrop-blur-md p-8 rounded-2xl border border-white/10">
                      <h3 className="text-2xl font-bold text-white mb-2">Ready to Visualize</h3>
                      <p className="text-slate-300">Select a flooring style or product on the left and click Simulate.</p>
                    </div>
                   </>
                ) : (
                  <>
                    <div className="w-20 h-20 bg-slate-800 rounded-2xl flex items-center justify-center mb-6 shadow-xl border border-slate-700">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <h3 className="text-xl font-medium text-white mb-2">No Image Uploaded</h3>
                    <p className="text-slate-400 max-w-sm mx-auto">Upload a photo of your room to get started with the redesign.</p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;