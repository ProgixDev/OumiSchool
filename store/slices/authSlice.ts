import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { clearTokens } from "@/hooks/api/client";

export type UserRole = "parent" | "child" | "tutor";

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatar?: string;
  phoneNumber?: string;
  // Parent-specific
  children?: string[]; // IDs of children
  // Child-specific
  parentId?: string;
  grade?: string;
  age?: number;
  // Tutor-specific
  subjects?: string[];
  hourlyRate?: number;
  rating?: number;
  totalStudents?: number;
  completedSessions?: number;
  monthlyEarnings?: number;
}

interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;
  hydrated: boolean;
}

const initialState: AuthState = {
  isAuthenticated: false,
  user: null,
  token: null,
  isLoading: false,
  error: null,
  hydrated: false,
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    loginStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    loginSuccess: (
      state,
      action: PayloadAction<{ user: User; token: string }>,
    ) => {
      state.isAuthenticated = true;
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.isLoading = false;
      state.error = null;
      state.hydrated = true;
    },
    setHydrated: (state) => {
      state.hydrated = true;
    },
    loginFailure: (state, action: PayloadAction<string>) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    logout: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
      state.error = null;
    },
    updateUser: (state, action: PayloadAction<Partial<User>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    },
  },
});

export const {
  loginStart,
  loginSuccess,
  loginFailure,
  logout,
  updateUser,
  setHydrated,
} = authSlice.actions;

export default authSlice.reducer;

// ── Persistence thunks ────────────────────────────────────────────────────────

const AUTH_STORAGE_KEY = "@persisted_auth";

export const saveAuthState =
  (payload: { user: User; token: string }) => async (dispatch: any) => {
    // Dispatch synchronously first so Redux state is updated before the caller
    // continues (e.g. navigating to a guarded route).
    dispatch(loginSuccess(payload));
    try {
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload));
    } catch (error) {
      console.error("Failed to save auth state:", error);
    }
  };

export const loadPersistedAuth = () => async (dispatch: any) => {
  try {
    const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      dispatch(setHydrated());
      return false;
    }

    const parsed = JSON.parse(raw) as { user: User; token: string };

    if (
      !parsed.user?.id ||
      !parsed.user?.email ||
      !parsed.user?.role ||
      !parsed.token
    ) {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
      dispatch(setHydrated());
      return false;
    }

    if (!["parent", "tutor", "child"].includes(parsed.user.role)) {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
      dispatch(setHydrated());
      return false;
    }

    dispatch(loginSuccess(parsed));
    return true;
  } catch (error) {
    console.error("Failed to load persisted auth:", error);
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY).catch(() => {});
    dispatch(setHydrated());
    return false;
  }
};

export const clearPersistedAuth = () => async (dispatch: any) => {
  try {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    await clearTokens();
  } catch (error) {
    console.error("Failed to clear persisted auth:", error);
  }
  dispatch(logout());
};

export const saveUserUpdate =
  (updates: Partial<User>) => async (dispatch: any, getState: any) => {
    dispatch(updateUser(updates));
    try {
      const { auth } = getState();
      if (auth.user && auth.token) {
        await AsyncStorage.setItem(
          AUTH_STORAGE_KEY,
          JSON.stringify({ user: auth.user, token: auth.token }),
        );
      }
    } catch (error) {
      console.error("Failed to persist user update:", error);
    }
  };
