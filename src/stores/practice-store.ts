import { create } from "zustand";
import { persist } from "zustand/middleware";

type PracticeState = {
  activePracticeId: string | null;
  setActivePracticeId: (id: string | null) => void;
};

export const usePracticeStore = create<PracticeState>()(
  persist(
    (set) => ({
      activePracticeId: null,
      setActivePracticeId: (id) => set({ activePracticeId: id }),
    }),
    { name: "medicore-active-practice" },
  ),
);