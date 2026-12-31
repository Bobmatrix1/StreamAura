import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Store, 
  DollarSign, 
  ShoppingBag, 
  TrendingUp, 
  Plus, 
  Trash2, 
  Edit3, 
  Upload, 
  Loader2, 
  AlertCircle, 
  Percent, 
  Banknote,
  Building,
  UserCheck,
  CreditCard,
  CheckCircle2,
  Check,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  X,
  Truck,
  PackageCheck,
  XCircle,
  Clock,
  Phone,
  MapPin,
  Star,
  Copy,
  Search,
  ChefHat,
  Receipt,
  ArrowUpRight,
  ArrowDownLeft,
  Eye,
  ShieldCheck,
  Share2,
  ExternalLink,
  ImageIcon,
  Globe,
  Sparkles,
  PackagePlus,
  Tag
} from 'lucide-react';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { 
  db, 
  uploadFile, 
  auth, 
  deleteProduct, 
  deleteCloudflareAsset, 
  updateOrderStatus,
  type Vendor, 
  type Order 
} from '../lib/firebase';
import { 
  collection, 
  query, 
  where, 
  addDoc, 
  updateDoc, 
  setDoc,
  doc, 
  deleteDoc,
  onSnapshot,
  getDocs,
  limit
} from 'firebase/firestore';
import { API_BASE_URL } from '../api/mediaApi';
import { fetchBanks, resolveBankAccount } from '../api/paymentApi';
import { CustomPlatformDropdown } from '../components/ui/CustomPlatformDropdown';
import { STORE_CATEGORIES } from '../types';
import { 
  LAGOS_LOCATIONS, 
  LAGOS_LOCATION_CATEGORIES, 
  searchLagosLocations,
  type LocationItem
} from '../lib/locations';

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  slashPrice?: number;
  image: string;
  category: string;
  vendorId: string;
  available: boolean;
  stockStatus?: 'in_stock' | 'out_of_stock' | 'restocking';
  quantity?: number;
  deliveryTime?: string;
  rating?: number;
  reviewCount?: number;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  tags?: string[];
  salesCount?: number;
  createdAt?: number;
  updatedAt?: number;
}

interface VendorFilterDropdownProps {
  selectedVendor: string;
  onSelectVendor: (vendorId: string) => void;
  vendors: Vendor[];
  totalAllCount?: number;
  countLabel?: string;
  getItemCount?: (vendorId: string) => number;
  currentUserId?: string;
  className?: string;
  variant?: 'gold' | 'default';
  labelPrefix?: string;
}

