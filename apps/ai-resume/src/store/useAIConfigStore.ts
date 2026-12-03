import { create } from "zustand";
import {
  VINSCODE_AI_PROFILE,
  type AIModelProfile,
  type AISettingsData,
} from "@/config/ai-models";

// Vins Code: AI is built in (Vins Code AI, Gemini through the Vins Code backend).
// There is nothing for users to configure and no API key in the browser.
interface AIConfigState extends AISettingsData {
  saveModel: (profile: AIModelProfile) => void;
  deleteModel: (id: string) => void;
  assignModel: (task: "text" | "pdf", id: string | null) => void;
  isConfigured: () => boolean;
}

export const createAIConfigStore = () =>
  create<AIConfigState>()(() => ({
    models: [VINSCODE_AI_PROFILE],
    textModelId: VINSCODE_AI_PROFILE.id,
    pdfModelId: VINSCODE_AI_PROFILE.id,
    saveModel: () => {},
    deleteModel: () => {},
    assignModel: () => {},
    isConfigured: () => true,
  }));

export const useAIConfigStore = createAIConfigStore();
