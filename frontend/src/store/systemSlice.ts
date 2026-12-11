import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { defaultTheme } from '../themes';
import { defaultLang } from '../vocabularies';

type TSystemState = {
  isLoggedIn: boolean;
  appName: string;
  currentTheme: string,
  currentLang: string,
  isMenuOpen: boolean,
  isDeleteConfirmOpen: boolean,
  // Какую статью удаляем из ленты; если пусто — открытую статью
  deleteTargetId: number | null,
};

const initialState: TSystemState = {
  isLoggedIn: false,
  appName: 'Real World',
  currentTheme: defaultTheme,
  currentLang: defaultLang,
  isMenuOpen: false,
  isDeleteConfirmOpen: false,
  deleteTargetId: null,
};

const systemSlice = createSlice({
  name: 'system',
  initialState,
  reducers: {
    onLogin: (state) => ({ ...state, isLoggedIn: true }),
    onLogout: (state) => ({ ...state, isLoggedIn: false }),
    setTheme: (state, action: PayloadAction<string>) => ({
      ...state, currentTheme: action.payload,
    }),
    setLanguage: (state, action: PayloadAction<string>) => ({
      ...state, currentLang: action.payload,
    }),
    openMenu: (state) => ({
      ...state, isMenuOpen: true,
    }),
    closeMenu: (state) => ({
      ...state, isMenuOpen: false,
    }),
    openConfirm: (state, action: PayloadAction<number | undefined>) => ({
      ...state, isDeleteConfirmOpen: true, deleteTargetId: action.payload ?? null,
    }),
    closeConfirm: (state) => ({
      ...state, isDeleteConfirmOpen: false, deleteTargetId: null,
    }),
  },
});

const systemReducer = systemSlice.reducer;
export const {
  onLogin,
  onLogout,
  setTheme,
  setLanguage,
  openMenu,
  closeMenu,
  openConfirm,
  closeConfirm,
} = systemSlice.actions;
export default systemReducer;
