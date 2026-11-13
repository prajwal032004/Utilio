"use client";
import { create } from "zustand";
export const useToolFilter = create<{
  tab: string;
  setTab: (tab: string) => void;
}>((set) => ({ tab: "All", setTab: (tab) => set({ tab }) }));
