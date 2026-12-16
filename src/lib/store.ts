// lib/store.ts
import { create } from 'zustand'
import type { ProfileWithLevel, UserBoost, Transaction } from '@/types'

interface AppState {
  profile: ProfileWithLevel | null
  activeBoosts: UserBoost[]
  recentTransactions: Transaction[]
  isLoading: boolean

  setProfile: (p: ProfileWithLevel | null) => void
  updateCoins: (delta: number) => void
  setActiveBoosts: (boosts: UserBoost[]) => void
  setRecentTransactions: (txs: Transaction[]) => void
  setLoading: (v: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  profile: null,
  activeBoosts: [],
  recentTransactions: [],
  isLoading: true,

  setProfile: (profile) => set({ profile }),
  updateCoins: (delta) =>
    set((state) => ({
      profile: state.profile
        ? { ...state.profile, coins: state.profile.coins + delta }
        : null,
    })),
  setActiveBoosts: (activeBoosts) => set({ activeBoosts }),
  setRecentTransactions: (recentTransactions) => set({ recentTransactions }),
  setLoading: (isLoading) => set({ isLoading }),
}))
