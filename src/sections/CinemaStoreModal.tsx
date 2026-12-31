import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingBag,
  X,
  Plus,
  Minus,
  Trash2,
  MapPin,
  Phone,
  Mail,
  ChevronRight,
  Store,
  Star,
  CheckCircle2,
  ArrowLeft,
  BadgeCheck,
  ShieldCheck,
  Truck,
  Clock,
  Check,
  Search,
  GraduationCap,
  Popcorn,
  Share2,
  Copy,
  ChefHat,
  ChevronDown,
  Globe,
  AlertCircle,
  Wallet
} from 'lucide-react';
import { toast } from 'sonner';
import {
  auth,
  listenToProductReviews,
  type Product,
  type Partner,
  type Vendor,
  type ProductReview,
  db
} from '../lib/firebase';
import type { ViewType } from '../types';
import { STORE_CATEGORIES } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { API_BASE_URL } from '../api/mediaApi';
import { collection, onSnapshot, doc, updateDoc, getDocs, limit, query } from 'firebase/firestore';
import { CustomPlatformDropdown } from '../components/ui/CustomPlatformDropdown';
import {
  LAGOS_LOCATION_CATEGORIES,
  searchLagosLocations,
  isVendorDeliveringToLocation
} from '../lib/locations';

export type StoreSortOption =
  | 'featured'
  | 'rating'
  | 'best-sellers'
  | 'discount-highest'
  | 'price-asc'
  | 'price-desc'
  | 'delivery-fastest'
  | 'newest';

const SORT_OPTIONS: { value: StoreSortOption; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'best-sellers', label: 'Best sellers' },
  { value: 'rating', label: 'Top rated' },
  { value: 'discount-highest', label: 'Big discounts' },
  { value: 'price-asc', label: 'Lowest price' },
  { value: 'price-desc', label: 'Highest price' },
  { value: 'delivery-fastest', label: 'Fastest delivery' },
  { value: 'newest', label: 'New arrivals' }
];

const LOCATION_CHIP_LABELS: Record<string, string> = {
  all: 'All areas',
  schools: 'Campuses',
  island: 'Island & Lekki',
  'mainland-central': 'Yaba & Surulere',
  'ikeja-central': 'Ikeja',
  'mainland-west': 'Mainland West',
  special: 'Statewide'
};

interface CinemaStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (view: ViewType) => void;
}