const VendorFilterCustomDropdown: React.FC<VendorFilterDropdownProps> = ({
  selectedVendor,
  onSelectVendor,
  vendors,
  totalAllCount,
  countLabel = '',
  getItemCount,
  currentUserId,
  className = '',
  variant = 'default',
  labelPrefix = 'Vendor:'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const selectedVendorObj = vendors.find(v => v.id === selectedVendor);
  const selectedName = selectedVendor === 'all' 
    ? 'All Vendors'
    : (selectedVendor === currentUserId ? 'My Personal Store' : (selectedVendorObj?.name || selectedVendor));

  const isGold = variant === 'gold';

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-all ${
          isGold
            ? 'bg-amber-500/10 hover:bg-amber-500/20 dark:bg-black/70 dark:hover:bg-black/90 border border-amber-500/40 text-amber-900 dark:text-amber-300 shadow-lg shadow-amber-500/5'
            : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white'
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          <Store className={`w-3.5 h-3.5 shrink-0 ${isGold ? 'text-amber-600 dark:text-amber-400' : 'text-primary'}`} />
          <span className="text-[9px] uppercase tracking-wider text-slate-500 dark:text-muted-foreground font-black hidden sm:inline">
            {labelPrefix}
          </span>
          <span className="truncate font-black">{selectedName}</span>
          {selectedVendor === 'all' && totalAllCount !== undefined && (
            <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-black shrink-0 ${isGold ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300' : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-white'}`}>
              {totalAllCount}
            </span>
          )}
          {selectedVendor !== 'all' && getItemCount && (
            <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-black shrink-0 ${isGold ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300' : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-white'}`}>
              {getItemCount(selectedVendor)}
            </span>
          )}
        </div>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''} ${isGold ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-muted-foreground'}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="custom-vendor-dropdown-menu"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute z-[120] left-0 sm:left-auto right-0 top-full mt-2 w-full sm:w-72 max-h-72 overflow-y-auto bg-white dark:bg-[#0b0f19] border border-slate-200 dark:border-amber-500/30 rounded-2xl shadow-2xl p-1.5 divide-y divide-slate-100 dark:divide-white/5 backdrop-blur-2xl ring-1 ring-slate-900/5 dark:ring-black/80 custom-scrollbar"
          >
            {/* Option: All Vendors */}
            <div className="pb-1">
              <button
                type="button"
                onClick={() => {
                  onSelectVendor('all');
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left text-xs font-bold transition-all ${
                  selectedVendor === 'all'
                    ? 'bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-500/30'
                    : 'text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/5 hover:text-amber-700 dark:hover:text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                    <Store className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="font-bold">All Vendors</p>
                    <p className="text-[9px] text-slate-500 dark:text-muted-foreground uppercase font-black">Aggregated Overview</p>
                  </div>
                </div>
                {totalAllCount !== undefined && (
                  <Badge variant="outline" className="text-[9px] border-amber-500/30 text-amber-800 dark:text-amber-300 bg-amber-500/10 shrink-0">
                    {totalAllCount} {countLabel}
                  </Badge>
                )}
              </button>
            </div>

            {/* Individual Vendors List */}
            <div className="py-1 space-y-1">
              {vendors.map((v, vIdx) => {
                const count = getItemCount ? getItemCount(v.id) : undefined;
                const isSelected = selectedVendor === v.id;
                return (
                  <button
                    key={v.id || `vend-${vIdx}`}
                    type="button"
                    onClick={() => {
                      onSelectVendor(v.id);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-500/30'
                        : 'text-slate-800 dark:text-white/90 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <div className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-muted-foreground shrink-0 uppercase text-[10px] font-black">
                        {(v.name || v.id).substring(0, 2)}
                      </div>
                      <div className="truncate">
                        <p className="font-bold truncate text-slate-900 dark:text-white">{v.name || v.id}</p>
                        <p className="text-[8px] text-slate-500 dark:text-muted-foreground font-mono truncate">{v.id}</p>
                      </div>
                    </div>
                    {count !== undefined && (
                      <Badge variant="outline" className="text-[8px] border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-black/40 text-slate-600 dark:text-muted-foreground shrink-0 ml-2">
                        {count} {countLabel}
                      </Badge>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Personal Store Account option if admin also has personal UID */}
            {currentUserId && !vendors.some(v => v.id === currentUserId) && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectVendor(currentUserId);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left text-xs font-bold transition-all ${
                    selectedVendor === currentUserId
                      ? 'bg-primary/15 text-primary border border-primary/30'
                      : 'text-slate-800 dark:text-white/90 hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <UserCheck className="w-4 h-4 text-primary shrink-0" />
                    <div>
                      <p className="font-bold">My Personal Account</p>
                      <p className="text-[8px] text-slate-500 dark:text-muted-foreground font-mono truncate">{currentUserId}</p>
                    </div>
                  </div>
                  {getItemCount && (
                    <Badge variant="outline" className="text-[8px] border-primary/20 text-primary shrink-0">
                      {getItemCount(currentUserId)} {countLabel}
                    </Badge>
                  )}
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const VendorDashboard: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const isUserAdmin = Boolean(isAdmin || user?.isAdmin);
  
  // Tab states: 'dashboard' | 'orders' | 'products' | 'brand' | 'transactions' | 'payout'
  const [activeSubTab, setActiveSubTab] = useState<'dashboard' | 'orders' | 'products' | 'brand' | 'transactions' | 'payout'>('dashboard');
  const [ordersLimitCount, setOrdersLimitCount] = useState(20);
  const [productsLimitCount, setProductsLimitCount] = useState(30);
  const [txLimitCount, setTxLimitCount] = useState(20);
  const [hasMoreOrders, setHasMoreOrders] = useState(false);
  const [hasMoreProducts, setHasMoreProducts] = useState(false);
  const [hasMoreTx, setHasMoreTx] = useState(false);

  // Vendor filter states for admin view
  const [selectedVendorFilter, setSelectedVendorFilter] = useState<string>('all');
  const [adminVendors, setAdminVendors] = useState<Vendor[]>([]);

  // Stats states
  const [vendorWallet, setVendorWallet] = useState({
    vendor_balance: 0,
    funded_balance: 0,
    vendor_earnings: 0,
    vendor_revenue: 0,
    vendor_sales_count: 0,
    vendor_fees: 0
  });

  // Data states
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Orders filters & collapsible state
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});

  const toggleOrderExpand = (id: string) => {
    setExpandedOrderIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const expandAllOrders = () => {
    const nextState: Record<string, boolean> = {};
    displayedOrders.forEach(o => {
      nextState[o.id] = true;
    });
    setExpandedOrderIds(nextState);
  };

  const collapseAllOrders = () => {
    setExpandedOrderIds({});
  };

  // Transactions & Payouts filters, collapsible states & detail modal state
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'sale' | 'withdrawal'>('all');
  const [txSearchQuery, setTxSearchQuery] = useState('');
  const [isTransactionsExpanded, setIsTransactionsExpanded] = useState(false);
  const [isPayoutHistoryExpanded, setIsPayoutHistoryExpanded] = useState(false);
  const [selectedTxDetail, setSelectedTxDetail] = useState<any | null>(null);

  // Shipping ETA Modal state
  const [shippingModal, setShippingModal] = useState<{
    isOpen: boolean;
    orderId: string;
    orderNumber: string;
    eta: string;
    targetOrder: Order | null;
    isSubmitting: boolean;
  }>({
    isOpen: false,
    orderId: '',
    orderNumber: '',
    eta: '30 mins',
    targetOrder: null,
    isSubmitting: false
  });

  // Filter products by selected vendor in-memory for instant, reliable UI and consistent total product counts
  const displayedProducts = React.useMemo(() => {
    if (!isUserAdmin || selectedVendorFilter === 'all') {
      return allProducts;
    }
    return allProducts.filter(p => p.vendorId === selectedVendorFilter);
  }, [allProducts, isUserAdmin, selectedVendorFilter]);

  // Filter orders by selected vendor and status/search
  const displayedOrders = React.useMemo(() => {
    let list = allOrders;
    if (isUserAdmin && selectedVendorFilter !== 'all') {
      list = list.filter(o => o.vendorId === selectedVendorFilter);
    }
    if (orderStatusFilter !== 'all') {
      list = list.filter(o => o.status === orderStatusFilter);
    }
    if (orderSearchQuery.trim()) {
      const q = orderSearchQuery.toLowerCase();
      list = list.filter(o => 
        (o.orderNumber && o.orderNumber.toLowerCase().includes(q)) ||
        (o.userName && o.userName.toLowerCase().includes(q)) ||
        (o.userPhone && o.userPhone.includes(q)) ||
        (o.deliveryAddress && o.deliveryAddress.toLowerCase().includes(q))
      );
    }
    return list;
  }, [allOrders, isUserAdmin, selectedVendorFilter, orderStatusFilter, orderSearchQuery]);

  // Filter transactions by selected vendor, type, and search query
  const displayedTransactions = React.useMemo(() => {
    let list = history;
    if (isUserAdmin && selectedVendorFilter !== 'all') {
      list = list.filter(item => item.vendorId === selectedVendorFilter);
    }
    if (txTypeFilter !== 'all') {
      list = list.filter(item => item.type === txTypeFilter);
    }
    if (txSearchQuery.trim()) {
      const q = txSearchQuery.toLowerCase();
      list = list.filter(item => 
        (item.id && item.id.toLowerCase().includes(q)) ||
        (item.orderNumber && item.orderNumber.toLowerCase().includes(q)) ||
        (item.description && item.description.toLowerCase().includes(q)) ||
        (item.customerName && item.customerName.toLowerCase().includes(q)) ||
        (item.bankName && item.bankName.toLowerCase().includes(q)) ||
        (item.accountNumber && item.accountNumber.includes(q))
      );
    }
    return list;
  }, [history, isUserAdmin, selectedVendorFilter, txTypeFilter, txSearchQuery]);

  // Accurate & responsive financial calculations
  const computedStats = React.useMemo(() => {
    const relevantOrders = (isUserAdmin && selectedVendorFilter !== 'all')
      ? allOrders.filter(o => o.vendorId === selectedVendorFilter && o.status !== 'cancelled')
      : (isUserAdmin && selectedVendorFilter === 'all')
        ? allOrders.filter(o => o.status !== 'cancelled')
        : allOrders.filter(o => o.vendorId === user?.uid && o.status !== 'cancelled');

    const ordersGrossRevenue = relevantOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const ordersNetEarnings = ordersGrossRevenue * 0.80;
    const ordersPlatformFees = ordersGrossRevenue * 0.20;
    const ordersItemsCount = relevantOrders.reduce((sum, o) => sum + (o.items?.reduce((s: number, i: any) => s + (i.quantity || 1), 0) || 0), 0);

    const totalRevenue = Math.max(vendorWallet.vendor_revenue || 0, ordersGrossRevenue);
    const totalEarnings = Math.max(vendorWallet.vendor_earnings || 0, ordersNetEarnings);
    const totalFees = Math.max(vendorWallet.vendor_fees || 0, ordersPlatformFees);
    const totalUnits = Math.max(vendorWallet.vendor_sales_count || 0, ordersItemsCount);
    
    // Total vendor withdrawals placed (excluding rejected)
    const totalVendorWithdrawn = payouts
      .filter(p => p.status !== 'rejected')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const pendingVendorWithdrawn = payouts
      .filter(p => p.status === 'pending')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    // Liquid available balance for withdrawals is strictly the net store earnings minus placed withdrawals
    const availableBalance = Math.max(0, totalEarnings - totalVendorWithdrawn);

    return {
      totalRevenue,
      totalEarnings,
      totalFees,
      totalUnits,
      availableBalance,
      totalVendorWithdrawn,
      pendingVendorWithdrawn,
      ordersCount: relevantOrders.length
    };
  }, [allOrders, vendorWallet, payouts, isUserAdmin, selectedVendorFilter, user?.uid]);

  // Bank Info state
  const [bankDetails, setBankDetails] = useState({
    bankName: '',
    accountNumber: '',
    accountName: '',
    bankCode: ''
  });

  // Inline Bank Edit / Setup state for Settlement Modal
  const [isEditingBank, setIsEditingBank] = useState(false);
  const [availableBanks, setAvailableBanks] = useState<any[]>([]);
  const [tempBankDetails, setTempBankDetails] = useState({ name: '', account: '', bankName: '', bankCode: '' });
  const [bankSearch, setBankSearch] = useState('');
  const [showBankDropdown, setShowBankDropdown] = useState(false);
  const [isResolvingBank, setIsResolvingBank] = useState(false);
  const [isSavingBankSettings, setIsSavingBankSettings] = useState(false);
  const bankDropdownRef = useRef<HTMLDivElement>(null);

  // Product modal states
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const productImageInputRef = useRef<HTMLInputElement>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: '',
    slashPrice: '',
    deliveryTime: '',
    category: STORE_CATEGORIES[3] as string, // default Popcorn & Cinema Combos
    image: '',
    stockStatus: 'in_stock' as 'in_stock' | 'out_of_stock' | 'restocking',
    available: true,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    tags: [] as string[]
  });
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  // In-app Delete Confirmation Modal State (Products)
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    productId: string;
    productName: string;
    productImage?: string;
  }>({
    isOpen: false,
    productId: '',
    productName: '',
    productImage: ''
  });
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);

  // In-app Delete Confirmation Modal State for Fulfilled Orders & Transactions
  const [deleteRecordModal, setDeleteRecordModal] = useState<{
    isOpen: boolean;
    type: 'single_order' | 'all_fulfilled_orders' | 'single_transaction' | 'all_fulfilled_transactions';
    title: string;
    description: string;
    orderId?: string;
    orderNumber?: string;
    txId?: string;
    count?: number;
  }>({
    isOpen: false,
    type: 'single_order',
    title: '',
    description: '',
    count: 0
  });
  const [isDeletingRecord, setIsDeletingRecord] = useState(false);

  // Cashout modal states
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [isSubmittingWithdrawal, setIsSubmittingWithdrawal] = useState(false);

  // Brand & Flyer state
  const flyerFileInputRef = useRef<HTMLInputElement>(null);
  const logoFileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingFlyer, setIsUploadingFlyer] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isSavingBrand, setIsSavingBrand] = useState(false);
  const [brandForm, setBrandForm] = useState({
    name: '',
    tagline: '',
    description: '',
    category: 'Snacks & Bites',
    deliveryTime: '5-10 mins',
    telegramGroupId: '',
    logo: '',
    flyer: '',
    phone: '',
    deliveryCoverageType: 'all' as 'all' | 'specific',
    deliveryLocations: [] as string[]
  });

  // Delivery location selection states inside Brand & Flyer tab
  const [locationSearchTerm, setLocationSearchTerm] = useState('');
  const [locationCategoryFilter, setLocationCategoryFilter] = useState<string>('all');
  const [customLocationInput, setCustomLocationInput] = useState('');

  // Background scroll lock
  useEffect(() => {
    if (isProductModalOpen || isWithdrawModalOpen || deleteModalState.isOpen || deleteRecordModal.isOpen || shippingModal.isOpen || selectedTxDetail) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isProductModalOpen, isWithdrawModalOpen, deleteModalState.isOpen, deleteRecordModal.isOpen, shippingModal.isOpen, selectedTxDetail]);

  // Load vendors list if admin (manual refresh to reduce read cost)
  const loadAdminVendors = async () => {
    if (!isUserAdmin) return;
    try {
      const snap = await getDocs(query(collection(db, 'vendors'), limit(50)));
      setAdminVendors(snap.docs.map(d => ({ ...d.data(), id: d.id } as Vendor)));
    } catch (e) {
      console.error('Failed to load vendors', e);
    }
  };

  useEffect(() => {
    if (!isUserAdmin) return;
    loadAdminVendors();
  }, [isUserAdmin]);

  // Real-time synchronization
  useEffect(() => {
    if (!user?.uid) return;

    setIsLoading(true);

    const targetVendorId = isUserAdmin && selectedVendorFilter !== 'all' ? selectedVendorFilter : user.uid;

    // 1. Listen to Vendor Wallet details
    let unsubWallet = () => {};
    if (isUserAdmin && selectedVendorFilter === 'all') {
      unsubWallet = onSnapshot(doc(db, 'room_wallets', user.uid), (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const vBal = data.vendor_balance !== undefined 
            ? Number(data.vendor_balance || 0) 
            : Number(data.vendor_earnings || 0);

          setVendorWallet({
            vendor_balance: vBal,
            funded_balance: data.funded_balance || 0,
            vendor_earnings: data.vendor_earnings || 0,
            vendor_revenue: data.vendor_revenue || 0,
            vendor_sales_count: data.vendor_sales_count || 0,
            vendor_fees: data.vendor_fees || 0
          });
        }
      });
    } else if (targetVendorId) {
      unsubWallet = onSnapshot(doc(db, 'room_wallets', targetVendorId), (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const vBal = data.vendor_balance !== undefined 
            ? Number(data.vendor_balance || 0) 
            : Number(data.vendor_earnings || 0);

          setVendorWallet({
            vendor_balance: vBal,
            funded_balance: data.funded_balance || 0,
            vendor_earnings: data.vendor_earnings || 0,
            vendor_revenue: data.vendor_revenue || 0,
            vendor_sales_count: data.vendor_sales_count || 0,
            vendor_fees: data.vendor_fees || 0
          });
        } else {
          setVendorWallet({
            vendor_balance: 0,
            funded_balance: 0,
            vendor_earnings: 0,
            vendor_revenue: 0,
            vendor_sales_count: 0,
            vendor_fees: 0
          });
        }
      });
    }

    // 2. Load vendor products only when relevant tab is active (read-cost control)
    const qProd = isUserAdmin
      ? query(collection(db, 'products'), limit(productsLimitCount + 1))
      : query(collection(db, 'products'), where('vendorId', '==', user.uid), limit(productsLimitCount + 1));

    const loadProducts = async () => {
      if (!['dashboard','products','orders'].includes(activeSubTab)) { setIsLoading(false); return; }
      try {
        const snap = await getDocs(qProd);
        const docs = snap.docs.slice(0, productsLimitCount);
        setHasMoreProducts(snap.docs.length > productsLimitCount);
        const prods = docs.map(doc => {
          const data = doc.data();
          const isInStock = data.inStock ?? (data.available !== false && data.stockStatus !== 'out_of_stock');
          return {
            id: doc.id,
            name: data.name || '',
            description: data.description || '',
            price: Number(data.price) || 0,
            slashPrice: data.slashPrice ? Number(data.slashPrice) : undefined,
            image: data.image || '',
            category: data.category || 'snack',
            vendorId: data.vendorId || '',
            inStock: isInStock,
            available: data.available ?? isInStock,
            stockStatus: data.stockStatus || (isInStock ? 'in_stock' : 'out_of_stock'),
            quantity: data.quantity ?? 10,
            deliveryTime: data.deliveryTime || '5-10 mins'
          } as Product;
        });
        setAllProducts(prods);
      } catch (err) {
        console.error('Failed to load products:', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadProducts();
    const unsubProducts = () => {};

    // 3. Load vendor payouts & sales transactions
    let qPay: any;
    let qSales: any;

    if (isUserAdmin && selectedVendorFilter === 'all') {
      qPay = query(collection(db, 'withdrawals'), where('type', '==', 'vendor'), limit(txLimitCount + 1));
      qSales = query(collection(db, 'transactions'), where('type', '==', 'vendor_earning'), limit(txLimitCount + 1));
    } else if (targetVendorId) {
      qPay = query(collection(db, 'withdrawals'), where('user_uid', '==', targetVendorId), where('type', '==', 'vendor'), limit(txLimitCount + 1));
      qSales = query(collection(db, 'transactions'), where('user_uid', '==', targetVendorId), where('type', '==', 'vendor_earning'), limit(txLimitCount + 1));
    }

    let localPayouts: any[] = [];
    let localSales: any[] = [];

    const mergeAndSort = () => {
      const merged = [
        ...localPayouts.map(p => ({
          id: p.id,
          type: 'withdrawal',
          amount: p.amount || 0,
          grossAmount: p.amount || 0,
          feeAmount: p.fee_amount !== undefined ? p.fee_amount : (p.type === 'vendor' ? 0 : (p.amount ? p.amount * 0.05 : 0)),
          payoutAmount: p.payout_amount !== undefined ? p.payout_amount : (p.type === 'vendor' ? (p.amount || 0) : (p.amount ? p.amount * 0.95 : 0)),
          date: p.created_at?.toDate ? p.created_at.toDate() : (p.created_at ? new Date(p.created_at) : new Date()),
          description: `Withdrawal settlement to ${p.bank_name || 'Bank'} (${p.account_number || ''})`,
          bankName: p.bank_name,
          accountNumber: p.account_number,
          accountName: p.account_name,
          vendorId: p.user_uid,
          vendorName: p.user_name,
          status: p.status || 'pending'
        })),
        ...localSales.map(s => ({
          id: s.id,
          type: 'sale',
          amount: s.amount || (s.grossAmount ? s.grossAmount * 0.8 : 0),
          grossAmount: s.grossAmount || (s.amount ? s.amount / 0.8 : 0),
          platformFee: s.platformFee || (s.grossAmount ? s.grossAmount * 0.2 : 0),
          itemsCount: s.itemsCount || (s.items?.length || 1),
          date: s.timestamp?.toDate ? s.timestamp.toDate() : (s.timestamp ? new Date(s.timestamp) : new Date()),
          description: s.title || `Sales Earning from Order #${s.orderNumber || ''}`,
          orderNumber: s.orderNumber,
          orderId: s.orderId,
          customerName: s.customerName,
          customerPhone: s.customerPhone,
          customerAddress: s.customerAddress,
          items: s.items,
          vendorId: s.vendorId || s.user_uid,
          vendorName: s.vendorName,
          status: s.status || 'completed'
        }))
      ].sort((a, b) => b.date.getTime() - a.date.getTime());
      
      setHistory(merged);
      setPayouts(localPayouts.sort((a: any, b: any) => {
        const tsA = a.created_at?.seconds || 0;
        const tsB = b.created_at?.seconds || 0;
        return tsB - tsA;
      }));
    };

    const loadPayoutsAndSales = async () => {
      if (!['dashboard','transactions','payout'].includes(activeSubTab)) return;
      try {
        let more = false;
        if (qPay) {
          const snap = await getDocs(qPay);
          more = more || snap.docs.length > txLimitCount;
          localPayouts = snap.docs.slice(0, txLimitCount).map((d: any) => ({ ...(d.data() as any), id: d.id }));
        }
        if (qSales) {
          const snap = await getDocs(qSales);
          more = more || snap.docs.length > txLimitCount;
          localSales = snap.docs.slice(0, txLimitCount).map((d: any) => ({ ...(d.data() as any), id: d.id }));
        }
        setHasMoreTx(more);
        mergeAndSort();
      } catch (err) {
        console.error('Failed to load payouts/sales:', err);
      }
    };
    loadPayoutsAndSales();
    const unsubPayouts = () => {};
    const unsubSales = () => {};

    // 4. Listen to Bank Details real-time
    const unsubUser = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists() && snap.data().bankDetails) {
        const data = snap.data().bankDetails;
        const bCode = data.bankCode || '';
        const bName = data.bankName || '';
        const bAcc = data.account || data.accountNumber || '';
        const bHolder = data.name || data.accountName || '';
        setBankDetails({
          bankName: bName,
          accountNumber: bAcc,
          accountName: bHolder,
          bankCode: bCode
        });
        setTempBankDetails({
          account: bAcc,
          bankName: bName,
          bankCode: bCode,
          name: bHolder
        });
      }
    });

    // 5. Load vendor orders only when orders/dashboard tab is active (manual refresh/load-more)
    const qOrders = isUserAdmin
      ? query(collection(db, 'orders'), limit(ordersLimitCount + 1))
      : query(collection(db, 'orders'), where('vendorId', '==', user.uid), limit(ordersLimitCount + 1));

    const loadOrders = async () => {
      if (!['dashboard','orders'].includes(activeSubTab)) return;
      try {
        const snap = await getDocs(qOrders);
        const docs = snap.docs.slice(0, ordersLimitCount);
        setHasMoreOrders(snap.docs.length > ordersLimitCount);
        const ords = docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            orderNumber: data.orderNumber || doc.id.substring(0, 8).toUpperCase(),
            userId: data.userId || '',
            userName: data.userName || data.customerName || 'Customer',
            userEmail: data.userEmail || '',
            userPhone: data.userPhone || data.customerPhone || '',
            deliveryAddress: data.deliveryAddress || data.customerAddress || '',
            items: data.items || [],
            totalAmount: data.totalAmount ?? (data.total || 0),
            vendorId: data.vendorId || '',
            vendorName: data.vendorName || '',
            status: data.status || 'pending',
            estimatedDeliveryTime: data.estimatedDeliveryTime,
            acceptedAt: data.acceptedAt,
            shippedAt: data.shippedAt,
            deliveredAt: data.deliveredAt,
            cancelledAt: data.cancelledAt,
            rated: data.rated,
            rating: data.rating,
            review: data.review,
            telegramMessageId: data.telegramMessageId,
            telegramChatId: data.telegramChatId,
            createdAt: data.createdAt || Date.now()
          } as Order;
        });
        ords.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setAllOrders(ords);
      } catch (err) {
        console.warn('Orders load warning:', err);
      }
    };
    loadOrders();
    const unsubOrders = () => {};

    // 6. Listen to Vendor Brand Profile Doc
    let unsubVendorDoc = () => {};
    if (targetVendorId) {
      unsubVendorDoc = onSnapshot(doc(db, 'vendors', targetVendorId), (snap) => {
        if (snap.exists()) {
          const vData = { ...snap.data(), id: snap.id } as Vendor;
          setBrandForm({
            name: vData.name || user?.displayName || 'My Brand Store',
            tagline: vData.tagline || '',
            description: vData.description || '',
            category: vData.category || 'Snacks & Bites',
            deliveryTime: vData.deliveryTime || '5-10 mins',
            telegramGroupId: vData.telegramGroupId || '',
            logo: vData.logo || '',
            flyer: vData.flyer || '',
            phone: vData.phone || '',
            deliveryCoverageType: vData.deliveryCoverageType || 'all',
            deliveryLocations: Array.isArray(vData.deliveryLocations) ? vData.deliveryLocations : []
          });
        } else {
          setBrandForm(prev => ({
            ...prev,
            name: prev.name || user?.displayName || 'My Brand Store'
          }));
        }
      }, (err) => {
        console.warn('Vendor doc listener warning:', err);
      });
    }

    return () => {
      unsubWallet();
      unsubProducts();
      unsubPayouts();
      unsubSales();
      unsubUser();
      unsubOrders();
      unsubVendorDoc();
    };
  }, [user?.uid, isUserAdmin, selectedVendorFilter, activeSubTab, ordersLimitCount, productsLimitCount, txLimitCount]);

  // Order action handlers
  const handleAcceptOrder = async (order: Order) => {
    const toastId = toast.loading(`Accepting order #${order.orderNumber || order.id}...`);
    try {
      await updateOrderStatus(order.id, 'accepted', undefined, {
        vendorId: order.vendorId,
        userId: order.userId,
        orderNumber: order.orderNumber,
        vendorName: order.vendorName
      });
      toast.success(`Order #${order.orderNumber || order.id} accepted! Customer notified.`, { id: toastId });
    } catch (e: any) {
      toast.error(e.message || 'Failed to accept order', { id: toastId });
    }
  };

  const handleOpenShipModal = (order: Order) => {
    setShippingModal({
      isOpen: true,
      orderId: order.id,
      orderNumber: order.orderNumber || order.id.substring(0, 8).toUpperCase(),
      eta: order.estimatedDeliveryTime || '30 mins',
      targetOrder: order,
      isSubmitting: false
    });
  };

  const handleConfirmShipOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingModal.orderId) return;
    const etaVal = shippingModal.eta.trim() || '30 mins';
    
    setShippingModal(prev => ({ ...prev, isSubmitting: true }));
    const toastId = toast.loading(`Setting order #${shippingModal.orderNumber} as Shipped...`);
    try {
      const target = shippingModal.targetOrder;
      await updateOrderStatus(shippingModal.orderId, 'shipped', etaVal, {
        vendorId: target?.vendorId,
        userId: target?.userId,
        orderNumber: target?.orderNumber || shippingModal.orderNumber,
        vendorName: target?.vendorName
      });
      toast.success(`Order #${shippingModal.orderNumber} is Out for Delivery! (ETA: ${etaVal})`, { id: toastId });
      setShippingModal({ isOpen: false, orderId: '', orderNumber: '', eta: '30 mins', targetOrder: null, isSubmitting: false });
    } catch (err: any) {
      toast.error(err.message || 'Failed to update order to shipped', { id: toastId });
      setShippingModal(prev => ({ ...prev, isSubmitting: false }));
    }
  };

  const handleDeliverOrder = async (order: Order) => {
    const toastId = toast.loading(`Marking order #${order.orderNumber || order.id} as Delivered...`);
    try {
      await updateOrderStatus(order.id, 'delivered', undefined, {
        vendorId: order.vendorId,
        userId: order.userId,
        orderNumber: order.orderNumber,
        vendorName: order.vendorName
      });
      toast.success(`Order #${order.orderNumber || order.id} delivered! Rating requested from customer.`, { id: toastId });
    } catch (e: any) {
      toast.error(e.message || 'Failed to mark as delivered', { id: toastId });
    }
  };

  const handleCancelOrder = async (order: Order) => {
    if (!window.confirm(`Are you sure you want to cancel order #${order.orderNumber || order.id}?`)) return;
    const toastId = toast.loading(`Cancelling order #${order.orderNumber || order.id}...`);
    try {
      await updateOrderStatus(order.id, 'cancelled', undefined, {
        vendorId: order.vendorId,
        userId: order.userId,
        orderNumber: order.orderNumber,
        vendorName: order.vendorName
      });
      toast.success(`Order #${order.orderNumber || order.id} cancelled. Customer notified.`, { id: toastId });
    } catch (e: any) {
      toast.error(e.message || 'Failed to cancel order', { id: toastId });
    }
  };

  // Reset transient bank edit states and withdraw amount when settlement modal opens/closes
  useEffect(() => {
    if (isWithdrawModalOpen) {
      setWithdrawAmount('');
      setTempBankDetails({
        account: bankDetails.accountNumber,
        bankName: bankDetails.bankName,
        bankCode: bankDetails.bankCode,
        name: bankDetails.accountName
      });
      setBankSearch(bankDetails.bankName);
      setShowBankDropdown(false);
      setIsEditingBank(false);
    } else {
      setWithdrawAmount('');
    }
  }, [isWithdrawModalOpen, bankDetails]);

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

  // Bank dropdown click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (bankDropdownRef.current && !bankDropdownRef.current.contains(event.target as Node)) {
        setShowBankDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredBanks = availableBanks.filter(b => {
    if (bankSearch) return b.name.toLowerCase().includes(bankSearch.toLowerCase());
    return true;
  });

  const handleSelectBank = async (bank: any) => {
    setTempBankDetails(prev => ({ ...prev, bankName: bank.name, bankCode: bank.code, name: '' }));
    setBankSearch(bank.name);
    setShowBankDropdown(false);

    if (tempBankDetails.account.length === 10) {
      setIsResolvingBank(true);
      try {
        const result = await resolveBankAccount(tempBankDetails.account, bank.code);
        if (result.status && result.data?.account_name) {
          setTempBankDetails(prev => ({
            ...prev,
            bankName: bank.name,
            bankCode: bank.code,
            name: result.data.account_name
          }));
          toast.success("Account verified!");
        } else {
          toast.error(result.message || "Could not verify account. Please check number and bank.");
          setTempBankDetails(prev => ({ ...prev, name: '' }));
        }
      } catch (err) {
        toast.error("Verification failed.");
        setTempBankDetails(prev => ({ ...prev, name: '' }));
      } finally {
        setIsResolvingBank(false);
      }
    }
  };

  const handleCancelBankEdit = () => {
    setTempBankDetails({
      account: bankDetails.accountNumber,
      bankName: bankDetails.bankName,
      bankCode: bankDetails.bankCode,
      name: bankDetails.accountName
    });
    setBankSearch(bankDetails.bankName);
    setShowBankDropdown(false);
    setIsEditingBank(false);
  };

  const handleOpenWithdrawModal = () => {
    setWithdrawAmount('');
    setIsWithdrawModalOpen(true);
  };

  const handleCloseWithdrawModal = () => {
    setWithdrawAmount('');
    setTempBankDetails({
      account: bankDetails.accountNumber,
      bankName: bankDetails.bankName,
      bankCode: bankDetails.bankCode,
      name: bankDetails.accountName
    });
    setBankSearch(bankDetails.bankName);
    setShowBankDropdown(false);
    setIsEditingBank(false);
    setIsWithdrawModalOpen(false);
  };

  const handleSaveBankDetails = async () => {
    if (!user?.uid) return;
    if (!tempBankDetails.name || !tempBankDetails.bankName || !tempBankDetails.bankCode || tempBankDetails.account.length !== 10) {
      toast.error("Please enter a valid 10-digit account number, select a bank, and ensure your account name is verified.");
      return;
    }

    setIsSavingBankSettings(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        bankDetails: {
          name: tempBankDetails.name,
          account: tempBankDetails.account,
          bankName: tempBankDetails.bankName,
          bankCode: tempBankDetails.bankCode
        }
      });
      setBankDetails({
        bankName: tempBankDetails.bankName,
        accountNumber: tempBankDetails.account,
        accountName: tempBankDetails.name,
        bankCode: tempBankDetails.bankCode
      });
      setIsEditingBank(false);
      toast.success("Bank details saved successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to save bank details.");
    } finally {
      setIsSavingBankSettings(false);
    }
  };

  // Image upload handler
  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    try {
      // Use existing uploadFile helper which uploads to backend -> R2
      const url = await uploadFile(file, `products/${user?.uid || 'general'}`);
      setProductForm(prev => ({ ...prev, image: url }));
      toast.success('Product image uploaded successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Image upload failed');
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Remove product image
  const handleRemoveProductImage = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setProductForm(prev => ({ ...prev, image: '' }));
    if (productImageInputRef.current) {
      productImageInputRef.current.value = '';
    }
    toast.info('Picture removed. Choose a new picture or upload from your device.');
  };

  // Save Product (Create or Edit)
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    if (!productForm.name || !productForm.price || !productForm.image) {
      toast.error('Name, Price, and Product Image are required.');
      return;
    }

    setIsSavingProduct(true);
    try {
      const priceNum = parseFloat(productForm.price);
      const slashPriceNum = productForm.slashPrice ? parseFloat(productForm.slashPrice) : undefined;

      const isAvailable = productForm.stockStatus === 'in_stock';
      const targetVendorId = editingProduct 
        ? editingProduct.vendorId 
        : (isUserAdmin && selectedVendorFilter !== 'all' ? selectedVendorFilter : user.uid);

      const productData = {
        name: productForm.name,
        description: productForm.description,
        price: priceNum,
        slashPrice: slashPriceNum,
        deliveryTime: productForm.deliveryTime.trim() || '5-10 mins',
        category: productForm.category || STORE_CATEGORIES[3],
        image: productForm.image,
        inStock: isAvailable,
        available: isAvailable,
        stockStatus: productForm.stockStatus,
        vendorId: targetVendorId,
        isFeatured: Boolean(productForm.isFeatured),
        isBestSeller: Boolean(productForm.isBestSeller),
        isNewArrival: Boolean(productForm.isNewArrival),
        tags: productForm.tags || [],
        updatedAt: Date.now()
      };

      if (editingProduct) {
        // If image was replaced, remove old image from Cloudflare R2
        if (editingProduct.image && editingProduct.image !== productForm.image) {
          deleteCloudflareAsset(editingProduct.image).catch(err => 
            console.warn('Failed to delete old image from Cloudflare:', err)
          );
        }
        await updateDoc(doc(db, 'products', editingProduct.id), productData);
        toast.success('Product updated successfully!');
      } else {
        await addDoc(collection(db, 'products'), {
          ...productData,
          createdAt: Date.now()
        });
        toast.success('Product created and added to Cinema Store!');
      }

      setIsProductModalOpen(false);
      setEditingProduct(null);
      setProductForm({
        name: '',
        description: '',
        price: '',
        slashPrice: '',
        deliveryTime: '',
        category: STORE_CATEGORIES[3] as string,
        image: '',
        stockStatus: 'in_stock',
        available: true,
        isFeatured: false,
        isBestSeller: false,
        isNewArrival: true,
        tags: []
      });
    } catch (err: any) {
      toast.error(err.message || 'Failed to save product');
    } finally {
      setIsSavingProduct(false);
    }
  };

  // Open In-App Delete Confirmation Modal
  const promptDeleteProduct = (id: string, name: string, image?: string) => {
    setDeleteModalState({
      isOpen: true,
      productId: id,
      productName: name,
      productImage: image
    });
  };

  // Execute in-app confirmed product deletion
  const handleConfirmDeleteProduct = async () => {
    if (!deleteModalState.productId) return;

    setIsDeletingProduct(true);
    const toastId = toast.loading(`Deleting "${deleteModalState.productName}"...`);
    try {
      await deleteProduct(deleteModalState.productId, deleteModalState.productImage);
      toast.success(`"${deleteModalState.productName}" deleted from database and Cloudflare`, { id: toastId });
      setDeleteModalState({ isOpen: false, productId: '', productName: '', productImage: '' });
    } catch (err: any) {
      console.error('Failed to delete product:', err);
      toast.error(err.message || 'Failed to delete product', { id: toastId });
    } finally {
      setIsDeletingProduct(false);
    }
  };

  // Prompt single order deletion (strictly only fulfilled or cancelled orders)
  const promptDeleteSingleOrder = (order: Order) => {
    if (order.status !== 'delivered' && order.status !== 'cancelled') {
      toast.error('Only fulfilled (delivered) or cancelled orders can be deleted to protect active customer orders.');
      return;
    }
    const orderNum = order.orderNumber || order.id.substring(0, 8).toUpperCase();
    setDeleteRecordModal({
      isOpen: true,
      type: 'single_order',
      title: `Delete Fulfilled Order #${orderNum}`,
      description: `Are you sure you want to permanently delete fulfilled order #${orderNum}? This completed order will be removed from your dashboard to keep things clean.`,
      orderId: order.id,
      orderNumber: orderNum,
      count: 1
    });
  };

  // Prompt delete all fulfilled orders
  const promptDeleteAllFulfilledOrders = () => {
    const fulfilled = displayedOrders.filter(o => o.status === 'delivered');
    if (fulfilled.length === 0) {
      toast.info('No fulfilled / delivered orders to clean up.');
      return;
    }
    setDeleteRecordModal({
      isOpen: true,
      type: 'all_fulfilled_orders',
      title: `Delete ${fulfilled.length} Fulfilled Orders`,
      description: `Are you sure you want to permanently delete all ${fulfilled.length} fulfilled/delivered order(s)? This will clean up completed orders from your dashboard. Active orders (pending, in kitchen, out for delivery) will NOT be affected.`,
      count: fulfilled.length
    });
  };

  // Prompt single transaction deletion (only completed/delivered)
  const promptDeleteSingleTransaction = (tx: any) => {
    if (tx.status !== 'completed' && tx.status !== 'delivered') {
      toast.error('Only completed transaction records can be deleted.');
      return;
    }
    const refCode = tx.orderNumber ? `#${tx.orderNumber}` : tx.id.substring(0, 10).toUpperCase();
    setDeleteRecordModal({
      isOpen: true,
      type: 'single_transaction',
      title: `Delete Transaction ${refCode}`,
      description: `Are you sure you want to permanently delete this completed transaction ledger record (${refCode})?`,
      txId: tx.id,
      count: 1
    });
  };

  // Prompt delete all fulfilled transactions
  const promptDeleteAllFulfilledTransactions = () => {
    const fulfilledTx = displayedTransactions.filter(t => t.status === 'completed' || t.status === 'delivered');
    if (fulfilledTx.length === 0) {
      toast.info('No fulfilled transaction records to clean up.');
      return;
    }
    setDeleteRecordModal({
      isOpen: true,
      type: 'all_fulfilled_transactions',
      title: `Delete ${fulfilledTx.length} Fulfilled Transactions`,
      description: `Are you sure you want to permanently delete all ${fulfilledTx.length} completed transaction records from your ledger to clean things up?`,
      count: fulfilledTx.length
    });
  };

  // Execute record deletion
  const handleConfirmDeleteRecord = async () => {
    setIsDeletingRecord(true);
    const toastId = toast.loading('Deleting record(s)...');
    try {
      if (deleteRecordModal.type === 'single_order' && deleteRecordModal.orderId) {
        await deleteDoc(doc(db, 'orders', deleteRecordModal.orderId));
        // Also remove matching sales transaction if present
        const matchingTx = history.find(h => h.orderId === deleteRecordModal.orderId || (deleteRecordModal.orderNumber && h.orderNumber === deleteRecordModal.orderNumber));
        if (matchingTx?.id) {
          await deleteDoc(doc(db, 'transactions', matchingTx.id)).catch(() => {});
        }
        toast.success(`Fulfilled Order #${deleteRecordModal.orderNumber || ''} deleted`, { id: toastId });
      } else if (deleteRecordModal.type === 'all_fulfilled_orders') {
        const fulfilled = displayedOrders.filter(o => o.status === 'delivered');
        await Promise.all(fulfilled.map(async o => {
          await deleteDoc(doc(db, 'orders', o.id)).catch(() => {});
          const matchingTx = history.find(h => h.orderId === o.id || (o.orderNumber && h.orderNumber === o.orderNumber));
          if (matchingTx?.id) {
            await deleteDoc(doc(db, 'transactions', matchingTx.id)).catch(() => {});
          }
        }));
        toast.success(`Cleaned up ${fulfilled.length} fulfilled order(s)!`, { id: toastId });
      } else if (deleteRecordModal.type === 'single_transaction' && deleteRecordModal.txId) {
        await deleteDoc(doc(db, 'transactions', deleteRecordModal.txId)).catch(async () => {
          await deleteDoc(doc(db, 'withdrawals', deleteRecordModal.txId!)).catch(() => {});
        });
        toast.success('Transaction record deleted', { id: toastId });
      } else if (deleteRecordModal.type === 'all_fulfilled_transactions') {
        const fulfilledTx = displayedTransactions.filter(t => t.status === 'completed' || t.status === 'delivered');
        await Promise.all(fulfilledTx.map(async t => {
          if (t.type === 'withdrawal') {
            await deleteDoc(doc(db, 'withdrawals', t.id)).catch(() => {});
          } else {
            await deleteDoc(doc(db, 'transactions', t.id)).catch(() => {});
          }
        }));
        toast.success(`Cleaned up ${fulfilledTx.length} fulfilled transaction record(s)!`, { id: toastId });
      }
      setDeleteRecordModal(prev => ({ ...prev, isOpen: false }));
    } catch (err: any) {
      console.error('Failed to delete records:', err);
      toast.error(err.message || 'Failed to delete record(s)', { id: toastId });
    } finally {
      setIsDeletingRecord(false);
    }
  };

  const closeProductModal = () => {
    setIsProductModalOpen(false);
    setEditingProduct(null);
    setProductForm({
      name: '',
      description: '',
      price: '',
      slashPrice: '',
      deliveryTime: '',
      category: STORE_CATEGORIES[3] as string,
      image: '',
      stockStatus: 'in_stock',
      available: true,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      tags: []
    });
  };

  // Open Add/Edit Product Modal
  const openProductModal = (product: Product | null = null) => {
    if (product) {
      setEditingProduct(product);
      setProductForm({
        name: product.name,
        description: product.description,
        price: product.price.toString(),
        slashPrice: product.slashPrice?.toString() || '',
        deliveryTime: product.deliveryTime || '',
        category: product.category || STORE_CATEGORIES[3],
        image: product.image,
        stockStatus: product.stockStatus || (product.available !== false ? 'in_stock' : 'out_of_stock'),
        available: product.available !== false,
        isFeatured: Boolean(product.isFeatured),
        isBestSeller: Boolean(product.isBestSeller),
        isNewArrival: product.isNewArrival !== undefined ? Boolean(product.isNewArrival) : false,
        tags: product.tags || []
      });
    } else {
      setEditingProduct(null);
      setProductForm({
        name: '',
        description: '',
        price: '',
        slashPrice: '',
        deliveryTime: '',
        category: STORE_CATEGORIES[3] as string,
        image: '',
        stockStatus: 'in_stock',
        available: true,
        isFeatured: false,
        isBestSeller: false,
        isNewArrival: true,
        tags: []
      });
    }
    setIsProductModalOpen(true);
  };

  // Initiate Cashout request
  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;

    const amt = parseFloat(withdrawAmount);
    if (!withdrawAmount || isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid payout amount.');
      return;
    }

    if (amt > computedStats.availableBalance) {
      toast.error(`Insufficient vendor withdrawable balance. Available: ₦${computedStats.availableBalance.toLocaleString()}`);
      return;
    }

    if (!bankDetails.bankName || !bankDetails.accountNumber || !bankDetails.accountName || !bankDetails.bankCode || bankDetails.accountNumber.length !== 10) {
      toast.error('Please configure and verify your payout bank account first in settings.');
      return;
    }

    setIsSubmittingWithdrawal(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      // Hit unified withdraw endpoint in backend
      const response = await fetch(`${API_BASE_URL}/api/cinema/withdraw`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          userId: user.uid,
          amount: amt,
          bank_code: bankDetails.bankCode,
          bank_name: bankDetails.bankName,
          account_number: bankDetails.accountNumber,
          account_name: bankDetails.accountName,
          balance_type: 'vendor'
        })
      });

      const result = await response.json();
      if (response.ok && result.success) {
        toast.success('Payout request submitted for approval!');
        setIsWithdrawModalOpen(false);
        setWithdrawAmount('');
      } else {
        toast.error(result.detail || 'Withdrawal failed. Check details.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Payout connection failed');
    } finally {
      setIsSubmittingWithdrawal(false);
    }
  };

  // Brand & Flyer action handlers
  const getVendorStoreUrl = (vId?: string) => {
    const id = vId || (isUserAdmin && selectedVendorFilter !== 'all' ? selectedVendorFilter : user?.uid) || '';
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/?craveStore=${id}`;
    }
    return `https://streamaura.site/?craveStore=${id}`;
  };

  const handleCopyStoreLink = (vId?: string) => {
    const url = getVendorStoreUrl(vId);
    navigator.clipboard.writeText(url);
    toast.success('🔗 Store link copied to clipboard! Share it with your customers.');
  };

  const handleShareStore = async (vId?: string) => {
    const url = getVendorStoreUrl(vId);
    const brandName = brandForm.name || 'Crave Aura Store';
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${brandName} on Crave Aura`,
          text: `Order fresh snacks & drinks directly from ${brandName} on Crave Aura!`,
          url: url
        });
      } catch {}
    } else {
      handleCopyStoreLink(vId);
    }
  };

  // Open Store in Crave Aura Modal / Tab
  const handleOpenStorePreview = (vId?: string) => {
    const targetVendorId = vId || (isUserAdmin && selectedVendorFilter !== 'all' ? selectedVendorFilter : user?.uid) || '';
    if (targetVendorId) {
      sessionStorage.setItem('aura_initial_vendor_store', targetVendorId);
    }
    window.dispatchEvent(new CustomEvent('navigate', { detail: { view: 'snacks' } }));
  };

  const handleSaveBrandProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const targetVendorId = isUserAdmin && selectedVendorFilter !== 'all' ? selectedVendorFilter : user?.uid;
    if (!targetVendorId) {
      toast.error('Unable to determine vendor account');
      return;
    }
    if (!brandForm.name.trim()) {
      toast.error('Please provide a brand name (e.g. Lagos Munchies, Campus Treats)');
      return;
    }

    setIsSavingBrand(true);
    try {
      const vendorPayload: Partial<Vendor> = {
        name: brandForm.name.trim(),
        tagline: brandForm.tagline.trim(),
        description: brandForm.description.trim(),
        category: brandForm.category,
        deliveryTime: brandForm.deliveryTime || '5-10 mins',
        telegramGroupId: brandForm.telegramGroupId.trim(),
        logo: brandForm.logo || '',
        flyer: brandForm.flyer || '',
        phone: brandForm.phone.trim(),
        deliveryCoverageType: brandForm.deliveryCoverageType || 'all',
        deliveryLocations: brandForm.deliveryLocations || []
      };

      await setDoc(doc(db, 'vendors', targetVendorId), vendorPayload, { merge: true });
      toast.success('🎉 Brand Store & Flyer updated successfully! Your store is live.');
    } catch (err: any) {
      console.error('Error saving brand profile:', err);
      toast.error(err.message || 'Failed to update brand profile');
    } finally {
      setIsSavingBrand(false);
    }
  };

  // Location Selector Handlers for Brand & Flyer Form
  const handleToggleBrandLocation = (locName: string) => {
    setBrandForm(prev => {
      const current = prev.deliveryLocations || [];
      const exists = current.includes(locName);
      const updated = exists ? current.filter(l => l !== locName) : [...current, locName];
      return {
        ...prev,
        deliveryCoverageType: 'specific',
        deliveryLocations: updated
      };
    });
  };

  const handleAddBrandCustomLocation = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customLocationInput.trim();
    if (!trimmed) return;
    if (brandForm.deliveryLocations?.some(l => l.toLowerCase() === trimmed.toLowerCase())) {
      toast.info(`"${trimmed}" is already added to your delivery areas.`);
      setCustomLocationInput('');
      return;
    }
    setBrandForm(prev => ({
      ...prev,
      deliveryCoverageType: 'specific',
      deliveryLocations: [...(prev.deliveryLocations || []), trimmed]
    }));
    setCustomLocationInput('');
    toast.success(`Added "${trimmed}" to your delivery coverage!`);
  };

  const handleSelectBrandCategoryLocations = (catId: string) => {
    const catItems = LAGOS_LOCATIONS.filter(l => l.category === catId).map(l => l.name);
    setBrandForm(prev => {
      const current = new Set(prev.deliveryLocations || []);
      catItems.forEach(item => current.add(item));
      return {
        ...prev,
        deliveryCoverageType: 'specific',
        deliveryLocations: Array.from(current)
      };
    });
    toast.success(`Added all locations in this group!`);
  };

  const visibleDirectoryLocations = useMemo(() => {
    return searchLagosLocations(locationSearchTerm)
      .filter(item => locationCategoryFilter === 'all' || item.category === locationCategoryFilter);
  }, [locationSearchTerm, locationCategoryFilter]);

  const isAllVisibleDirectoryLocationsSelected = useMemo(() => {
    if (visibleDirectoryLocations.length === 0) return false;
    const currentSelectedSet = new Set(brandForm.deliveryLocations || []);
    return visibleDirectoryLocations.every((loc: LocationItem) => currentSelectedSet.has(loc.name));
  }, [visibleDirectoryLocations, brandForm.deliveryLocations]);

  const handleToggleSelectAllDirectoryLocations = () => {
    if (visibleDirectoryLocations.length === 0) return;
    
    if (isAllVisibleDirectoryLocationsSelected) {
      const visibleNames = new Set(visibleDirectoryLocations.map((loc: LocationItem) => loc.name));
      setBrandForm(prev => ({
        ...prev,
        deliveryLocations: (prev.deliveryLocations || []).filter(name => !visibleNames.has(name))
      }));
      toast.info(`Unselected all ${visibleDirectoryLocations.length} locations in current view.`);
    } else {
      setBrandForm(prev => {
        const current = new Set(prev.deliveryLocations || []);
        visibleDirectoryLocations.forEach((loc: LocationItem) => current.add(loc.name));
        return {
          ...prev,
          deliveryCoverageType: 'specific',
          deliveryLocations: Array.from(current)
        };
      });
      toast.success(`Selected all ${visibleDirectoryLocations.length} locations in Lagos Directory!`);
    }
  };

  const handleClearAllBrandLocations = () => {
    setBrandForm(prev => ({
      ...prev,
      deliveryLocations: []
    }));
    toast.info('Cleared all selected delivery areas.');
  };

  const handleFlyerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingFlyer(true);
    try {
      if (brandForm.flyer) {
        await deleteCloudflareAsset(brandForm.flyer).catch(() => {});
      }
      const url = await uploadFile(file, `vendors/flyers/${user?.uid || 'anon'}_${Date.now()}`);
      setBrandForm(prev => ({ ...prev, flyer: url }));
      
      const targetVendorId = isUserAdmin && selectedVendorFilter !== 'all' ? selectedVendorFilter : user?.uid;
      if (targetVendorId) {
        await setDoc(doc(db, 'vendors', targetVendorId), { flyer: url }, { merge: true });
      }
      toast.success('Brand flyer banner uploaded successfully!');
    } catch (err) {
      console.error('Failed to upload flyer:', err);
      toast.error('Failed to upload flyer image');
    } finally {
      setIsUploadingFlyer(false);
      if (flyerFileInputRef.current) flyerFileInputRef.current.value = '';
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingLogo(true);
    try {
      if (brandForm.logo) {
        await deleteCloudflareAsset(brandForm.logo).catch(() => {});
      }
      const url = await uploadFile(file, `vendors/logos/${user?.uid || 'anon'}_${Date.now()}`);
      setBrandForm(prev => ({ ...prev, logo: url }));
      
      const targetVendorId = isUserAdmin && selectedVendorFilter !== 'all' ? selectedVendorFilter : user?.uid;
      if (targetVendorId) {
        await setDoc(doc(db, 'vendors', targetVendorId), { logo: url }, { merge: true });
      }
      toast.success('Brand logo uploaded successfully!');
    } catch (err) {
      console.error('Failed to upload logo:', err);
      toast.error('Failed to upload logo image');
    } finally {
      setIsUploadingLogo(false);
      if (logoFileInputRef.current) logoFileInputRef.current.value = '';
    }
  };

  const handleRemoveFlyer = async () => {
    if (!brandForm.flyer) return;
    try {
      await deleteCloudflareAsset(brandForm.flyer).catch(() => {});
      setBrandForm(prev => ({ ...prev, flyer: '' }));
      const targetVendorId = isUserAdmin && selectedVendorFilter !== 'all' ? selectedVendorFilter : user?.uid;
      if (targetVendorId) {
        await setDoc(doc(db, 'vendors', targetVendorId), { flyer: '' }, { merge: true });
      }
      toast.success('Brand flyer removed');
    } catch (err) {
      console.error('Failed to remove flyer:', err);
    }
  };

  const handleRemoveLogo = async () => {
    if (!brandForm.logo) return;
    try {
      await deleteCloudflareAsset(brandForm.logo).catch(() => {});
      setBrandForm(prev => ({ ...prev, logo: '' }));
      const targetVendorId = isUserAdmin && selectedVendorFilter !== 'all' ? selectedVendorFilter : user?.uid;
      if (targetVendorId) {
        await setDoc(doc(db, 'vendors', targetVendorId), { logo: '' }, { merge: true });
      }
      toast.success('Brand logo removed');
    } catch (err) {
      console.error('Failed to remove logo:', err);
    }
  };

  return (
    <div className="space-y-6 md:space-y-8 min-h-screen pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-black uppercase tracking-widest text-slate-900 dark:text-white flex items-center gap-3">
            <Store className="w-7 h-7 md:w-8 md:h-8 text-amber-500" /> Vendor Command Center
          </h2>
          <p className="text-[9px] md:text-xs text-slate-500 dark:text-muted-foreground uppercase font-black tracking-widest mt-1">
            Manage your ecommerce store, products, earnings, and payouts
          </p>
        </div>
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <Button 
            onClick={() => setActiveSubTab('dashboard')} 
            variant={activeSubTab === 'dashboard' ? 'default' : 'outline'}
            className={`flex-1 md:flex-initial text-[10px] md:text-xs uppercase font-black tracking-widest px-2.5 py-1.5 h-9 md:h-10 ${
              activeSubTab !== 'dashboard' ? 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10' : ''
            }`}
          >
            Dashboard
          </Button>
          <Button 
            onClick={() => setActiveSubTab('orders')} 
            variant={activeSubTab === 'orders' ? 'default' : 'outline'}
            className={`relative flex-1 md:flex-initial text-[10px] md:text-xs uppercase font-black tracking-widest px-2.5 py-1.5 h-9 md:h-10 ${
              activeSubTab !== 'orders' ? 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10' : ''
            }`}
          >
            Orders ({allOrders.length})
            {allOrders.filter(o => o.status === 'pending' || !o.status).length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[8px] sm:text-[9px] font-black animate-pulse">
                {allOrders.filter(o => o.status === 'pending' || !o.status).length} new
              </span>
            )}
          </Button>
          <Button 
            onClick={() => setActiveSubTab('products')} 
            variant={activeSubTab === 'products' ? 'default' : 'outline'}
            className={`flex-1 md:flex-initial text-[10px] md:text-xs uppercase font-black tracking-widest px-2.5 py-1.5 h-9 md:h-10 ${
              activeSubTab !== 'products' ? 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10' : ''
            }`}
          >
            Products ({allProducts.length})
          </Button>
          <Button 
            onClick={() => setActiveSubTab('brand')} 
            variant={activeSubTab === 'brand' ? 'default' : 'outline'}
            className={`flex-1 md:flex-initial text-[10px] md:text-xs uppercase font-black tracking-widest px-2.5 py-1.5 h-9 md:h-10 ${
              activeSubTab !== 'brand' ? 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10' : ''
            }`}
          >
            <Store className="w-3.5 h-3.5 mr-1 text-amber-500" /> Brand & Flyer
          </Button>
          <Button 
            onClick={() => setActiveSubTab('transactions')} 
            variant={activeSubTab === 'transactions' ? 'default' : 'outline'}
            className={`relative flex-1 md:flex-initial text-[10px] md:text-xs uppercase font-black tracking-widest px-2.5 py-1.5 h-9 md:h-10 ${
              activeSubTab !== 'transactions' ? 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10' : ''
            }`}
          >
            <Receipt className="w-3.5 h-3.5 mr-1" /> Transactions ({history.length})
          </Button>
          <Button 
            onClick={() => setActiveSubTab('payout')} 
            variant={activeSubTab === 'payout' ? 'default' : 'outline'}
            className={`flex-1 md:flex-initial text-[10px] md:text-xs uppercase font-black tracking-widest px-2.5 py-1.5 h-9 md:h-10 ${
              activeSubTab !== 'payout' ? 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10' : ''
            }`}
          >
            Payouts
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {activeSubTab === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6 md:space-y-8"
            >
              {/* Admin Active Vendor Bar */}
              {isUserAdmin && (
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 sm:p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-2xl">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-amber-500/40 text-amber-800 dark:text-amber-300 bg-amber-500/10 dark:bg-black/40 text-[8px] font-black uppercase px-2 py-0.5">
                      Admin Oversight
                    </Badge>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">Viewing Store Finances For:</span>
                  </div>
                  <VendorFilterCustomDropdown
                    selectedVendor={selectedVendorFilter}
                    onSelectVendor={setSelectedVendorFilter}
                    vendors={adminVendors}
                    totalAllCount={allOrders.length}
                    countLabel="orders"
                    getItemCount={(vid) => allOrders.filter(o => o.vendorId === vid).length}
                    currentUserId={user?.uid}
                    variant="gold"
                    className="w-full sm:w-auto"
                  />
                </div>
              )}

              {/* Financial Stats Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
                {/* 1. Store Net Earnings (80%) */}
                <Card className="glass-card p-4 md:p-6 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm flex flex-col justify-between space-y-3 md:space-y-4">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] md:text-[10px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">Store Net Earnings</span>
                      <Percent className="w-4 h-4 md:w-5 md:h-5 text-amber-500" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg md:text-2xl font-black text-amber-600 dark:text-amber-400">
                        ₦{computedStats.totalEarnings.toLocaleString()}
                      </h3>
                      <p className="text-[8px] md:text-[9px] text-slate-500 dark:text-muted-foreground uppercase font-black">
                        80% Vendor Share Credited
                      </p>
                    </div>
                  </div>
                  <div className="text-[8px] md:text-[9px] font-black uppercase flex justify-between bg-slate-100 dark:bg-white/5 p-2 rounded-lg border border-slate-200 dark:border-white/5">
                    <span className="text-slate-500 dark:text-muted-foreground">Orders</span>
                    <span className="text-amber-600 dark:text-amber-400 font-bold">{computedStats.ordersCount} Fulfilled</span>
                  </div>
                </Card>

                {/* 2. Total Gross Sales Revenue */}
                <Card className="glass-card p-4 md:p-6 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm flex flex-col justify-between space-y-3 md:space-y-4">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] md:text-[10px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">Total Sales Revenue</span>
                      <TrendingUp className="w-4 h-4 md:w-5 md:h-5 text-blue-500 dark:text-blue-400" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg md:text-2xl font-black text-slate-900 dark:text-white">
                        ₦{computedStats.totalRevenue.toLocaleString()}
                      </h3>
                      <p className="text-[8px] md:text-[9px] text-slate-500 dark:text-muted-foreground uppercase font-black">
                        100% Gross Customer Spend
                      </p>
                    </div>
                  </div>
                  <div className="text-[8px] md:text-[9px] font-black uppercase flex justify-between bg-slate-100 dark:bg-white/5 p-2 rounded-lg border border-slate-200 dark:border-white/5">
                    <span className="text-slate-500 dark:text-muted-foreground">Items Sold</span>
                    <span className="text-primary font-bold">{computedStats.totalUnits} Units</span>
                  </div>
                </Card>

                {/* 3. Platform Commission (20%) */}
                <Card className="glass-card p-4 md:p-6 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm flex flex-col justify-between space-y-3 md:space-y-4">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] md:text-[10px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">Platform Fee (20%)</span>
                      <Building className="w-4 h-4 md:w-5 md:h-5 text-indigo-500 dark:text-indigo-400" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg md:text-2xl font-black text-indigo-600 dark:text-indigo-300">
                        ₦{computedStats.totalFees.toLocaleString()}
                      </h3>
                      <p className="text-[8px] md:text-[9px] text-slate-500 dark:text-muted-foreground uppercase font-black">
                        StreamAura service fee
                      </p>
                    </div>
                  </div>
                  <div className="text-[8px] md:text-[9px] font-black uppercase flex justify-between bg-slate-100 dark:bg-white/5 p-2 rounded-lg border border-slate-200 dark:border-white/5">
                    <span className="text-slate-500 dark:text-muted-foreground">Platform Cut</span>
                    <span className="text-indigo-600 dark:text-indigo-400 font-bold">20% of sales</span>
                  </div>
                </Card>

                {/* 4. Available Withdrawable Balance */}
                <Card className="glass-card p-4 md:p-6 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm flex flex-col justify-between space-y-3 md:space-y-4">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] md:text-[10px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">Store Withdrawable Balance</span>
                      <DollarSign className="w-4 h-4 md:w-5 md:h-5 text-emerald-500 dark:text-emerald-400" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg md:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                        ₦{computedStats.availableBalance.toLocaleString()}
                      </h3>
                      <p className="text-[8px] md:text-[9px] text-slate-500 dark:text-muted-foreground uppercase font-black">
                        Store Earnings • 0% withdrawal fee
                      </p>
                    </div>
                  </div>
                  <Button 
                    onClick={handleOpenWithdrawModal}
                    className="w-full text-[9px] md:text-xs font-black uppercase tracking-widest h-8 md:h-10 gradient-bg"
                  >
                    <Banknote className="w-3.5 h-3.5 mr-1" /> Withdraw
                  </Button>
                </Card>
              </div>

              {/* Fast links */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 md:gap-6">
                <Card className="glass-card p-4 md:p-6 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm space-y-3 md:space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground">Order Inflow</h3>
                  <div className="flex flex-col gap-3 p-3 bg-slate-50 dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/10">
                    <div className="flex items-center gap-3">
                      <Truck className="w-7 h-7 text-amber-500 flex-shrink-0" />
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold uppercase text-slate-900 dark:text-white">{allOrders.length} Total Orders</h4>
                        <p className="text-[9px] text-slate-500 dark:text-muted-foreground uppercase">
                          {allOrders.filter(o => o.status === 'pending' || !o.status).length} Pending
                        </p>
                      </div>
                    </div>
                    <Button onClick={() => setActiveSubTab('orders')} className="w-full px-3 py-1.5 text-[9px] sm:text-[10px] font-black uppercase tracking-widest h-8 gradient-bg">
                      Manage Orders
                    </Button>
                  </div>
                </Card>

                <Card className="glass-card p-4 md:p-6 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm space-y-3 md:space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground">Product Catalog</h3>
                  <div className="flex flex-col gap-3 p-3 bg-slate-50 dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/10">
                    <div className="flex items-center gap-3">
                      <ShoppingBag className="w-7 h-7 text-primary flex-shrink-0" />
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold uppercase text-slate-900 dark:text-white">{allProducts.length} Live Items</h4>
                        <p className="text-[9px] text-slate-500 dark:text-muted-foreground uppercase">In Crave Aura Store</p>
                      </div>
                    </div>
                    <Button onClick={() => openProductModal()} className="w-full px-3 py-1.5 text-[9px] sm:text-[10px] font-black uppercase tracking-widest h-8">
                      <Plus className="w-4 h-4 mr-1" /> Add Product
                    </Button>
                  </div>
                </Card>

                <Card className="glass-card p-4 md:p-6 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm space-y-3 md:space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground">Financial Activity</h3>
                  <div className="flex flex-col gap-3 p-3 bg-slate-50 dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/10">
                    <div className="flex items-center gap-3">
                      <Receipt className="w-7 h-7 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold uppercase text-slate-900 dark:text-white">{history.length} Transactions</h4>
                        <p className="text-[9px] text-slate-500 dark:text-muted-foreground uppercase">Sales & Payout Logs</p>
                      </div>
                    </div>
                    <Button onClick={() => setActiveSubTab('transactions')} variant="outline" className="w-full px-3 py-1.5 text-[9px] sm:text-[10px] font-black uppercase tracking-widest h-8 border-slate-300 dark:border-white/20 text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10">
                      View Activity Log
                    </Button>
                  </div>
                </Card>

                <Card className="glass-card p-4 md:p-6 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm space-y-3 md:space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground">Payout Destination</h3>
                  <div className="flex flex-col gap-3 p-3 bg-slate-50 dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/10">
                    <div className="flex items-center gap-3">
                      <Building className="w-7 h-7 text-indigo-500 dark:text-indigo-400 flex-shrink-0" />
                      <div className="truncate">
                        <h4 className="text-xs sm:text-sm font-bold uppercase truncate text-slate-900 dark:text-white">{bankDetails.bankName || 'Not Setup'}</h4>
                        <p className="text-[9px] text-slate-500 dark:text-muted-foreground uppercase truncate">
                          {bankDetails.accountNumber ? `No. ${bankDetails.accountNumber}` : 'Configure Bank'}
                        </p>
                      </div>
                    </div>
                    <Button onClick={() => setActiveSubTab('payout')} variant="outline" className="w-full px-3 py-1.5 text-[9px] sm:text-[10px] font-black uppercase tracking-widest h-8 border-slate-300 dark:border-white/20 text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10">
                      Payout Settings
                    </Button>
                  </div>
                </Card>
              </div>
            </motion.div>
          )}

          {activeSubTab === 'orders' && (
            <motion.div 
              key="orders"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              {/* Header bar with filters & search */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black uppercase tracking-widest text-slate-900 dark:text-white flex items-center gap-2">
                      {isUserAdmin ? 'Vendor Orders (Admin Oversight)' : 'Customer Orders & Fulfilment'}
                      {isUserAdmin && (
                        <Badge variant="outline" className="border-amber-500/40 text-amber-800 dark:text-amber-400 bg-amber-500/10 text-[8px] font-black uppercase tracking-wider">
                          Admin
                        </Badge>
                      )}
                    </h3>
                    <p className="text-[10px] text-slate-500 dark:text-muted-foreground uppercase font-bold tracking-wider">
                      Live order queue & dispatch management
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                  {/* Admin Vendor Filter */}
                  {isUserAdmin && (
                    <VendorFilterCustomDropdown
                      selectedVendor={selectedVendorFilter}
                      onSelectVendor={setSelectedVendorFilter}
                      vendors={adminVendors}
                      totalAllCount={allOrders.length}
                      countLabel="orders"
                      getItemCount={(vid) => allOrders.filter(o => o.vendorId === vid).length}
                      currentUserId={user?.uid}
                      className="w-full sm:w-auto"
                    />
                  )}

                  {/* Search box */}
                  <div className="relative flex-1 md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search order #, customer, phone..."
                      value={orderSearchQuery}
                      onChange={(e) => setOrderSearchQuery(e.target.value)}
                      className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg pl-8 pr-7 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-primary/50 font-medium"
                    />
                    {orderSearchQuery && (
                      <button 
                        type="button" 
                        onClick={() => setOrderSearchQuery('')} 
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-muted-foreground dark:hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {[
                  { id: 'all', label: 'All Orders', count: allOrders.length },
                  { id: 'pending', label: 'Pending', count: allOrders.filter(o => o.status === 'pending' || !o.status).length },
                  { id: 'accepted', label: 'In Kitchen', count: allOrders.filter(o => o.status === 'accepted').length },
                  { id: 'shipped', label: 'Out for Delivery', count: allOrders.filter(o => o.status === 'shipped').length },
                  { id: 'delivered', label: 'Delivered', count: allOrders.filter(o => o.status === 'delivered').length },
                  { id: 'cancelled', label: 'Cancelled', count: allOrders.filter(o => o.status === 'cancelled').length },
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setOrderStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 border ${
                      orderStatusFilter === tab.id
                        ? 'bg-primary text-black border-primary font-black shadow-lg shadow-primary/20'
                        : 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[9px] ${orderStatusFilter === tab.id ? 'bg-black/20 text-black' : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-white'}`}>
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Dedicated View Controls & Summary Bar */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 p-2.5 sm:px-3.5 sm:py-2 rounded-xl">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-muted-foreground">
                  <span className="font-bold text-slate-900 dark:text-white uppercase text-[11px]">
                    {displayedOrders.length} {displayedOrders.length === 1 ? 'Order' : 'Orders'}
                  </span>
                  {orderStatusFilter !== 'all' && (
                    <Badge variant="outline" className="text-[9px] font-bold border-slate-200 dark:border-white/10 text-slate-600 dark:text-muted-foreground capitalize">
                      Filter: {orderStatusFilter}
                    </Badge>
                  )}
                  {allOrders.filter(o => o.status === 'pending' || !o.status).length > 0 && (
                    <span className="text-amber-800 dark:text-amber-400 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                      {allOrders.filter(o => o.status === 'pending' || !o.status).length} Action Required
                    </span>
                  )}
                </div>

                {/* Clean View Toggle & Batch Delete Fulfilled */}
                {displayedOrders.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto justify-end">
                    {displayedOrders.filter(o => o.status === 'delivered').length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={promptDeleteAllFulfilledOrders}
                        className="h-8 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/10 hover:border-rose-500/50 transition-all flex items-center gap-1.5 shadow-xs"
                        title="Delete all fulfilled/delivered orders to clean up dashboard"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                        <span>Clean Fulfilled</span>
                        <span className="px-1.5 py-0.2 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 font-black text-[8.5px]">
                          {displayedOrders.filter(o => o.status === 'delivered').length}
                        </span>
                      </Button>
                    )}

                    <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-black/40 border border-slate-200 dark:border-white/10 p-1 rounded-lg">
                      <button
                        type="button"
                        onClick={collapseAllOrders}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                          displayedOrders.filter(o => expandedOrderIds[o.id]).length === 0
                            ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm font-black'
                            : 'text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white'
                        }`}
                        title="Collapse all orders into compact list"
                      >
                        <Minimize2 className="w-3 h-3" />
                        <span>Compact</span>
                      </button>

                      <button
                        type="button"
                        onClick={expandAllOrders}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                          displayedOrders.length > 0 && displayedOrders.every(o => expandedOrderIds[o.id])
                            ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                            : 'text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white'
                        }`}
                        title="Expand all orders to show full details"
                      >
                        <Maximize2 className="w-3 h-3" />
                        <span>Expand All</span>
                        {displayedOrders.filter(o => expandedOrderIds[o.id]).length > 0 && (
                          <span className={`px-1.5 py-0.2 rounded-full text-[8px] font-black ${displayedOrders.every(o => expandedOrderIds[o.id]) ? 'bg-black/20 text-slate-950' : 'bg-slate-300 dark:bg-white/15 text-slate-800 dark:text-white'}`}>
                            {displayedOrders.filter(o => expandedOrderIds[o.id]).length}/{displayedOrders.length}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Orders Feed */}
              <div className="space-y-3">
                {displayedOrders.map((order, ordIdx) => {
                  const status = order.status || 'pending';
                  const orderNum = order.orderNumber || order.id.substring(0, 8).toUpperCase();
                  const dateStr = order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Recent';
                  const isExpanded = Boolean(expandedOrderIds[order.id]);
                  const itemsCount = order.items?.reduce((sum: number, it: any) => sum + (it.quantity || 1), 0) || order.items?.length || 0;
                  const itemsSummary = order.items?.map((it: any) => `${it.quantity || 1}x ${it.name}`).join(', ') || 'Snack items';

                  const grossAmount = order.totalAmount || 0;
                  const netVendorEarnings = grossAmount * 0.80;
                  const platformFee = grossAmount * 0.20;

                  return (
                    <Card 
                      key={order.id || `order-${ordIdx}`} 
                      className={`glass-card border-slate-200 dark:border-white/10 bg-white/90 dark:bg-slate-900/60 shadow-sm overflow-hidden text-left transition-all hover:border-slate-300 dark:hover:border-white/20 ${
                        isExpanded ? 'ring-1 ring-amber-500/40 border-amber-500/30' : ''
                      }`}
                    >
                      {/* Interactive Header Bar */}
                      <div 
                        onClick={() => toggleOrderExpand(order.id)}
                        className="p-3.5 sm:p-4 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-white/[0.02] transition-colors space-y-3"
                      >
                        {/* Top Line: Status Badge, Order Number, Time, Paid Amount, Details Toggle */}
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          {/* Left Group */}
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Status Indicator */}
                            {status === 'pending' && (
                              <Badge className="bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/40 text-[9px] font-black uppercase tracking-widest animate-pulse">
                                Pending
                              </Badge>
                            )}
                            {status === 'accepted' && (
                              <Badge className="bg-blue-500/20 text-blue-700 dark:text-blue-400 border border-blue-500/40 text-[9px] font-black uppercase tracking-widest">
                                In Kitchen
                              </Badge>
                            )}
                            {status === 'shipped' && (
                              <Badge className="bg-purple-500/20 text-purple-700 dark:text-purple-400 border border-purple-500/40 text-[9px] font-black uppercase tracking-widest">
                                Out for Delivery
                              </Badge>
                            )}
                            {status === 'delivered' && (
                              <Badge className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40 text-[9px] font-black uppercase tracking-widest">
                                Delivered
                              </Badge>
                            )}
                            {status === 'cancelled' && (
                              <Badge className="bg-red-500/20 text-red-700 dark:text-red-400 border border-red-500/40 text-[9px] font-black uppercase tracking-widest">
                                Cancelled
                              </Badge>
                            )}

                            {/* Order Number & Copy */}
                            <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-2 py-0.5 rounded-md">
                              <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 font-mono">
                                #{orderNum}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard.writeText(orderNum);
                                  toast.success(`Order #${orderNum} copied to clipboard!`);
                                }}
                                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white transition-colors"
                                title="Copy Order Number"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>

                            <span className="text-[10px] text-slate-500 dark:text-muted-foreground">• {dateStr}</span>

                            {isUserAdmin && order.vendorName && (
                              <Badge variant="outline" className="text-[8px] font-black uppercase border-amber-500/30 text-amber-800 dark:text-amber-300 bg-amber-500/10">
                                Vendor: {order.vendorName}
                              </Badge>
                            )}
                          </div>

                          {/* Right Group: Paid Amount, Delete Action (if fulfilled/cancelled), & Explicit Details Toggle Button */}
                          <div className="flex items-center gap-2 sm:gap-2.5 ml-auto">
                            <div className="text-right">
                              <span className="text-xs sm:text-base font-black text-emerald-600 dark:text-emerald-400 font-mono">
                                ₦{grossAmount.toLocaleString()}
                              </span>
                            </div>

                            {(status === 'delivered' || status === 'cancelled') && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  promptDeleteSingleOrder(order);
                                }}
                                className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition-all text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0"
                                title="Delete fulfilled/cancelled order"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Delete</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleOrderExpand(order.id);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border ${
                                isExpanded
                                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/40'
                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 dark:text-muted-foreground dark:hover:text-white border-slate-200 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10'
                              }`}
                            >
                              <span>{isExpanded ? 'Less' : 'Details'}</span>
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                            </button>
                          </div>
                        </div>

                        {/* Middle Line: Customer info & Basket summary & Quick action */}
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-white/5 text-[11px]">
                          <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-muted-foreground">
                            <span className="font-bold text-slate-900 dark:text-white uppercase flex items-center gap-1">
                              <ChefHat className="w-3.5 h-3.5 text-amber-500" />
                              {order.userName || 'Guest Customer'}
                            </span>

                            {order.userPhone && (
                              <a
                                href={`tel:${order.userPhone}`}
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1 font-mono text-emerald-600 dark:text-emerald-400 hover:underline text-[10px] bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20"
                              >
                                <Phone className="w-2.5 h-2.5" /> {order.userPhone}
                              </a>
                            )}

                            <span>•</span>
                            <span className="truncate max-w-xs sm:max-w-md text-slate-600 dark:text-white/80 font-medium">
                              {itemsCount} {itemsCount === 1 ? 'item' : 'items'} ({itemsSummary})
                            </span>
                          </div>

                          {/* Quick Action Button in Header */}
                          <div className="flex items-center gap-1.5 ml-auto sm:ml-0" onClick={(e) => e.stopPropagation()}>
                            {(status === 'pending' || !status) && (
                              <Button
                                size="sm"
                                onClick={() => handleAcceptOrder(order)}
                                className="h-7 px-3 text-[9px] font-black uppercase tracking-wider bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
                              >
                                <CheckCircle2 className="w-3 h-3 mr-1" /> Accept
                              </Button>
                            )}
                            {status === 'accepted' && (
                              <Button
                                size="sm"
                                onClick={() => handleOpenShipModal(order)}
                                className="h-7 px-3 text-[9px] font-black uppercase tracking-wider bg-purple-600 hover:bg-purple-500 text-white shadow-sm"
                              >
                                <Truck className="w-3 h-3 mr-1" /> Ship / Set ETA
                              </Button>
                            )}
                            {status === 'shipped' && (
                              <Button
                                size="sm"
                                onClick={() => handleDeliverOrder(order)}
                                className="h-7 px-3 text-[9px] font-black uppercase tracking-wider bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
                              >
                                <PackageCheck className="w-3 h-3 mr-1" /> Deliver
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Expandable Body Dropdown */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            key={`order-detail-expanded-${order.id}`}
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.25, ease: 'easeInOut' }}
                            className="overflow-hidden border-t border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-black/40"
                          >
                            <div className="p-4 sm:p-5 space-y-4">
                              {/* Customer & Delivery Information Cards */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 p-3.5 rounded-xl shadow-sm">
                                <div className="space-y-1.5">
                                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground flex items-center gap-1.5">
                                    <ChefHat className="w-3.5 h-3.5 text-primary" /> Customer Contact
                                  </p>
                                  <p className="text-xs font-bold text-slate-900 dark:text-white uppercase">{order.userName || 'Guest Customer'}</p>
                                  {order.userPhone ? (
                                    <div className="flex items-center gap-2 text-xs">
                                      <Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                      <a href={`tel:${order.userPhone}`} className="text-emerald-600 dark:text-emerald-400 hover:underline font-mono font-bold">
                                        {order.userPhone}
                                      </a>
                                    </div>
                                  ) : (
                                    <p className="text-[10px] text-slate-400 dark:text-muted-foreground italic">No phone provided</p>
                                  )}
                                  {order.userEmail && (
                                    <p className="text-[10px] text-slate-500 dark:text-muted-foreground">{order.userEmail}</p>
                                  )}
                                </div>

                                <div className="space-y-1.5">
                                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-amber-500" /> Delivery Address & Notes
                                  </p>
                                  <p className="text-xs text-slate-700 dark:text-white/90 font-medium leading-relaxed">
                                    {order.deliveryAddress || 'Standard Express Delivery'}
                                  </p>
                                  {order.estimatedDeliveryTime && (
                                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase text-purple-700 dark:text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded-md w-fit mt-1">
                                      <Clock className="w-3 h-3" /> ETA: {order.estimatedDeliveryTime}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Items Ordered Breakdown */}
                              <div className="space-y-2">
                                <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground">
                                  Order Items ({order.items?.length || 0})
                                </p>
                                <div className="divide-y divide-slate-100 dark:divide-white/5 border border-slate-200 dark:border-white/5 rounded-xl overflow-hidden bg-white dark:bg-black/40 shadow-sm">
                                  {order.items?.map((item: any, idx: number) => (
                                    <div key={idx} className="p-2.5 sm:p-3 flex items-center justify-between gap-3 text-xs">
                                      <div className="flex items-center gap-3">
                                        {item.image ? (
                                          <img src={item.image} alt={item.name} className="w-10 h-10 rounded-lg object-cover bg-slate-100 dark:bg-white/5 flex-shrink-0" />
                                        ) : (
                                          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center justify-center flex-shrink-0">
                                            <ShoppingBag className="w-4 h-4 text-slate-400 dark:text-muted-foreground" />
                                          </div>
                                        )}
                                        <div>
                                          <p className="font-bold text-slate-900 dark:text-white uppercase">{item.name}</p>
                                          <p className="text-[10px] text-slate-500 dark:text-muted-foreground font-mono">
                                            ₦{(item.price || 0).toLocaleString()} × {item.quantity || 1}
                                          </p>
                                        </div>
                                      </div>
                                      <div className="text-right">
                                        <span className="font-black text-slate-900 dark:text-white font-mono">
                                          ₦{((item.price || 0) * (item.quantity || 1)).toLocaleString()}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Revenue Share Split Breakdown Card */}
                              <div className="p-3 bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 rounded-xl grid grid-cols-3 gap-2 text-center text-xs shadow-sm">
                                <div className="space-y-0.5">
                                  <span className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-wider">Gross Total</span>
                                  <p className="font-mono font-bold text-slate-900 dark:text-white">₦{grossAmount.toLocaleString()}</p>
                                </div>
                                <div className="space-y-0.5 border-x border-slate-200 dark:border-white/5">
                                  <span className="text-[9px] font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-wider">Store Net (80%)</span>
                                  <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400">₦{netVendorEarnings.toLocaleString()}</p>
                                </div>
                                <div className="space-y-0.5">
                                  <span className="text-[9px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">Fee (20%)</span>
                                  <p className="font-mono font-bold text-indigo-600 dark:text-indigo-300">₦{platformFee.toLocaleString()}</p>
                                </div>
                              </div>

                              {/* Rating & Review (if rated) */}
                              {order.rated && order.rating && (
                                <div className="p-3 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-1">
                                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                                    <span>Customer Rating: {order.rating} / 5 Stars</span>
                                  </div>
                                  {order.review && (
                                    <p className="text-xs text-slate-600 dark:text-muted-foreground italic">"{order.review}"</p>
                                  )}
                                </div>
                              )}

                              {/* Action Footer & Order Status Bar */}
                              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-3 border-t border-slate-200 dark:border-white/5">
                                <div className="flex flex-col">
                                  <span className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">Order Total:</span>
                                  <span className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono">
                                    ₦{grossAmount.toLocaleString()}
                                  </span>
                                </div>

                                {/* Full Action Buttons */}
                                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                                  {(status === 'pending' || !status) && (
                                    <>
                                      <Button
                                        onClick={() => handleAcceptOrder(order)}
                                        className="flex-1 sm:flex-initial h-9 px-4 text-[10px] sm:text-xs font-black uppercase tracking-wider bg-emerald-600 hover:bg-emerald-500 text-white"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Accept Order
                                      </Button>
                                      <Button
                                        onClick={() => handleCancelOrder(order)}
                                        variant="outline"
                                        className="h-9 px-3 text-[10px] font-black uppercase tracking-wider text-red-600 dark:text-red-400 border-red-500/30 hover:bg-red-500/10"
                                      >
                                        <XCircle className="w-3.5 h-3.5 mr-1" /> Cancel Order
                                      </Button>
                                    </>
                                  )}

                                  {status === 'accepted' && (
                                    <>
                                      <Button
                                        onClick={() => handleOpenShipModal(order)}
                                        className="flex-1 sm:flex-initial h-9 px-4 text-[10px] sm:text-xs font-black uppercase tracking-wider bg-purple-600 hover:bg-purple-500 text-white"
                                      >
                                        <Truck className="w-3.5 h-3.5 mr-1.5" /> Ship / Out for Delivery
                                      </Button>
                                      <Button
                                        onClick={() => handleCancelOrder(order)}
                                        variant="outline"
                                        className="h-9 px-3 text-[10px] font-black uppercase tracking-wider text-red-600 dark:text-red-400 border-red-500/30 hover:bg-red-500/10"
                                      >
                                        <XCircle className="w-3.5 h-3.5 mr-1" /> Cancel
                                      </Button>
                                    </>
                                  )}

                                  {status === 'shipped' && (
                                    <>
                                      <Button
                                        onClick={() => handleDeliverOrder(order)}
                                        className="flex-1 sm:flex-initial h-9 px-4 text-[10px] sm:text-xs font-black uppercase tracking-wider bg-emerald-600 hover:bg-emerald-500 text-white"
                                      >
                                        <PackageCheck className="w-3.5 h-3.5 mr-1.5" /> Mark Delivered
                                      </Button>
                                      <Button
                                        onClick={() => handleOpenShipModal(order)}
                                        variant="outline"
                                        className="h-9 px-3 text-[10px] font-black uppercase tracking-wider border-slate-300 dark:border-white/20 hover:bg-slate-100 dark:hover:bg-white/10 text-purple-700 dark:text-purple-300"
                                      >
                                        <Clock className="w-3.5 h-3.5 mr-1" /> Update ETA
                                      </Button>
                                    </>
                                  )}

                                  {status === 'delivered' && (
                                    <div className="flex flex-wrap items-center gap-2">
                                      <div className="flex items-center gap-1.5 text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase py-1.5 px-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                                        <CheckCircle2 className="w-4 h-4" /> Delivered & Completed
                                      </div>
                                      <Button
                                        type="button"
                                        onClick={() => promptDeleteSingleOrder(order)}
                                        variant="outline"
                                        className="h-9 px-3 text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/10"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete Order
                                      </Button>
                                    </div>
                                  )}

                                  {status === 'cancelled' && (
                                    <div className="flex flex-wrap items-center gap-2">
                                      <div className="flex items-center gap-1.5 text-xs font-black text-red-600 dark:text-red-400 uppercase py-1.5 px-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                                        <XCircle className="w-4 h-4" /> Order Cancelled
                                      </div>
                                      <Button
                                        type="button"
                                        onClick={() => promptDeleteSingleOrder(order)}
                                        variant="outline"
                                        className="h-9 px-3 text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/10"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete Order
                                      </Button>
                                    </div>
                                  )}

                                  <Button
                                    onClick={() => toggleOrderExpand(order.id)}
                                    variant="ghost"
                                    size="sm"
                                    className="h-9 px-3 text-[10px] font-black uppercase tracking-wider text-slate-500 hover:text-slate-900 dark:text-muted-foreground dark:hover:text-white"
                                  >
                                    <ChevronUp className="w-3.5 h-3.5 mr-1" /> Close Drawer
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </Card>
                  );
                })}

                {displayedOrders.length === 0 && (
                  <div className="glass-card p-12 text-center border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.02] space-y-3">
                    <Truck className="w-12 h-12 text-slate-400 dark:text-muted-foreground mx-auto opacity-30" />
                    <p className="text-sm font-bold uppercase text-slate-900 dark:text-white">No Orders Found</p>
                    <p className="text-xs text-slate-500 dark:text-muted-foreground">
                      {orderSearchQuery || orderStatusFilter !== 'all'
                        ? 'No orders matched your active filters or search criteria.'
                        : 'New customer snack orders will appear here in real-time.'}
                    </p>
                    {(orderSearchQuery || orderStatusFilter !== 'all') && (
                      <Button
                        onClick={() => {
                          setOrderStatusFilter('all');
                          setOrderSearchQuery('');
                        }}
                        variant="outline"
                        className="text-[10px] font-black uppercase tracking-wider h-8"
                      >
                        Reset Filters
                      </Button>
                    )}
                  </div>
                )}
                {hasMoreOrders && !orderSearchQuery && orderStatusFilter === 'all' && (
                  <div className="mt-6 flex justify-center">
                    <Button variant="outline" onClick={() => setOrdersLimitCount(c => c + 20)} className="font-black text-xs uppercase tracking-wider">
                      Load more orders
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeSubTab === 'products' && (
            <motion.div 
              key="products"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground">
                    {isUserAdmin ? 'Vendor Products (Admin View)' : 'My Live Products List'}
                  </h3>
                  {isUserAdmin && (
                    <Badge variant="outline" className="border-amber-500/40 text-amber-800 dark:text-amber-400 bg-amber-500/10 text-[8px] font-black uppercase tracking-wider">
                      Admin
                    </Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
                  {isUserAdmin && (
                    <VendorFilterCustomDropdown
                      selectedVendor={selectedVendorFilter}
                      onSelectVendor={setSelectedVendorFilter}
                      vendors={adminVendors}
                      totalAllCount={allProducts.length}
                      countLabel="products"
                      getItemCount={(vid) => allProducts.filter(p => p.vendorId === vid).length}
                      currentUserId={user?.uid}
                      className="w-full sm:w-auto"
                    />
                  )}
                  <Button onClick={() => openProductModal()} className="text-[10px] sm:text-xs font-black uppercase tracking-widest h-9 sm:h-10 gradient-bg ml-auto sm:ml-0">
                    <Plus className="w-4 h-4 mr-1.5" /> Add Product Detail
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-6">
                {displayedProducts.map((p, pIdx) => (
                  <Card key={p.id || `prod-${pIdx}`} className="glass-card border-slate-200 dark:border-white/10 bg-white/90 dark:bg-slate-900/60 shadow-sm overflow-hidden group flex flex-col h-full">
                    <div className="relative aspect-video bg-slate-100 dark:bg-black/40 overflow-hidden flex items-center justify-center border-b border-slate-200 dark:border-white/10">
                      {p.image ? (
                        <img src={p.image} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt={p.name} />
                      ) : (
                        <Store className="w-10 h-10 text-slate-400 dark:text-muted-foreground opacity-50" />
                      )}
                      <div className="absolute top-2 right-2 flex flex-col gap-1 items-end sm:flex-row sm:top-3 sm:right-3">
                        {isUserAdmin && (
                          <Badge variant="outline" className="text-[7px] sm:text-[8px] font-black uppercase tracking-wider border-amber-500/30 text-amber-800 dark:text-amber-300 bg-white/80 dark:bg-black/70 backdrop-blur-md px-1 py-0.5">
                            {adminVendors.find(v => v.id === p.vendorId)?.name || p.vendorId}
                          </Badge>
                        )}
                        <Badge 
                          variant={p.stockStatus === 'in_stock' || (p.stockStatus === undefined && p.available !== false) ? 'default' : p.stockStatus === 'restocking' ? 'secondary' : 'destructive'} 
                          className="text-[7px] sm:text-[8px] font-black uppercase tracking-wider px-1 py-0.5"
                        >
                          {p.stockStatus === 'in_stock' || (p.stockStatus === undefined && p.available !== false) ? 'In Stock' : p.stockStatus === 'restocking' ? 'Restocking' : 'Out'}
                        </Badge>
                        <Badge variant="outline" className="text-[7px] sm:text-[8px] font-black uppercase tracking-wider border-slate-200 dark:border-white/10 bg-white/80 dark:bg-black/60 text-slate-800 dark:text-white backdrop-blur-md px-1 py-0.5">
                          {p.category}
                        </Badge>
                      </div>
                    </div>
                    <div className="p-3 md:p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <h4 className="text-xs md:text-sm font-bold text-slate-900 dark:text-white truncate uppercase tracking-tight">{p.name}</h4>
                        <p className="text-[10px] md:text-xs text-slate-500 dark:text-muted-foreground line-clamp-2 mt-1 h-6 md:h-8">{p.description || 'No description available.'}</p>
                      </div>
                      <div className="flex flex-col gap-2.5">
                        <div className="flex flex-col">
                          <span className="text-sm md:text-base lg:text-lg font-black text-emerald-600 dark:text-emerald-400">₦{p.price.toLocaleString()}</span>
                          {p.slashPrice && (
                            <span className="text-[9px] md:text-[10px] text-slate-400 dark:text-muted-foreground line-through">₦{p.slashPrice.toLocaleString()}</span>
                          )}
                        </div>
                        <div className="flex gap-1.5 w-full">
                          <button 
                            onClick={() => openProductModal(p)}
                            className="flex-1 p-2 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10 hover:border-slate-300 dark:hover:border-white/20 transition-all text-slate-700 dark:text-white active:scale-95 flex items-center justify-center"
                            title="Edit"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button 
                            onClick={() => promptDeleteProduct(p.id, p.name, p.image)}
                            className="flex-1 p-2 rounded-lg bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 transition-all text-red-600 dark:text-red-400 active:scale-95 flex items-center justify-center"
                            title="Delete Product"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
                {displayedProducts.length === 0 && (
                  <div className="col-span-full py-16 text-center space-y-2">
                    <Store className="w-12 h-12 text-slate-400 dark:text-muted-foreground mx-auto opacity-30" />
                    <p className="text-sm font-bold uppercase text-slate-500 dark:text-muted-foreground">
                      {selectedVendorFilter !== 'all' ? 'No Products For This Vendor' : 'No Products Uploaded'}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-muted-foreground opacity-60">Upload products so they can show in the Cinema store.</p>
                  </div>
                )}
              </div>
              {hasMoreProducts && selectedVendorFilter === 'all' && (
                <div className="mt-6 flex justify-center">
                  <Button variant="outline" onClick={() => setProductsLimitCount(c => c + 30)} className="font-black text-xs uppercase tracking-wider">
                    Load more products
                  </Button>
                </div>
              )}
            </motion.div>
          )}

          {/* BRAND & FLYER STUDIO TAB */}
          {activeSubTab === 'brand' && (
            <motion.div 
              key="brand"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              {/* Header & Controls */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h3 className="text-xs sm:text-sm font-black uppercase tracking-widest text-slate-900 dark:text-white flex items-center gap-2">
                    <Store className="w-4 h-4 text-amber-500" /> Brand Storefront & Flyer Studio
                  </h3>
                  <p className="text-[9px] sm:text-xs text-slate-500 dark:text-muted-foreground uppercase font-medium mt-0.5">
                    Upload your brand flyer banner & logo, define what you sell, and share your direct Crave Aura store link
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                  {/* Admin Vendor Filter */}
                  {isUserAdmin && (
                    <VendorFilterCustomDropdown
                      selectedVendor={selectedVendorFilter}
                      onSelectVendor={setSelectedVendorFilter}
                      vendors={adminVendors}
                      totalAllCount={adminVendors.length}
                      countLabel="brands"
                      currentUserId={user?.uid}
                      variant="gold"
                      className="w-full sm:w-auto"
                    />
                  )}

                  <Button 
                    type="button"
                    onClick={() => handleCopyStoreLink()}
                    className="flex-1 sm:flex-initial text-[10px] uppercase font-black tracking-widest h-9 bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25"
                  >
                    <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy Store Link
                  </Button>

                  <Button 
                    type="button"
                    onClick={() => handleShareStore()}
                    className="flex-1 sm:flex-initial text-[10px] uppercase font-black tracking-widest h-9 gradient-bg shadow-sm"
                  >
                    <Share2 className="w-3.5 h-3.5 mr-1.5" /> Share Store
                  </Button>
                </div>
              </div>

              {/* Shareable Store URL Banner */}
              <Card className="glass-card p-4 sm:p-5 border-amber-500/30 bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent relative overflow-hidden shadow-sm">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse shadow-sm" />
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                        <Globe className="w-3 h-3 text-amber-500" /> Direct Brand Store Link Active
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Share your store link on WhatsApp, Instagram, or TikTok. Customers who click will land straight inside your storefront!
                    </p>
                    <div className="flex items-center gap-2 pt-1 font-mono text-[11px] text-slate-700 dark:text-slate-200 bg-white/70 dark:bg-black/50 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 break-all select-all shadow-inner">
                      <Store className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="font-bold">{getVendorStoreUrl()}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0 w-full md:w-auto">
                    <Button
                      type="button"
                      onClick={() => handleCopyStoreLink()}
                      className="flex-1 md:flex-initial text-[10px] font-black uppercase tracking-wider h-9 px-3.5 border border-amber-500/40 bg-white dark:bg-black/60 text-slate-800 dark:text-white hover:bg-amber-500/10 shadow-xs"
                    >
                      <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy Link
                    </Button>
                    <Button
                      type="button"
                      onClick={() => handleOpenStorePreview()}
                      className="flex-1 md:flex-initial text-[10px] font-black uppercase tracking-wider h-9 px-4 gradient-bg text-slate-950 shadow-md hover:brightness-110"
                    >
                      <ExternalLink className="w-3.5 h-3.5 mr-1.5" /> Visit Store
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Grid: Edit Form (Left) & Customer Preview (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Brand Setup Form */}
                <div className="lg:col-span-7 space-y-5">
                  <form onSubmit={handleSaveBrandProfile} className="space-y-5">
                    
                    {/* SECTION 1: VISUAL IDENTITY & BANNER */}
                    <Card className="glass-card p-4 sm:p-5 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] space-y-4 shadow-sm">
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-black flex items-center justify-center border border-amber-500/20">1</span>
                          <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                            <ImageIcon className="w-3.5 h-3.5 text-amber-500" /> Store Flyer Banner & Logo
                          </h4>
                        </div>
                        <Badge variant="outline" className="text-[8px] font-black uppercase text-amber-800 dark:text-amber-400 border-amber-500/30 bg-amber-500/10">
                          Visual Identity
                        </Badge>
                      </div>

                      {/* Flyer Banner Upload */}
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                            Brand Flyer Banner (Menu / Poster)
                          </label>
                          <span className="text-[9px] font-bold text-slate-400 uppercase">Recommended: 16:9 or 4:3 high-res</span>
                        </div>

                        {/* Hidden File Input for Flyer */}
                        <input 
                          type="file" 
                          ref={flyerFileInputRef}
                          accept="image/*" 
                          className="hidden" 
                          onChange={handleFlyerUpload}
                        />

                        {brandForm.flyer ? (
                          <div className="relative group rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 aspect-[16/9] bg-slate-950 shadow-md">
                            <img 
                              src={brandForm.flyer} 
                              alt="Brand Flyer Banner" 
                              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex items-end justify-between p-4">
                              <div className="space-y-0.5">
                                <p className="text-xs font-black text-white uppercase tracking-wider drop-shadow flex items-center gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Active Store Banner
                                </p>
                                <p className="text-[9px] text-white/80 font-medium">Shown at top of your Crave Aura store & directory</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => flyerFileInputRef.current?.click()}
                                  disabled={isUploadingFlyer}
                                  className="h-8 text-[9px] uppercase font-black bg-black/70 border-white/25 text-white hover:bg-black/90 shadow-sm"
                                >
                                  {isUploadingFlyer ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Upload className="w-3 h-3 mr-1" />}
                                  Replace
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  onClick={handleRemoveFlyer}
                                  className="h-8 text-[9px] uppercase font-black shadow-sm"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div 
                            onClick={() => flyerFileInputRef.current?.click()}
                            className="border-2 border-dashed border-amber-500/40 hover:border-amber-500/70 bg-amber-500/5 hover:bg-amber-500/10 rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all space-y-2 group shadow-xs"
                          >
                            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-amber-500 group-hover:scale-110 transition-transform">
                              {isUploadingFlyer ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
                            </div>
                            <div className="space-y-1">
                              <p className="text-xs font-black uppercase text-slate-800 dark:text-white">
                                {isUploadingFlyer ? 'Uploading Flyer...' : 'Click to Upload Brand Flyer / Menu Poster'}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-muted-foreground max-w-sm mx-auto">
                                Upload your food flyer, drink menu, or promo poster to visually showcase your items.
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Logo Section */}
                      <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-white/5">
                        <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          Brand Logo / Avatar
                        </label>
                        <input 
                          type="file" 
                          ref={logoFileInputRef}
                          accept="image/*" 
                          className="hidden" 
                          onChange={handleLogoUpload}
                        />
                        <div className="flex items-center gap-3.5 bg-slate-50 dark:bg-white/5 p-3 rounded-2xl border border-slate-200 dark:border-white/10">
                          <div 
                            onClick={() => logoFileInputRef.current?.click()}
                            className="relative w-16 h-16 rounded-2xl border-2 border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-black/40 overflow-hidden flex items-center justify-center cursor-pointer hover:border-amber-500 transition-all shrink-0 shadow-xs"
                          >
                            {isUploadingLogo ? (
                              <Loader2 className="w-5 h-5 text-amber-500 animate-spin" />
                            ) : brandForm.logo ? (
                              <img src={brandForm.logo} alt="Logo" className="w-full h-full object-cover" />
                            ) : (
                              <Store className="w-7 h-7 text-amber-500/70" />
                            )}
                          </div>
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-xs font-black uppercase text-slate-900 dark:text-white">
                                {brandForm.logo ? 'Logo Attached' : 'No Logo Uploaded'}
                              </p>
                              {brandForm.logo && (
                                <Badge variant="outline" className="text-[7px] font-black border-emerald-500/30 text-emerald-600 bg-emerald-500/10">
                                  Live
                                </Badge>
                              )}
                            </div>
                            <p className="text-[9px] text-slate-500 dark:text-muted-foreground">Appears as your verified store avatar beside your products</p>
                            <div className="flex items-center gap-2 pt-0.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => logoFileInputRef.current?.click()}
                                disabled={isUploadingLogo}
                                className="h-7 text-[9px] uppercase font-black border-slate-300 dark:border-white/15 text-slate-800 dark:text-white"
                              >
                                <Upload className="w-3 h-3 mr-1" /> {brandForm.logo ? 'Change' : 'Upload Logo'}
                              </Button>
                              {brandForm.logo && (
                                <button
                                  type="button"
                                  onClick={handleRemoveLogo}
                                  className="text-[9px] font-black text-rose-500 hover:text-rose-600 uppercase px-2 py-1 rounded hover:bg-rose-500/10 transition-colors"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </Card>

                    {/* SECTION 2: STORE DETAILS & SPECIALTY */}
                    <Card className="glass-card p-4 sm:p-5 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] space-y-4 shadow-sm">
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-black flex items-center justify-center border border-amber-500/20">2</span>
                          <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Store className="w-3.5 h-3.5 text-amber-500" /> Store Profile & Offerings
                          </h4>
                        </div>
                        <Badge variant="outline" className="text-[8px] font-black uppercase text-amber-800 dark:text-amber-400 border-amber-500/30 bg-amber-500/10">
                          Store Details
                        </Badge>
                      </div>

                      {/* Store Name */}
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center justify-between">
                          <span>Brand / Store Name <span className="text-rose-500">*</span></span>
                          <span className="text-[9px] font-normal text-slate-400">e.g. Lagos Munchies, Campus Treats</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={brandForm.name}
                          onChange={(e) => setBrandForm(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="e.g. Lagos Munchies, Campus Treats"
                          className="w-full bg-slate-50 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 shadow-inner"
                        />
                      </div>

                      {/* Tagline / What you sell */}
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center justify-between">
                          <span>Tagline / What You Sell <span className="text-amber-500">*</span></span>
                          <span className="text-[9px] font-normal text-slate-400">Sub-headline</span>
                        </label>
                        <input
                          type="text"
                          value={brandForm.tagline}
                          onChange={(e) => setBrandForm(prev => ({ ...prev, tagline: e.target.value }))}
                          placeholder="e.g. Authentic Pastries, Gourmet Sips, Burger & Small Chops"
                          className="w-full bg-slate-50 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 shadow-inner"
                        />
                        <p className="text-[9px] text-slate-400 font-medium">Displayed right below your brand name in Crave Aura so shoppers know what you sell immediately.</p>
                      </div>

                      {/* Specialty Dropdown & Delivery Time */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                            Brand Specialty / Category
                          </label>
                          <CustomPlatformDropdown
                            value={brandForm.category || STORE_CATEGORIES[0]}
                            onChange={(val) => setBrandForm(prev => ({ ...prev, category: val }))}
                            options={STORE_CATEGORIES as unknown as string[]}
                            variant="gold"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center justify-between">
                            <span>Default Delivery Time</span>
                            <span className="text-[9px] font-normal text-slate-400">ETA</span>
                          </label>
                          <input
                            type="text"
                            value={brandForm.deliveryTime}
                            onChange={(e) => setBrandForm(prev => ({ ...prev, deliveryTime: e.target.value }))}
                            placeholder="e.g. 5-10 mins, 15-20 mins"
                            className="w-full bg-slate-50 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 shadow-inner"
                          />
                        </div>
                      </div>

                      {/* Contact Phone & Telegram Alerts (Telegram only visible to Admins) */}
                      <div className={isUserAdmin ? "grid grid-cols-1 sm:grid-cols-2 gap-4" : "space-y-1.5"}>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center justify-between">
                            <span>Vendor Phone / WhatsApp</span>
                            <span className="text-[9px] font-normal text-slate-400">Order Alerts</span>
                          </label>
                          <input
                            type="tel"
                            value={brandForm.phone}
                            onChange={(e) => setBrandForm(prev => ({ ...prev, phone: e.target.value }))}
                            placeholder="080123xxxxx"
                            className="w-full bg-slate-50 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 shadow-inner"
                          />
                        </div>

                        {isUserAdmin && (
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                              Telegram Dispatch Group ID <span className="text-[9px] text-amber-500 font-normal">(Admin Only)</span>
                            </label>
                            <input
                              type="text"
                              value={brandForm.telegramGroupId}
                              onChange={(e) => setBrandForm(prev => ({ ...prev, telegramGroupId: e.target.value }))}
                              placeholder="e.g. -100xxxxxxxxxx"
                              className="w-full bg-slate-50 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 shadow-inner"
                            />
                          </div>
                        )}
                      </div>
                    </Card>

                    {/* SECTION 3: BRAND STORY / BIO */}
                    <Card className="glass-card p-4 sm:p-5 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] space-y-4 shadow-sm">
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-black flex items-center justify-center border border-amber-500/20">3</span>
                          <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                            <ChefHat className="w-3.5 h-3.5 text-amber-500" /> About Your Kitchen & Craft
                          </h4>
                        </div>
                        <Badge variant="outline" className="text-[8px] font-black uppercase text-slate-500 dark:text-muted-foreground">
                          Bio & Story
                        </Badge>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          Brand Story / About
                        </label>
                        <textarea
                          rows={3}
                          value={brandForm.description}
                          onChange={(e) => setBrandForm(prev => ({ ...prev, description: e.target.value }))}
                          placeholder="Tell cinema shoppers about your kitchen, fresh ingredients, packaging standards, and passion..."
                          className="w-full bg-slate-50 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-xl p-3 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 resize-none shadow-inner"
                        />
                      </div>
                    </Card>

                    {/* SECTION 4: DELIVERY LOCATIONS & COVERAGE (LAGOS) */}
                    <Card className="glass-card p-4 sm:p-5 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] space-y-4 shadow-sm">
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-black flex items-center justify-center border border-amber-500/20">4</span>
                          <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-amber-500" /> Delivery Coverage & Areas (Lagos)
                          </h4>
                        </div>
                        <Badge variant="outline" className="text-[8px] font-black uppercase text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10">
                          {brandForm.deliveryCoverageType === 'all' ? 'Statewide' : `${brandForm.deliveryLocations?.length || 0} Areas`}
                        </Badge>
                      </div>

                      {/* Coverage Type Switcher */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-1.5 bg-slate-100 dark:bg-black/40 rounded-2xl border border-slate-200 dark:border-white/10">
                        <button
                          type="button"
                          onClick={() => setBrandForm(prev => ({ ...prev, deliveryCoverageType: 'all' }))}
                          className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            brandForm.deliveryCoverageType === 'all'
                              ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-md shadow-amber-500/20'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>All Lagos Locations (Statewide)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setBrandForm(prev => ({ ...prev, deliveryCoverageType: 'specific' }))}
                          className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            brandForm.deliveryCoverageType === 'specific'
                              ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-md shadow-amber-500/20'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                          }`}
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>Choose Areas You Can Deliver To</span>
                        </button>
                      </div>

                      {brandForm.deliveryCoverageType === 'all' ? (
                        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                          <p className="text-xs font-medium">
                            Your store is visible and deliverable to customers anywhere in Lagos State (all universities, colleges, mainland and island zones).
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4 pt-1">
                          {/* Quick Category Chips */}
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                            <button
                              type="button"
                              onClick={() => setLocationCategoryFilter('all')}
                              className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider shrink-0 cursor-pointer ${
                                locationCategoryFilter === 'all'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                              }`}
                            >
                              All Lagos ({LAGOS_LOCATIONS.length})
                            </button>
                            {LAGOS_LOCATION_CATEGORIES.map((cat, catIdx) => (
                              <button
                                key={cat.id || `loc-cat-${catIdx}`}
                                type="button"
                                onClick={() => setLocationCategoryFilter(cat.id)}
                                className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider shrink-0 cursor-pointer flex items-center gap-1 ${
                                  locationCategoryFilter === cat.id
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                                }`}
                              >
                                <span>{cat.icon}</span>
                                <span>{cat.name}</span>
                              </button>
                            ))}
                          </div>

                          {/* Quick Group Presets & Clear All */}
                          <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-black uppercase">
                            <span className="text-slate-400 mr-1">Quick Select:</span>
                            <button
                              type="button"
                              onClick={() => handleSelectBrandCategoryLocations('schools')}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/20 cursor-pointer transition-colors"
                            >
                              + All Schools & Campuses
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSelectBrandCategoryLocations('mainland-central')}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/20 cursor-pointer transition-colors"
                            >
                              + All Yaba & Surulere
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSelectBrandCategoryLocations('island')}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/20 cursor-pointer transition-colors"
                            >
                              + All Island & Lekki
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSelectBrandCategoryLocations('ikeja-central')}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/20 cursor-pointer transition-colors"
                            >
                              + All Ikeja
                            </button>
                            {brandForm.deliveryLocations && brandForm.deliveryLocations.length > 0 && (
                              <button
                                type="button"
                                onClick={handleClearAllBrandLocations}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 cursor-pointer transition-colors ml-auto"
                              >
                                Clear All ({brandForm.deliveryLocations.length})
                              </button>
                            )}
                          </div>

                          {/* Search Input */}
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={locationSearchTerm}
                              onChange={(e) => setLocationSearchTerm(e.target.value)}
                              placeholder="Search schools (UNILAG, LASU, YABATECH...), LGAs, towns, or estates..."
                              className="w-full bg-slate-50 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-xl pl-9 pr-3.5 py-2 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 shadow-inner"
                            />
                            {locationSearchTerm && (
                              <button
                                type="button"
                                onClick={() => setLocationSearchTerm('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {/* Custom Location Input */}
                          <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-black/30 border border-dashed border-amber-500/30 space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center justify-between">
                              <span>Add Custom Hostel, Estate, Hall or Landmark</span>
                              <span className="text-[9px] text-amber-500 font-normal">Custom Input</span>
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={customLocationInput}
                                onChange={(e) => setCustomLocationInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddBrandCustomLocation();
                                  }
                                }}
                                placeholder="e.g. Moremi Hall UNILAG, Block C New Hall, Parkview Gate 2..."
                                className="flex-1 bg-white dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 shadow-inner"
                              />
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => handleAddBrandCustomLocation()}
                                disabled={!customLocationInput.trim()}
                                className="h-8 px-3 rounded-xl text-[10px] font-black uppercase gradient-bg !text-white shadow-xs cursor-pointer"
                              >
                                <Plus className="w-3 h-3 mr-1" /> Add
                              </Button>
                            </div>
                          </div>

                          {/* Selected Locations Chips Box */}
                          {brandForm.deliveryLocations && brandForm.deliveryLocations.length > 0 && (
                            <div className="p-3 rounded-2xl bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                                  Selected Delivery Locations ({brandForm.deliveryLocations.length})
                                </span>
                                <span className="text-[9px] text-slate-400 font-medium">Click ✕ to remove</span>
                              </div>
                              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                                {brandForm.deliveryLocations.map((loc, locIdx) => (
                                  <span
                                    key={loc || `loc-chip-${locIdx}`}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-500/40 text-slate-900 dark:text-amber-200 text-[10px] font-bold shadow-xs"
                                  >
                                    <MapPin className="w-2.5 h-2.5 text-amber-500" />
                                    <span>{loc}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleBrandLocation(loc)}
                                      className="hover:text-rose-500 transition-colors p-0.5"
                                      title={`Remove ${loc}`}
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Locations Selection Grid */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                <MapPin className="w-3 h-3 text-amber-500" />
                                <span>Choose from Lagos Directory</span>
                              </label>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={handleToggleSelectAllDirectoryLocations}
                                  className={`px-2.5 py-1 rounded-lg active:scale-95 text-[9px] font-black uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center gap-1 ${
                                    isAllVisibleDirectoryLocationsSelected
                                      ? 'bg-rose-500 hover:bg-rose-600 text-white'
                                      : 'bg-amber-500 hover:bg-amber-600 text-white'
                                  }`}
                                >
                                  {isAllVisibleDirectoryLocationsSelected ? (
                                    <>
                                      <X className="w-2.5 h-2.5 stroke-[3]" /> Unselect All
                                    </>
                                  ) : (
                                    <>
                                      <Check className="w-2.5 h-2.5 stroke-[3]" /> Select All
                                    </>
                                  )}
                                </button>
                                <span className="hidden sm:inline text-[9px] text-slate-400 font-medium">Click to select/deselect</span>
                              </div>
                            </div>
                            <div className="max-h-56 overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-black/40 p-2 space-y-1">
                              {visibleDirectoryLocations.map((loc: LocationItem, locIdx: number) => {
                                  const isSelected = brandForm.deliveryLocations?.includes(loc.name);
                                  return (
                                    <div
                                      key={loc.id || `loc-row-${locIdx}`}
                                      onClick={() => handleToggleBrandLocation(loc.name)}
                                      className={`p-2 rounded-xl flex items-center justify-between gap-2 cursor-pointer transition-all ${
                                        isSelected
                                          ? 'bg-amber-500/20 border border-amber-500/50 text-slate-900 dark:text-white font-bold'
                                          : 'hover:bg-slate-200/60 dark:hover:bg-white/5 border border-transparent text-slate-700 dark:text-slate-300 font-medium'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <div className={`w-4 h-4 rounded-md flex items-center justify-center text-[10px] border transition-colors ${
                                          isSelected ? 'bg-amber-500 text-white border-amber-500' : 'border-slate-300 dark:border-white/20'
                                        }`}>
                                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs truncate">{loc.name}</p>
                                          {loc.subArea && (
                                            <p className="text-[9px] text-slate-400 truncate">{loc.subArea}</p>
                                          )}
                                        </div>
                                      </div>
                                      {loc.isSchool && (
                                        <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-600 dark:text-blue-400 shrink-0">
                                          Campus
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        </div>
                      )}
                    </Card>

                    {/* Submit Button */}
                    <Button
                      type="submit"
                      disabled={isSavingBrand}
                      className="w-full h-12 text-xs font-black uppercase tracking-widest gradient-bg shadow-lg hover:brightness-110 active:scale-[0.99] transition-all"
                    >
                      {isSavingBrand ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving Storefront Profile...
                        </>
                      ) : (
                        <>
                          <Store className="w-4 h-4 mr-2" /> Save & Update Brand Storefront
                        </>
                      )}
                    </Button>
                  </form>
                </div>

                {/* Right Column: Live Customer Preview Card */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-amber-500" /> Live Customer Storefront Preview
                    </h4>
                    <span className="text-[9px] font-black text-amber-500 uppercase px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20">
                      Crave Aura View
                    </span>
                  </div>

                  {/* Flyer Card Preview */}
                  <div 
                    onClick={() => handleOpenStorePreview()}
                    className="glass-card rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-900 shadow-xl group hover:border-amber-500/50 transition-all cursor-pointer relative"
                  >
                    {/* Flyer Banner Header */}
                    <div className="relative aspect-[16/9] w-full bg-slate-950 overflow-hidden">
                      {brandForm.flyer ? (
                        <img 
                          src={brandForm.flyer} 
                          alt="Flyer Preview" 
                          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-amber-500/20 via-slate-900 to-black">
                          <Store className="w-10 h-10 text-amber-500/40 mb-2 animate-pulse" />
                          <p className="text-xs font-black text-white/70 uppercase">Brand Flyer Banner</p>
                          <p className="text-[9px] text-white/40">Upload a flyer in Step 1 to preview here</p>
                        </div>
                      )}

                      {/* Top Overlay Badges */}
                      <div className="absolute top-3 left-3 right-3 flex justify-between items-center pointer-events-none">
                        <span className="bg-black/75 backdrop-blur-md text-amber-400 text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border border-amber-500/30 shadow-md">
                          {brandForm.category || 'Store'}
                        </span>
                        <span className="bg-black/75 backdrop-blur-md text-white text-[9px] font-black uppercase px-2.5 py-1 rounded-lg flex items-center gap-1 border border-white/15 shadow-md">
                          <Clock className="w-2.5 h-2.5 text-amber-400" /> {brandForm.deliveryTime || '5-10 mins'}
                        </span>
                      </div>
                    </div>

                    {/* Content Section */}
                    <div className="p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-black/60 border-2 border-slate-200 dark:border-white/10 overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
                          {brandForm.logo ? (
                            <img src={brandForm.logo} alt="Logo" className="w-full h-full object-cover" />
                          ) : (
                            <Store className="w-6 h-6 text-amber-500" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase truncate">
                            {brandForm.name || 'Your Brand Name'}
                          </h4>
                          <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 truncate">
                            {brandForm.tagline || 'What you sell / specialty drinks & snacks'}
                          </p>
                        </div>
                      </div>

                      {brandForm.description && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {brandForm.description}
                        </p>
                      )}

                      {/* Delivery Coverage Preview Pill */}
                      <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center gap-2 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                        <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="truncate">
                          {brandForm.deliveryCoverageType === 'all' 
                            ? 'Delivers Statewide across Lagos' 
                            : brandForm.deliveryLocations && brandForm.deliveryLocations.length > 0
                              ? `Delivers to: ${brandForm.deliveryLocations.slice(0, 2).join(', ')}${brandForm.deliveryLocations.length > 2 ? ` +${brandForm.deliveryLocations.length - 2} more` : ''}`
                              : 'No specific areas selected (Statewide)'}
                        </span>
                      </div>

                      {/* Products count info & Visit CTA */}
                      <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-white/5 text-[9px] font-black uppercase text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1">
                          <ShoppingBag className="w-3 h-3 text-amber-500" /> {displayedProducts.length} Products in Menu
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenStorePreview();
                          }}
                          className="text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 font-black uppercase"
                        >
                          Visit Store <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick Tips Callout */}
                  <div className="p-3.5 rounded-2xl bg-amber-500/5 dark:bg-white/[0.03] border border-amber-500/20 dark:border-white/10 space-y-2">
                    <p className="text-[10px] font-black uppercase text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-amber-500" /> Pro Tip for Maximum Sales
                    </p>
                    <ul className="text-[9px] text-slate-600 dark:text-slate-300 space-y-1 list-disc pl-4 font-medium leading-relaxed">
                      <li>Use a clear, vibrant flyer showcasing your popular items and combo offers.</li>
                      <li>Include your direct store link on your WhatsApp Status and social media bio.</li>
                      <li>Products you add in the Products tab automatically display inside your store.</li>
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* DEDICATED TRANSACTIONS ACTIVITY TAB */}
          {activeSubTab === 'transactions' && (
            <motion.div 
              key="transactions"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              {/* Header & Controls */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h3 className="text-xs sm:text-sm font-black uppercase tracking-widest text-slate-900 dark:text-white flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Store Sales & Financial Activity Log
                  </h3>
                  <p className="text-[9px] sm:text-xs text-slate-500 dark:text-muted-foreground uppercase font-medium mt-0.5">
                    Real-time ledger of incoming store sales, customer orders, platform commission, and payout settlements
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                  {/* Admin Vendor Filter */}
                  {isUserAdmin && (
                    <VendorFilterCustomDropdown
                      selectedVendor={selectedVendorFilter}
                      onSelectVendor={setSelectedVendorFilter}
                      vendors={adminVendors}
                      totalAllCount={history.length}
                      countLabel="logs"
                      getItemCount={(vid) => history.filter(h => h.vendorId === vid).length}
                      currentUserId={user?.uid}
                      className="w-full sm:w-auto"
                    />
                  )}

                  {/* Search box */}
                  <div className="relative flex-1 md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search order #, customer, ID..."
                      value={txSearchQuery}
                      onChange={(e) => setTxSearchQuery(e.target.value)}
                      className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg pl-8 pr-7 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-primary/50 font-medium"
                    />
                    {txSearchQuery && (
                      <button 
                        type="button" 
                        onClick={() => setTxSearchQuery('')} 
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-muted-foreground dark:hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Transactions Metrics Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="glass-card p-3.5 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm space-y-1">
                  <span className="text-[8px] sm:text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-wider flex items-center gap-1">
                    <ArrowDownLeft className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Sales Volume (Gross)
                  </span>
                  <p className="text-sm sm:text-base font-black text-slate-900 dark:text-white">₦{computedStats.totalRevenue.toLocaleString()}</p>
                  <p className="text-[8px] text-slate-500 dark:text-muted-foreground uppercase font-mono">100% total sales</p>
                </Card>

                <Card className="glass-card p-3.5 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm space-y-1">
                  <span className="text-[8px] sm:text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-wider flex items-center gap-1">
                    <Percent className="w-3 h-3 text-amber-600 dark:text-amber-400" /> Net Credited (80%)
                  </span>
                  <p className="text-sm sm:text-base font-black text-amber-600 dark:text-amber-400">₦{computedStats.totalEarnings.toLocaleString()}</p>
                  <p className="text-[8px] text-slate-500 dark:text-muted-foreground uppercase font-mono">Credited to wallet</p>
                </Card>

                <Card className="glass-card p-3.5 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm space-y-1">
                  <span className="text-[8px] sm:text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-wider flex items-center gap-1">
                    <Building className="w-3 h-3 text-indigo-500 dark:text-indigo-400" /> Platform Fee (20%)
                  </span>
                  <p className="text-sm sm:text-base font-black text-indigo-600 dark:text-indigo-300">₦{computedStats.totalFees.toLocaleString()}</p>
                  <p className="text-[8px] text-slate-500 dark:text-muted-foreground uppercase font-mono">StreamAura fee cut</p>
                </Card>

                <Card className="glass-card p-3.5 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.03] shadow-sm space-y-1">
                  <span className="text-[8px] sm:text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-wider flex items-center gap-1">
                    <ArrowUpRight className="w-3 h-3 text-orange-500 dark:text-orange-400" /> Total Cash Outs
                  </span>
                  <p className="text-sm sm:text-base font-black text-orange-600 dark:text-orange-400">
                    ₦{payouts.reduce((sum, p) => sum + (p.amount || 0), 0).toLocaleString()}
                  </p>
                  <p className="text-[8px] text-slate-500 dark:text-muted-foreground uppercase font-mono">{payouts.length} payout requests</p>
                </Card>
              </div>

              {/* Transactions Accordion / Dropdown Toggle Bar */}
              <div className="glass-card p-4 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-slate-900/60 shadow-sm rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                        Transaction Activity Ledger
                      </h4>
                      <Badge variant="outline" className="text-[9px] font-black border-emerald-500/30 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10">
                        {displayedTransactions.length} {displayedTransactions.length === 1 ? 'Record' : 'Records'}
                      </Badge>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-muted-foreground font-medium mt-0.5">
                      {isTransactionsExpanded 
                        ? 'Ledger is currently expanded. Showing detailed breakdown and logs.' 
                        : 'Ledger is collapsed by default. Click the dropdown button to inspect records.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  {displayedTransactions.filter(t => t.status === 'completed' || t.status === 'delivered').length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={promptDeleteAllFulfilledTransactions}
                      className="h-9 px-3 text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/10 hover:border-rose-500/50 rounded-xl flex items-center gap-1.5 transition-all shadow-xs"
                      title="Delete all fulfilled/completed transaction records to clean up ledger"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                      <span>Clean Fulfilled</span>
                      <span className="px-1.5 py-0.2 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[8.5px] font-black">
                        {displayedTransactions.filter(t => t.status === 'completed' || t.status === 'delivered').length}
                      </span>
                    </Button>
                  )}

                  <Button
                    type="button"
                    onClick={() => setIsTransactionsExpanded(prev => !prev)}
                    className={`flex-1 sm:flex-initial text-[10px] font-black uppercase tracking-wider h-9 px-4 rounded-xl transition-all flex items-center justify-center gap-2 ${
                      isTransactionsExpanded 
                        ? 'bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-white border border-slate-300 dark:border-white/10 hover:bg-slate-300 dark:hover:bg-white/15'
                        : 'gradient-bg text-slate-950 shadow-md hover:brightness-110'
                    }`}
                  >
                    {isTransactionsExpanded ? (
                      <>
                        <ChevronUp className="w-4 h-4 text-slate-700 dark:text-white" />
                        <span>Collapse Transactions</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4 text-slate-950" />
                        <span>Expand Transactions ({displayedTransactions.length})</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Collapsed Default State Banner */}
              {!isTransactionsExpanded && (
                <div 
                  onClick={() => setIsTransactionsExpanded(true)}
                  className="glass-card p-6 sm:p-8 rounded-2xl border border-dashed border-emerald-500/30 hover:border-emerald-500/60 bg-emerald-500/5 hover:bg-emerald-500/10 text-center cursor-pointer transition-all space-y-3 group"
                >
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform shadow-xs">
                    <Receipt className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h5 className="text-xs sm:text-sm font-black uppercase text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
                      <span>Transaction Ledger Collapsed ({displayedTransactions.length} Records)</span>
                      <ChevronDown className="w-4 h-4 text-emerald-500 group-hover:translate-y-0.5 transition-transform" />
                    </h5>
                    <p className="text-[10px] text-slate-500 dark:text-muted-foreground max-w-md mx-auto">
                      Click here or tap the button above to expand and view sales earnings, platform fees, order breakdown, and settlements.
                    </p>
                  </div>
                  <div className="pt-1">
                    <span className="inline-flex items-center gap-1.5 text-[9px] uppercase font-black px-3 py-1.5 rounded-xl gradient-bg text-slate-950 shadow-sm group-hover:brightness-110">
                      <ChevronDown className="w-3 h-3" /> Expand Full Ledger
                    </span>
                  </div>
                </div>
              )}

              {/* Expanded Content: Filters, Desktop Table, Mobile Feed */}
              {isTransactionsExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-4"
                >
                  {/* Activity Type Filters */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {[
                      { id: 'all', label: 'All Activities', count: history.length },
                      { id: 'sale', label: 'Store Sales (80%)', count: history.filter(h => h.type === 'sale').length },
                      { id: 'withdrawal', label: 'Payout Settlements', count: history.filter(h => h.type === 'withdrawal').length }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => setTxTypeFilter(tab.id as any)}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 border ${
                          txTypeFilter === tab.id
                            ? 'bg-primary text-black border-primary font-black shadow-lg shadow-primary/20'
                            : 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className={`px-1.5 py-0.2 rounded-full text-[9px] ${txTypeFilter === tab.id ? 'bg-black/20 text-black' : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-white'}`}>
                          {tab.count}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Desktop Table View */}
                  <div className="glass-card overflow-hidden border-slate-200 dark:border-white/5 bg-white/90 dark:bg-slate-900/60 shadow-sm hidden md:block">
                    <div className="p-4 overflow-x-auto">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-white/10 text-[9px] uppercase font-black text-slate-500 dark:text-muted-foreground tracking-widest bg-slate-50/50 dark:bg-transparent">
                            <th className="py-3 px-4">Ref / Order #</th>
                            <th className="py-3 px-4">Type</th>
                            <th className="py-3 px-4">Net Amount</th>
                            <th className="py-3 px-4">Gross Breakdown</th>
                            <th className="py-3 px-4">Activity Details</th>
                            <th className="py-3 px-4">Date & Time</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                          {displayedTransactions.map((item, txIdx) => {
                            const isSale = item.type === 'sale';
                            const refCode = item.orderNumber ? `#${item.orderNumber}` : item.id.substring(0, 10).toUpperCase();

                            return (
                              <tr key={item.id || `tx-row-${txIdx}`} className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02] text-xs font-bold uppercase tracking-tight transition-colors">
                                <td className="py-3.5 px-4">
                                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-amber-700 dark:text-amber-400">
                                    <span>{refCode}</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        navigator.clipboard.writeText(item.orderNumber || item.id);
                                        toast.success(`Copied ${refCode}`);
                                      }}
                                      className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:text-muted-foreground dark:hover:text-white transition-colors"
                                      title="Copy"
                                    >
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  </div>
                                </td>

                                <td className="py-3.5 px-4">
                                  <Badge 
                                    variant={isSale ? 'default' : 'secondary'} 
                                    className={`text-[8px] font-black uppercase tracking-widest ${isSale ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-emerald-500/30' : 'bg-orange-500/20 text-orange-700 dark:text-orange-400 border-orange-500/30'}`}
                                  >
                                    {isSale ? 'Sale Earning (80%)' : 'Settlement Payout'}
                                  </Badge>
                                </td>

                                <td className={`py-3.5 px-4 font-black font-mono text-sm ${isSale ? 'text-emerald-600 dark:text-emerald-400' : 'text-orange-600 dark:text-orange-400'}`}>
                                  {isSale ? `+₦${item.amount.toLocaleString()}` : `-₦${item.amount.toLocaleString()}`}
                                </td>

                                <td className="py-3.5 px-4 text-[10px] font-mono text-slate-500 dark:text-muted-foreground">
                                  {isSale ? (
                                    <div className="space-y-0.5">
                                      <div>Gross: <span className="text-slate-900 dark:text-white font-bold">₦{(item.grossAmount || item.amount).toLocaleString()}</span></div>
                                      <div>Fee (20%): <span className="text-indigo-600 dark:text-indigo-300 font-bold">-₦{(item.platformFee || 0).toLocaleString()}</span></div>
                                    </div>
                                  ) : (
                                    <div>Fee: <span className="text-slate-500 dark:text-muted-foreground">₦{(item.feeAmount || 0).toLocaleString()}</span></div>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 max-w-xs truncate text-slate-500 dark:text-muted-foreground text-[11px]">
                                  {item.customerName && <span className="text-slate-900 dark:text-white font-bold block truncate">{item.customerName}</span>}
                                  <span className="truncate block">{item.description}</span>
                                </td>

                                <td className="py-3.5 px-4 text-slate-500 dark:text-muted-foreground text-[10px] font-mono whitespace-nowrap">
                                  {item.date.toLocaleString()}
                                </td>

                                <td className="py-3.5 px-4">
                                  <Badge 
                                    variant={item.status === 'completed' || item.status === 'delivered' ? 'default' : item.status === 'pending' ? 'secondary' : 'destructive'} 
                                    className="text-[8px] font-black uppercase"
                                  >
                                    {item.status}
                                  </Badge>
                                </td>

                                <td className="py-3.5 px-4 text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setSelectedTxDetail(item)}
                                      className="h-7 px-2 text-[10px] font-black uppercase text-primary hover:bg-primary/10"
                                    >
                                      <Eye className="w-3.5 h-3.5 mr-1" /> View
                                    </Button>
                                    {(item.status === 'completed' || item.status === 'delivered') && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          promptDeleteSingleTransaction(item);
                                        }}
                                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                                        title="Delete completed transaction record"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}

                          {displayedTransactions.length === 0 && (
                            <tr>
                              <td colSpan={8} className="py-16 text-center space-y-2">
                                <Receipt className="w-10 h-10 text-slate-400 dark:text-muted-foreground mx-auto opacity-30" />
                                <p className="text-xs uppercase font-bold text-slate-500 dark:text-muted-foreground">No transaction records found</p>
                                <p className="text-[10px] text-slate-400 dark:text-muted-foreground/60">
                                  {txSearchQuery || txTypeFilter !== 'all' ? 'Try clearing your search filters' : 'Incoming snack store sales will automatically show here.'}
                                </p>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Mobile Card Feed View */}
                  <div className="space-y-3 md:hidden">
                    {displayedTransactions.map((item, txCardIdx) => {
                      const isSale = item.type === 'sale';
                      const refCode = item.orderNumber ? `#${item.orderNumber}` : item.id.substring(0, 10).toUpperCase();

                      return (
                        <Card 
                          key={item.id || `tx-card-${txCardIdx}`} 
                          onClick={() => setSelectedTxDetail(item)}
                          className="glass-card p-4 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-slate-900/60 shadow-sm space-y-3 text-left active:scale-[0.99] transition-transform cursor-pointer"
                        >
                          <div className="flex justify-between items-center">
                            <div className="flex items-center gap-1.5 font-mono text-[10px] text-amber-700 dark:text-amber-400">
                              <span>{refCode}</span>
                              <Badge 
                                variant={isSale ? 'default' : 'secondary'} 
                                className={`text-[7px] font-black uppercase tracking-widest px-1 py-0.2 ${isSale ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400' : 'bg-orange-500/20 text-orange-700 dark:text-orange-400'}`}
                              >
                                {isSale ? '80% Sale' : 'Payout'}
                              </Badge>
                            </div>
                            <Badge 
                              variant={item.status === 'completed' || item.status === 'delivered' ? 'default' : item.status === 'pending' ? 'secondary' : 'destructive'} 
                              className="text-[8px] font-black uppercase"
                            >
                              {item.status}
                            </Badge>
                          </div>

                          <div className="space-y-1">
                            {item.customerName && (
                              <p className="text-xs font-bold text-slate-900 dark:text-white uppercase">{item.customerName}</p>
                            )}
                            <p className="text-[11px] text-slate-700 dark:text-white/90 leading-tight line-clamp-2">{item.description}</p>
                            <p className="text-[9px] text-slate-500 dark:text-muted-foreground font-mono">{item.date.toLocaleString()}</p>
                          </div>

                          <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-white/5 text-[10px]">
                            <div className="text-slate-500 dark:text-muted-foreground font-mono">
                              {isSale ? `Gross: ₦${(item.grossAmount || item.amount).toLocaleString()}` : (item.bankName || 'Bank')}
                            </div>
                            <div className="flex items-center gap-2">
                              <div className={`text-sm font-black font-mono ${isSale ? 'text-emerald-600 dark:text-emerald-400' : 'text-orange-600 dark:text-orange-400'}`}>
                                {isSale ? `+₦${item.amount.toLocaleString()}` : `-₦${item.amount.toLocaleString()}`}
                              </div>
                              {(item.status === 'completed' || item.status === 'delivered') && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    promptDeleteSingleTransaction(item);
                                  }}
                                  className="p-1 rounded hover:bg-rose-500/15 text-rose-500 transition-colors"
                                  title="Delete completed transaction record"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </Card>
                      );
                    })}

                    {displayedTransactions.length === 0 && (
                      <div className="p-8 text-center space-y-2 glass-card border-slate-200 dark:border-white/5 bg-white/90 dark:bg-white/[0.02]">
                        <Receipt className="w-10 h-10 text-slate-400 dark:text-muted-foreground mx-auto opacity-30" />
                        <p className="text-xs uppercase font-bold text-slate-500 dark:text-muted-foreground">No transactions found</p>
                      </div>
                    )}
                  </div>

                  {/* Collapse button at bottom */}
                  {displayedTransactions.length > 5 && (
                    <div className="text-center pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsTransactionsExpanded(false)}
                        className="text-[10px] font-black uppercase tracking-wider h-8 px-4 border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                      >
                        <ChevronUp className="w-3.5 h-3.5 mr-1" /> Collapse Transactions
                      </Button>
                    </div>
                  )}
                  {hasMoreTx && (
                    <div className="text-center pt-2">
                      <Button type="button" variant="outline" onClick={() => setTxLimitCount(c => c + 20)} className="text-[10px] font-black uppercase tracking-wider h-8 px-4">
                        Load more transactions
                      </Button>
                    </div>
                  )}
                </motion.div>
              )}
            </motion.div>
          )}

          {activeSubTab === 'payout' && (
            <motion.div 
              key="payouts"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h3 className="text-xs sm:text-sm font-black uppercase tracking-widest text-slate-900 dark:text-white">
                    Vendor Payouts & Settlement Account
                  </h3>
                  <p className="text-[9px] sm:text-xs text-slate-500 dark:text-muted-foreground uppercase font-black mt-0.5">
                    Configure your bank account and withdraw earned store revenue
                  </p>
                </div>
                <Button onClick={handleOpenWithdrawModal} className="text-[10px] sm:text-xs font-black uppercase tracking-widest h-9 sm:h-10 gradient-bg">
                  <Banknote className="w-4 h-4 mr-1.5" /> Cash Out Earning
                </Button>
              </div>

              {/* Payout Destination Bank Card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                <Card className="glass-card p-5 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-slate-900/60 shadow-sm space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-100 dark:border-white/5 pb-3">
                    <span className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest flex items-center gap-1.5">
                      <Building className="w-4 h-4 text-indigo-500 dark:text-indigo-400" /> Configured Payout Destination
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setTempBankDetails({
                          account: bankDetails.accountNumber,
                          bankName: bankDetails.bankName,
                          bankCode: bankDetails.bankCode,
                          name: bankDetails.accountName
                        });
                        setBankSearch(bankDetails.bankName);
                        setIsEditingBank(true);
                        setIsWithdrawModalOpen(true);
                      }}
                      className="text-[9px] font-black uppercase text-primary hover:underline"
                    >
                      {bankDetails.accountNumber ? 'Change Bank' : 'Setup Bank'}
                    </button>
                  </div>

                  {bankDetails.accountNumber ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold">
                          <Building className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase">{bankDetails.bankName}</h4>
                          <p className="text-xs font-mono text-slate-500 dark:text-muted-foreground">Account: {bankDetails.accountNumber}</p>
                        </div>
                      </div>
                      <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase">
                        <UserCheck className="w-4 h-4 flex-shrink-0" />
                        <span className="truncate">{bankDetails.accountName}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-center space-y-2">
                      <AlertCircle className="w-8 h-8 text-amber-500 dark:text-amber-400 mx-auto opacity-70" />
                      <p className="text-xs font-bold uppercase text-slate-900 dark:text-white">No Bank Account Configured</p>
                      <p className="text-[10px] text-slate-500 dark:text-muted-foreground">Add your Nigerian bank details to receive automated earnings withdrawals.</p>
                      <Button
                        onClick={() => {
                          setIsEditingBank(true);
                          setIsWithdrawModalOpen(true);
                        }}
                        className="text-[10px] font-black uppercase tracking-wider h-8 gradient-bg mt-2"
                      >
                        Setup Bank Account
                      </Button>
                    </div>
                  )}
                </Card>

                <Card className="glass-card p-5 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-slate-900/60 shadow-sm flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <span className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-emerald-500 dark:text-emerald-400" /> Store Withdrawable Balance
                    </span>
                    <h3 className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
                      ₦{computedStats.availableBalance.toLocaleString()}
                    </h3>
                    <p className="text-[10px] text-slate-500 dark:text-muted-foreground uppercase font-black">
                      Store sales earnings • 0% withdrawal fee
                    </p>
                  </div>
                  <Button 
                    onClick={handleOpenWithdrawModal} 
                    className="w-full h-10 text-xs font-black uppercase tracking-widest gradient-bg"
                    disabled={computedStats.availableBalance <= 0}
                  >
                    Request Payout
                  </Button>
                </Card>
              </div>

              {/* Payouts History (Collapsible) */}
              <div className="space-y-4">
                {/* Accordion / Dropdown Toggle Bar */}
                <div className="glass-card p-4 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-slate-900/60 shadow-sm rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0">
                      <Banknote className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                          Withdrawal Settlement History
                        </h4>
                        <Badge variant="outline" className="text-[9px] font-black border-orange-500/30 text-orange-700 dark:text-orange-400 bg-orange-500/10">
                          {payouts.length} {payouts.length === 1 ? 'Request' : 'Requests'}
                        </Badge>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-muted-foreground font-medium mt-0.5">
                        {isPayoutHistoryExpanded 
                          ? 'History is currently expanded. Showing all withdrawal disbursements.' 
                          : 'History is collapsed by default. Click to expand and view past disbursements.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <Button
                      type="button"
                      onClick={() => setIsPayoutHistoryExpanded(prev => !prev)}
                      className={`flex-1 sm:flex-initial text-[10px] font-black uppercase tracking-wider h-9 px-4 rounded-xl transition-all flex items-center justify-center gap-2 ${
                        isPayoutHistoryExpanded 
                          ? 'bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-white border border-slate-300 dark:border-white/10 hover:bg-slate-300 dark:hover:bg-white/15'
                          : 'gradient-bg text-slate-950 shadow-md hover:brightness-110'
                      }`}
                    >
                      {isPayoutHistoryExpanded ? (
                        <>
                          <ChevronUp className="w-4 h-4 text-slate-700 dark:text-white" />
                          <span>Collapse History</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4 text-slate-950" />
                          <span>Expand History ({payouts.length})</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Collapsed State Banner */}
                {!isPayoutHistoryExpanded && (
                  <div 
                    onClick={() => setIsPayoutHistoryExpanded(true)}
                    className="glass-card p-6 sm:p-8 rounded-2xl border border-dashed border-orange-500/30 hover:border-orange-500/60 bg-orange-500/5 hover:bg-orange-500/10 text-center cursor-pointer transition-all space-y-3 group"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mx-auto text-orange-600 dark:text-orange-400 group-hover:scale-110 transition-transform shadow-xs">
                      <Banknote className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <h5 className="text-xs sm:text-sm font-black uppercase text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
                        <span>Withdrawal Settlement History Collapsed ({payouts.length} Records)</span>
                        <ChevronDown className="w-4 h-4 text-orange-500 group-hover:translate-y-0.5 transition-transform" />
                      </h5>
                      <p className="text-[10px] text-slate-500 dark:text-muted-foreground max-w-md mx-auto">
                        Click here or tap the button above to view complete transaction IDs, bank destination accounts, dates, and approval statuses.
                      </p>
                    </div>
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 text-[9px] uppercase font-black px-3 py-1.5 rounded-xl gradient-bg text-slate-950 shadow-sm group-hover:brightness-110">
                        <ChevronDown className="w-3 h-3" /> Expand Withdrawal Log
                      </span>
                    </div>
                  </div>
                )}

                {/* Expanded Content: Desktop Table & Mobile Feed */}
                {isPayoutHistoryExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4"
                  >
                    <div className="glass-card overflow-hidden border-slate-200 dark:border-white/5 bg-white/90 dark:bg-slate-900/60 shadow-sm hidden md:block">
                      <div className="p-4 overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-white/10 text-[9px] uppercase font-black text-slate-500 dark:text-muted-foreground tracking-widest bg-slate-50/50 dark:bg-transparent">
                              <th className="py-3 px-4">Request ID</th>
                              <th className="py-3 px-4">Requested Amount</th>
                              <th className="py-3 px-4">Fee (0%)</th>
                              <th className="py-3 px-4">Net Payout</th>
                              <th className="py-3 px-4">Bank Destination</th>
                              <th className="py-3 px-4">Date</th>
                              <th className="py-3 px-4 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                            {payouts.map((p, pIdx) => (
                              <tr key={p.id || `payout-${pIdx}`} className="hover:bg-slate-50/80 dark:hover:bg-white/[0.01] text-xs font-bold uppercase tracking-tight">
                                <td className="py-3.5 px-4 font-mono text-[10px] text-slate-500 dark:text-muted-foreground">{p.id.substring(0, 10)}...</td>
                                <td className="py-3.5 px-4 font-black text-slate-900 dark:text-white">₦{p.amount.toLocaleString()}</td>
                                <td className="py-3.5 px-4 text-slate-500 dark:text-muted-foreground font-mono text-[11px]">₦{(p.fee_amount !== undefined ? p.fee_amount : (p.type === 'vendor' ? 0 : p.amount * 0.05)).toLocaleString()}</td>
                                <td className="py-3.5 px-4 font-black text-emerald-600 dark:text-emerald-400">₦{(p.payout_amount !== undefined ? p.payout_amount : (p.type === 'vendor' ? p.amount : p.amount * 0.95)).toLocaleString()}</td>
                                <td className="py-3.5 px-4 text-slate-500 dark:text-muted-foreground text-[11px]">
                                  {p.bank_name} • {p.account_number}
                                </td>
                                <td className="py-3.5 px-4 text-slate-500 dark:text-muted-foreground text-[10px] font-mono">
                                  {p.created_at?.toDate ? p.created_at.toDate().toLocaleString() : 'Recent'}
                                </td>
                                <td className="py-3.5 px-4 text-right">
                                  <Badge 
                                    variant={p.status === 'completed' || p.status === 'approved' ? 'default' : p.status === 'pending' ? 'secondary' : 'destructive'} 
                                    className="text-[8px] font-black uppercase"
                                  >
                                    {p.status}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                            {payouts.length === 0 && (
                              <tr>
                                <td colSpan={7} className="py-12 text-center text-slate-500 dark:text-muted-foreground italic">
                                  No withdrawal requests submitted yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="space-y-3 md:hidden">
                      {payouts.map((p, pIdx) => (
                        <Card key={p.id || `payout-card-${pIdx}`} className="glass-card p-4 border-slate-200 dark:border-white/5 bg-white/90 dark:bg-slate-900/60 shadow-sm space-y-2 text-left">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-mono text-slate-500 dark:text-muted-foreground">ID: {p.id.substring(0, 10)}...</span>
                            <Badge 
                              variant={p.status === 'completed' || p.status === 'approved' ? 'default' : p.status === 'pending' ? 'secondary' : 'destructive'} 
                              className="text-[8px] font-black uppercase"
                            >
                              {p.status}
                            </Badge>
                          </div>
                          <div className="flex justify-between items-end">
                            <div>
                              <p className="text-xs font-bold text-slate-900 dark:text-white uppercase">{p.bank_name}</p>
                              <p className="text-[10px] text-slate-500 dark:text-muted-foreground font-mono">No. {p.account_number}</p>
                              <p className="text-[9px] text-slate-500 dark:text-muted-foreground font-mono mt-1">
                                {p.created_at?.toDate ? p.created_at.toDate().toLocaleString() : 'Recent'}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono">₦{p.amount.toLocaleString()}</p>
                              <p className="text-[8px] text-slate-500 dark:text-muted-foreground">Fee: ₦{(p.fee_amount !== undefined ? p.fee_amount : (p.type === 'vendor' ? 0 : p.amount * 0.05)).toLocaleString()}</p>
                            </div>
                          </div>
                        </Card>
                      ))}
                      {payouts.length === 0 && (
                        <p className="text-xs text-slate-500 dark:text-muted-foreground italic text-center py-6">
                          No withdrawal requests submitted yet.
                        </p>
                      )}
                    </div>

                    {payouts.length > 5 && (
                      <div className="text-center pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setIsPayoutHistoryExpanded(false)}
                          className="text-[10px] font-black uppercase tracking-wider h-8 px-4 border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                        >
                          <ChevronUp className="w-3.5 h-3.5 mr-1" /> Collapse History
                        </Button>
                      </div>
                    )}
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* Product Upload/Edit Modal */}
      <AnimatePresence>
        {isProductModalOpen && (
          <div 
            key="vendor-product-modal-container"
            className="fixed inset-0 bg-black/70 backdrop-blur-md z-[999] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
            onClick={closeProductModal}
          >
            <motion.div 
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-xl bg-white dark:bg-[#0f1422] border border-slate-200 dark:border-white/15 p-5 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto custom-scrollbar shadow-2xl rounded-3xl text-slate-900 dark:text-white"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center shrink-0">
                    {editingProduct ? <Edit3 className="w-5 h-5" /> : <PackagePlus className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">
                        {editingProduct ? 'Edit Store Item' : 'Upload New Product'}
                      </h3>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                        editingProduct 
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                      }`}>
                        {editingProduct ? 'Editing' : 'New Item'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-muted-foreground mt-0.5">
                      {editingProduct 
                        ? 'Update pricing, badges, stock availability, or product image' 
                        : 'Add a fresh item to your Crave Aura brand store catalog'}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={closeProductModal} 
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:text-muted-foreground dark:hover:text-white transition-colors"
                  title="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveProduct} className="space-y-5 text-left">
                {/* 1. Item Details */}
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-amber-500" />
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      1. Product Information
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[10px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest ml-1">
                        Product Name <span className="text-rose-500">*</span>
                      </label>
                      <input 
                        required
                        type="text"
                        placeholder="e.g. Suya Special, Popcorn Deluxe, Chilled Berry Mocktail 500ml"
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/40 transition-all font-medium"
                        value={productForm.name}
                        onChange={e => setProductForm({ ...productForm, name: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[10px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest ml-1">
                        Specialty / Product Category <span className="text-rose-500">*</span>
                      </label>
                      <CustomPlatformDropdown
                        value={productForm.category || STORE_CATEGORIES[3]}
                        onChange={(val) => setProductForm(prev => ({ ...prev, category: val }))}
                        options={STORE_CATEGORIES as unknown as string[]}
                        variant="gold"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[10px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest ml-1">
                        Product Description
                      </label>
                      <textarea 
                        placeholder="Describe packaging size, flavor profile, ingredients, or serving suggestions..."
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/40 h-20 resize-none transition-all"
                        value={productForm.description}
                        onChange={e => setProductForm({ ...productForm, description: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Pricing & Live Earnings Calculator */}
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-emerald-500" />
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                        2. Pricing & Net Earnings
                      </span>
                    </div>
                    <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                      80% Vendor Net Payout
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest ml-1">
                        Selling Price (₦) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₦</span>
                        <input 
                          required
                          type="number"
                          placeholder="e.g. 2500"
                          className="w-full pl-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/40 transition-all font-mono font-bold"
                          value={productForm.price}
                          onChange={e => setProductForm({ ...productForm, price: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest ml-1">
                        Slash Price (₦ - Optional)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₦</span>
                        <input 
                          type="number"
                          placeholder="e.g. 3500 (Strike-through)"
                          className="w-full pl-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/40 transition-all font-mono"
                          value={productForm.slashPrice}
                          onChange={e => setProductForm({ ...productForm, slashPrice: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live Earnings & Discount Preview Card */}
                  {(() => {
                    const priceNum = parseFloat(productForm.price) || 0;
                    const slashPriceNum = parseFloat(productForm.slashPrice) || 0;
                    const discountPercent = (slashPriceNum > priceNum && priceNum > 0)
                      ? Math.round(((slashPriceNum - priceNum) / slashPriceNum) * 100)
                      : 0;
                    const takeHome = Math.round(priceNum * 0.80);
                    const platformFee = Math.round(priceNum * 0.20);

                    return (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            Vendor Payout Breakdown:
                          </span>
                          {discountPercent > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500 text-white text-[9px] font-black uppercase tracking-wider">
                              {discountPercent}% OFF Customer Deal
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-left pt-1">
                          <div className="bg-white/80 dark:bg-black/30 p-2 rounded-lg border border-emerald-500/20">
                            <p className="text-[9px] uppercase font-bold text-slate-500 dark:text-muted-foreground">You Earn (80% Take-Home)</p>
                            <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono">
                              ₦{takeHome.toLocaleString()}
                            </p>
                          </div>
                          <div className="bg-white/80 dark:bg-black/30 p-2 rounded-lg border border-slate-200 dark:border-white/5">
                            <p className="text-[9px] uppercase font-bold text-slate-500 dark:text-muted-foreground">Platform Fee (20%)</p>
                            <p className="text-sm font-black text-slate-600 dark:text-slate-400 font-mono">
                              ₦{platformFee.toLocaleString()}
                            </p>
                          </div>
                        </div>

                        {priceNum === 0 && (
                          <p className="text-[9px] text-slate-500 dark:text-muted-foreground italic">
                            Enter selling price above to see your net take-home earnings per unit.
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* 3. Storefront Sorting & Spotlight Badges */}
                <div className="p-4 rounded-2xl border border-amber-500/25 bg-amber-500/5 dark:bg-white/[0.02] space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      3. Spotlight & Customer Badges
                    </label>
                    <span className="text-[9px] font-bold text-amber-600 dark:text-amber-400">
                      Boosts customer sort ranking
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    {/* Featured */}
                    <button
                      type="button"
                      onClick={() => setProductForm(prev => ({ ...prev, isFeatured: !prev.isFeatured }))}
                      className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                        productForm.isFeatured
                          ? 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300 shadow-sm ring-1 ring-amber-500/30'
                          : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-lg">⭐</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] font-black uppercase">Featured Pick</p>
                          <span className={`w-4 h-4 rounded-md flex items-center justify-center text-[9px] font-bold ${
                            productForm.isFeatured ? 'bg-amber-500 text-white' : 'bg-slate-200 dark:bg-white/10 text-transparent'
                          }`}>✓</span>
                        </div>
                        <p className="text-[9px] opacity-80 mt-0.5">Top recommendation</p>
                      </div>
                    </button>

                    {/* Best Seller */}
                    <button
                      type="button"
                      onClick={() => setProductForm(prev => ({ ...prev, isBestSeller: !prev.isBestSeller }))}
                      className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                        productForm.isBestSeller
                          ? 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300 shadow-sm ring-1 ring-rose-500/30'
                          : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-lg">🔥</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] font-black uppercase">Best Seller</p>
                          <span className={`w-4 h-4 rounded-md flex items-center justify-center text-[9px] font-bold ${
                            productForm.isBestSeller ? 'bg-rose-500 text-white' : 'bg-slate-200 dark:bg-white/10 text-transparent'
                          }`}>✓</span>
                        </div>
                        <p className="text-[9px] opacity-80 mt-0.5">High demand item</p>
                      </div>
                    </button>

                    {/* New Arrival */}
                    <button
                      type="button"
                      onClick={() => setProductForm(prev => ({ ...prev, isNewArrival: !prev.isNewArrival }))}
                      className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                        productForm.isNewArrival
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300 shadow-sm ring-1 ring-emerald-500/30'
                          : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-lg">🆕</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] font-black uppercase">New Arrival</p>
                          <span className={`w-4 h-4 rounded-md flex items-center justify-center text-[9px] font-bold ${
                            productForm.isNewArrival ? 'bg-emerald-500 text-white' : 'bg-slate-200 dark:bg-white/10 text-transparent'
                          }`}>✓</span>
                        </div>
                        <p className="text-[9px] opacity-80 mt-0.5">Freshly added badge</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* 4. Estimated Delivery Time */}
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-500" />
                      4. Preparation & Delivery ETA
                    </label>
                    <span className="text-[9px] text-amber-600 dark:text-amber-400 font-bold uppercase">
                      {productForm.deliveryTime || 'Default: 5-10 mins'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {['5-10 mins', '10-15 mins', '15-20 mins', '20-30 mins'].map(timePreset => (
                      <button
                        key={timePreset}
                        type="button"
                        onClick={() => setProductForm({ ...productForm, deliveryTime: timePreset })}
                        className={`p-2.5 rounded-xl text-[10px] font-bold text-center transition-all border ${
                          productForm.deliveryTime === timePreset
                            ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40 ring-1 ring-amber-500/30 font-black shadow-xs'
                            : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10'
                        }`}
                      >
                        {timePreset}
                      </button>
                    ))}
                  </div>

                  <input 
                    type="text"
                    placeholder="Enter custom delivery time, e.g. 15 mins, 25-35 mins..."
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/40 transition-colors"
                    value={productForm.deliveryTime}
                    onChange={e => setProductForm({ ...productForm, deliveryTime: e.target.value })}
                  />
                </div>

                {/* 5. Product Cover Image */}
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-amber-500" />
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                        5. Product Photo
                      </span>
                    </div>
                    {productForm.image && (
                      <button
                        type="button"
                        onClick={handleRemoveProductImage}
                        className="text-[9px] font-black uppercase text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300 flex items-center gap-1 transition-colors px-2 py-0.5 rounded-md hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20"
                      >
                        <Trash2 className="w-3 h-3" /> Remove Picture
                      </button>
                    )}
                  </div>

                  {productForm.image ? (
                    <div className="relative rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-black/40 p-3 flex items-center gap-3.5 group">
                      <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-slate-200 dark:bg-black/60 border border-slate-200 dark:border-white/10 shrink-0 shadow-sm">
                        <img 
                          src={productForm.image} 
                          alt="Product preview" 
                          className="w-full h-full object-cover" 
                        />
                        <button
                          type="button"
                          onClick={handleRemoveProductImage}
                          className="absolute top-1 right-1 p-1 rounded-lg bg-black/75 hover:bg-rose-600 text-white transition-all shadow-md"
                          title="Remove picture"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase tracking-wider">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Photo Attached & Optimized</span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-muted-foreground truncate font-mono">
                          {productForm.image.split('/').pop() || 'product_image.jpg'}
                        </p>
                        <div className="flex items-center gap-2 pt-0.5">
                          <label 
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-white text-[10px] font-black uppercase tracking-wider cursor-pointer border border-slate-200 dark:border-white/10 transition-all active:scale-95"
                          >
                            <Upload className="w-3 h-3" />
                            <span>Replace Photo</span>
                            <input 
                              ref={productImageInputRef}
                              type="file" 
                              accept="image/*" 
                              className="hidden" 
                              onChange={handleImageChange}
                              disabled={isUploadingImage}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={handleRemoveProductImage}
                            className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 border border-rose-500/20 text-[10px] font-black uppercase tracking-wider transition-all"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 dark:border-white/15 hover:border-amber-500/50 rounded-2xl cursor-pointer bg-white/60 hover:bg-white dark:bg-transparent dark:hover:bg-white/[0.02] transition-all group">
                      <div className="flex flex-col items-center justify-center text-center space-y-2">
                        {isUploadingImage ? (
                          <div className="flex flex-col items-center gap-2 py-2">
                            <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
                            <span className="text-[10px] font-black uppercase tracking-widest text-amber-500">Uploading to Cloudflare...</span>
                          </div>
                        ) : (
                          <>
                            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 group-hover:bg-amber-500/20 text-amber-500 flex items-center justify-center border border-amber-500/20 transition-all group-hover:scale-105">
                              <Upload className="w-6 h-6" />
                            </div>
                            <div>
                              <p className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white">Click or drag to upload product picture</p>
                              <p className="text-[10px] text-slate-500 dark:text-muted-foreground mt-0.5">Supports PNG, JPG, WEBP (Max 5MB)</p>
                            </div>
                          </>
                        )}
                      </div>
                      <input 
                        ref={productImageInputRef}
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={handleImageChange}
                        disabled={isUploadingImage}
                      />
                    </label>
                  )}
                </div>

                {/* 6. Inventory & Stock Status */}
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      6. Inventory & Availability
                    </label>
                    <span className="text-[9px] font-bold text-slate-500 dark:text-muted-foreground">
                      Controls order availability
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'in_stock', label: 'In Stock', icon: '🟢', activeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/40 ring-1 ring-emerald-500/30' },
                      { id: 'restocking', label: 'Restocking', icon: '🟡', activeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40 ring-1 ring-amber-500/30' },
                      { id: 'out_of_stock', label: 'Out of Stock', icon: '🔴', activeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40 ring-1 ring-rose-500/30' }
                    ].map(st => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setProductForm({ ...productForm, stockStatus: st.id as any })}
                        className={`py-3 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider text-center transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                          productForm.stockStatus === st.id
                            ? `${st.activeClass} shadow-sm font-black`
                            : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10'
                        }`}
                      >
                        <span>{st.icon}</span>
                        <span>{st.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Modal Footer Actions */}
                <div className="flex gap-3 pt-2">
                  <Button 
                    type="button" 
                    variant="outline" 
                    className="flex-1 h-11 sm:h-12 rounded-2xl text-[10px] sm:text-xs font-black uppercase border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                    onClick={closeProductModal}
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={isSavingProduct || isUploadingImage}
                    className="flex-1 h-11 sm:h-12 rounded-2xl text-[10px] sm:text-xs font-black uppercase tracking-widest gradient-bg shadow-lg shadow-amber-500/20 hover:opacity-95 transition-all flex items-center justify-center gap-2"
                  >
                    {isSavingProduct ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : editingProduct ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Save Product Changes</span>
                      </>
                    ) : (
                      <>
                        <PackagePlus className="w-4 h-4" />
                        <span>Upload to Store</span>
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Withdrawal Modal */}
      <AnimatePresence>
        {isWithdrawModalOpen && (
          <div 
            key="vendor-withdraw-modal-container"
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[999] flex items-center justify-center p-4"
            onClick={handleCloseWithdrawModal}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 p-4 sm:p-6 space-y-4 sm:space-y-6 shadow-2xl rounded-2xl sm:rounded-3xl text-slate-900 dark:text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/10 pb-3 sm:pb-4">
                <h3 className="text-sm sm:text-base font-black uppercase tracking-widest text-slate-900 dark:text-white flex items-center gap-2">
                  <Banknote className="w-5 h-5 text-emerald-500 dark:text-emerald-400" /> Request Settlement
                </h3>
                <button 
                  onClick={handleCloseWithdrawModal} 
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-400 hover:text-slate-700 dark:text-muted-foreground dark:hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {(!bankDetails.accountNumber || isEditingBank) ? (
                <div className="p-3.5 sm:p-4 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl text-left space-y-3.5">
                  <div className="flex justify-between items-center">
                    <p className="text-[10px] font-black uppercase text-primary tracking-widest">Configure Bank Account</p>
                    {bankDetails.accountNumber && (
                      <button 
                        type="button" 
                        onClick={handleCancelBankEdit}
                        className="text-[9px] font-black uppercase text-slate-500 hover:text-slate-900 dark:text-muted-foreground dark:hover:text-white"
                      >
                        Cancel
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">Account Number (10 Digits)</label>
                    <div className="relative">
                      <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-muted-foreground" />
                      <input 
                        type="text"
                        inputMode="numeric"
                        placeholder="0123456789"
                        value={tempBankDetails.account}
                        onChange={e => {
                          const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
                          setTempBankDetails(prev => ({
                            ...prev,
                            account: val,
                            name: val.length !== 10 || val !== prev.account ? '' : prev.name
                          }));
                        }}
                        className="w-full bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 pl-10 pr-10 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-primary/50 transition-colors"
                      />
                      {isResolvingBank && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 relative" ref={bankDropdownRef}>
                    <label className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">Select Bank</label>
                    <div className="relative">
                      <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-muted-foreground" />
                      <input 
                        type="text"
                        placeholder="Search bank name..."
                        value={bankSearch || tempBankDetails.bankName}
                        onFocus={() => setShowBankDropdown(true)}
                        onChange={e => {
                          setBankSearch(e.target.value);
                          setTempBankDetails(prev => ({ ...prev, bankName: e.target.value, bankCode: '', name: '' }));
                          setShowBankDropdown(true);
                        }}
                        className="w-full bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 pl-10 pr-12 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-primary/50 transition-colors"
                      />
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                        {(bankSearch || tempBankDetails.bankName) && (
                          <button 
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBankSearch('');
                              setTempBankDetails(prev => ({ ...prev, bankName: '', bankCode: '', name: '' }));
                            }}
                            className="p-1 hover:bg-slate-200 dark:hover:bg-white/10 rounded-full text-slate-400 hover:text-slate-700 dark:text-muted-foreground dark:hover:text-white transition-colors"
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
                          className="p-1 hover:bg-slate-200 dark:hover:bg-white/10 rounded-full text-slate-400 hover:text-slate-700 dark:text-muted-foreground dark:hover:text-white transition-colors"
                        >
                          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showBankDropdown ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                    </div>
                    <AnimatePresence>
                      {showBankDropdown && (
                        <motion.div key="vendor-bank-dropdown-list" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 5 }} className="absolute z-[110] left-0 right-0 top-full mt-1.5 max-h-44 overflow-y-auto bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/10 rounded-xl shadow-2xl custom-scrollbar">
                          {filteredBanks.map((bank, i) => (
                            <button 
                              key={`${bank.code}-${i}`} 
                              type="button"
                              onClick={() => handleSelectBank(bank)} 
                              className="w-full text-left px-3.5 py-2.5 text-xs font-bold text-slate-700 dark:text-white/90 hover:bg-primary/10 hover:text-primary transition-colors border-b border-slate-100 dark:border-white/5 last:border-0 flex items-center gap-2.5"
                            >
                              <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-[8px] font-black uppercase shrink-0 overflow-hidden text-slate-600 dark:text-slate-300">
                                {bank.slug ? (
                                  <img src={`https://raw.githubusercontent.com/iam-kevin/nigerian-banks-logos/master/logos/${bank.slug}.png`} alt="" onError={(e) => (e.target as any).style.display='none'} />
                                ) : bank.name.substring(0, 2)}
                              </div>
                              <span className="truncate">{bank.name}</span>
                            </button>
                          ))}
                          {filteredBanks.length === 0 && <div className="p-3 text-center text-[9px] font-black text-slate-400 dark:text-white/30 uppercase tracking-widest">No banks found</div>}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">Account Name</label>
                    <div className="relative">
                      <input 
                        readOnly 
                        placeholder={isResolvingBank ? 'Verifying account...' : 'Account holder name'}
                        value={tempBankDetails.name}
                        className="w-full bg-slate-100/70 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 rounded-xl py-2.5 pl-3.5 pr-9 text-xs font-black uppercase text-emerald-600 dark:text-emerald-400 cursor-not-allowed"
                      />
                      {tempBankDetails.name && !isResolvingBank && (
                        <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      )}
                    </div>
                  </div>

                  <Button 
                    type="button"
                    onClick={handleSaveBankDetails}
                    disabled={isSavingBankSettings || !tempBankDetails.name || !tempBankDetails.bankName || !tempBankDetails.bankCode || tempBankDetails.account.length !== 10 || isResolvingBank}
                    className="w-full h-10 rounded-xl text-[10px] font-black uppercase tracking-widest gradient-bg shadow-md disabled:opacity-50"
                  >
                    {isSavingBankSettings ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Save & Verify Bank'}
                  </Button>
                </div>
              ) : (
                <div className="p-3 sm:p-4 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-xl text-left space-y-2">
                  <div className="flex justify-between items-center">
                    <p className="text-[9px] sm:text-[10px] font-black uppercase text-slate-500 dark:text-muted-foreground">Payout Destination</p>
                    <button 
                      type="button" 
                      onClick={() => {
                        setTempBankDetails({
                          account: bankDetails.accountNumber,
                          bankName: bankDetails.bankName,
                          bankCode: bankDetails.bankCode,
                          name: bankDetails.accountName
                        });
                        setBankSearch(bankDetails.bankName);
                        setIsEditingBank(true);
                      }}
                      className="text-[9px] font-black uppercase text-primary hover:underline"
                    >
                      Edit Bank
                    </button>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white uppercase">{bankDetails.bankName}</p>
                    <p className="text-[9px] text-slate-500 dark:text-muted-foreground uppercase font-black">No. {bankDetails.accountNumber}</p>
                    <p className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold uppercase">{bankDetails.accountName}</p>
                  </div>
                </div>
              )}

              <form onSubmit={handleRequestWithdrawal} className="space-y-3 sm:space-y-4 text-left">
                <div className="space-y-1">
                  <div className="flex justify-between items-center px-1">
                    <label className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">Amount to Withdraw</label>
                    <span className="text-[9px] text-primary font-black uppercase">Max: ₦{computedStats.availableBalance.toLocaleString()}</span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-black text-slate-900 dark:text-white">₦</span>
                    <input 
                      required
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-3 sm:py-3.5 pl-9 pr-4 text-base sm:text-lg font-black text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-primary/50 transition-colors"
                      value={withdrawAmount}
                      onChange={e => setWithdrawAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                    />
                  </div>
                </div>

                {/* 0% Fee Guarantee Banner */}
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-start gap-2.5 text-left">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300 tracking-wider">0% Additional Fee</p>
                    <p className="text-[8.5px] text-slate-600 dark:text-muted-foreground uppercase font-bold leading-tight">
                      You receive 100% of your withdrawn amount. Platform fee (20%) was already settled on purchase.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 pt-3 sm:pt-4 border-t border-slate-200 dark:border-white/10">
                  <Button 
                    type="button" 
                    variant="outline" 
                    className="flex-1 h-10 sm:h-12 rounded-xl text-[10px] sm:text-xs font-black uppercase border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                    onClick={handleCloseWithdrawModal}
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={isSubmittingWithdrawal || !bankDetails.accountNumber || !bankDetails.bankName || !bankDetails.accountName || !bankDetails.bankCode || bankDetails.accountNumber.length !== 10}
                    className="flex-1 h-10 sm:h-12 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-widest gradient-bg shadow-md disabled:opacity-50"
                  >
                    {isSubmittingWithdrawal ? <Loader2 className="w-4.5 h-4.5 animate-spin mx-auto" /> : 'Confirm'}
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* In-App Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteModalState.isOpen && (
          <div 
            key="vendor-product-delete-modal-container"
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-[1000] flex items-center justify-center p-4"
            onClick={() => !isDeletingProduct && setDeleteModalState(prev => ({ ...prev, isOpen: false }))}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 p-5 sm:p-6 space-y-5 text-center shadow-2xl rounded-2xl sm:rounded-3xl text-slate-900 dark:text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto text-red-500 dark:text-red-400">
                <Trash2 className="w-6 h-6" />
              </div>

              <div className="space-y-2">
                <h3 className="text-base sm:text-lg font-black uppercase text-slate-900 dark:text-white tracking-wide">
                  Delete Product
                </h3>
                <p className="text-xs text-slate-500 dark:text-muted-foreground leading-relaxed">
                  Are you sure you want to permanently delete <span className="font-bold text-slate-900 dark:text-white">"{deleteModalState.productName}"</span>? This will remove it from the Crave Aura Store and Cloudflare storage.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  disabled={isDeletingProduct}
                  className="flex-1 h-10 sm:h-11 rounded-xl text-[10px] sm:text-xs font-black uppercase border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                  onClick={() => setDeleteModalState(prev => ({ ...prev, isOpen: false }))}
                >
                  Cancel
                </Button>
                <Button 
                  type="button" 
                  disabled={isDeletingProduct}
                  onClick={handleConfirmDeleteProduct}
                  className="flex-1 h-10 sm:h-11 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider bg-red-600 hover:bg-red-700 text-white font-black shadow-md"
                >
                  {isDeletingProduct ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Delete'}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Shipping ETA Modal */}
      <AnimatePresence>
        {shippingModal.isOpen && (
          <div 
            key="vendor-shipping-modal-container"
            className="fixed inset-0 bg-black/70 backdrop-blur-md z-[1000] flex items-center justify-center p-4"
            onClick={() => !shippingModal.isSubmitting && setShippingModal(prev => ({ ...prev, isOpen: false }))}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 p-5 sm:p-6 space-y-5 text-left shadow-2xl rounded-2xl sm:rounded-3xl text-slate-900 dark:text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600 dark:text-purple-400">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                      Dispatch Order #{shippingModal.orderNumber}
                    </h3>
                    <p className="text-[9px] text-slate-500 dark:text-muted-foreground uppercase font-black">
                      Set delivery arrival estimate for customer
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => !shippingModal.isSubmitting && setShippingModal(prev => ({ ...prev, isOpen: false }))} 
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-400 hover:text-slate-700 dark:text-muted-foreground dark:hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmShipOrder} className="space-y-4">
                {/* Quick Presets */}
                <div className="space-y-2">
                  <label className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">
                    Quick Delivery Presets
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {['15 mins', '30 mins', '45 mins', '1 hour', '2 hours'].map(preset => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setShippingModal(prev => ({ ...prev, eta: preset }))}
                        className={`py-2 px-1 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                          shippingModal.eta === preset
                            ? 'bg-purple-600 border-purple-500 text-white shadow-lg shadow-purple-600/30 font-black'
                            : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom ETA input */}
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest">
                    Custom Arrival Estimate
                  </label>
                  <div className="relative">
                    <Clock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <input
                      type="text"
                      placeholder="e.g. 20-30 mins, Today by 5:30 PM..."
                      value={shippingModal.eta}
                      onChange={e => setShippingModal(prev => ({ ...prev, eta: e.target.value }))}
                      className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-3 pl-10 pr-4 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted-foreground/60 outline-none focus:border-purple-500/50 transition-colors"
                      required
                    />
                  </div>
                </div>

                <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-[10px] text-purple-800 dark:text-purple-300/90 leading-relaxed font-medium">
                  💡 When confirmed, this order will be marked <span className="font-bold text-purple-950 dark:text-white">Out for Delivery</span>. The customer will receive an immediate in-app notification with this ETA, and the Telegram bot group will be synchronized.
                </div>

                <div className="flex gap-3 pt-2">
                  <Button 
                    type="button" 
                    variant="outline" 
                    disabled={shippingModal.isSubmitting}
                    className="flex-1 h-10 sm:h-11 rounded-xl text-[10px] sm:text-xs font-black uppercase border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                    onClick={() => setShippingModal(prev => ({ ...prev, isOpen: false }))}
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={shippingModal.isSubmitting || !shippingModal.eta.trim()}
                    className="flex-1 h-10 sm:h-11 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider bg-purple-600 hover:bg-purple-500 text-white font-black shadow-md"
                  >
                    {shippingModal.isSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                    ) : (
                      'Confirm & Ship'
                    )}
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Transaction Details Modal */}
      <AnimatePresence>
        {selectedTxDetail && (
          <div 
            key="vendor-tx-detail-modal-container"
            className="fixed inset-0 bg-black/70 backdrop-blur-md z-[1000] flex items-center justify-center p-4"
            onClick={() => setSelectedTxDetail(null)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 p-5 sm:p-6 space-y-5 text-left shadow-2xl max-h-[90vh] overflow-y-auto custom-scrollbar rounded-2xl sm:rounded-3xl text-slate-900 dark:text-white"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${selectedTxDetail.type === 'sale' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' : 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20'}`}>
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                      {selectedTxDetail.type === 'sale' ? 'Store Sales Receipt' : 'Payout Settlement'}
                    </h3>
                    <p className="text-[9px] text-slate-500 dark:text-muted-foreground uppercase font-mono">
                      Ref: {selectedTxDetail.orderNumber ? `#${selectedTxDetail.orderNumber}` : selectedTxDetail.id}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedTxDetail(null)} 
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-400 hover:text-slate-700 dark:text-muted-foreground dark:hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Amount Highlight */}
              <div className="p-4 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 rounded-2xl flex justify-between items-center">
                <div>
                  <span className="text-[9px] font-black uppercase text-slate-500 dark:text-muted-foreground tracking-widest block">
                    {selectedTxDetail.type === 'sale' ? 'Net Vendor Share Credited' : 'Withdrawal Amount'}
                  </span>
                  <p className={`text-2xl sm:text-3xl font-black font-mono mt-0.5 ${selectedTxDetail.type === 'sale' ? 'text-emerald-600 dark:text-emerald-400' : 'text-orange-600 dark:text-orange-400'}`}>
                    {selectedTxDetail.type === 'sale' ? `+₦${selectedTxDetail.amount.toLocaleString()}` : `-₦${selectedTxDetail.amount.toLocaleString()}`}
                  </p>
                </div>
                <Badge 
                  variant={selectedTxDetail.status === 'completed' || selectedTxDetail.status === 'delivered' || selectedTxDetail.status === 'approved' ? 'default' : selectedTxDetail.status === 'pending' ? 'secondary' : 'destructive'} 
                  className="text-[9px] font-black uppercase tracking-wider px-2.5 py-1"
                >
                  {selectedTxDetail.status}
                </Badge>
              </div>

              {/* Financial Breakdown (Sales) */}
              {selectedTxDetail.type === 'sale' && (
                <div className="space-y-3">
                  <h4 className="text-[9px] font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground">
                    Revenue & Commission Split
                  </h4>
                  <div className="p-3.5 bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/5 rounded-xl space-y-2 text-xs">
                    <div className="flex justify-between items-center text-slate-900 dark:text-white">
                      <span className="text-slate-500 dark:text-muted-foreground uppercase text-[10px]">Gross Order Total (100%):</span>
                      <span className="font-bold font-mono">₦{(selectedTxDetail.grossAmount || selectedTxDetail.amount).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center text-indigo-600 dark:text-indigo-300">
                      <span className="uppercase text-[10px]">StreamAura Platform Commission (20%):</span>
                      <span className="font-bold font-mono">-₦{(selectedTxDetail.platformFee || ((selectedTxDetail.grossAmount || selectedTxDetail.amount) * 0.2)).toLocaleString()}</span>
                    </div>
                    <div className="border-t border-slate-200 dark:border-white/5 pt-2 flex justify-between items-center text-emerald-600 dark:text-emerald-400 font-bold">
                      <span className="uppercase text-[10px]">Net Credited to Vendor (80%):</span>
                      <span className="font-black font-mono">₦{selectedTxDetail.amount.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Order Items (Sales) */}
              {selectedTxDetail.items && selectedTxDetail.items.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-[9px] font-black uppercase tracking-widest text-slate-500 dark:text-muted-foreground">
                    Ordered Snack Items ({selectedTxDetail.items.length})
                  </h4>
                  <div className="divide-y divide-slate-200 dark:divide-white/5 border border-slate-200 dark:border-white/5 rounded-xl overflow-hidden bg-slate-50 dark:bg-black/20 text-xs">
                    {selectedTxDetail.items.map((it: any, idx: number) => (
                      <div key={idx} className="p-2.5 flex justify-between items-center">
                        <div className="flex items-center gap-2.5">
                          <ShoppingBag className="w-3.5 h-3.5 text-amber-500" />
                          <span className="font-bold text-slate-900 dark:text-white uppercase">{it.name || it.productName}</span>
                          <span className="text-[10px] text-slate-500 dark:text-muted-foreground font-mono">× {it.quantity || 1}</span>
                        </div>
                        <span className="font-mono text-slate-900 dark:text-white font-bold">
                          ₦{((it.price || 0) * (it.quantity || 1)).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Customer / Destination Info */}
              {selectedTxDetail.type === 'sale' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 rounded-xl text-xs">
                  <div>
                    <span className="text-[8px] font-black uppercase tracking-wider text-slate-500 dark:text-muted-foreground block">Customer Name</span>
                    <span className="font-bold text-slate-900 dark:text-white uppercase">{selectedTxDetail.customerName || 'Customer'}</span>
                  </div>
                  {selectedTxDetail.customerPhone && (
                    <div>
                      <span className="text-[8px] font-black uppercase tracking-wider text-slate-500 dark:text-muted-foreground block">Phone</span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{selectedTxDetail.customerPhone}</span>
                    </div>
                  )}
                  {selectedTxDetail.customerAddress && (
                    <div className="col-span-full">
                      <span className="text-[8px] font-black uppercase tracking-wider text-slate-500 dark:text-muted-foreground block">Delivery Address</span>
                      <span className="text-slate-800 dark:text-white/90">{selectedTxDetail.customerAddress}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3.5 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 rounded-xl space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-muted-foreground text-[10px] uppercase">Destination Bank:</span>
                    <span className="font-bold text-slate-900 dark:text-white uppercase">{selectedTxDetail.bankName || 'Bank'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-muted-foreground text-[10px] uppercase">Account Number:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{selectedTxDetail.accountNumber}</span>
                  </div>
                  {selectedTxDetail.accountName && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-muted-foreground text-[10px] uppercase">Account Holder:</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase">{selectedTxDetail.accountName}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Timestamp */}
              <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-muted-foreground font-mono pt-1">
                <span>Timestamp:</span>
                <span>{selectedTxDetail.date.toLocaleString()}</span>
              </div>

              {/* Close button */}
              <Button
                type="button"
                onClick={() => setSelectedTxDetail(null)}
                className="w-full h-10 rounded-xl text-xs font-black uppercase tracking-wider border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                variant="outline"
              >
                Close Receipt
              </Button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* In-App Delete Confirmation Modal for Fulfilled Orders & Transactions */}
      <AnimatePresence>
        {deleteRecordModal.isOpen && (
          <div 
            key="vendor-delete-record-modal-container"
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-[1000] flex items-center justify-center p-4"
            onClick={() => !isDeletingRecord && setDeleteRecordModal(prev => ({ ...prev, isOpen: false }))}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 p-5 sm:p-6 space-y-5 text-center shadow-2xl rounded-2xl sm:rounded-3xl text-slate-900 dark:text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto text-rose-600 dark:text-rose-400 shadow-xs">
                <Trash2 className="w-6 h-6" />
              </div>

              <div className="space-y-2">
                <h3 className="text-base sm:text-lg font-black uppercase text-slate-900 dark:text-white tracking-wide">
                  {deleteRecordModal.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-muted-foreground leading-relaxed">
                  {deleteRecordModal.description}
                </p>
              </div>

              {/* Safety guarantee banner */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-left flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[9px] text-amber-800 dark:text-amber-300 font-bold uppercase leading-tight">
                  Only fulfilled / completed items are removed. Active orders remain protected.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  disabled={isDeletingRecord}
                  className="flex-1 h-10 sm:h-11 rounded-xl text-[10px] sm:text-xs font-black uppercase border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                  onClick={() => setDeleteRecordModal(prev => ({ ...prev, isOpen: false }))}
                >
                  Cancel
                </Button>
                <Button 
                  type="button" 
                  disabled={isDeletingRecord}
                  onClick={handleConfirmDeleteRecord}
                  className="flex-1 h-10 sm:h-11 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider bg-rose-600 hover:bg-rose-700 text-white font-black shadow-md"
                >
                  {isDeletingRecord ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Confirm Delete'}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

