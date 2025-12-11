export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
        const base64String = reader.result.split(',')[1];
        resolve(base64String);
      } else {
        reject(new Error('Failed to convert file to base64'));
      }
    };
    reader.onerror = (error) => reject(error);
  });
};

export const urlToBase64 = async (url: string): Promise<string> => {
  try {
    // Ensure we can fetch cross-origin (Shopify CDN usually allows this)
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) throw new Error(`Failed to fetch image: ${response.statusText}`);
    
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          const base64String = reader.result.split(',')[1];
          resolve(base64String);
        } else {
          reject(new Error('Failed to convert blob to base64'));
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error("Error fetching URL:", error);
    throw error;
  }
};

export const fetchShopifyProductData = async (productUrl: string): Promise<{ title: string; imageUrl: string }> => {
  try {
    let urlObj: URL;
    try {
      urlObj = new URL(productUrl);
    } catch {
      throw new Error("Invalid URL format");
    }

    // Basic validation to ensure it looks like a product page
    if (!urlObj.pathname.includes('/products/')) {
       throw new Error("URL must be a Shopify product page (containing /products/)");
    }

    // Construct JSON URL by appending .json to the pathname (removing trailing slashes/params)
    const cleanPath = urlObj.pathname.replace(/\/$/, '');
    const jsonUrl = `${urlObj.origin}${cleanPath}.json`;

    const response = await fetch(jsonUrl);
    if (!response.ok) {
       throw new Error(`Failed to fetch product data. The store might not allow external access.`);
    }

    const data = await response.json();
    const product = data.product;

    if (!product) {
       throw new Error("Invalid product data received from Shopify.");
    }

    // Try to get the featured image or the first image
    let imageUrl = product.image?.src;
    if (!imageUrl && product.images && product.images.length > 0) {
       imageUrl = product.images[0].src;
    }

    if (!imageUrl) {
       throw new Error("No image found for this product.");
    }

    return {
       title: product.title,
       imageUrl: imageUrl
    };

  } catch (error) {
     console.error("Shopify fetch error:", error);
     throw error;
  }
};

export const getMimeTypeFromBase64 = (base64: string): string => {
  // Simple heuristic, default to png if unknown or if the prefix isn't passed (which we stripped)
  return 'image/png'; 
};

export const dataURLToBlob = (dataURL: string) => {
  const parts = dataURL.split(';base64,');
  const contentType = parts[0].split(':')[1];
  const raw = window.atob(parts[1]);
  const rawLength = raw.length;
  const uInt8Array = new Uint8Array(rawLength);

  for (let i = 0; i < rawLength; ++i) {
    uInt8Array[i] = raw.charCodeAt(i);
  }

  return new Blob([uInt8Array], { type: contentType });
};

export const resizeImage = (base64Str: string, maxWidth: number = 1024): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Handle both raw base64 and data URL
    const prefix = base64Str.startsWith('data:') ? '' : 'data:image/png;base64,';
    img.src = prefix + base64Str;
    img.crossOrigin = "Anonymous";

    img.onload = () => {
      let width = img.width;
      let height = img.height;
      
      // Calculate new dimensions while maintaining aspect ratio
      if (width > maxWidth || height > maxWidth) {
        if (width > height) {
          height = Math.round(height * (maxWidth / width));
          width = maxWidth;
        } else {
          width = Math.round(width * (maxWidth / height));
          height = maxWidth;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error("Could not get canvas context"));
        return;
      }
      
      // Draw white background to handle transparent PNGs
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
      
      ctx.drawImage(img, 0, 0, width, height);
      
      // Compress to JPEG with 0.8 quality to reduce payload size significantly
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      // Return raw base64 without prefix
      resolve(dataUrl.split(',')[1]);
    };
    
    img.onerror = (err) => reject(err);
  });
};