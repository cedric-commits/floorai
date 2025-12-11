export interface FloorPreset {
  id: string;
  name: string;
  description: string;
  colorHex: string; // For UI display
  category: 'wood' | 'tile' | 'stone' | 'carpet';
}

export interface SimulationRequest {
  roomImage: string; // Base64
  productImage?: string; // Base64 (from "Shopify" or upload)
  preset?: FloorPreset;
  colorHint?: string; // Optional hex code for specific color targeting
  promptModifier?: string;
}

export enum AppState {
  IDLE = 'IDLE',
  GENERATING = 'GENERATING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR'
}