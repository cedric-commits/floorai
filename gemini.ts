import { GoogleGenAI } from "@google/genai";
import { SimulationRequest } from './types';
import { resizeImage } from './files';

// Declare process for TypeScript since Vite replaces this at build time
declare const process: { env: { API_KEY?: string } };

export const generateFloorSimulation = async (request: SimulationRequest): Promise<string> => {
  let apiKey = process.env.API_KEY;

  if (!apiKey) {
    throw new Error("API Key is missing from environment variables.");
  }

  // Sanitize API Key: Remove accidental whitespace and quote marks often added by copy-paste or .env parsers
  apiKey = apiKey.trim();
  if ((apiKey.startsWith('"') && apiKey.endsWith('"')) || (apiKey.startsWith("'") && apiKey.endsWith("'"))) {
    apiKey = apiKey.substring(1, apiKey.length - 1);
  }

  const ai = new GoogleGenAI({ apiKey });

  // Optimize Room Image (Resize & Compress) to prevent Payload Too Large (Error 500/Rpc 6)
  const optimizedRoomImage = await resizeImage(request.roomImage);

  // Determine the prompt based on whether we have a product image or a preset
  let promptText = "";
  const parts: any[] = [];

  // 1. Add Optimized Room Image (Always first)
  parts.push({
    inlineData: {
      data: optimizedRoomImage,
      mimeType: "image/jpeg", 
    },
  });

  if (request.productImage) {
    // Optimize Product Image
    const optimizedProductImage = await resizeImage(request.productImage);
    
    // 2. Add Optimized Product Image (If available)
    parts.push({
      inlineData: {
        data: optimizedProductImage,
        mimeType: "image/jpeg",
      },
    });

    const colorInstruction = request.colorHint 
      ? `CRITICAL: The user has selected a specific color tone ${request.colorHint} from the product sample. The new flooring MUST strictly match this color tone while keeping the texture of the product image.` 
      : `Match the color and texture of the product image accurately.`;

    promptText = `
      Act as an expert interior design editor.
      Image 1 is a photo of a room.
      Image 2 is a sample of a flooring product (plank, tile, or carpet).
      
      Task: Realistically replace the existing flooring in Image 1 with the material shown in Image 2.
      
      Requirements:
      - Strictly maintain the original perspective, lighting, shadows, and reflections of the room.
      - Do NOT modify any furniture, walls, ceiling, or decor. Only the floor surface should change.
      - Ensure the scale of the new flooring pattern matches the room's perspective.
      - ${colorInstruction}
      - The result should be a high-quality, photorealistic interior design shot.
    `;
  } else if (request.preset) {
    promptText = `
      Act as an expert interior design editor.
      The provided image is a photo of a room.
      
      Task: Realistically replace the existing flooring in this room with: ${request.preset.description}.
      
      Requirements:
      - Strictly maintain the original perspective, lighting, shadows, and reflections of the room.
      - Do NOT modify any furniture, walls, ceiling, or decor. Only the floor surface should change.
      - The floor should have a tone close to ${request.preset.colorHex}.
      - The result should be a high-quality, photorealistic interior design shot.
    `;
  } else {
     throw new Error("No style selected");
  }

  // Add the text prompt at the end
  parts.push({ text: promptText });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image', // Good for editing
      contents: {
        parts: parts,
      },
    });

    // Parse response with strict safety checks
    const candidates = response.candidates;
    if (candidates && candidates.length > 0) {
       const firstCandidate = candidates[0];
       if (firstCandidate.content && firstCandidate.content.parts) {
          for (const part of firstCandidate.content.parts) {
             if (part.inlineData && part.inlineData.data) {
               return part.inlineData.data; // Return base64 string
             }
          }
       }
    }
    
    throw new Error("The AI finished but returned no image. It might have refused the request.");

  } catch (error: any) {
    console.error("Gemini API Error Full Details:", error);
    
    // Pass the raw error message to the UI so the user knows exactly what is wrong
    if (error.message) {
        throw new Error(`API Error: ${error.message}`);
    }
    
    throw error;
  }
};