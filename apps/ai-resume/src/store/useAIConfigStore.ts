import { create } from "zustand";
import {
  CODEINIT_AI_PROFILE,
  type AIModelProfile,
  type AISettingsData,
} from "@/config/ai-models";

// Code Init: AI is built in (Code Init AI, Gemini through the Code Init backend).
// There is nothing for users to configure and no API key in the browser.
interface AIConfigState extends AISettingsData {
  saveModel: (profile: AIModelProfile) => void;
  deleteModel: (id: string) => void;
  assignModel: (task: "text" | "pdf", id: string | null) => void;
  isConfigured: () => boolean;
}

export const createAIConfigStore = () =>
  create<AIConfigState>()(() => ({
    models: [CODEINIT_AI_PROFILE],
    textModelId: CODEINIT_AI_PROFILE.id,
    pdfModelId: CODEINIT_AI_PROFILE.id,
    saveModel: () => {},
    deleteModel: () => {},
    assignModel: () => {},
    isConfigured: () => true,
  }));

export const useAIConfigStore = createAIConfigStore();
