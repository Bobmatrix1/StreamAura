import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { User } from '../types';
import { 
  signUpWithEmail, 
  signInWithEmail, 
  signInWithGoogle, 
  logOut, 
  onAuthChange,
  resetPassword as firebaseResetPassword,
  db,
  type GoogleSignInResult
} from '../lib/firebase';
import { doc, setDoc, getDoc, updateDoc, serverTimestamp, onSnapshot, deleteField } from 'firebase/firestore';

const Login = React.lazy(() => import('../sections/Login'));
const Signup = React.lazy(() => import('../sections/Signup'));

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAdmin: boolean;
  signUp: (email: string, password: string, displayName: string) => Promise<User>;
  signIn: (email: string, password: string) => Promise<User>;
  signInGoogle: () => Promise<GoogleSignInResult | null>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  error: string | null;
  clearError: () => void;
  requireAuth: (callback: () => void, initialView?: 'login' | 'signup') => void;
  openAuthModal: (initialView?: 'login' | 'signup', customSubtitle?: string) => void;
  closeAuthModal: () => void;
  isAuthModalOpen: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authModal, setAuthModal] = useState<{ isOpen: boolean, action?: () => void }>({ isOpen: false });
  const [showLogin, setShowLogin] = useState(true);
  const [customSubtitle, setCustomSubtitle] = useState<string | null>(null);

  // Use a more robust auth state observer with real-time Firestore sync
  useEffect(() => {
    let unsubSnapshot: (() => void) | null = null;

    const unsubscribeAuth = onAuthChange(async (firebaseUser) => {
      // Clean up previous Firestore listener
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      if (firebaseUser) {
        const userRef = doc(db, 'users', firebaseUser.uid);

        // Sync active state or photo if document already exists
        try {
          const userDoc = await getDoc(userRef);
          if (userDoc.exists()) {
            const updates: any = { lastActive: serverTimestamp() };
            if (firebaseUser.photoURL && userDoc.data()?.photoURL !== firebaseUser.photoURL) {
              updates.photoURL = firebaseUser.photoURL;
            }
            if (firebaseUser.displayName && (!userDoc.data()?.displayName || userDoc.data()?.displayName === 'Anonymous')) {
              updates.displayName = firebaseUser.displayName;
            }
            await updateDoc(userRef, updates).catch(() => {});
          }
        } catch (e) {
          console.error("Profile sync check failed", e);
        }

        // Establish real-time listener for Firestore changes
        unsubSnapshot = onSnapshot(userRef, (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            const coins = Number(data.auraCoins ?? data.auraCoin ?? data.bonusBalance ?? 1000);
            if (data.auraCoins === undefined || data.auraCoin !== undefined) {
              setDoc(userRef, { auraCoins: coins, auraCoin: deleteField() }, { merge: true }).catch(() => {});
            }
            setUser({
              ...firebaseUser,
              ...data,
              auraCoins: coins,
              photoURL: data.photoURL ? `${data.photoURL}?t=${Date.now()}` : null,
              uid: firebaseUser.uid
            } as User);
          } else {
            setDoc(userRef, {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || 'Anonymous',
              auraCoins: 1000,
              bonusBalance: 0,
              referralBalance: 0,
              referredCount: 0,
              createdAt: Date.now()
            }, { merge: true }).catch(() => {});
            setUser({
              ...firebaseUser,
              auraCoins: 1000
            } as User);
          }
          setIsLoading(false);
        }, (err) => {
          console.error("Firestore user snapshot error", err);
          setUser(firebaseUser);
          setIsLoading(false);
        });
      } else {
        setUser(null);
        setIsLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubSnapshot) unsubSnapshot();
    };
  }, []);

  const clearError = () => setError(null);

  /**
   * Converts Firebase Auth error codes into user-friendly messages
   */
  const mapAuthError = (err: any): string => {
    let code = err?.code || '';
    const message = err?.message || '';

    // Extract code from message if missing (common in some Firebase environments)
    if (!code && message.includes('auth/')) {
      const match = message.match(/auth\/[a-z0-9-]+/i);
      if (match) code = match[0];
    }
    
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/invalid-login-credentials':
        return 'Invalid email or password. Please check your details and try again.';
      case 'auth/user-not-found':
        return 'No account found with this email. Would you like to sign up?';
      case 'auth/wrong-password':
        return 'Incorrect password. Please try again or reset your password.';
      case 'auth/email-already-in-use':
        return 'This email is already registered. Try signing in instead.';
      case 'auth/weak-password':
        return 'Your password is too weak. Please use at least 6 characters.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/operation-not-allowed':
        return 'Sign-in method is currently disabled.';
      case 'auth/too-many-requests':
        return 'Too many failed attempts. Your account has been temporarily locked for security. Please try again later.';
      case 'auth/network-request-failed':
        return 'Network error. Please check your internet connection and try again.';
      case 'auth/popup-closed-by-user':
        return 'Sign-in was cancelled.';
      case 'auth/user-disabled':
        return 'This account has been disabled. Please contact support.';
      case 'auth/requires-recent-login':
        return 'Please sign in again to perform this sensitive action.';
      default:
        // Final fallback for unexpected errors
        if (message.includes('credential') || message.includes('password') || message.includes('user')) {
          return 'Invalid email or password. Please check your details and try again.';
        }
        return 'An unexpected error occurred. Please check your details and try again.';
    }
  };

  const signUp = async (email: string, password: string, displayName: string): Promise<User> => {
    try {
      setIsLoading(true);
      setError(null);
      const newUser = await signUpWithEmail(email, password, displayName);
      setUser(newUser);
      return newUser;
    } catch (err: any) {
      const friendlyMsg = mapAuthError(err);
      setError(friendlyMsg);
      throw new Error(friendlyMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const signIn = async (email: string, password: string): Promise<User> => {
    try {
      setIsLoading(true);
      setError(null);
      const loggedInUser = await signInWithEmail(email, password);
      setUser(loggedInUser);
      return loggedInUser;
    } catch (err: any) {
      const friendlyMsg = mapAuthError(err);
      setError(friendlyMsg);
      throw new Error(friendlyMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const signInGoogle = async (): Promise<GoogleSignInResult | null> => {
    try {
      setIsLoading(true);
      setError(null);
      const googleResult = await signInWithGoogle();
      if (googleResult?.user) {
        setUser(googleResult.user);
        return googleResult;
      }
      return null;
    } catch (err: any) {
      const friendlyMsg = mapAuthError(err);
      setError(friendlyMsg);
      throw new Error(friendlyMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const resetPassword = async (email: string): Promise<void> => {
    try {
      setError(null);
      await firebaseResetPassword(email);
    } catch (err: any) {
      const friendlyMsg = mapAuthError(err);
      setError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  };

  const logout = async (): Promise<void> => {
    try {
      setUser(null); // Clear locally first for immediate UI update
      await logOut();
    } catch (err: any) {
      setError(err.message || 'Failed to logout');
      throw err;
    }
  };

  const requireAuth = (callback: () => void, initialView: 'login' | 'signup' = 'login') => {
    if (user) {
      callback();
    } else {
      setShowLogin(initialView === 'login');
      setCustomSubtitle(null);
      setAuthModal({ isOpen: true, action: callback });
    }
  };

  const openAuthModal = (initialView: 'login' | 'signup' = 'signup', subtitle?: string) => {
    setShowLogin(initialView === 'login');
    setCustomSubtitle(subtitle || null);
    setAuthModal({ isOpen: true });
  };

  const closeAuthModal = () => {
    setAuthModal({ isOpen: false });
    setCustomSubtitle(null);
  };

  useEffect(() => {
    if (user && authModal.isOpen) {
      setAuthModal({ isOpen: false });
      setCustomSubtitle(null);
      if (authModal.action) authModal.action();
    }
  }, [user]);

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    isAdmin: user?.isAdmin || false,
    signUp,
    signIn,
    signInGoogle,
    resetPassword,
    logout,
    error,
    clearError,
    requireAuth,
    openAuthModal,
    closeAuthModal,
    isAuthModalOpen: authModal.isOpen
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      
      {/* Auth Modal Overlay */}
      {authModal.isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-md">
            <div className="glass-card border-white/10 overflow-hidden shadow-2xl min-h-[300px] flex flex-col justify-center">
              <React.Suspense fallback={
                <div className="p-12 flex flex-col items-center justify-center gap-3">
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs text-muted-foreground font-medium">Loading...</span>
                </div>
              }>
                {showLogin ? (
                  <Login 
                    onToggleView={() => setShowLogin(false)} 
                    onBack={closeAuthModal}
                    isModal 
                  />
                ) : (
                  <Signup 
                    onToggleView={() => setShowLogin(true)} 
                    onBack={closeAuthModal}
                    isModal 
                  />
                )}
              </React.Suspense>
            </div>
            
            <p className="mt-4 text-center text-[10px] text-white/50 font-black uppercase tracking-widest">
              {customSubtitle || (showLogin ? 'Signin Required to access this feature' : 'Create an account to start streaming & earn rewards')}
            </p>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
