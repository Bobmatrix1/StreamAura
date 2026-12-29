import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  User, 
  Mail, 
  Lock, 
  Camera, 
  Building, 
  CreditCard, 
  CheckCircle2, 
  Loader2, 
  ChevronDown,
  LogOut,
  AlertTriangle,
  Eye,
  EyeOff,
  X,
  Gamepad2,
  Tv,
  Film
} from 'lucide-react';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { db, auth, uploadFile } from '../lib/firebase';
import { doc, updateDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { updatePassword, updateProfile, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { fetchBanks, resolveBankAccount } from '../api/paymentApi';
import { API_BASE_URL } from '../api/mediaApi';
import { LoginRequired } from '../components/LoginRequired';
import { AuraCoinIcon } from '../components/AuraCoinIcon';
import type { ViewType } from '../types';

interface Bank {
  name: string;
  code: string;
  slug?: string;
}

interface ProfileProps {
  onNavigate?: (tab: ViewType) => void;
}

const ProfileContent: React.FC<ProfileProps> = ({ onNavigate }) => {
  const { user, logout, resetPassword } = useAuth();
  const { showSuccess, showError } = useToast();

  const [activeTab, setActiveTab] = useState<'info' | 'bank' | 'security'>('info');
  
  // Personal Info State
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [bio, setBio] = useState('');
  const [isUpdatingInfo, setIsUpdatingInfo] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Crop Modal State
  const [cropImage, setCropImage] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);

  // Bank State
  const [availableBanks, setAvailableBanks] = useState<Bank[]>([]);
  const [savedBankDetails, setSavedBankDetails] = useState({ name: '', account: '', bankName: '', bankCode: '', logo: '' });
  const [bankDetails, setBankDetails] = useState({ name: '', account: '', bankName: '', bankCode: '', logo: '' });
  const [isEditingBank, setIsEditingBank] = useState(false);
  const [bankSearch, setBankQuery] = useState('');
  const [showBankDropdown, setShowBankDropdown] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [isSavingBank, setIsSavingBank] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Security State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const isGoogleOnlyUser = Boolean(
    auth.currentUser?.providerData?.some(p => p.providerId === 'google.com') &&
    !auth.currentUser?.providerData?.some(p => p.providerId === 'password')
  );

  // Scroll Lock for Crop Modal
  useEffect(() => {
    if (showCropModal) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [showCropModal]);

  // Load Data
  useEffect(() => {
    if (user?.uid) {
      const unsub = onSnapshot(doc(db, 'users', user.uid), (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.displayName && !isUpdatingInfo) setDisplayName(data.displayName);
          if (data.bio && !isUpdatingInfo) setBio(data.bio);
          if (data.bankDetails) {
            setSavedBankDetails(data.bankDetails);
            if (!isEditingBank) {
              setBankDetails(data.bankDetails);
            }
          }
        }
      });
      return () => unsub();
    }
  }, [user?.uid, isEditingBank, isUpdatingInfo]);

  const hasSavedBank = Boolean(
    savedBankDetails.account && 
    savedBankDetails.account.length === 10 && 
    savedBankDetails.bankName && 
    savedBankDetails.bankCode && 
    savedBankDetails.name
  );

  const handleCancelBankEdit = () => {
    setBankDetails(savedBankDetails);
    setBankQuery('');
    setShowBankDropdown(false);
    setIsEditingBank(false);
  };

  // Reset transient bank edit state when navigating to bank tab
  useEffect(() => {
    if (activeTab === 'bank') {
      if (savedBankDetails.account && savedBankDetails.name && savedBankDetails.bankName && savedBankDetails.bankCode) {
        setBankDetails(savedBankDetails);
        setIsEditingBank(false);
      }
      setBankQuery('');
      setShowBankDropdown(false);
    }
  }, [activeTab, savedBankDetails]);

  // Load Banks
  useEffect(() => {
    const loadBanks = async () => {
      try {
        const result = await fetchBanks();
        if (result.status && Array.isArray(result.data)) {
          setAvailableBanks(result.data);
        }
      } catch (err) {}
    };
    loadBanks();
  }, []);

  // Bank Dropdown Click Outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowBankDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Bank Resolution
  useEffect(() => {
    if (bankDetails.account.length === 10 && bankDetails.bankCode && !bankDetails.name) {
      const resolve = async () => {
        setIsResolving(true);
        try {
          const result = await resolveBankAccount(bankDetails.account, bankDetails.bankCode);
          if (result.status && result.data?.account_name) {
            setBankDetails(prev => ({ ...prev, name: result.data.account_name }));
            showSuccess("Account verified!");
          } else {
            showError("Could not verify account.");
            setBankDetails(prev => ({ ...prev, name: '' }));
          }
        } catch (err) {
          showError("Verification failed.");
          setBankDetails(prev => ({ ...prev, name: '' }));
        } finally {
          setIsResolving(false);
        }
      };
      resolve();
    } else if (bankDetails.account.length < 10 && bankDetails.name) {
      setBankDetails(prev => ({ ...prev, name: '' }));
    }
  }, [bankDetails.account, bankDetails.bankCode]);

  const handleUpdateInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return showError("Display name is required");
    
    setIsUpdatingInfo(true);
    try {
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName });
      }
      await updateDoc(doc(db, 'users', user!.uid), {
        displayName,
        bio,
        updatedAt: serverTimestamp()
      });
      showSuccess("Profile updated successfully!");
    } catch (err: any) {
      showError(err.message || "Failed to update profile");
    } finally {
      setIsUpdatingInfo(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      return showError("Image must be less than 5MB");
    }

    setCropFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setCropImage(reader.result as string);
      setZoom(1);
      setPosition({ x: 0, y: 0 });
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({ 
        x: e.touches[0].clientX - position.x, 
        y: e.touches[0].clientY - position.y 
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    setPosition({
      x: e.touches[0].clientX - dragStart.x,
      y: e.touches[0].clientY - dragStart.y
    });
  };

  const handleCropAndUpload = async () => {
    if (!cropImage || !cropFile) return;
    
    setIsUploadingPhoto(true);
    setShowCropModal(false);

    try {
      const img = new Image();
      img.src = cropImage;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error("Could not get canvas context");

      const size = 300;
      canvas.width = size;
      canvas.height = size;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, size, size);

      const imgWidth = img.width;
      const imgHeight = img.height;
      const minDimension = Math.min(imgWidth, imgHeight);
      
      const scale = (size / minDimension) * zoom;
      const drawWidth = imgWidth * scale;
      const drawHeight = imgHeight * scale;
      
      const workspaceSize = 288;
      const scaleOffset = size / workspaceSize;
      
      const x = (size - drawWidth) / 2 + (position.x * scaleOffset);
      const y = (size - drawHeight) / 2 + (position.y * scaleOffset);

      ctx.drawImage(img, x, y, drawWidth, drawHeight);

      canvas.toBlob(async (blob) => {
        if (!blob) {
          showError("Failed to crop image");
          setIsUploadingPhoto(false);
          return;
        }

        const finalFile = new File([blob], `cropped_${cropFile.name.split('.')[0]}.jpg`, { type: 'image/jpeg' });
        
        try {
          const oldPhotoURL = user?.photoURL;
          const oldOriginalURL = (user as any)?.originalPhotoURL as string | undefined;

          const [photoURL, originalPhotoURL] = await Promise.all([
            uploadFile(finalFile, `avatars/${user!.uid}`),
            uploadFile(cropFile, `avatars_original/${user!.uid}`),
          ]);
          if (auth.currentUser) {
            await updateProfile(auth.currentUser, { photoURL });
          }
          await updateDoc(doc(db, 'users', user!.uid), { photoURL, originalPhotoURL });

          // Clean up previous avatar/original from storage to save space
          const urlsToDelete = Array.from(new Set([oldPhotoURL, oldOriginalURL].filter(Boolean))) as string[];
          for (const oldUrl of urlsToDelete) {
            try {
              const token = await auth.currentUser?.getIdToken();
              await fetch(`${API_BASE_URL}/api/cinema/delete-asset`, {
                method: 'POST',
                headers: { 
                  'Content-Type': 'application/json',
                  ...(token ? { 'Authorization': `Bearer ${token}` } : {})
                },
                body: JSON.stringify({ url: oldUrl })
              });
            } catch (delErr) {
              console.warn("Failed to delete old avatar from storage:", delErr);
            }
          }

          showSuccess("Photo uploaded successfully!");
        } catch (err: any) {
          showError("Failed to upload photo");
        } finally {
          setIsUploadingPhoto(false);
          setCropImage(null);
          setCropFile(null);
        }
      }, 'image/jpeg', 0.9);

    } catch (err: any) {
      console.error(err);
      showError("Error processing image");
      setIsUploadingPhoto(false);
    }
  };

  const handleUploadFullImage = async () => {
    if (!cropFile) return;
    setIsUploadingPhoto(true);
    setShowCropModal(false);

    try {
      const oldPhotoURL = user?.photoURL;
      const oldOriginalURL = (user as any)?.originalPhotoURL as string | undefined;

      const photoURL = await uploadFile(cropFile, `avatars/${user!.uid}`);
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { photoURL });
      }
      await updateDoc(doc(db, 'users', user!.uid), { photoURL, originalPhotoURL: photoURL });

      const urlsToDelete = Array.from(new Set([oldPhotoURL, oldOriginalURL].filter(Boolean))) as string[];
      for (const oldUrl of urlsToDelete) {
        if (oldUrl === photoURL) continue;
        try {
          const token = await auth.currentUser?.getIdToken();
          await fetch(`${API_BASE_URL}/api/cinema/delete-asset`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
            body: JSON.stringify({ url: oldUrl })
          });
        } catch (delErr) {
          console.warn("Failed to delete old avatar from storage:", delErr);
        }
      }

      showSuccess("Full photo uploaded successfully!");
    } catch (err: any) {
      showError("Failed to upload photo");
    } finally {
      setIsUploadingPhoto(false);
      setCropImage(null);
      setCropFile(null);
    }
  };

  const handleSaveBank = async () => {
    if (!bankDetails.name || !bankDetails.bankName || !bankDetails.bankCode || bankDetails.account.length !== 10) {
      return showError("Please select a bank and verify your 10-digit account details first");
    }

    setIsSavingBank(true);
    try {
      await updateDoc(doc(db, 'users', user!.uid), { bankDetails });
      setSavedBankDetails(bankDetails);
      setIsEditingBank(false);
      setBankQuery('');
      showSuccess("Bank details saved successfully!");
    } catch (err: any) {
      showError("Failed to save bank details");
    } finally {
      setIsSavingBank(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) return showError("Passwords do not match");
    if (newPassword.length < 6) return showError("Password must be at least 6 characters");

    setIsUpdatingPassword(true);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.email) throw new Error("No user found");

      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      
      showSuccess("Password updated successfully!");
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      showError(err.message || "Failed to update password");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!user?.email) return showError("No email associated with this account");
    setIsSendingReset(true);
    try {
      await resetPassword(user.email);
      showSuccess("Password reset instructions sent to " + user.email);
    } catch (err: any) {
      showError(err.message || "Failed to send reset email");
    } finally {
      setIsSendingReset(false);
    }
  };

  const filteredBanks = availableBanks.filter(b => {
    if (bankSearch) return b.name.toLowerCase().includes(bankSearch.toLowerCase());
    return true;
  });

  const handleSelectBank = (bank: Bank) => {
    setBankDetails(prev => ({ ...prev, bankName: bank.name, bankCode: bank.code, name: '' }));
    setBankQuery(bank.name);
    setShowBankDropdown(false);
  };

  const handleTabSwitch = (newTab: 'info' | 'bank' | 'security') => {
    if (activeTab === 'security' && newTab !== 'security') {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
    }
    if (activeTab === 'bank' && newTab !== 'bank') {
      setIsEditingBank(false);
      setBankDetails(savedBankDetails);
      setBankQuery(savedBankDetails.bankName || '');
      setShowBankDropdown(false);
    }
    setActiveTab(newTab);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      {/* Header Profile Section */}
      <div className="relative p-8 rounded-3xl bg-gradient-to-br from-blue-600/10 via-purple-600/10 to-indigo-600/10 dark:from-blue-600/20 dark:to-purple-600/20 border border-slate-200 dark:border-white/10 overflow-hidden shadow-2xl">
         <div className="absolute top-0 right-0 p-4 flex items-center gap-2">
            <Badge className="bg-gradient-to-r from-emerald-500/20 via-teal-500/20 to-cyan-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 px-3.5 py-1.5 text-[9px] font-black uppercase tracking-[0.15em] shadow-lg shadow-emerald-500/10 backdrop-blur-md flex items-center gap-1.5 rounded-full">
               <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 animate-pulse" />
               Active Member
            </Badge>
         </div>
         
         <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
            <div className="relative group">
               <div className="w-32 h-32 rounded-full border-4 border-slate-200 dark:border-white/10 overflow-hidden shadow-2xl relative">
                  {user?.photoURL ? (
                    <img src={user.photoURL} alt={displayName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                       <User className="w-12 h-12 text-white/50" />
                    </div>
                  )}
                  {isUploadingPhoto && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                       <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
                    </div>
                  )}
               </div>
               <label className="absolute bottom-0 right-0 p-2 bg-blue-500 rounded-full text-white cursor-pointer shadow-lg hover:bg-blue-400 transition-all transform hover:scale-110 active:scale-95 group-hover:scale-110">
                  <Camera className="w-4 h-4" />
                  <input type="file" className="hidden" accept="image/*" onChange={handleFileSelect} disabled={isUploadingPhoto} />
               </label>
            </div>

            <div className="text-center md:text-left space-y-2">
               <h1 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{displayName || 'Aura User'}</h1>
               <p className="text-xs text-blue-600 dark:text-blue-300 font-bold uppercase tracking-[0.2em] opacity-80">{user?.email}</p>
               <div className="flex flex-wrap justify-center md:justify-start gap-3 pt-2">
                  <Badge variant="outline" className="bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-white/60 text-[9px] font-black uppercase tracking-widest px-3">
                     Joined {new Date(user?.createdAt || Date.now()).toLocaleDateString()}
                  </Badge>
                  <Badge variant="outline" className="bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-white/60 text-[9px] font-black uppercase tracking-widest px-3">
                     Aura ID: {user?.uid.substring(0, 8).toUpperCase()}
                  </Badge>
               </div>
            </div>
         </div>

         {/* Stats Preview */}
         <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 pt-8 border-t border-slate-200 dark:border-white/10">
            <div className="text-center md:text-left">
               <p className="text-[8px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest mb-1">Referral Balance</p>
               <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">₦{user?.referralBalance?.toLocaleString() || 0}</p>
            </div>
            <div className="text-center md:text-left border-l border-slate-200 dark:border-white/5 pl-4">
               <p className="text-[8px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest mb-1">Network Size</p>
               <p className="text-lg font-black text-blue-600 dark:text-blue-400">{user?.referredCount || 0} Users</p>
            </div>
            <div className="text-center md:text-left border-l border-slate-200 dark:border-white/5 pl-4">
               <p className="text-[8px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-widest mb-1 flex items-center justify-center md:justify-start gap-1">
                  AuraCoin
               </p>
               <div className="flex items-center justify-center md:justify-start gap-1.5">
                  <AuraCoinIcon size="sm" className="w-4 h-4" />
                  <p className="text-lg font-black text-amber-600 dark:text-amber-400">
                     {(user?.auraCoins ?? user?.auraCoin ?? user?.bonusBalance ?? 0).toLocaleString()}
                  </p>
               </div>
            </div>
            <div className="text-center md:text-left border-l border-slate-200 dark:border-white/5 pl-4">
               <p className="text-[8px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest mb-1">Status</p>
               <p className={`text-lg font-black ${user?.isAdmin ? 'text-rose-500' : 'text-slate-500'}`}>{user?.isAdmin ? 'ADMIN' : 'MEMBER'}</p>
            </div>
         </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-wrap gap-2 p-1 bg-slate-100 dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10">
         {[
           { id: 'info', label: 'Personal Info', icon: User, activeClass: 'bg-blue-500 text-white shadow-lg shadow-blue-500/20' },
           { id: 'bank', label: 'Bank Details', icon: Building, activeClass: 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' },
           { id: 'security', label: 'Security & Privacy', icon: Lock, activeClass: 'bg-rose-500 text-white shadow-lg shadow-rose-500/20' }
         ].map(tab => (
           <button
             key={tab.id}
             onClick={() => handleTabSwitch(tab.id as any)}
             className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
               activeTab === tab.id 
               ? tab.activeClass 
               : 'text-slate-500 dark:text-white/40 hover:bg-slate-200 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
             }`}
           >
             <tab.icon className="w-3.5 h-3.5" />
             {tab.label}
           </button>
         ))}
      </div>

      <AnimatePresence mode="wait">
         {activeTab === 'info' && (
           <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
              {/* AuraCoin Rewards & Utility Card */}
              <Card className="glass-card p-6 md:p-8 border-amber-500/20 bg-gradient-to-br from-amber-500/5 via-orange-500/5 to-purple-500/5 dark:from-amber-500/10 dark:via-orange-500/5 dark:to-purple-500/10 shadow-2xl relative overflow-hidden">
                 <div className="absolute -right-8 -top-8 w-36 h-36 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
                 <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                    <div className="flex items-start gap-4">
                       <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shadow-lg shadow-amber-500/10 shrink-0">
                          <AuraCoinIcon size="lg" className="w-8 h-8" />
                       </div>
                       <div className="space-y-1">
                          <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">AuraCoin Balance & Utility</h3>
                          <p className="text-xs text-slate-600 dark:text-white/70 leading-relaxed max-w-xl">
                             AuraCoins are accumulated from the <span className="font-bold text-amber-600 dark:text-amber-400">Game Room</span> and can be used to stream exclusive series or create and host your own <span className="font-bold text-blue-500 dark:text-blue-400">Virtual Cinema Rooms</span>.
                          </p>
                       </div>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0">
                       <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 w-full sm:w-auto justify-center">
                          <AuraCoinIcon size="md" className="w-5 h-5" />
                          <div className="text-left">
                             <p className="text-[8px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-wider">AuraCoin Balance</p>
                             <p className="text-base font-black text-amber-600 dark:text-amber-400">
                                {(user?.auraCoins ?? user?.auraCoin ?? user?.bonusBalance ?? 0).toLocaleString()} <span className="text-[10px] font-bold">COINS</span>
                             </p>
                          </div>
                       </div>
                       {onNavigate && (
                          <div className="flex gap-2 w-full sm:w-auto">
                             <Button 
                                onClick={() => onNavigate('games')}
                                size="sm"
                                className="flex-1 sm:flex-none h-11 px-4 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black uppercase tracking-widest text-[9px] rounded-xl shadow-lg shadow-amber-500/20 flex items-center gap-1.5"
                             >
                                <Gamepad2 className="w-3.5 h-3.5" />
                                Game Room
                             </Button>
                             <Button 
                                onClick={() => onNavigate('cinema')}
                                size="sm"
                                variant="outline"
                                className="flex-1 sm:flex-none h-11 px-4 border-amber-500/30 hover:bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black uppercase tracking-widest text-[9px] rounded-xl flex items-center gap-1.5"
                             >
                                <Film className="w-3.5 h-3.5" />
                                Cinema Room
                             </Button>
                          </div>
                       )}
                    </div>
                 </div>

                 {/* Perks Grid */}
                 <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 pt-6 border-t border-amber-500/10 text-slate-700 dark:text-white/80">
                    <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-500/5 dark:bg-white/5 border border-slate-200 dark:border-white/5">
                       <div className="p-1.5 rounded-lg bg-yellow-500/10 text-yellow-500"><Gamepad2 className="w-4 h-4" /></div>
                       <div>
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-900 dark:text-white">Accumulate In Games</p>
                          <p className="text-[9px] text-slate-500 dark:text-white/50">Win matches and score in game rooms</p>
                       </div>
                    </div>
                    <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-500/5 dark:bg-white/5 border border-slate-200 dark:border-white/5">
                       <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-500"><Tv className="w-4 h-4" /></div>
                       <div>
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-900 dark:text-white">Watch Series</p>
                          <p className="text-[9px] text-slate-500 dark:text-white/50">Unlock exclusive episodes & seasons</p>
                       </div>
                    </div>
                    <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-500/5 dark:bg-white/5 border border-slate-200 dark:border-white/5">
                       <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-500"><Film className="w-4 h-4" /></div>
                       <div>
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-900 dark:text-white">Create Cinema Rooms</p>
                          <p className="text-[9px] text-slate-500 dark:text-white/50">Host private rooms & watch parties</p>
                       </div>
                    </div>
                 </div>
              </Card>
              <Card className="glass-card p-8 border-slate-200 dark:border-white/10 shadow-2xl">
                 <div className="flex items-center gap-3 mb-8 pb-4 border-b border-slate-200 dark:border-white/5">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500 border border-blue-500/20">
                       <User className="w-5 h-5 text-blue-500" />
                    </div>
                    <div>
                       <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Edit Basic Details</h2>
                       <p className="text-[9px] text-slate-500 dark:text-white/40 font-bold uppercase tracking-widest">Visible across the Aura ecosystem</p>
                    </div>
                 </div>

                 <form onSubmit={handleUpdateInfo} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                       <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest px-1">Display Name</label>
                          <div className="relative">
                             <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-white/20" />
                             <input 
                               type="text" 
                               value={displayName}
                               onChange={e => setDisplayName(e.target.value)}
                               placeholder="What should we call you?"
                               className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-bold outline-none focus:border-blue-500/50 text-slate-900 dark:text-white" 
                             />
                          </div>
                       </div>
                       <div className="space-y-2 opacity-60">
                          <label className="text-[10px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest px-1">Email Address (Locked)</label>
                          <div className="relative">
                             <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-white/20" />
                             <input 
                               type="email" 
                               value={user?.email || ''} 
                               disabled 
                               className="w-full bg-slate-100/50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-bold cursor-not-allowed text-slate-500 dark:text-white/40" 
                             />
                          </div>
                       </div>
                    </div>

                    <div className="space-y-2">
                       <label className="text-[10px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest px-1">Short Bio</label>
                       <textarea 
                         value={bio}
                         onChange={e => setBio(e.target.value)}
                         placeholder="Tell the community a bit about yourself..."
                         rows={4}
                         className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-4 px-4 text-sm font-bold outline-none focus:border-blue-500/50 text-slate-900 dark:text-white resize-none"
                       />
                    </div>

                    <div className="flex justify-end pt-4">
                       <Button 
                         type="submit" 
                         disabled={isUpdatingInfo} 
                         className="h-12 px-10 gradient-bg rounded-xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-blue-500/20"
                       >
                          {isUpdatingInfo ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Save Changes'}
                       </Button>
                    </div>
                 </form>
              </Card>
           </motion.div>
         )}
         {activeTab === 'bank' && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
               <Card className="glass-card p-8 border-slate-200 dark:border-white/10 shadow-2xl overflow-visible">
                  <div className="flex items-center justify-between mb-8 pb-4 border-b border-slate-200 dark:border-white/5">
                     <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 border border-emerald-500/20">
                           <Building className="w-5 h-5 text-emerald-500" />
                        </div>
                        <div>
                           <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Payout Configuration</h2>
                           <p className="text-[9px] text-slate-500 dark:text-white/40 font-bold uppercase tracking-widest">Where your earnings go</p>
                        </div>
                     </div>
                     {hasSavedBank && isEditingBank && (
                        <Button
                           type="button"
                           variant="ghost"
                           size="sm"
                           onClick={handleCancelBankEdit}
                           className="text-slate-500 hover:text-slate-900 dark:text-white/40 dark:hover:text-white text-[10px] font-black uppercase tracking-widest"
                        >
                           Cancel
                        </Button>
                     )}
                  </div>

                  {hasSavedBank && !isEditingBank ? (
                     <div className="p-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-6 group">
                        <div className="flex items-center gap-4">
                           <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 border border-emerald-500/20 shrink-0">
                              <Building className="w-7 h-7" />
                           </div>
                           <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                 <Badge className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full">
                                    Verified Payout Account
                                 </Badge>
                              </div>
                              <p className="text-base font-black text-slate-900 dark:text-white uppercase">{savedBankDetails.bankName}</p>
                              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold tracking-wider font-mono">
                                 {savedBankDetails.account} • {savedBankDetails.name}
                              </p>
                           </div>
                        </div>
                        <Button 
                           variant="ghost" 
                           onClick={() => {
                              setBankDetails(savedBankDetails);
                              setBankQuery(savedBankDetails.bankName);
                              setIsEditingBank(true);
                           }}
                           className="text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 text-xs font-black uppercase tracking-widest px-5 h-11 rounded-xl border border-emerald-500/20 shrink-0"
                        >
                           Edit Bank Details
                        </Button>
                     </div>
                  ) : (
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        <div className="space-y-6">
                           <div className="space-y-2">
                              <label className="text-[10px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest px-1">Account Number</label>
                              <div className="relative">
                                 <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-white/20" />
                                 <input 
                                   type="text"
                                   inputMode="numeric"
                                   maxLength={10}
                                   value={bankDetails.account}
                                   onChange={e => {
                                      const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
                                      setBankDetails(prev => ({ 
                                        ...prev, 
                                        account: val,
                                        name: val.length !== 10 ? '' : (val !== prev.account ? '' : prev.name)
                                      }));
                                   }}
                                   placeholder="10 Digits"
                                   className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-black outline-none focus:border-emerald-500/50 text-slate-900 dark:text-white" 
                                 />
                                 {isResolving && (
                                   <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                      <Loader2 className="w-4 h-4 text-emerald-500 animate-spin" />
                                    </div>
                                 )}
                              </div>
                           </div>

                           <div className="space-y-2 relative" ref={dropdownRef}>
                              <label className="text-[10px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest px-1">Bank Name</label>
                              <div className="relative">
                                 <Building className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-white/20" />
                                 <input 
                                   type="text" 
                                   value={bankSearch || bankDetails.bankName}
                                   onFocus={() => setShowBankDropdown(true)}
                                   onChange={e => {
                                      setBankQuery(e.target.value);
                                      setBankDetails(prev => ({ ...prev, bankName: e.target.value, bankCode: '', name: '' }));
                                      setShowBankDropdown(true);
                                   }}
                                   placeholder="Search bank..."
                                   className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-14 text-sm font-bold outline-none focus:border-emerald-500/50 text-slate-900 dark:text-white" 
                                 />
                                 <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                                    {(bankSearch || bankDetails.bankName) && (
                                      <button 
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setBankQuery('');
                                          setBankDetails(prev => ({ ...prev, bankName: '', bankCode: '', name: '' }));
                                        }}
                                        className="p-1 hover:bg-slate-200 dark:hover:bg-white/10 rounded-full text-slate-400 dark:text-white/40 hover:text-slate-700 dark:hover:text-white transition-colors"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    <button 
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setShowBankDropdown(!showBankDropdown);
                                      }}
                                      className="p-1 hover:bg-slate-200 dark:hover:bg-white/10 rounded-full text-slate-400 dark:text-white/40 hover:text-slate-700 dark:hover:text-white transition-colors"
                                    >
                                      <ChevronDown className={`w-4 h-4 transition-transform ${showBankDropdown ? 'rotate-180' : ''}`} />
                                    </button>
                                 </div>
                              </div>

                              <AnimatePresence>
                                 {showBankDropdown && (
                                   <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 5 }} className="absolute z-[100] left-0 right-0 mt-2 bg-card border border-slate-200 dark:border-white/10 rounded-xl shadow-2xl overflow-hidden max-h-48 overflow-y-auto custom-scrollbar animate-in fade-in-50 slide-in-from-top-2">
                                      {filteredBanks.map((bank, index) => (
                                        <button 
                                          key={`${bank.code}-${index}`}
                                          onClick={() => handleSelectBank(bank)}
                                          className="w-full text-left px-4 py-3 text-xs font-bold text-slate-700 dark:text-white/80 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-white transition-colors flex items-center gap-3 border-b border-slate-100 dark:border-white/5 last:border-0"
                                        >
                                           <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-white/5 flex items-center justify-center text-[8px] font-black uppercase overflow-hidden">
                                              {bank.slug ? (
                                                <img src={`https://raw.githubusercontent.com/iam-kevin/nigerian-banks-logos/master/logos/${bank.slug}.png`} alt="" onError={(e) => (e.target as any).style.display='none'} />
                                              ) : bank.name.substring(0, 2)}
                                           </div>
                                           {bank.name}
                                        </button>
                                      ))}
                                      {filteredBanks.length === 0 && <div className="p-4 text-center text-[10px] font-black text-slate-500 dark:text-white/20 uppercase tracking-widest">No banks found</div>}
                                   </motion.div>
                                 )}
                              </AnimatePresence>
                           </div>

                           <div className="space-y-2">
                              <label className="text-[10px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest px-1">Account Name</label>
                              <div className="relative">
                                 <input 
                                   value={bankDetails.name} 
                                   readOnly 
                                   placeholder="Verifies automatically..." 
                                   className="w-full bg-slate-100/50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 rounded-xl py-3.5 px-4 text-sm font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-tight cursor-not-allowed" 
                                 />
                                 {bankDetails.name && <CheckCircle2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-500" />}
                              </div>
                           </div>
                        </div>

                        <div className="flex flex-col justify-between">
                           <div className="p-6 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-4">
                              <div className="flex items-center gap-2 text-amber-500">
                                 <AlertTriangle className="w-4 h-4" />
                                 <span className="text-[10px] font-black uppercase tracking-widest">Payout Safety Info</span>
                              </div>
                              <p className="text-[10px] text-amber-700 dark:text-amber-200/60 font-medium leading-relaxed uppercase tracking-tight">
                                 Ensure your bank details are correct. StreamAura is not responsible for funds sent to incorrect accounts. Transfers are typically processed within 24 hours.
                              </p>
                           </div>

                           <div className="flex gap-3 pt-6">
                              {hasSavedBank && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  onClick={handleCancelBankEdit}
                                  className="flex-1 h-14 rounded-2xl font-black uppercase tracking-widest text-[10px] border-slate-200 dark:border-white/10 text-slate-500 dark:text-white/60 hover:text-slate-900 dark:hover:text-white"
                                >
                                  Cancel Changes
                                </Button>
                              )}
                              <Button 
                                onClick={handleSaveBank}
                                disabled={!bankDetails.name || !bankDetails.bankName || !bankDetails.bankCode || bankDetails.account.length !== 10 || isResolving || isSavingBank}
                                className={`${hasSavedBank ? 'flex-[2]' : 'w-full'} h-14 gradient-bg rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-emerald-500/10 disabled:opacity-50`}
                              >
                                 {isSavingBank ? <Loader2 className="w-6 h-6 animate-spin" /> : 'Secure & Save Bank Info'}
                              </Button>
                           </div>
                        </div>
                     </div>
                  )}
               </Card>
            </motion.div>
         )}

         {activeTab === 'security' && (
           <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
              <Card className="glass-card p-8 border-slate-200 dark:border-white/10 shadow-2xl">
                 <div className="flex items-center gap-3 mb-8 pb-4 border-b border-slate-200 dark:border-white/5">
                    <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-500 border border-rose-500/20">
                       <Lock className="w-5 h-5 text-rose-500" />
                    </div>
                    <div>
                       <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Security & Auth</h2>
                       <p className="text-[9px] text-slate-500 dark:text-white/40 font-bold uppercase tracking-widest">Secure your account credentials</p>
                    </div>
                 </div>

                 {isGoogleOnlyUser ? (
                    <div className="space-y-6 max-w-lg">
                       <div className="p-6 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3">
                          <div className="flex items-center gap-3">
                             <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
                                <Lock className="w-5 h-5" />
                             </div>
                             <div>
                                <p className="text-sm font-black text-slate-900 dark:text-white uppercase">Google OAuth Account</p>
                                <p className="text-[10px] text-muted-foreground font-bold">{user?.email}</p>
                             </div>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-white/70 leading-relaxed">
                             Your StreamAura account is authenticated securely via Google Sign-In. You do not need a separate password. If you want to set a custom email password, request a password setup link below.
                          </p>
                       </div>

                       <Button 
                         type="button"
                         onClick={handleSendResetEmail}
                         disabled={isSendingReset}
                         className="h-12 px-8 bg-rose-500 hover:bg-rose-400 text-white rounded-xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-rose-500/20"
                       >
                          {isSendingReset ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Send Password Setup Link to Email'}
                       </Button>
                    </div>
                 ) : (
                    <form onSubmit={handleChangePassword} className="space-y-6 max-w-lg">
                       <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest px-1">Current Password</label>
                          <div className="relative">
                             <input 
                               type={showCurrentPassword ? "text" : "password"} 
                               required
                               value={currentPassword}
                               onChange={e => setCurrentPassword(e.target.value)}
                               className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-3.5 pl-4 pr-11 text-sm font-bold outline-none focus:border-rose-500/50 text-slate-900 dark:text-white" 
                             />
                             <button 
                               type="button" 
                               onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                               className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-white/20 hover:text-slate-700 dark:hover:text-white transition-colors"
                             >
                                {showCurrentPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                             </button>
                          </div>
                       </div>

                       <div className="space-y-2 pt-2">
                          <label className="text-[10px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest px-1">New Secure Password</label>
                          <div className="relative">
                             <input 
                               type={showNewPassword ? "text" : "password"} 
                               required
                               value={newPassword}
                               onChange={e => setNewPassword(e.target.value)}
                               className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-3.5 pl-4 pr-11 text-sm font-bold outline-none focus:border-rose-500/50 text-slate-900 dark:text-white" 
                             />
                             <button 
                               type="button" 
                               onClick={() => setShowNewPassword(!showNewPassword)}
                               className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-white/20 hover:text-slate-700 dark:hover:text-white transition-colors"
                             >
                                {showNewPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                             </button>
                          </div>
                       </div>

                       <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase text-slate-500 dark:text-white/40 tracking-widest px-1">Confirm New Password</label>
                          <div className="relative">
                             <input 
                               type={showConfirmPassword ? "text" : "password"} 
                               required
                               value={confirmPassword}
                               onChange={e => setConfirmPassword(e.target.value)}
                               className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-3.5 pl-4 pr-11 text-sm font-bold outline-none focus:border-rose-500/50 text-slate-900 dark:text-white" 
                             />
                             <button 
                               type="button" 
                               onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                               className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-white/20 hover:text-slate-700 dark:hover:text-white transition-colors"
                             >
                                {showConfirmPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                             </button>
                          </div>
                       </div>

                       <div className="pt-4 flex items-center gap-4">
                          <Button 
                            type="submit" 
                            disabled={isUpdatingPassword}
                            className="h-12 px-10 bg-rose-500 hover:bg-rose-400 text-white rounded-xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-rose-500/20"
                          >
                             {isUpdatingPassword ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Update Access Credentials'}
                          </Button>
                          <button
                            type="button"
                            onClick={handleSendResetEmail}
                            disabled={isSendingReset}
                            className="text-[10px] font-black uppercase tracking-wider text-muted-foreground hover:text-primary transition-colors"
                          >
                            Forgot Password?
                          </button>
                       </div>
                    </form>
                 )}
              </Card>
           </motion.div>
         )}
      </AnimatePresence>

      <div className="flex justify-center pt-8">
         <Button onClick={logout} variant="ghost" className="text-slate-500 hover:text-red-500 dark:text-white/40 dark:hover:text-red-400 hover:bg-red-500/10 text-[10px] font-black uppercase tracking-[0.2em]">
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out of Aura
         </Button>
      </div>

      {showCropModal && cropImage && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-md glass-card border-white/10 p-6 space-y-6 flex flex-col items-center">
            <div className="text-center space-y-1">
              <h3 className="text-lg font-black text-white uppercase tracking-tight">Adjust Profile Photo</h3>
              <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">Drag to position, use slider to zoom</p>
            </div>

            {/* Crop Workspace */}
            <div 
              className="w-72 h-72 rounded-full border-4 border-white/20 overflow-hidden relative bg-zinc-950 flex items-center justify-center select-none cursor-grab active:cursor-grabbing"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleMouseUp}
            >
              <img 
                src={cropImage} 
                alt="Preview" 
                draggable={false}
                className="max-w-none origin-center pointer-events-none select-none"
                style={{
                  transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})`,
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain'
                }}
              />
              <div className="absolute inset-0 rounded-full border border-dashed border-blue-500/50 pointer-events-none" />
            </div>

            {/* Zoom Control */}
            <div className="w-full space-y-2">
              <div className="flex justify-between text-[9px] font-black uppercase text-white/40 tracking-widest px-1">
                <span>Zoom</span>
                <span>{Math.round(zoom * 100)}%</span>
              </div>
              <input 
                type="range" 
                min="1" 
                max="3" 
                step="0.05" 
                value={zoom} 
                onChange={e => setZoom(parseFloat(e.target.value))}
                className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-4 w-full">
              <Button 
                variant="outline" 
                onClick={() => {
                  setShowCropModal(false);
                  setCropImage(null);
                  setCropFile(null);
                }}
                className="flex-1 rounded-xl h-11 border-white/10 text-xs font-black uppercase tracking-widest hover:bg-white/5"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleCropAndUpload}
                className="flex-1 rounded-xl h-11 bg-blue-600 hover:bg-blue-500 text-xs font-black uppercase tracking-widest"
              >
                Save Cropped
              </Button>
            </div>
            <Button
              variant="outline"
              onClick={handleUploadFullImage}
              className="w-full -mt-3 rounded-xl h-10 border-white/10 text-[11px] font-bold uppercase tracking-wider text-cyan-300 hover:bg-cyan-500/10"
            >
              Upload Full Original (No Crop)
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

const Profile: React.FC<ProfileProps> = (props) => {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return (
      <LoginRequired
        title="My Profile"
        description="Sign in to customize your profile, manage bank details, and secure your account."
        icon={User}
      />
    );
  }
  return <ProfileContent {...props} />;
};

export default Profile;