const SafeImage: React.FC<{ src?: string; alt: string; className?: string; iconClassName?: string }> = ({
  src,
  alt,
  className,
  iconClassName
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center bg-amber-500/10 ${className || ''}`}>
        <Popcorn className={`w-8 h-8 crave-icon-amber opacity-60 ${iconClassName || ''}`} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

interface StoreProductCardProps {
  product: Product;
  vendorName: string;
  inCartQty: number;
  onOpen: () => void;
  onAdd: () => void;
  onInc: () => void;
  onDec: () => void;
}

const StoreProductCard: React.FC<StoreProductCardProps> = ({
  product,
  vendorName,
  inCartQty,
  onOpen,
  onAdd,
  onInc,
  onDec
}) => {
  const outOfStock = product.stockStatus === 'out_of_stock' || product.inStock === false;
  const hasDiscount = Boolean(product.slashPrice && product.slashPrice > product.price);
  const discountPct = hasDiscount
    ? Math.round((((product.slashPrice as number) - product.price) / (product.slashPrice as number)) * 100)
    : 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) onOpen();
      }}
      className="crave-glass crave-card group relative flex flex-col rounded-[22px] overflow-hidden cursor-pointer outline-none"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/20">
        <SafeImage
          src={product.image}
          alt={product.name}
          className={`w-full h-full object-cover transition-transform duration-500 ease-out ${outOfStock ? 'opacity-50 grayscale' : 'group-hover:scale-105'}`}
        />

        <div className="absolute top-2 left-2 flex flex-col gap-1 pointer-events-none">
          {hasDiscount ? (
            <span className="crave-count-badge px-2 py-0.5 rounded-full text-[10px] font-bold shadow-md">
              -{discountPct}%
            </span>
          ) : product.isBestSeller ? (
            <span className="bg-black/60 backdrop-blur-md text-amber-300 px-2 py-0.5 rounded-full text-[10px] font-medium border border-white/10">
              Bestseller
            </span>
          ) : null}
        </div>

        {product.deliveryTime && (
          <span className="absolute bottom-2 left-2 bg-black/55 backdrop-blur-md text-white px-2 py-0.5 rounded-full text-[10px] font-medium flex items-center gap-1 border border-white/10 pointer-events-none">
            <Clock className="w-2.5 h-2.5 text-amber-400" />
            <span>{product.deliveryTime}</span>
          </span>
        )}

        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="bg-black/75 backdrop-blur-md text-white text-xs font-semibold px-3 py-1 rounded-full border border-white/15">
              Sold out
            </span>
          </div>
        )}
      </div>

      <div className="p-3 sm:p-3.5 flex flex-col flex-1 justify-between gap-2">
        <div className="min-w-0">
          <h4 className="crave-text text-[13px] sm:text-sm font-semibold leading-snug line-clamp-1">
            {product.name}
          </h4>
          <p className="crave-text-muted text-[11px] truncate mt-1">
            {vendorName || product.category || 'Crave Aura'}
          </p>
        </div>

        <div className="flex items-end justify-between gap-2 pt-1">
          <div className="min-w-0">
            <p className="crave-text text-sm sm:text-[15px] font-bold leading-none">
              ₦{product.price.toLocaleString()}
            </p>
            {hasDiscount && (
              <p className="crave-text-muted text-[11px] line-through mt-1 leading-none">
                ₦{(product.slashPrice as number).toLocaleString()}
              </p>
            )}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="shrink-0"
          >
            {outOfStock ? null : inCartQty > 0 ? (
              <div className="crave-glass-strong flex items-center gap-0.5 rounded-full p-0.5 border border-amber-500/35">
                <button
                  type="button"
                  onClick={onDec}
                  aria-label={`Reduce ${product.name}`}
                  className="w-7 h-7 rounded-full flex items-center justify-center crave-hover-soft transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="crave-text text-xs font-bold min-w-[16px] text-center">{inCartQty}</span>
                <button
                  type="button"
                  onClick={onInc}
                  aria-label={`Add one more ${product.name}`}
                  className="crave-btn-primary w-7 h-7 rounded-full flex items-center justify-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onAdd}
                aria-label={`Add ${product.name} to bag`}
                className="crave-btn-primary w-8 h-8 rounded-full flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const getCategoryIcon = (category: string) => {
  const cat = category.toLowerCase();
  if (cat === 'all') return '🍿';
  if (cat.includes('drink') || cat.includes('mocktail') || cat.includes('beverage') || cat.includes('soda') || cat.includes('juice') || cat.includes('zobo') || cat.includes('water')) return '🍹';
  if (cat.includes('chop') || cat.includes('finger') || cat.includes('bite')) return '🥟';
  if (cat.includes('grill') || cat.includes('bbq') || cat.includes('suya') || cat.includes('wing')) return '🍗';
  if (cat.includes('popcorn') || cat.includes('snack')) return '🍿';
  if (cat.includes('pastr') || cat.includes('bakery') || cat.includes('bread') || cat.includes('cake') || cat.includes('pie')) return '🥐';
  if (cat.includes('fast food') || cat.includes('burger') || cat.includes('pizza') || cat.includes('shawarma') || cat.includes('hot')) return '🍔';
  if (cat.includes('local') || cat.includes('african') || cat.includes('rice') || cat.includes('soup')) return '🍲';
  if (cat.includes('dessert') || cat.includes('ice cream') || cat.includes('waffle')) return '🍨';
  if (cat.includes('fruit') || cat.includes('healthy') || cat.includes('salad')) return '🥗';
  if (cat.includes('gourmet') || cat.includes('platter') || cat.includes('meal') || cat.includes('combo')) return '🍱';
  if (cat.includes('coffee') || cat.includes('tea') || cat.includes('warm')) return '☕';
  if (cat.includes('candy') || cat.includes('sweet') || cat.includes('chocolate')) return '🍫';
  return '🍿';
};

const sortProductList = (list: Product[], currentSort: StoreSortOption) => {
  const parseDeliveryMins = (eta?: string) => {
    if (!eta) return 999;
    const match = eta.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 999;
  };

  const getDiscountPct = (p: Product) => {
    if (!p.slashPrice || p.slashPrice <= p.price) return 0;
    return (p.slashPrice - p.price) / p.slashPrice;
  };

  switch (currentSort) {
    case 'price-asc':
      return [...list].sort((a, b) => a.price - b.price);
    case 'price-desc':
      return [...list].sort((a, b) => b.price - a.price);
    case 'rating':
      return [...list].sort((a, b) => (b.rating || 5) - (a.rating || 5));
    case 'best-sellers':
      return [...list].sort((a, b) => {
        const aScore = (a.isBestSeller ? 100 : 0) + (a.salesCount || 0) + (a.reviewCount || 0);
        const bScore = (b.isBestSeller ? 100 : 0) + (b.salesCount || 0) + (b.reviewCount || 0);
        return bScore - aScore;
      });
    case 'discount-highest':
      return [...list].sort((a, b) => getDiscountPct(b) - getDiscountPct(a));
    case 'delivery-fastest':
      return [...list].sort((a, b) => parseDeliveryMins(a.deliveryTime) - parseDeliveryMins(b.deliveryTime));
    case 'newest':
      return [...list].sort((a, b) => {
        const aNew = (a.isNewArrival ? 50 : 0) + (a.createdAt || 0);
        const bNew = (b.isNewArrival ? 50 : 0) + (b.createdAt || 0);
        return bNew - aNew;
      });
    case 'featured':
    default:
      return [...list].sort((a, b) => {
        const aScore = (a.isFeatured ? 50 : 0) + (a.tags?.includes('featured') ? 50 : 0) + (a.isBestSeller ? 20 : 0);
        const bScore = (b.isFeatured ? 50 : 0) + (b.tags?.includes('featured') ? 50 : 0) + (b.isBestSeller ? 20 : 0);
        return bScore - aScore;
      });
  }
};

let STORE_MODAL_CACHE: { at: number; products: Product[]; partners: Partner[]; vendors: Vendor[] } | null = null;
const STORE_MODAL_TTL_MS = 5 * 60 * 1000;

export const CinemaStoreModal: React.FC<CinemaStoreModalProps> = ({ isOpen, onClose, onNavigate }) => {
  const { user, openAuthModal } = useAuth();
  const [activeTab, setActiveTab] = useState<'store' | 'cart' | 'checkout'>('store');
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);

  // Dedicated Vendor Store View State
  const [selectedVendorStore, setSelectedVendorStore] = useState<Vendor | null>(null);

  // Scroll Container Ref for Loading Views From Top
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const topAnchorRef = useRef<HTMLDivElement>(null);

  const scrollStoreToTop = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (topAnchorRef.current) {
      topAnchorRef.current.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  };

  const handleStoreBack = () => {
    if (selectedProduct) {
      setSelectedProduct(null);
      scrollStoreToTop();
      return;
    }
    if (activeTab === 'checkout') {
      setActiveTab('cart');
      scrollStoreToTop();
      return;
    }
    if (activeTab === 'cart') {
      setActiveTab('store');
      scrollStoreToTop();
      return;
    }
    if (selectedVendorStore) {
      setSelectedVendorStore(null);
      setSelectedCategory('all');
      setSearchQuery('');
      scrollStoreToTop();
      return;
    }
    onClose();
  };

  // User Selected Delivery Location State (Lagos)
  const [userLocation, setUserLocation] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('crave_user_location') || '';
    }
    return '';
  });
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [onlyShowDeliverable, setOnlyShowDeliverable] = useState(false);
  const [locationSearchTerm, setLocationSearchTerm] = useState('');
  const [locationCategoryFilter, setLocationCategoryFilter] = useState('all');
  const [customLocationInput, setCustomLocationInput] = useState('');
  const [isManualLocationOpen, setIsManualLocationOpen] = useState(false);

  // Product Detail Page State
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);
  const [isReviewsLoading, setIsReviewsLoading] = useState(false);
  const [detailQuantity, setDetailQuantity] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<StoreSortOption>('featured');

  // Cart State
  const [cart, setCart] = useState<{ product: Product; quantity: number }[]>([]);

  // Checkout Form State
  const [deliveryInfo, setDeliveryInfo] = useState({
    address: '',
    phone: '',
    email: user?.email || '',
    name: user?.displayName || ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setDetailQuantity(1);
  }, [selectedProduct?.id]);

  useEffect(() => {
    setDeliveryInfo(prev => ({
      ...prev,
      name: prev.name || user?.displayName || '',
      email: prev.email || user?.email || '',
      address: prev.address || (userLocation && userLocation !== 'All Lagos Locations' ? userLocation : '')
    }));
  }, [user?.displayName, user?.email, userLocation]);

  // Live wallet funded balance for checkout
  useEffect(() => {
    if (!isOpen || !user?.uid) {
      setWalletBalance(null);
      return;
    }
    if (typeof user.walletBalance === 'number') {
      setWalletBalance(user.walletBalance);
    }
    const unsub = onSnapshot(
      doc(db, 'room_wallets', user.uid),
      (snap) => {
        if (snap.exists()) {
          setWalletBalance(Number(snap.data().funded_balance || 0));
        } else {
          setWalletBalance(0);
        }
      },
      (err) => {
        console.warn('Wallet balance listener error:', err);
      }
    );
    return () => unsub();
  }, [isOpen, user?.uid]);

  // Automatically scroll to the top whenever user enters a vendor store
  useEffect(() => {
    if (selectedVendorStore) {
      scrollStoreToTop();
      const rId = requestAnimationFrame(() => {
        scrollStoreToTop();
      });
      const tId = setTimeout(() => {
        scrollStoreToTop();
      }, 50);
      return () => {
        cancelAnimationFrame(rId);
        clearTimeout(tId);
      };
    }
  }, [selectedVendorStore?.id]);

  // Also scroll to top on tab switch or product view
  useEffect(() => {
    scrollStoreToTop();
  }, [activeTab, selectedProduct?.id]);

  // Sync location from user profile if available
  useEffect(() => {
    if (user?.selectedDeliveryLocation && !userLocation) {
      setUserLocation(user.selectedDeliveryLocation);
      if (typeof window !== 'undefined') {
        localStorage.setItem('crave_user_location', user.selectedDeliveryLocation);
      }
    }
  }, [user?.selectedDeliveryLocation, userLocation]);

  const handleSelectLocation = async (locName: string) => {
    const trimmed = locName.trim();
    setUserLocation(trimmed);
    if (typeof window !== 'undefined') {
      localStorage.setItem('crave_user_location', trimmed);
    }
    if (user?.uid) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          selectedDeliveryLocation: trimmed
        });
      } catch (e) {
        console.warn('Failed to update user selectedDeliveryLocation:', e);
      }
    }
    setDeliveryInfo(prev => ({
      ...prev,
      address: prev.address ? prev.address : (trimmed === 'All Lagos Locations' ? '' : trimmed)
    }));
    setIsLocationModalOpen(false);
    setLocationSearchTerm('');
    setIsManualLocationOpen(false);
    toast.success(`Delivery area set to ${trimmed}`);
  };

  const handleClearUserLocation = async () => {
    setUserLocation('');
    setOnlyShowDeliverable(false);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('crave_user_location');
    }
    if (user?.uid) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          selectedDeliveryLocation: ''
        });
      } catch {}
    }
    setIsLocationModalOpen(false);
    toast.info('Delivery location cleared. Showing all Lagos stores.');
  };

  const handleAddCustomLocation = () => {
    const trimmed = customLocationInput.trim();
    if (!trimmed) return;
    handleSelectLocation(trimmed);
    setCustomLocationInput('');
  };

  // Scroll Lock Effect & Reset on Close
  useEffect(() => {
    const handleScrollLock = (locked: boolean) => {
      if (typeof document === 'undefined') return;
      const html = document.documentElement;
      const body = document.body;
      const mainEl = document.querySelector('main');

      if (locked) {
        body.classList.add('modal-open');
        html.classList.add('modal-open');
        body.style.overflow = 'hidden';
        html.style.overflow = 'hidden';
        body.style.overscrollBehavior = 'none';
        html.style.overscrollBehavior = 'none';
        if (mainEl) {
          (mainEl as HTMLElement).style.overflow = 'hidden';
        }
      } else {
        body.classList.remove('modal-open');
        html.classList.remove('modal-open');
        body.style.overflow = '';
        html.style.overflow = '';
        body.style.overscrollBehavior = '';
        html.style.overscrollBehavior = '';
        if (mainEl) {
          (mainEl as HTMLElement).style.overflow = '';
        }
      }
    };

    if (isOpen) {
      handleScrollLock(true);
    } else {
      handleScrollLock(false);
      setActiveTab('store');
      setSelectedProduct(null);
      setSelectedVendorStore(null);
      setDetailQuantity(1);
      setSelectedCategory('all');
      setSearchQuery('');
      setSortBy('featured');
      setIsSubmitting(false);
    }
    return () => {
      handleScrollLock(false);
    };
  }, [isOpen]);

  // Keep selected product in sync with products list
  useEffect(() => {
    if (selectedProduct) {
      const updated = products.find(p => p.id === selectedProduct.id);
      if (updated) {
        setSelectedProduct(updated);
      }
    }
  }, [products, selectedProduct]);

  // Real-time product reviews listener
  useEffect(() => {
    if (!selectedProduct?.id) {
      setProductReviews([]);
      return;
    }
    setIsReviewsLoading(true);
    const unsub = listenToProductReviews(selectedProduct.id, (reviews) => {
      setProductReviews(reviews);
      setIsReviewsLoading(false);
    });
    return () => unsub();
  }, [selectedProduct?.id]);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    // Bounded one-time load on modal open instead of three collection-wide live listeners.
    const loadStoreData = async (force = false) => {
      if (!force && STORE_MODAL_CACHE && Date.now() - STORE_MODAL_CACHE.at < STORE_MODAL_TTL_MS) {
        if (!active) return;
        setProducts(STORE_MODAL_CACHE.products);
        setPartners(STORE_MODAL_CACHE.partners);
        setVendors(STORE_MODAL_CACHE.vendors);
        setProductsLoaded(true);
        return;
      }
      try {
        const [productsSnap, partnersSnap, vendorsSnap] = await Promise.all([
          getDocs(query(collection(db, 'products'), limit(50))).catch(() => null),
          getDocs(query(collection(db, 'partners'), limit(20))).catch(() => null),
          getDocs(query(collection(db, 'vendors'), limit(20))).catch(() => null),
        ]);
        if (!active) return;
        let nextProducts = STORE_MODAL_CACHE?.products || [];
        let nextPartners = STORE_MODAL_CACHE?.partners || [];
        let nextVendors = STORE_MODAL_CACHE?.vendors || [];
        if (productsSnap) {
          nextProducts = productsSnap.docs.map(d => {
            const data = d.data();
            const isInStock = data.inStock ?? (data.available !== false && data.stockStatus !== 'out_of_stock');
            const stockStatus = data.stockStatus || (isInStock ? 'in_stock' : 'out_of_stock');
            return {
              ...data,
              id: d.id,
              name: data.name || '',
              description: data.description || '',
              price: Number(data.price) || 0,
              slashPrice: data.slashPrice ? Number(data.slashPrice) : undefined,
              image: data.image || '',
              vendorId: data.vendorId || '',
              inStock: isInStock,
              stockStatus,
              available: data.available ?? isInStock,
              quantity: data.quantity ?? 10,
              category: data.category || 'Snacks',
              rating: data.rating ? Number(data.rating) : undefined,
              reviewCount: data.reviewCount ? Number(data.reviewCount) : undefined,
              deliveryTime: data.deliveryTime || undefined
            } as Product;
          });
          setProducts(nextProducts);
        } else {
          toast.error('Failed to load store products');
        }
        if (partnersSnap) {
          nextPartners = partnersSnap.docs.map(d => ({ ...d.data(), id: d.id } as Partner));
          setPartners(nextPartners);
        }
        if (vendorsSnap) {
          nextVendors = vendorsSnap.docs.map(d => ({ ...d.data(), id: d.id } as Vendor));
          setVendors(nextVendors);
        }
        STORE_MODAL_CACHE = { at: Date.now(), products: nextProducts, partners: nextPartners, vendors: nextVendors };
      } catch (err) {
        console.error('Failed to load store data:', err);
        toast.error('Failed to load store products');
      } finally {
        if (active) setProductsLoaded(true);
      }
    };
    loadStoreData();
    return () => { active = false; };
  }, [isOpen]);

  const addToCart = (product: Product, quantity: number = 1) => {
    if (quantity <= 0) return;
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { product, quantity }];
    });
    toast.success(quantity === 1 ? `${product.name} added to your bag` : `${quantity}x ${product.name} added to your bag`);
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const cartTotal = cart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  const totalCartItems = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const cartDeliveryTime = useMemo(() => {
    const times = Array.from(new Set(cart.map(i => i.product.deliveryTime).filter(Boolean)));
    if (times.length === 0) return '5-10 mins';
    return times.slice(0, 2).join(', ');
  }, [cart]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      toast.error('Please sign in to place your Crave Aura order');
      return;
    }
    if (cart.length === 0) return;

    setIsSubmitting(true);
    try {
      const vendorGroups = cart.reduce((acc, item) => {
        const vId = item.product.vendorId || 'admin-store';
        if (!acc[vId]) acc[vId] = [];
        acc[vId].push(item);
        return acc;
      }, {} as Record<string, typeof cart>);

      const destinationArea = effectiveDeliveryArea || deliveryInfo.address;
      const undeliverableVendors: string[] = [];
      Object.keys(vendorGroups).forEach(vId => {
        const v = vendors.find(item => item.id === vId);
        if (v && effectiveDeliveryArea) {
          const check = isVendorDeliveringToLocation(v.deliveryCoverageType, v.deliveryLocations, effectiveDeliveryArea);
          if (!check.isCovered) {
            undeliverableVendors.push(v.name || 'Vendor');
          }
        }
      });

      if (undeliverableVendors.length > 0) {
        toast.error(`Cannot deliver to "${destinationArea}": ${undeliverableVendors.join(', ')} do not deliver to this area. Please update your delivery area.`);
        setIsSubmitting(false);
        return;
      }

      const token = await auth.currentUser?.getIdToken();
      const payload = {
        customerName: deliveryInfo.name,
        customerEmail: deliveryInfo.email || user.email || '',
        customerPhone: deliveryInfo.phone,
        customerAddress: deliveryInfo.address,
        deliveryLocationZone: destinationArea,
        vendorGroups: Object.entries(vendorGroups).map(([vendorId, items]) => {
          const vendor = vendors.find(v => v.id === vendorId);
          const itemDeliveryTime = items.find(it => it.product.deliveryTime)?.product.deliveryTime || '5-10 mins';
          return {
            vendorId,
            vendorName: vendor?.name || 'Crave Aura Kitchen',
            telegramGroupId: vendor?.telegramGroupId || null,
            estimatedDeliveryTime: itemDeliveryTime,
            items: items.map(it => ({
              productId: it.product.id,
              name: it.product.name,
              quantity: it.quantity,
              price: it.product.price
            }))
          };
        })
      };

      const response = await fetch(`${API_BASE_URL}/api/store/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.detail || result.error || 'Failed to complete Crave Aura checkout.');
      }

      toast.success('Order placed! Your refreshments are being freshly prepared.');
      setCart([]);
      setActiveTab('store');
      setSelectedProduct(null);
      onClose();
    } catch (err: any) {
      console.error('Checkout error:', err);
      toast.error(err.message || 'Failed to place order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatReviewDate = (timestamp?: number) => {
    if (!timestamp) return 'Recently';
    try {
      const date = new Date(timestamp);
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return 'Recently';
    }
  };

  const getVendorDisplayName = (vendorId?: string) => {
    if (!vendorId) return 'Crave Aura Kitchen';
    return vendors.find(v => v.id === vendorId)?.name || 'Crave Aura Kitchen';
  };

  // Extract categories for current vendor store view
  const vendorCategories = useMemo<string[]>(() => {
    if (!selectedVendorStore) return ['all'];
    const list = selectedVendorStore.id === 'cravecinema-official'
      ? products.filter(p => {
          const knownVendorIds = new Set(vendors.map(v => v.id));
          return !p.vendorId || !knownVendorIds.has(p.vendorId);
        })
      : products.filter(p => p.vendorId === selectedVendorStore.id);
    const unique = Array.from(new Set(list.map(p => p.category).filter((c): c is string => Boolean(c))));
    return ['all', ...unique.sort()];
  }, [products, selectedVendorStore, vendors]);

  // Product categories across store (STORE_CATEGORIES order first, then extras)
  const productCategories = useMemo<string[]>(() => {
    const counts = new Map<string, number>();
    products.forEach(p => {
      const c = (p.category || '').trim();
      if (c) counts.set(c, (counts.get(c) || 0) + 1);
    });
    const all = Array.from(counts.keys());
    return all.sort((a, b) => {
      const ia = (STORE_CATEGORIES as readonly string[]).indexOf(a);
      const ib = (STORE_CATEGORIES as readonly string[]).indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return counts.get(b)! - counts.get(a)! || a.localeCompare(b);
    });
  }, [products]);

  // Share & Copy Vendor Store Links
  const getBrandStoreUrl = (vendorId: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://streamaura.site';
    return `${origin}/?craveStore=${vendorId}`;
  };

  const handleCopyBrandStoreLink = (vendorId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const url = getBrandStoreUrl(vendorId);
    navigator.clipboard.writeText(url);
    toast.success('Store link copied to clipboard');
  };

  const handleShareBrandStore = async (vendor: Vendor, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const url = getBrandStoreUrl(vendor.id);
    const title = `${vendor.name} on Crave Aura`;
    const text = `Order delicious snacks & drinks directly from ${vendor.name} on Crave Aura!`;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
      } catch {}
    } else {
      handleCopyBrandStoreLink(vendor.id);
    }
  };

  // List of active brands with product counts & metadata
  const activeBrands = useMemo(() => {
    const knownVendorIds = new Set(vendors.map(v => v.id));
    const unassignedProds = products.filter(p => !p.vendorId || !knownVendorIds.has(p.vendorId));

    const brandList: (Vendor & { productCount: number; inStockCount: number; sampleImage: string })[] = vendors.map(v => {
      const vProds = products.filter(p => p.vendorId === v.id);
      return {
        ...v,
        productCount: vProds.length,
        inStockCount: vProds.filter(p => p.inStock !== false).length,
        sampleImage: v.flyer || vProds[0]?.image || v.logo || ''
      };
    }).filter(v => Boolean(v.name));

    if (unassignedProds.length > 0) {
      brandList.unshift({
        id: 'cravecinema-official',
        name: 'Crave Aura Cinema Store',
        tagline: 'Signature Cinema Popcorn, Drinks & Combos',
        category: 'Popcorn & Cinema Combos',
        deliveryTime: '5-10 mins',
        flyer: 'https://images.unsplash.com/photo-1572177812156-58036aae439c?w=1200&auto=format&fit=crop&q=80',
        logo: '',
        rating: 5.0,
        ratingCount: 120,
        productCount: unassignedProds.length,
        inStockCount: unassignedProds.filter(p => p.inStock !== false).length,
        sampleImage: unassignedProds[0]?.image || '',
        description: 'Official Crave Aura fresh popcorn, cinema treats, and refreshments delivered straight to your location.'
      } as Vendor & { productCount: number; inStockCount: number; sampleImage: string });
    }

    return brandList;
  }, [vendors, products]);

  const openBrandStore = (brand: Vendor) => {
    setSelectedVendorStore(brand);
    setSelectedProduct(null);
    setSelectedCategory('all');
    setSearchQuery('');
    setActiveTab('store');
    scrollStoreToTop();
  };

  const openProductDetail = (product: Product) => {
    setDetailQuantity(1);
    setSelectedProduct(product);
    scrollStoreToTop();
  };

  // Deep linking: Automatically open dedicated vendor store if ?craveStore= or ?store= or session storage
  useEffect(() => {
    if (!isOpen) return;

    try {
      const params = new URLSearchParams(window.location.search);
      const urlVendorId = params.get('craveStore') || params.get('store');
      const sessionVendorId = sessionStorage.getItem('aura_initial_vendor_store');
      const targetId = urlVendorId || sessionVendorId;

      if (targetId) {
        const matched = activeBrands.find(v =>
          v.id === targetId ||
          (v.slug && v.slug.toLowerCase() === targetId.toLowerCase()) ||
          (v.name && v.name.toLowerCase() === targetId.toLowerCase())
        ) || vendors.find(v =>
          v.id === targetId ||
          (v.slug && v.slug.toLowerCase() === targetId.toLowerCase()) ||
          (v.name && v.name.toLowerCase() === targetId.toLowerCase())
        );

        if (matched) {
          setSelectedVendorStore(matched);
          setActiveTab('store');
          scrollStoreToTop();
          sessionStorage.removeItem('aura_initial_vendor_store');
        } else if (targetId === 'cravecinema-official' || targetId === 'admin-store') {
          const official = activeBrands.find(b => b.id === 'cravecinema-official');
          if (official) {
            setSelectedVendorStore(official);
            setActiveTab('store');
            scrollStoreToTop();
            sessionStorage.removeItem('aura_initial_vendor_store');
          }
        } else if (vendors.length > 0 || products.length > 0) {
          const fallbackVendor: Vendor = {
            id: targetId,
            name: 'Vendor Store',
            telegramGroupId: '',
            category: 'Snacks & Small Chops',
            deliveryTime: '5-10 mins'
          };
          setSelectedVendorStore(fallbackVendor);
          setActiveTab('store');
          scrollStoreToTop();
          sessionStorage.removeItem('aura_initial_vendor_store');
        }
      }
    } catch {}
  }, [isOpen, vendors, activeBrands, products]);

  // Deep link from Home Crave Aura showcase: open a specific product, brand store, category, or search
  const lastStoreTargetReqRef = useRef<string>('');
  useEffect(() => {
    if (!isOpen) return;

    const clearPending = () => {
      try {
        sessionStorage.removeItem('aura_pending_store_target');
        sessionStorage.removeItem('aura_initial_vendor_store');
      } catch {}
    };

    const scheduleTopScroll = () => {
      setTimeout(() => scrollStoreToTop(), 60);
    };

    const applyTarget = (data: any) => {
      if (!data || typeof data !== 'object') return;
      const reqId = String(data.requestId || `${data.type}_${data.id || data.category || data.query || ''}`);
      if (lastStoreTargetReqRef.current === reqId) return;

      if (data.type === 'product') {
        if (products.length === 0) return;
        const prod = products.find(p => p.id === String(data.id));
        lastStoreTargetReqRef.current = reqId;
        clearPending();
        setSearchQuery('');
        setSelectedCategory('all');
        setActiveTab('store');
        if (prod) {
          const vendorObj = activeBrands.find(v => v.id === prod.vendorId) || vendors.find(v => v.id === prod.vendorId) || null;
          setSelectedVendorStore(vendorObj);
          setDetailQuantity(1);
          setSelectedProduct(prod);
        } else {
          setSelectedVendorStore(null);
          setSelectedProduct(null);
        }
        scheduleTopScroll();
        return;
      }

      if (data.type === 'vendor') {
        if (vendors.length === 0 && products.length === 0) return;
        const target = String(data.id || '').toLowerCase();
        const matched = activeBrands.find(v =>
          String(v.id).toLowerCase() === target ||
          (v.slug && v.slug.toLowerCase() === target) ||
          (v.name && v.name.toLowerCase() === target)
        ) || null;
        lastStoreTargetReqRef.current = reqId;
        clearPending();
        setSearchQuery('');
        setSelectedCategory('all');
        setSelectedProduct(null);
        setSelectedVendorStore(matched);
        setActiveTab('store');
        scheduleTopScroll();
        return;
      }

      if (data.type === 'category' && data.category) {
        if (products.length === 0) return; // Wait for product categories to load
        const rawCat = String(data.category).trim();
        const lower = rawCat.toLowerCase();
        const tokens = lower.split(/[^a-z0-9]+/).filter(t => t.length >= 4);
        const matched = productCategories.find(c => c.toLowerCase() === lower)
          || productCategories.find(c => c.toLowerCase().includes(lower) || lower.includes(c.toLowerCase()))
          || productCategories.find(c => tokens.some(t => c.toLowerCase().includes(t)))
          || null;

        lastStoreTargetReqRef.current = reqId;
        clearPending();
        setSelectedProduct(null);
        setSelectedVendorStore(null);
        setActiveTab('store');
        if (matched) {
          setSelectedCategory(matched);
          setSearchQuery('');
        } else {
          setSelectedCategory('all');
          setSearchQuery(rawCat);
        }
        scheduleTopScroll();
        return;
      }

      lastStoreTargetReqRef.current = reqId;
      clearPending();
      setSelectedProduct(null);
      setSelectedVendorStore(null);
      setActiveTab('store');
      setSelectedCategory('all');
      setSearchQuery(String(data.query || ''));
      scheduleTopScroll();
    };

    const onOpenStoreTarget = (e: Event) => {
      applyTarget((e as CustomEvent).detail);
    };
    window.addEventListener('aura_open_store_target', onOpenStoreTarget);

    try {
      const raw = sessionStorage.getItem('aura_pending_store_target');
      if (raw) applyTarget(JSON.parse(raw));
    } catch {}

    return () => window.removeEventListener('aura_open_store_target', onOpenStoreTarget);
  }, [isOpen, products, vendors, activeBrands, productCategories]);

  // Effective area for deliverability checks ("All Lagos Locations" means no area restriction)
  const effectiveDeliveryArea = useMemo(() => {
    const trimmed = (userLocation || '').trim();
    const lower = trimmed.toLowerCase();
    if (!trimmed || lower === 'all lagos locations' || lower.includes('statewide')) return '';
    return trimmed;
  }, [userLocation]);

  // Close location picker with Escape key
  useEffect(() => {
    if (!isLocationModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLocationModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLocationModalOpen]);

  // Brands shown on root menu (filtered by deliverability)
  const rootBrands = useMemo(() => {
    return activeBrands.filter(brand => {
      const matchesDeliverability = !onlyShowDeliverable || !effectiveDeliveryArea ||
        isVendorDeliveringToLocation(brand.deliveryCoverageType, brand.deliveryLocations, effectiveDeliveryArea).isCovered;
      return matchesDeliverability;
    });
  }, [activeBrands, onlyShowDeliverable, effectiveDeliveryArea]);

  // Root menu products (category + search + deliverability + sort)
  const menuProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = products.filter(p => {
      const matchesCategory = selectedCategory === 'all' ||
        (p.category && p.category.toLowerCase() === selectedCategory.toLowerCase());
      const vName = p.vendorId ? getVendorDisplayName(p.vendorId).toLowerCase() : '';
      const matchesSearch = !query ||
        p.name.toLowerCase().includes(query) ||
        (p.description && p.description.toLowerCase().includes(query)) ||
        (p.category && p.category.toLowerCase().includes(query)) ||
        vName.includes(query);

      const v = vendors.find(item => item.id === p.vendorId);
      const matchesDeliverability = !onlyShowDeliverable || !effectiveDeliveryArea ||
        isVendorDeliveringToLocation(v?.deliveryCoverageType, v?.deliveryLocations, effectiveDeliveryArea).isCovered;

      return Boolean(matchesCategory && matchesSearch && matchesDeliverability);
    });

    return sortProductList(filtered, sortBy);
  }, [products, selectedCategory, searchQuery, sortBy, onlyShowDeliverable, effectiveDeliveryArea, vendors]);

  // Filtered & Sorted Products for Dedicated Vendor View
  const vendorScopedProducts = useMemo(() => {
    if (!selectedVendorStore) return [];
    const list = selectedVendorStore.id === 'cravecinema-official'
      ? products.filter(p => {
          const knownVendorIds = new Set(vendors.map(v => v.id));
          return !p.vendorId || !knownVendorIds.has(p.vendorId);
        })
      : products.filter(p => p.vendorId === selectedVendorStore.id);

    const filtered = list.filter(p => {
      const matchesCategory = selectedCategory === 'all' || (p.category && p.category.toLowerCase() === selectedCategory.toLowerCase());
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch = !query ||
        p.name.toLowerCase().includes(query) ||
        (p.description && p.description.toLowerCase().includes(query)) ||
        (p.category && p.category.toLowerCase().includes(query));
      return Boolean(matchesCategory && matchesSearch);
    });

    return sortProductList(filtered, sortBy);
  }, [products, selectedVendorStore, selectedCategory, searchQuery, sortBy, vendors]);

  const calculateRatingStats = (reviews: ProductReview[], fallbackRating?: number) => {
    const total = reviews.length;
    if (total === 0) {
      const avg = fallbackRating || 5.0;
      return {
        avg: avg.toFixed(1),
        total: 0,
        breakdown: { 5: 100, 4: 0, 3: 0, 2: 0, 1: 0 }
      };
    }
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
    const avg = (sum / total).toFixed(1);
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach(r => {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))) as 1 | 2 | 3 | 4 | 5;
      counts[star] = (counts[star] || 0) + 1;
    });
    const breakdown = {
      5: Math.round((counts[5] / total) * 100),
      4: Math.round((counts[4] / total) * 100),
      3: Math.round((counts[3] / total) * 100),
      2: Math.round((counts[2] / total) * 100),
      1: Math.round((counts[1] / total) * 100)
    };
    return { avg, total, breakdown };
  };

  const filteredModalLocations = useMemo(() => {
    return searchLagosLocations(locationSearchTerm, locationCategoryFilter)
      .filter(loc => loc.id !== 'all-lagos-statewide');
  }, [locationSearchTerm, locationCategoryFilter]);

  const undeliverableCartItems = useMemo(() => {
    if (!effectiveDeliveryArea) return [];
    return cart.filter(item => {
      const v = vendors.find(vend => vend.id === item.product.vendorId);
      const cov = isVendorDeliveringToLocation(v?.deliveryCoverageType, v?.deliveryLocations, effectiveDeliveryArea);
      return !cov.isCovered;
    });
  }, [cart, effectiveDeliveryArea, vendors]);

  const hasUndeliverableCartItems = undeliverableCartItems.length > 0;
  const canGoBack = Boolean(selectedProduct || selectedVendorStore || activeTab === 'checkout' || activeTab === 'cart');

  const handleBagClick = () => {
    if (activeTab === 'cart') {
      setActiveTab('store');
    } else {
      setSelectedProduct(null);
      setActiveTab('cart');
    }
    scrollStoreToTop();
  };

  const handleProceedToCheckout = () => {
    setSelectedProduct(null);
    setActiveTab('checkout');
    scrollStoreToTop();
  };

  const handleTopUpWallet = () => {
    if (onNavigate) {
      onNavigate('wallet');
    }
  };

  if (typeof document === 'undefined') return null;

  const headerTitle = selectedProduct
    ? selectedProduct.name
    : selectedVendorStore
    ? selectedVendorStore.name
    : activeTab === 'cart'
    ? 'Your bag'
    : activeTab === 'checkout'
    ? 'Checkout'
    : 'Crave Aura';

  const headerSubtitle = selectedProduct
    ? getVendorDisplayName(selectedProduct.vendorId)
    : selectedVendorStore
    ? (selectedVendorStore.tagline || selectedVendorStore.category || 'Brand store on Crave Aura')
    : activeTab === 'cart'
    ? (totalCartItems > 0 ? `${totalCartItems} ${totalCartItems === 1 ? 'item' : 'items'} selected` : 'Your bag is empty')
    : activeTab === 'checkout'
    ? 'Delivery details & wallet payment'
    : 'Fresh snacks & drinks, delivered to you';

  const renderSortDropdown = () => (
    <CustomPlatformDropdown
      value={sortBy}
      onChange={(val) => setSortBy(val as StoreSortOption)}
      options={SORT_OPTIONS}
      placeholder="Featured"
      variant="gold"
      className="w-[162px] sm:w-[205px] shrink-0 [&>button]:h-11 [&>button]:py-0 [&>button]:font-medium"
    />
  );

  const renderSearchInput = (placeholder: string) => (
    <div className="relative flex-1 min-w-0">
      <Search className="w-4 h-4 crave-icon-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder={placeholder}
        className="crave-input w-full h-11 rounded-2xl pl-10 pr-9 text-xs sm:text-sm font-medium outline-none"
      />
      {searchQuery && (
        <button
          type="button"
          onClick={() => setSearchQuery('')}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full crave-hover-soft transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5 crave-icon-muted" />
        </button>
      )}
    </div>
  );

  const renderCategoryChips = (cats: string[]) => (
    <div className="crave-scroll-x flex items-center gap-2 pb-1">
      {cats.map(cat => {
        const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
        return (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`crave-chip ${isSelected ? 'crave-chip-active' : ''} h-9 px-3.5 rounded-full text-xs font-medium flex items-center gap-1.5 shrink-0 cursor-pointer`}
          >
            <span>{getCategoryIcon(cat)}</span>
            <span>{cat === 'all' ? 'All items' : cat}</span>
          </button>
        );
      })}
    </div>
  );

  const renderSkeletonGrid = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
      {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
        <div key={i} className="crave-glass rounded-[22px] p-2.5 animate-pulse">
          <div className="aspect-[4/3] rounded-2xl bg-white/[0.06]" />
          <div className="h-3 w-3/4 rounded bg-white/[0.06] mt-3" />
          <div className="h-3 w-1/2 rounded bg-white/[0.06] mt-2" />
        </div>
      ))}
    </div>
  );

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div key="crave-aura-modal-portal-root" className="fixed inset-0 z-[3000] flex items-center justify-center sm:p-4 md:p-6 overflow-hidden overscroll-none">
          {/* Frosted Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-xl touch-none overscroll-none"
          />

          {/* Main Liquid Glass Store Shell */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 18 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="crave-shell relative w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-6xl sm:rounded-[32px] border-0 sm:border flex flex-col overflow-hidden z-[3001] shadow-2xl overscroll-contain"
          >
            {/* 1. Compact Glass Header */}
            <div className="crave-glass-strong px-3.5 sm:px-6 py-3 flex items-center justify-between gap-2.5 shrink-0 rounded-none border-x-0 border-t-0 z-20">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                {canGoBack ? (
                  <button
                    type="button"
                    onClick={handleStoreBack}
                    aria-label="Go back"
                    className="crave-btn-ghost w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
                    <Popcorn className="w-5 h-5 crave-icon-amber" />
                  </div>
                )}

                <div className="min-w-0">
                  <h2 className="crave-text text-base sm:text-lg font-bold tracking-tight truncate leading-tight">
                    {headerTitle}
                  </h2>
                  <p className="crave-text-muted text-[11px] sm:text-xs truncate mt-0.5">
                    {headerSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsLocationModalOpen(true)}
                  className="crave-btn-ghost hidden md:flex h-10 px-3.5 rounded-full items-center gap-1.5 text-xs font-medium max-w-[210px] cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 crave-icon-amber shrink-0" />
                  <span className="truncate">{effectiveDeliveryArea || 'Delivery area'}</span>
                  <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={handleBagClick}
                  aria-label="Open bag"
                  className={`crave-btn-ghost h-10 px-3 sm:px-4 rounded-full flex items-center gap-2 cursor-pointer ${activeTab === 'cart' ? 'border-amber-500/50' : ''}`}
                >
                  <ShoppingBag className="w-4 h-4 !text-amber-500" />
                  {totalCartItems > 0 ? (
                    <>
                      <span className="crave-text text-xs font-semibold hidden sm:inline">₦{cartTotal.toLocaleString()}</span>
                      <span className="crave-count-badge min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center">
                        {totalCartItems}
                      </span>
                    </>
                  ) : null}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Crave Aura"
                  className="crave-btn-ghost w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Content Wrapper with Ambient Glow Behind Glass */}
            <div className="relative flex-1 overflow-hidden flex flex-col">
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="absolute -top-24 -left-16 w-80 h-80 rounded-full bg-amber-500/[0.08] blur-3xl" />
                <div className="absolute top-20 -right-24 w-96 h-96 rounded-full bg-orange-500/[0.06] blur-3xl" />
                <div className="absolute bottom-0 left-1/3 w-96 h-72 rounded-full bg-rose-500/[0.04] blur-3xl" />
              </div>

              <div ref={scrollContainerRef} className="relative flex-1 overflow-y-auto px-4 sm:px-6 py-5 custom-scrollbar overscroll-contain">
                <div ref={topAnchorRef} className="h-0 w-0 pointer-events-none" aria-hidden="true" />

                <div className={`${activeTab === 'store' && cart.length > 0 ? 'pb-20' : 'pb-6'}`}>
                  <AnimatePresence mode="wait">
                    {/* 1. PRODUCT DETAIL VIEW */}
                    {activeTab === 'store' && selectedProduct && (
                      <motion.div
                        key={`crave-product-detail-${selectedProduct.id || 'curr'}`}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        className="space-y-8"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-start">
                          {/* Left: Product Image & Perks */}
                          <div className="space-y-3">
                            <div className="crave-glass relative aspect-square rounded-[28px] overflow-hidden">
                              <SafeImage
                                src={selectedProduct.image}
                                alt={selectedProduct.name}
                                className="w-full h-full object-cover"
                                iconClassName="!w-16 !h-16"
                              />
                              {selectedProduct.slashPrice && selectedProduct.slashPrice > selectedProduct.price && (
                                <span className="crave-count-badge absolute top-4 left-4 px-3 py-1 rounded-full text-xs font-bold shadow-lg">
                                  Save {Math.round(((selectedProduct.slashPrice - selectedProduct.price) / selectedProduct.slashPrice) * 100)}%
                                </span>
                              )}

                              <div className="crave-glass-strong absolute bottom-3.5 left-3.5 right-3.5 rounded-2xl px-4 py-3 flex items-center justify-between text-xs">
                                <span className="crave-text font-medium flex items-center gap-2">
                                  <Clock className="w-4 h-4 crave-icon-amber" />
                                  {selectedProduct.deliveryTime || '5-10 mins'}
                                </span>
                                <span className="crave-text-2 font-medium flex items-center gap-1.5">
                                  <ShieldCheck className="w-4 h-4 crave-icon-emerald" />
                                  Freshly prepared
                                </span>
                              </div>
                            </div>

                            <div className="crave-glass rounded-2xl px-4 py-3 grid grid-cols-3 gap-2 text-center">
                              <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium crave-text-2">
                                <Truck className="w-3.5 h-3.5 crave-icon-amber shrink-0" />
                                <span>Fast delivery</span>
                              </div>
                              <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium crave-text-2 border-x crave-border">
                                <CheckCircle2 className="w-3.5 h-3.5 crave-icon-emerald shrink-0" />
                                <span>Made on order</span>
                              </div>
                              <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium crave-text-2">
                                <ShieldCheck className="w-3.5 h-3.5 crave-icon-emerald shrink-0" />
                                <span>Wallet pay</span>
                              </div>
                            </div>
                          </div>

                          {/* Right: Product Info & Actions */}
                          <div className="space-y-5">
                            {(() => {
                              const vendorObj = vendors.find(v => v.id === selectedProduct.vendorId);
                              const brandObj = activeBrands.find(v => v.id === selectedProduct.vendorId) || vendorObj;
                              const stats = calculateRatingStats(productReviews, selectedProduct.rating || vendorObj?.rating || 5.0);
                              const outOfStock = selectedProduct.stockStatus === 'out_of_stock' || selectedProduct.inStock === false;

                              return (
                                <>
                                  {/* Vendor Link */}
                                  {brandObj ? (
                                    <button
                                      type="button"
                                      onClick={() => openBrandStore(brandObj)}
                                      className="inline-flex items-center gap-1.5 text-xs font-medium crave-text-2 hover:text-amber-400 transition-colors cursor-pointer"
                                    >
                                      <Store className="w-3.5 h-3.5 crave-icon-amber" />
                                      <span>{brandObj.name}</span>
                                      <ChevronRight className="w-3 h-3" />
                                    </button>
                                  ) : (
                                    <p className="text-xs font-medium crave-text-muted">{selectedProduct.category || 'Crave Aura'}</p>
                                  )}

                                  <h1 className="crave-text text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                                    {selectedProduct.name}
                                  </h1>

                                  {/* Rating & Stock */}
                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                                    <span className="inline-flex items-center gap-1.5">
                                      <Star className="w-4 h-4 fill-amber-400 crave-icon-amber" />
                                      <span className="crave-text font-semibold">{stats.avg}</span>
                                      <span className="crave-text-muted">({stats.total} {stats.total === 1 ? 'review' : 'reviews'})</span>
                                    </span>
                                    {outOfStock ? (
                                      <span className="inline-flex items-center gap-1.5 crave-icon-rose font-medium">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Sold out
                                      </span>
                                    ) : selectedProduct.stockStatus === 'restocking' ? (
                                      <span className="inline-flex items-center gap-1.5 text-amber-500 font-medium">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Restocking soon
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1.5 crave-icon-emerald font-medium">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Available now
                                      </span>
                                    )}
                                  </div>

                                  {/* Price */}
                                  <div className="flex flex-wrap items-baseline gap-3 pt-1">
                                    <span className="crave-text text-3xl font-bold tracking-tight">
                                      ₦{selectedProduct.price.toLocaleString()}
                                    </span>
                                    {selectedProduct.slashPrice && selectedProduct.slashPrice > selectedProduct.price && (
                                      <>
                                        <span className="crave-text-muted text-base line-through">
                                          ₦{selectedProduct.slashPrice.toLocaleString()}
                                        </span>
                                        <span className="text-xs font-semibold crave-icon-emerald">
                                          Save ₦{(selectedProduct.slashPrice - selectedProduct.price).toLocaleString()}
                                        </span>
                                      </>
                                    )}
                                  </div>

                                  {/* Description */}
                                  <p className="crave-text-2 text-sm leading-relaxed">
                                    {selectedProduct.description || 'Freshly prepared for movie lovers and delivered straight to your spot.'}
                                  </p>

                                  {/* Delivery Coverage */}
                                  {(() => {
                                    const coverage = effectiveDeliveryArea
                                      ? isVendorDeliveringToLocation(vendorObj?.deliveryCoverageType, vendorObj?.deliveryLocations, effectiveDeliveryArea)
                                      : { isCovered: true };

                                    return (
                                      <div className={`crave-glass rounded-2xl p-3.5 flex items-center justify-between gap-3 ${effectiveDeliveryArea && !coverage.isCovered ? '!border-rose-500/40' : ''}`}>
                                        <div className="flex items-start gap-2.5 min-w-0">
                                          <MapPin className={`w-4 h-4 shrink-0 mt-0.5 ${effectiveDeliveryArea && !coverage.isCovered ? 'crave-icon-rose' : 'crave-icon-amber'}`} />
                                          <div className="min-w-0 text-xs">
                                            {effectiveDeliveryArea ? (
                                              coverage.isCovered ? (
                                                <p className="crave-text font-medium">Delivers to <span className="font-semibold">{effectiveDeliveryArea}</span></p>
                                              ) : (
                                                <p className="crave-icon-rose font-medium">This store does not deliver to {effectiveDeliveryArea}</p>
                                              )
                                            ) : (
                                              <p className="crave-text-2">
                                                {vendorObj?.deliveryCoverageType === 'all' || !vendorObj?.deliveryCoverageType
                                                  ? 'Delivers across Lagos campuses & areas'
                                                  : `Delivers to selected areas in Lagos`}
                                              </p>
                                            )}
                                            <p className="crave-text-muted text-[11px] mt-0.5">Estimated arrival: {selectedProduct.deliveryTime || vendorObj?.deliveryTime || '5-10 mins'}</p>
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => setIsLocationModalOpen(true)}
                                          className="crave-btn-ghost px-3 py-1.5 rounded-full text-[11px] font-medium shrink-0 cursor-pointer"
                                        >
                                          {effectiveDeliveryArea ? 'Change' : 'Set area'}
                                        </button>
                                      </div>
                                    );
                                  })()}

                                  {/* Quantity & CTAs */}
                                  {!outOfStock ? (
                                    <div className="crave-glass rounded-3xl p-4 sm:p-5 space-y-4">
                                      <div className="flex items-center justify-between">
                                        <span className="crave-text-2 text-xs font-medium">Quantity</span>
                                        <div className="crave-btn-ghost flex items-center gap-1 rounded-full p-1">
                                          <button
                                            type="button"
                                            onClick={() => setDetailQuantity(q => Math.max(1, q - 1))}
                                            aria-label="Decrease quantity"
                                            className="w-8 h-8 rounded-full flex items-center justify-center crave-hover-soft cursor-pointer"
                                          >
                                            <Minus className="w-3.5 h-3.5" />
                                          </button>
                                          <span className="crave-text text-sm font-bold w-8 text-center">{detailQuantity}</span>
                                          <button
                                            type="button"
                                            onClick={() => setDetailQuantity(q => q + 1)}
                                            aria-label="Increase quantity"
                                            className="crave-btn-primary w-8 h-8 rounded-full flex items-center justify-center"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-2 gap-3">
                                        <button
                                          type="button"
                                          onClick={() => addToCart(selectedProduct, detailQuantity)}
                                          className="crave-btn-primary h-12 rounded-2xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                          <ShoppingBag className="w-4 h-4" />
                                          <span>Add · ₦{(selectedProduct.price * detailQuantity).toLocaleString()}</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            addToCart(selectedProduct, detailQuantity);
                                            handleProceedToCheckout();
                                          }}
                                          className="crave-btn-inverse h-12 rounded-2xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                          <span>Buy now</span>
                                          <ChevronRight className="w-4 h-4" />
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="crave-glass rounded-2xl p-4 text-center">
                                      <p className="crave-icon-rose text-sm font-semibold">Currently sold out</p>
                                      <p className="crave-text-muted text-xs mt-1">This item is unavailable right now. Check other fresh picks on the menu.</p>
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </div>

                        {/* Customer Reviews */}
                        <div className="pt-6 border-t crave-border space-y-5">
                          <div className="flex items-center justify-between">
                            <h3 className="crave-text text-base sm:text-lg font-semibold">Ratings & reviews</h3>
                            <span className="crave-text-muted text-xs">{productReviews.length} {productReviews.length === 1 ? 'review' : 'reviews'}</span>
                          </div>

                          {(() => {
                            const vendorObj = vendors.find(v => v.id === selectedProduct.vendorId);
                            const stats = calculateRatingStats(productReviews, selectedProduct.rating || vendorObj?.rating || 5.0);
                            return (
                              <div className="crave-glass rounded-3xl p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
                                <div className="space-y-2 text-center sm:text-left">
                                  <p className="crave-text text-4xl font-bold flex items-center justify-center sm:justify-start gap-2">
                                    {stats.avg}
                                    <Star className="w-6 h-6 fill-amber-400 crave-icon-amber" />
                                  </p>
                                  <p className="crave-text-muted text-xs">
                                    {stats.total > 0 ? `From ${stats.total} verified orders` : 'No customer ratings yet'}
                                  </p>
                                </div>

                                <div className="sm:col-span-2 space-y-2">
                                  {[5, 4, 3, 2, 1].map(starVal => {
                                    const pct = (stats.breakdown as any)[starVal] || 0;
                                    return (
                                      <div key={starVal} className="flex items-center gap-3 text-xs">
                                        <span className="w-8 text-right crave-text-muted font-medium flex items-center justify-end gap-1">
                                          {starVal} <Star className="w-3 h-3 fill-amber-400 crave-icon-amber" />
                                        </span>
                                        <div className="crave-track flex-1 h-1.5 rounded-full overflow-hidden">
                                          <div className="h-full bg-amber-400 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                                        </div>
                                        <span className="w-9 text-right crave-text-muted text-[11px]">{pct}%</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}

                          {isReviewsLoading ? (
                            <div className="py-10 text-center">
                              <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
                            </div>
                          ) : productReviews.length === 0 ? (
                            <div className="crave-glass rounded-3xl p-8 text-center space-y-2">
                              <p className="crave-text text-sm font-semibold">No reviews yet</p>
                              <p className="crave-text-muted text-xs max-w-sm mx-auto">
                                Order this treat and be the first to share how it tasted.
                              </p>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                              {productReviews.map((rev, revIdx) => (
                                <div key={rev.id || `rev-${revIdx}`} className="crave-glass rounded-3xl p-4 sm:p-5 space-y-3">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className="w-9 h-9 rounded-full bg-amber-500/20 text-amber-500 font-bold text-xs flex items-center justify-center shrink-0">
                                        {(rev.userName || 'C').charAt(0).toUpperCase()}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="crave-text text-xs font-semibold truncate">{rev.userName || 'Moviegoer'}</p>
                                        <p className="crave-icon-emerald text-[10px] flex items-center gap-1">
                                          <BadgeCheck className="w-3 h-3" /> Verified order
                                        </p>
                                      </div>
                                    </div>
                                    <span className="crave-text-muted text-[11px] shrink-0">{formatReviewDate(rev.createdAt)}</span>
                                  </div>

                                  <div className="flex items-center gap-0.5">
                                    {[1, 2, 3, 4, 5].map(s => (
                                      <Star
                                        key={s}
                                        className={`w-3.5 h-3.5 ${s <= (rev.rating || 5) ? 'fill-amber-400 crave-icon-amber' : 'crave-icon-muted'}`}
                                      />
                                    ))}
                                  </div>

                                  {rev.review && (
                                    <p className="crave-text-2 text-xs leading-relaxed">
                                      {rev.review}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}

                    {/* 2. DEDICATED VENDOR BRAND STORE VIEW */}
                    {activeTab === 'store' && !selectedProduct && selectedVendorStore && (
                      <motion.div
                        key={`crave-vendor-store-${selectedVendorStore.id || 'curr'}`}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        className="space-y-6"
                      >
                        {/* Storefront Banner & Glass Info Card */}
                        <div className="relative">
                          <div className="relative h-36 sm:h-48 rounded-[28px] overflow-hidden bg-slate-900 border crave-border">
                            {selectedVendorStore.flyer || selectedVendorStore.banner ? (
                              <SafeImage
                                src={selectedVendorStore.flyer || selectedVendorStore.banner}
                                alt={selectedVendorStore.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-br from-amber-600/40 via-slate-900 to-slate-950" />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/20" />

                            <div className="absolute top-3 right-3 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => handleCopyBrandStoreLink(selectedVendorStore.id, e)}
                                title="Copy store link"
                                aria-label="Copy store link"
                                className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Copy className="w-4 h-4 !text-white" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleShareBrandStore(selectedVendorStore, e)}
                                title="Share store"
                                aria-label="Share store"
                                className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Share2 className="w-4 h-4 !text-white" />
                              </button>
                            </div>
                          </div>

                          <div className="crave-glass-strong relative z-10 -mt-9 mx-3 sm:mx-5 rounded-3xl p-4 sm:p-5 flex items-center gap-4">
                            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
                              {selectedVendorStore.logo ? (
                                <SafeImage src={selectedVendorStore.logo} alt={selectedVendorStore.name} className="w-full h-full object-cover" iconClassName="w-6 h-6" />
                              ) : (
                                <ChefHat className="w-7 h-7 crave-icon-amber" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <h3 className="crave-text text-base sm:text-lg font-bold flex items-center gap-1.5 truncate">
                                <span className="truncate">{selectedVendorStore.name}</span>
                                <BadgeCheck className="w-4 h-4 crave-icon-emerald shrink-0" />
                              </h3>
                              {selectedVendorStore.tagline && (
                                <p className="crave-text-2 text-xs truncate">{selectedVendorStore.tagline}</p>
                              )}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] crave-text-muted pt-0.5">
                                <span className="inline-flex items-center gap-1">
                                  <Star className="w-3 h-3 fill-amber-400 crave-icon-amber" />
                                  <span className="crave-text-2 font-semibold">{(selectedVendorStore.rating || 5.0).toFixed(1)}</span>
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3 crave-icon-amber" />
                                  {selectedVendorStore.deliveryTime || '5-10 mins'}
                                </span>
                                <span>{vendorScopedProducts.length} items</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Delivery Coverage Notice */}
                        {(() => {
                          const coverage = effectiveDeliveryArea
                            ? isVendorDeliveringToLocation(selectedVendorStore.deliveryCoverageType, selectedVendorStore.deliveryLocations, effectiveDeliveryArea)
                            : { isCovered: true };

                          if (effectiveDeliveryArea && !coverage.isCovered) {
                            return (
                              <div className="crave-glass !border-rose-500/40 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-start gap-2.5 text-xs">
                                  <AlertCircle className="w-4 h-4 crave-icon-rose shrink-0 mt-0.5" />
                                  <div>
                                    <p className="crave-icon-rose font-semibold">Does not deliver to {effectiveDeliveryArea}</p>
                                    <p className="crave-text-muted text-[11px] mt-0.5">
                                      Covers: {selectedVendorStore.deliveryLocations && selectedVendorStore.deliveryLocations.length > 0
                                        ? `${selectedVendorStore.deliveryLocations.slice(0, 3).join(', ')}${selectedVendorStore.deliveryLocations.length > 3 ? '...' : ''}`
                                        : 'Selected Lagos zones'}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setIsLocationModalOpen(true)}
                                  className="crave-btn-ghost px-3.5 py-2 rounded-full text-xs font-medium shrink-0 self-start sm:self-auto cursor-pointer"
                                >
                                  Change area
                                </button>
                              </div>
                            );
                          }

                          return null;
                        })()}

                        {/* Search & Sort */}
                        <div className="flex items-center gap-2.5">
                          {renderSearchInput('Search this menu...')}
                          {renderSortDropdown()}
                        </div>

                        {vendorCategories.length > 1 && renderCategoryChips(vendorCategories)}

                        {/* Menu Grid */}
                        {vendorScopedProducts.length === 0 ? (
                          <div className="crave-glass rounded-3xl py-16 px-6 text-center space-y-3">
                            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center mx-auto">
                              <ChefHat className="w-7 h-7 crave-icon-amber" />
                            </div>
                            <h4 className="crave-text text-base font-semibold">No items found</h4>
                            <p className="crave-text-muted text-xs max-w-xs mx-auto">
                              {searchQuery ? 'Try a different search or clear your filters.' : 'This kitchen is still adding items to its menu. Check back soon.'}
                            </p>
                            {(searchQuery || selectedCategory !== 'all') && (
                              <button
                                type="button"
                                onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
                                className="crave-btn-ghost h-9 px-4 rounded-full text-xs font-medium cursor-pointer mt-2"
                              >
                                Clear filters
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                            {vendorScopedProducts.map(product => {
                              const inCart = cart.find(item => item.product.id === product.id);
                              return (
                                <StoreProductCard
                                  key={product.id}
                                  product={product}
                                  vendorName={selectedVendorStore.name}
                                  inCartQty={inCart?.quantity || 0}
                                  onOpen={() => openProductDetail(product)}
                                  onAdd={() => addToCart(product, 1)}
                                  onInc={() => updateQuantity(product.id, 1)}
                                  onDec={() => (inCart && inCart.quantity > 1 ? updateQuantity(product.id, -1) : removeFromCart(product.id))}
                                />
                              );
                            })}
                          </div>
                        )}
                      </motion.div>
                    )}

                    {/* 3. ROOT STORE VIEW (MODERN E-COMMERCE STOREFRONT) */}
                    {activeTab === 'store' && !selectedProduct && !selectedVendorStore && (
                      <motion.div
                        key="crave-root-storefront"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        className="space-y-6"
                      >
                        {/* Hero Banner */}
                        <div className="crave-glass relative overflow-hidden rounded-[28px] p-5 sm:p-7">
                          <div className="pointer-events-none absolute -right-12 -top-16 w-64 h-64 rounded-full bg-amber-400/15 blur-3xl" />
                          <div className="relative z-10 flex items-center justify-between gap-5">
                            <div className="space-y-2.5 max-w-xl">
                              <span className="inline-flex items-center gap-1.5 text-amber-500 text-xs font-semibold">
                                <Popcorn className="w-4 h-4" />
                                Crave Aura
                              </span>
                              <h3 className="crave-text text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                                Craving something good?
                              </h3>
                              <p className="crave-text-2 text-xs sm:text-sm leading-relaxed max-w-md">
                                Popcorn, grills, small chops and chilled drinks from kitchens near you, delivered to your spot or watch party.
                              </p>

                              {/* Delivery Location Selector inside Hero */}
                              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => setIsLocationModalOpen(true)}
                                  className="crave-glass-strong h-10 pl-3 pr-2.5 rounded-full flex items-center gap-2 text-xs cursor-pointer max-w-full"
                                >
                                  <MapPin className="w-3.5 h-3.5 crave-icon-amber shrink-0" />
                                  <span className="crave-text font-medium truncate max-w-[180px] sm:max-w-[240px]">
                                    {effectiveDeliveryArea ? `Deliver to ${effectiveDeliveryArea}` : 'Choose delivery area'}
                                  </span>
                                  <ChevronDown className="w-3.5 h-3.5 crave-icon-muted shrink-0" />
                                </button>

                                {effectiveDeliveryArea && (
                                  <button
                                    type="button"
                                    onClick={() => setOnlyShowDeliverable(v => !v)}
                                    className={`crave-chip ${onlyShowDeliverable ? 'crave-chip-active' : ''} h-10 px-3.5 rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer`}
                                  >
                                    {onlyShowDeliverable ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5 opacity-50" />}
                                    <span>Deliverable to me</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Appetizing Preview Thumb */}
                            {products.find(p => p.image && p.inStock !== false)?.image && (
                              <div className="hidden md:block relative shrink-0">
                                <div className="crave-glass-strong p-2 rounded-3xl -rotate-3 shadow-2xl">
                                  <SafeImage
                                    src={products.find(p => p.image && p.inStock !== false && p.isFeatured)?.image || products.find(p => p.image && p.inStock !== false)?.image || ''}
                                    alt="Crave Aura highlight"
                                    className="w-36 h-36 lg:w-44 lg:h-44 object-cover rounded-2xl"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Brand Stores Carousel (clean horizontal cards) */}
                        {selectedCategory === 'all' && !searchQuery.trim() && rootBrands.length > 0 && (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <h3 className="crave-text text-sm sm:text-base font-semibold flex items-center gap-2">
                                <Store className="w-4 h-4 crave-icon-amber" />
                                Brand stores
                              </h3>
                              <span className="crave-text-muted text-xs">{rootBrands.length} {rootBrands.length === 1 ? 'store' : 'stores'}</span>
                            </div>

                            <div className="crave-scroll-x flex items-center gap-3 pb-1.5 -mx-1 px-1">
                              {rootBrands.slice(0, 12).map(brand => {
                                const coverage = effectiveDeliveryArea
                                  ? isVendorDeliveringToLocation(brand.deliveryCoverageType, brand.deliveryLocations, effectiveDeliveryArea)
                                  : { isCovered: true };
                                return (
                                  <div
                                    key={brand.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => openBrandStore(brand)}
                                    onKeyDown={(e) => e.key === 'Enter' && openBrandStore(brand)}
                                    className="crave-glass crave-card w-[232px] sm:w-[252px] shrink-0 rounded-2xl p-3 flex items-center gap-3 cursor-pointer"
                                  >
                                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-amber-500/10 shrink-0 flex items-center justify-center">
                                      <SafeImage
                                        src={brand.logo || brand.sampleImage || brand.flyer}
                                        alt={brand.name}
                                        className="w-full h-full object-cover"
                                        iconClassName="w-6 h-6"
                                      />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="crave-text text-xs font-semibold flex items-center gap-1">
                                        <span className="truncate">{brand.name}</span>
                                        <BadgeCheck className="w-3 h-3 crave-icon-emerald shrink-0" />
                                      </p>
                                      <p className="crave-text-muted text-[11px] truncate mt-0.5">
                                        {brand.category || brand.tagline || 'Brand store'}
                                      </p>
                                      <div className="flex items-center gap-2 text-[10px] mt-1.5">
                                        <span className="inline-flex items-center gap-0.5 crave-text-2 font-medium">
                                          <Star className="w-2.5 h-2.5 fill-amber-400 crave-icon-amber" />
                                          {(brand.rating || 5).toFixed(1)}
                                        </span>
                                        <span className="crave-text-muted">·</span>
                                        <span className="crave-text-muted">{brand.deliveryTime || '5-10m'}</span>
                                        {effectiveDeliveryArea && !coverage.isCovered && (
                                          <span className="crave-icon-rose font-medium">· Outside area</span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Category Chips */}
                        {productCategories.length > 0 && renderCategoryChips(['all', ...productCategories])}

                        {/* Search & Sort */}
                        <div className="flex items-center gap-2.5">
                          {renderSearchInput('Search snacks, drinks...')}
                          {renderSortDropdown()}
                        </div>

                        {/* Menu Grid */}
                        <div className="space-y-3.5">
                          <div className="flex items-center justify-between">
                            <h3 className="crave-text text-sm sm:text-base font-semibold">
                              {selectedCategory !== 'all' ? selectedCategory : (searchQuery.trim() ? 'Search results' : 'Explore menu')}
                            </h3>
                            {productsLoaded && (
                              <span className="crave-text-muted text-xs">
                                {menuProducts.length} {menuProducts.length === 1 ? 'item' : 'items'}
                              </span>
                            )}
                          </div>

                          {!productsLoaded ? (
                            renderSkeletonGrid()
                          ) : menuProducts.length === 0 ? (
                            <div className="crave-glass rounded-3xl py-14 px-6 text-center space-y-3">
                              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center mx-auto">
                                <Popcorn className="w-7 h-7 crave-icon-amber" />
                              </div>
                              <h4 className="crave-text text-base font-semibold">
                                {products.length === 0 ? 'Fresh menu coming soon' : 'Nothing matches your filters'}
                              </h4>
                              <p className="crave-text-muted text-xs max-w-sm mx-auto leading-relaxed">
                                {products.length === 0
                                  ? 'Our kitchens are preparing the Crave Aura menu. Check back shortly for fresh snacks and drinks.'
                                  : searchQuery
                                  ? `No snacks found for "${searchQuery}". Try another craving or browse all items.`
                                  : 'No items in this category right now. Explore the full menu instead.'}
                              </p>
                              {(searchQuery || selectedCategory !== 'all' || onlyShowDeliverable) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSearchQuery('');
                                    setSelectedCategory('all');
                                    setOnlyShowDeliverable(false);
                                  }}
                                  className="crave-btn-primary h-10 px-5 rounded-full text-xs font-semibold cursor-pointer mt-1"
                                >
                                  Show all items
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                              {menuProducts.map(product => {
                                const inCart = cart.find(item => item.product.id === product.id);
                                return (
                                  <StoreProductCard
                                    key={product.id}
                                    product={product}
                                    vendorName={getVendorDisplayName(product.vendorId)}
                                    inCartQty={inCart?.quantity || 0}
                                    onOpen={() => openProductDetail(product)}
                                    onAdd={() => addToCart(product, 1)}
                                    onInc={() => updateQuantity(product.id, 1)}
                                    onDec={() => (inCart && inCart.quantity > 1 ? updateQuantity(product.id, -1) : removeFromCart(product.id))}
                                  />
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Verified Partners (minimal footer strip) */}
                        {partners.length > 0 && (
                          <div className="pt-4 border-t crave-border flex flex-wrap items-center gap-2">
                            <span className="crave-text-muted text-[11px] mr-1">Partners:</span>
                            {partners.map((p, pIdx) => (
                              <div key={p.id || `partner-${pIdx}`} className="crave-glass flex items-center gap-1.5 px-2.5 py-1 rounded-full">
                                {p.logo ? (
                                  <img src={p.logo} alt={p.name} className="w-3.5 h-3.5 object-contain rounded-full" />
                                ) : (
                                  <Store className="w-3 h-3 crave-icon-amber" />
                                )}
                                <span className="crave-text-2 text-[11px] font-medium">{p.name}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )}

                    {/* TAB 2: CRAVE BAG (CART) */}
                    {activeTab === 'cart' && (
                      <motion.div
                        key="crave-cart-view"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        className="space-y-6"
                      >
                        {cart.length === 0 ? (
                          <div className="crave-glass rounded-3xl py-20 px-6 text-center space-y-4">
                            <div className="w-16 h-16 rounded-3xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center mx-auto">
                              <ShoppingBag className="w-8 h-8" />
                            </div>
                            <div className="space-y-1.5">
                              <h3 className="crave-text font-bold text-lg">Your bag is empty</h3>
                              <p className="crave-text-muted text-xs sm:text-sm max-w-xs mx-auto">
                                Fresh popcorn, cold drinks and snacks are one tap away.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveTab('store')}
                              className="crave-btn-primary h-11 px-6 rounded-full text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                            >
                              <Popcorn className="w-4 h-4" />
                              <span>Browse menu</span>
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {/* Cart Top Bar */}
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="crave-text text-sm font-semibold">
                                  {totalCartItems} {totalCartItems === 1 ? 'item' : 'items'} in your bag
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setIsLocationModalOpen(true)}
                                  className="crave-text-muted text-xs flex items-center gap-1 mt-0.5 hover:text-amber-400 transition-colors cursor-pointer"
                                >
                                  <MapPin className="w-3 h-3 crave-icon-amber" />
                                  <span className="truncate max-w-[200px] sm:max-w-none">{effectiveDeliveryArea || 'Set delivery area'}</span>
                                  <ChevronRight className="w-3 h-3" />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => setCart([])}
                                className="crave-text-muted hover:text-rose-400 text-xs font-medium flex items-center gap-1.5 px-3 py-2 rounded-full hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Clear bag</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                              {/* Left: Items */}
                              <div className="lg:col-span-7 xl:col-span-8 space-y-3">
                                {cart.map((item, cartIdx) => {
                                  const vendorObj = vendors.find(v => v.id === item.product.vendorId);
                                  const isItemUndeliverable = Boolean(
                                    effectiveDeliveryArea &&
                                    !isVendorDeliveringToLocation(vendorObj?.deliveryCoverageType, vendorObj?.deliveryLocations, effectiveDeliveryArea).isCovered
                                  );
                                  return (
                                    <div
                                      key={item.product.id || `cart-${cartIdx}`}
                                      className={`crave-glass rounded-3xl p-3.5 sm:p-4 space-y-3 ${isItemUndeliverable ? '!border-rose-500/40' : ''}`}
                                    >
                                      <div className="flex items-center gap-3 sm:gap-4">
                                        <div
                                          onClick={() => { setActiveTab('store'); openProductDetail(item.product); }}
                                          className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden shrink-0 cursor-pointer bg-black/20"
                                        >
                                          <SafeImage src={item.product.image} alt={item.product.name} className="w-full h-full object-cover" />
                                        </div>

                                        <div className="flex-1 min-w-0 space-y-1.5">
                                          <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                              <h4 className="crave-text font-semibold text-sm sm:text-[15px] leading-snug line-clamp-2">
                                                {item.product.name}
                                              </h4>
                                              <p className="crave-text-muted text-[11px] truncate mt-0.5">
                                                {getVendorDisplayName(item.product.vendorId)} · ₦{item.product.price.toLocaleString()} each
                                              </p>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => removeFromCart(item.product.id)}
                                              aria-label={`Remove ${item.product.name}`}
                                              className="p-1.5 rounded-full crave-icon-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                                            >
                                              <Trash2 className="w-4 h-4" />
                                            </button>
                                          </div>

                                          <div className="pt-1.5 flex items-center justify-between gap-2">
                                            <div className="crave-btn-ghost flex items-center gap-1 rounded-full p-1">
                                              <button
                                                type="button"
                                                onClick={() => (item.quantity > 1 ? updateQuantity(item.product.id, -1) : removeFromCart(item.product.id))}
                                                aria-label="Decrease quantity"
                                                className="w-7 h-7 rounded-full flex items-center justify-center crave-hover-soft cursor-pointer"
                                              >
                                                <Minus className="w-3.5 h-3.5" />
                                              </button>
                                              <span className="crave-text text-xs font-bold w-6 text-center">{item.quantity}</span>
                                              <button
                                                type="button"
                                                onClick={() => updateQuantity(item.product.id, 1)}
                                                aria-label="Increase quantity"
                                                className="crave-btn-primary w-7 h-7 rounded-full flex items-center justify-center"
                                              >
                                                <Plus className="w-3.5 h-3.5" />
                                              </button>
                                            </div>

                                            <p className="crave-text text-base sm:text-lg font-bold">
                                              ₦{(item.product.price * item.quantity).toLocaleString()}
                                            </p>
                                          </div>
                                        </div>
                                      </div>

                                      {isItemUndeliverable && (
                                        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                          <span className="crave-icon-rose font-medium flex items-center gap-1.5">
                                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                            <span>Does not deliver to {effectiveDeliveryArea}</span>
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => setIsLocationModalOpen(true)}
                                            className="crave-text underline text-[11px] font-medium shrink-0 cursor-pointer"
                                          >
                                            Change area
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}

                                <button
                                  type="button"
                                  onClick={() => setActiveTab('store')}
                                  className="crave-btn-ghost w-full h-12 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                                >
                                  <Plus className="w-4 h-4 !text-amber-500" />
                                  <span>Add more snacks</span>
                                </button>
                              </div>

                              {/* Right: Summary */}
                              <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-0">
                                <div className="crave-glass rounded-3xl p-5 space-y-4">
                                  <h3 className="crave-text text-sm font-semibold">Order summary</h3>

                                  <div className="space-y-2.5 text-xs">
                                    <div className="flex justify-between items-center">
                                      <span className="crave-text-muted">Subtotal</span>
                                      <span className="crave-text font-semibold">₦{cartTotal.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                      <span className="crave-text-muted">Delivery fee</span>
                                      <span className="crave-icon-emerald font-medium">Included</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                      <span className="crave-text-muted">Estimated prep & arrival</span>
                                      <span className="crave-text font-medium">{cartDeliveryTime}</span>
                                    </div>
                                  </div>

                                  <div className="pt-3.5 border-t crave-border flex items-center justify-between">
                                    <span className="crave-text font-semibold text-sm">Total</span>
                                    <span className="crave-text font-bold text-xl">₦{cartTotal.toLocaleString()}</span>
                                  </div>

                                  {hasUndeliverableCartItems ? (
                                    <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 p-3 space-y-2">
                                      <p className="crave-icon-rose text-xs font-medium leading-relaxed">
                                        {undeliverableCartItems.length} {undeliverableCartItems.length === 1 ? 'item cannot' : 'items cannot'} be delivered to {effectiveDeliveryArea}.
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() => setIsLocationModalOpen(true)}
                                        className="crave-btn-ghost w-full h-9 rounded-xl text-xs font-medium cursor-pointer"
                                      >
                                        Change delivery area
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={handleProceedToCheckout}
                                      className="crave-btn-primary w-full h-12 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                      <span>Checkout</span>
                                      <ChevronRight className="w-4 h-4" />
                                    </button>
                                  )}

                                  <p className="crave-text-muted text-[11px] flex items-center justify-center gap-1.5">
                                    <ShieldCheck className="w-3.5 h-3.5 crave-icon-emerald" />
                                    Paid securely from your StreamAura wallet
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    )}

                    {/* TAB 3: CHECKOUT */}
                    {activeTab === 'checkout' && (
                      <motion.div
                        key="crave-checkout-form"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
                      >
                        {/* Left: Delivery Form */}
                        <form id="checkout-form" onSubmit={handleCheckout} className="lg:col-span-7 space-y-4">
                          <div className="crave-glass rounded-3xl p-5 space-y-4">
                            <h3 className="crave-text text-base font-semibold flex items-center gap-2">
                              <MapPin className="w-4 h-4 crave-icon-amber" />
                              Delivery details
                            </h3>

                            {/* Delivery Area Selector */}
                            <div className="crave-btn-ghost rounded-2xl p-3.5 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="crave-text-muted text-[11px]">Delivery zone</p>
                                <p className="crave-text text-xs font-semibold truncate mt-0.5">
                                  {effectiveDeliveryArea || (userLocation === 'All Lagos Locations' ? 'All Lagos Locations' : 'Select your Lagos area')}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setIsLocationModalOpen(true)}
                                className="crave-text text-xs font-medium text-amber-500 hover:underline shrink-0 cursor-pointer"
                              >
                                Change
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                              <div className="space-y-1.5">
                                <label className="crave-text-2 text-xs font-medium ml-0.5">Full name</label>
                                <input
                                  required
                                  type="text"
                                  className="crave-input w-full h-11 rounded-2xl px-3.5 text-xs sm:text-sm font-medium outline-none"
                                  placeholder="e.g. Bobby Adams"
                                  value={deliveryInfo.name}
                                  onChange={e => setDeliveryInfo({ ...deliveryInfo, name: e.target.value })}
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="crave-text-2 text-xs font-medium ml-0.5">Phone number</label>
                                <div className="relative">
                                  <Phone className="w-3.5 h-3.5 crave-icon-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                  <input
                                    required
                                    type="tel"
                                    className="crave-input w-full h-11 rounded-2xl pl-9 pr-3.5 text-xs sm:text-sm font-medium outline-none"
                                    placeholder="08012345678"
                                    value={deliveryInfo.phone}
                                    onChange={e => setDeliveryInfo({ ...deliveryInfo, phone: e.target.value })}
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="crave-text-2 text-xs font-medium ml-0.5">Email address</label>
                              <div className="relative">
                                <Mail className="w-3.5 h-3.5 crave-icon-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                  required
                                  type="email"
                                  className="crave-input w-full h-11 rounded-2xl pl-9 pr-3.5 text-xs sm:text-sm font-medium outline-none"
                                  placeholder="you@example.com"
                                  value={deliveryInfo.email}
                                  onChange={e => setDeliveryInfo({ ...deliveryInfo, email: e.target.value })}
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="crave-text-2 text-xs font-medium ml-0.5">Room, hostel or street address</label>
                              <textarea
                                required
                                className="crave-input w-full rounded-2xl p-3.5 text-xs sm:text-sm font-medium h-24 resize-none outline-none"
                                placeholder="e.g. Moremi Hall Room 204, UNILAG or 12 Admiralty Way, Lekki Phase 1"
                                value={deliveryInfo.address}
                                onChange={e => setDeliveryInfo({ ...deliveryInfo, address: e.target.value })}
                              />
                            </div>
                          </div>
                        </form>

                        {/* Right: Summary & Payment */}
                        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-0">
                          <div className="crave-glass rounded-3xl p-5 space-y-4">
                            <div className="flex items-center justify-between">
                              <h3 className="crave-text text-base font-semibold">Your order</h3>
                              <button
                                type="button"
                                onClick={() => setActiveTab('cart')}
                                className="text-amber-500 text-xs font-medium hover:underline cursor-pointer"
                              >
                                Edit bag
                              </button>
                            </div>

                            <div className="space-y-3 max-h-52 overflow-y-auto custom-scrollbar pr-1">
                              {cart.map((item, idx) => (
                                <div key={item.product.id || `co-${idx}`} className="flex items-center gap-3">
                                  <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 bg-black/20">
                                    <SafeImage src={item.product.image} alt={item.product.name} className="w-full h-full object-cover" iconClassName="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="crave-text text-xs font-medium truncate">{item.product.name}</p>
                                    <p className="crave-text-muted text-[11px]">Qty {item.quantity}</p>
                                  </div>
                                  <span className="crave-text text-xs font-semibold shrink-0">
                                    ₦{(item.product.price * item.quantity).toLocaleString()}
                                  </span>
                                </div>
                              ))}
                            </div>

                            <div className="pt-3.5 border-t crave-border space-y-2 text-xs">
                              <div className="flex justify-between">
                                <span className="crave-text-muted">Subtotal</span>
                                <span className="crave-text font-semibold">₦{cartTotal.toLocaleString()}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="crave-text-muted">Estimated arrival</span>
                                <span className="crave-text font-medium">{cartDeliveryTime}</span>
                              </div>
                              <div className="flex justify-between items-center pt-2.5 border-t crave-border">
                                <span className="crave-text font-semibold text-sm">Total to pay</span>
                                <span className="crave-text font-bold text-xl">₦{cartTotal.toLocaleString()}</span>
                              </div>
                            </div>

                            {/* Wallet Payment Method Card */}
                            <div className={`rounded-2xl p-3.5 space-y-2.5 border ${walletBalance !== null && walletBalance < cartTotal ? 'bg-rose-500/[0.06] border-rose-500/30' : 'bg-amber-500/[0.07] border-amber-500/25'}`}>
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
                                    <Wallet className="w-4 h-4 crave-icon-amber" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="crave-text text-xs font-semibold">StreamAura Wallet</p>
                                    <p className="crave-text-muted text-[10px]">Instant funded balance deduction</p>
                                  </div>
                                </div>
                                {walletBalance !== null && (
                                  <span className={`text-xs font-bold shrink-0 ${walletBalance < cartTotal ? 'crave-icon-rose' : 'crave-icon-emerald'}`}>
                                    ₦{walletBalance.toLocaleString()}
                                  </span>
                                )}
                              </div>

                              {walletBalance !== null && walletBalance < cartTotal && (
                                <div className="flex items-center justify-between gap-2 pt-2 border-t crave-border">
                                  <span className="crave-text-2 text-[11px]">
                                    Short by ₦{(cartTotal - walletBalance).toLocaleString()}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={handleTopUpWallet}
                                    className="crave-btn-primary h-8 px-3 rounded-xl text-[11px] font-semibold cursor-pointer shrink-0"
                                  >
                                    Top up wallet
                                  </button>
                                </div>
                              )}

                              {!user && (
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={() => openAuthModal('login')}
                                    className="crave-text text-xs font-medium text-amber-500 hover:underline cursor-pointer"
                                  >
                                    Sign in to pay with your wallet
                                  </button>
                                </div>
                              )}
                            </div>

                            {hasUndeliverableCartItems && (
                              <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 p-3 space-y-2">
                                <p className="crave-icon-rose text-xs font-medium">
                                  Some items cannot be delivered to {effectiveDeliveryArea}.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setIsLocationModalOpen(true)}
                                  className="crave-btn-ghost w-full h-8 rounded-xl text-xs font-medium cursor-pointer"
                                >
                                  Change delivery area
                                </button>
                              </div>
                            )}

                            <button
                              type="submit"
                              form="checkout-form"
                              disabled={isSubmitting || hasUndeliverableCartItems || cart.length === 0}
                              className="crave-btn-primary w-full h-12 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                            >
                              {isSubmitting ? (
                                <>
                                  <div className="w-4 h-4 border-2 border-[#1c1305] border-t-transparent rounded-full animate-spin" />
                                  <span>Placing your order...</span>
                                </>
                              ) : !user ? (
                                <span>Sign in to place order</span>
                              ) : (
                                <span>Pay ₦{cartTotal.toLocaleString()}</span>
                              )}
                            </button>

                            <p className="crave-text-muted text-[11px] flex items-center justify-center gap-1.5 text-center">
                              <ShieldCheck className="w-3.5 h-3.5 crave-icon-emerald shrink-0" />
                              Freshly prepared after confirmation
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Floating View Bag Bar */}
              {activeTab === 'store' && cart.length > 0 && (
                <div className="pointer-events-none absolute bottom-4 left-0 right-0 z-30 flex justify-center px-4">
                  <motion.button
                    type="button"
                    initial={{ y: 30, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ type: 'spring', damping: 24, stiffness: 320 }}
                    onClick={() => {
                      setSelectedProduct(null);
                      setActiveTab('cart');
                      scrollStoreToTop();
                    }}
                    className="pointer-events-auto crave-btn-primary h-12 pl-4 pr-5 rounded-full flex items-center justify-between gap-6 text-sm font-semibold shadow-2xl w-full max-w-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-black/15 flex items-center justify-center text-xs font-bold">
                        {totalCartItems}
                      </span>
                      <span>View bag</span>
                    </span>
                    <span>₦{cartTotal.toLocaleString()}</span>
                  </motion.button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Location Picker Modal */}
      <AnimatePresence>
        {isLocationModalOpen && (
          <div
            key="lagos-location-modal-container"
            onClick={() => setIsLocationModalOpen(false)}
            className="fixed inset-0 z-[3600] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md touch-none overscroll-none"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 14 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="crave-shell w-full max-w-lg h-[84vh] max-h-[700px] flex flex-col rounded-[28px] border shadow-2xl overflow-hidden overscroll-contain"
            >
              {/* Header */}
              <div className="px-5 pt-5 pb-4 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/20 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5 crave-icon-amber" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="crave-text text-base sm:text-lg font-bold tracking-tight leading-tight">
                      Delivery location
                    </h3>
                    <p className="crave-text-muted text-xs mt-0.5">
                      Choose where you want your order delivered
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLocationModalOpen(false)}
                  aria-label="Close location picker"
                  className="crave-btn-ghost w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search & Category Chips */}
              <div className="px-5 pb-3 space-y-3 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 crave-icon-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={locationSearchTerm}
                    onChange={(e) => setLocationSearchTerm(e.target.value)}
                    placeholder="Search area, campus, estate or hostel..."
                    className="crave-input w-full h-12 rounded-2xl pl-11 pr-10 text-[13px] font-medium outline-none"
                  />
                  {locationSearchTerm && (
                    <button
                      type="button"
                      onClick={() => setLocationSearchTerm('')}
                      aria-label="Clear location search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center crave-hover-soft cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5 crave-icon-muted" />
                    </button>
                  )}
                </div>

                <div className="crave-scroll-x flex items-center gap-2">
                  {[{ id: 'all' }, ...LAGOS_LOCATION_CATEGORIES].map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setLocationCategoryFilter(cat.id)}
                      className={`crave-chip ${locationCategoryFilter === cat.id ? 'crave-chip-active' : ''} h-9 px-3.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer`}
                    >
                      {LOCATION_CHIP_LABELS[cat.id] || cat.id}
                    </button>
                  ))}
                </div>
              </div>

              {/* Current Area Bar */}
              {userLocation && (
                <div className="px-5 pb-3 shrink-0">
                  <div className="crave-glass rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <CheckCircle2 className="w-4 h-4 crave-icon-emerald shrink-0" />
                      <span className="crave-text-muted text-xs shrink-0">Delivering to</span>
                      <span className="crave-text text-xs font-semibold truncate">
                        {effectiveDeliveryArea || 'All Lagos areas'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearUserLocation}
                      className="crave-btn-ghost h-7 px-2.5 rounded-full text-[11px] font-medium shrink-0 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {/* Locations List */}
              <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-5 custom-scrollbar overscroll-contain">
                <div className="flex items-center justify-between mb-2 px-0.5">
                  <p className="crave-text-muted text-[11px] font-medium truncate pr-2">
                    {locationSearchTerm.trim()
                      ? `Matches for "${locationSearchTerm.trim()}"`
                      : locationCategoryFilter === 'all'
                      ? 'Browse by area or campus'
                      : LAGOS_LOCATION_CATEGORIES.find(c => c.id === locationCategoryFilter)?.name || 'Locations'}
                  </p>
                  {(filteredModalLocations.length > 0 || locationCategoryFilter === 'all' || locationCategoryFilter === 'special') && (
                    <span className="crave-text-muted text-[11px] shrink-0">
                      {filteredModalLocations.length + (locationCategoryFilter === 'all' || locationCategoryFilter === 'special' ? 1 : 0)} places
                    </span>
                  )}
                </div>

                {(filteredModalLocations.length > 0 || locationCategoryFilter === 'all' || locationCategoryFilter === 'special') && (
                  <div className="crave-glass rounded-3xl overflow-hidden crave-loc-divide">
                    {(locationCategoryFilter === 'all' || locationCategoryFilter === 'special') && (
                      <button
                        type="button"
                        onClick={() => handleSelectLocation('All Lagos Locations')}
                        className={`crave-loc-row ${!effectiveDeliveryArea && userLocation ? 'crave-loc-row-active' : ''} w-full px-3.5 py-3 flex items-center gap-3 text-left cursor-pointer`}
                      >
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                          <Globe className="w-4 h-4 crave-icon-emerald" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="crave-text text-[13px] font-medium leading-snug truncate">All Lagos areas</p>
                          <p className="crave-text-muted text-[11px] truncate mt-0.5">Browse kitchens across Lagos with no area filter</p>
                        </div>
                        {(!effectiveDeliveryArea && userLocation) ? (
                          <span className="w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3" style={{ color: '#1c1305' }} />
                          </span>
                        ) : (
                          <ChevronRight className="w-4 h-4 crave-text-muted opacity-35 shrink-0" />
                        )}
                      </button>
                    )}

                    {filteredModalLocations.map((loc, locIdx) => {
                      const isSelected = userLocation.trim().toLowerCase() === loc.name.toLowerCase();
                      return (
                        <button
                          key={loc.id || `lagos-loc-${locIdx}`}
                          type="button"
                          onClick={() => handleSelectLocation(loc.name)}
                          className={`crave-loc-row ${isSelected ? 'crave-loc-row-active' : ''} w-full px-3.5 py-3 flex items-center gap-3 text-left cursor-pointer`}
                        >
                          <div className="crave-loc-icon w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
                            {loc.isSchool ? (
                              <GraduationCap className="w-4 h-4 crave-icon-amber" />
                            ) : (
                              <MapPin className="w-4 h-4 crave-text-muted" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="crave-text text-[13px] font-medium leading-snug truncate">{loc.name}</p>
                            {loc.subArea && (
                              <p className="crave-text-muted text-[11px] truncate mt-0.5">{loc.subArea}</p>
                            )}
                          </div>
                          {isSelected ? (
                            <span className="w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" style={{ color: '#1c1305' }} />
                            </span>
                          ) : (
                            <ChevronRight className="w-4 h-4 crave-text-muted opacity-35 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {filteredModalLocations.length === 0 && (
                  <div className="crave-glass rounded-3xl py-10 px-5 text-center space-y-3">
                    <div className="w-11 h-11 rounded-2xl bg-amber-500/10 flex items-center justify-center mx-auto">
                      <Search className="w-5 h-5 crave-icon-amber" />
                    </div>
                    <div className="space-y-1">
                      <p className="crave-text text-sm font-semibold">No matching area found</p>
                      <p className="crave-text-muted text-xs max-w-[270px] mx-auto leading-relaxed">
                        {locationSearchTerm.trim()
                          ? `We couldn't find "${locationSearchTerm.trim()}" in our directory. You can still use it as your delivery area.`
                          : 'Try a different category or browse all areas.'}
                      </p>
                    </div>
                    {locationSearchTerm.trim() ? (
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleSelectLocation(locationSearchTerm.trim())}
                          className="crave-btn-primary h-10 px-4 rounded-full text-xs font-semibold cursor-pointer"
                        >
                          Use "{locationSearchTerm.trim()}"
                        </button>
                        <button
                          type="button"
                          onClick={() => { setLocationSearchTerm(''); setLocationCategoryFilter('all'); }}
                          className="crave-btn-ghost h-10 px-4 rounded-full text-xs font-medium cursor-pointer"
                        >
                          Show all
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setLocationSearchTerm(''); setLocationCategoryFilter('all'); }}
                        className="crave-btn-primary h-10 px-5 rounded-full text-xs font-semibold cursor-pointer"
                      >
                        Show all areas
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Manual Entry Footer */}
              <div className="px-5 py-3.5 border-t crave-border shrink-0">
                <button
                  type="button"
                  onClick={() => setIsManualLocationOpen(v => !v)}
                  className="w-full flex items-center justify-between gap-2 py-0.5 cursor-pointer"
                >
                  <span className="crave-text-2 text-xs font-medium flex items-center gap-2">
                    <Plus className="w-3.5 h-3.5 crave-icon-amber" />
                    Enter a custom location manually
                  </span>
                  <ChevronDown className={`w-4 h-4 crave-text-muted transition-transform duration-200 ${isManualLocationOpen ? 'rotate-180' : ''}`} />
                </button>

                {isManualLocationOpen && (
                  <div className="pt-3 flex gap-2">
                    <input
                      type="text"
                      value={customLocationInput}
                      onChange={(e) => setCustomLocationInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomLocation();
                        }
                      }}
                      placeholder="e.g. Moremi Hall Block C or 14B Admiralty Way"
                      className="crave-input flex-1 min-w-0 h-11 rounded-2xl px-3.5 text-xs sm:text-[13px] font-medium outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomLocation}
                      disabled={!customLocationInput.trim()}
                      className="crave-btn-primary px-4 h-11 rounded-2xl text-xs font-semibold shrink-0"
                    >
                      Use area
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AnimatePresence>,
    document.body
  );
};
