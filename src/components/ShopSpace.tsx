import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  PaymentMethodId,
  ProfessionalProfile,
  ShopOrder,
  ShopProduct,
  UserAccount,
} from '../types';
import { ABIDJAN_COMMUNES, formatFcfa, GENERATED_IMAGES } from '../data/abidjanSeed';
import {
  createNotification,
  createShopOrder,
  createShopProduct,
  deleteShopProduct,
  recordSandboxPayment,
  updateOrderStatus,
  upsertProfessionalProfile,
} from '../lib/firestoreService';

interface ShopSpaceProps {
  mode: 'client-mall' | 'shop-manager';
  user: UserAccount;
  shops: ProfessionalProfile[];
  products: ShopProduct[];
  orders: ShopOrder[];
  myShopProfile: ProfessionalProfile | null;
  onContactShop: (shop: ProfessionalProfile) => void;
  onOpenShopProfile: (shop: ProfessionalProfile) => void;
  onNotifyWs?: (targetUid: string, title: string, body: string) => void;
}

const CATEGORIES: Array<'Tous' | ShopProduct['category']> = [
  'Tous',
  'Alimentation',
  'Accessoires',
  'Jouets',
  'Hygiene',
];

export const ShopSpace: React.FC<ShopSpaceProps> = ({
  mode,
  user,
  shops,
  products,
  orders,
  myShopProfile,
  onContactShop,
  onOpenShopProfile,
  onNotifyWs,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCat, setSelectedCat] = useState<'Tous' | ShopProduct['category']>('Tous');
  const [selectedProduct, setSelectedProduct] = useState<ShopProduct | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [payMethod, setPayMethod] = useState<PaymentMethodId>('orange_money');
  const [accountHint, setAccountHint] = useState('07 89 45 20 33');
  const [buying, setBuying] = useState(false);
  const [orderReceipt, setOrderReceipt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Manager state
  const [managerTab, setManagerTab] = useState<'catalog' | 'orders'>('catalog');
  const [showAddProd, setShowAddProd] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdCat, setNewProdCat] = useState<ShopProduct['category']>('Alimentation');
  const [newProdPrice, setNewProdPrice] = useState('15000');
  const [newProdStock, setNewProdStock] = useState('20');
  const [newProdDesc, setNewProdDesc] = useState('');

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const catOk = selectedCat === 'Tous' || p.category === selectedCat;
      const q = searchTerm.trim().toLowerCase();
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.shopName || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [products, selectedCat, searchTerm]);

  const myProducts = useMemo(
    () => products.filter((p) => p.ownerId === user.uid),
    [products, user.uid]
  );

  const handleBuyProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setBuying(true);
    setFeedback(null);
    const totalFcfa = selectedProduct.priceFcfa * quantity;

    try {
      const resp = await fetch('/api/v1/payments/sandbox/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: payMethod,
          amountFcfa: totalFcfa,
          label: `Commande ${selectedProduct.name}`,
          accountHint: accountHint.slice(-4),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.verified) {
        throw new Error(data.error || 'Paiement Sandbox refusé.');
      }

      const orderId = await createShopOrder({
        clientId: user.uid,
        shopId: selectedProduct.shopId,
        shopOwnerId: selectedProduct.ownerId,
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        quantity,
        totalFcfa,
        paymentMethod: payMethod,
        paymentRef: data.reference,
      });

      await recordSandboxPayment({
        clientId: user.uid,
        proOwnerId: selectedProduct.ownerId,
        orderId,
        label: `Boutique — ${selectedProduct.name} x${quantity}`,
        amountFcfa: totalFcfa,
        method: payMethod,
        maskedAccount: data.maskedAccount,
        reference: data.reference,
      });

      await createNotification({
        userId: selectedProduct.ownerId,
        senderId: user.uid,
        type: 'payment',
        title: 'Nouvelle commande boutique',
        body: `${user.displayName} a commandé ${quantity}x ${selectedProduct.name} (${formatFcfa(totalFcfa)}).`,
      });

      onNotifyWs?.(
        selectedProduct.ownerId,
        'Nouvelle commande',
        `${quantity}x ${selectedProduct.name} (${formatFcfa(totalFcfa)})`
      );
      setOrderReceipt(data.reference);
    } catch {
      setFeedback(
        'Commande impossible pour le moment (vérifiez que le catalogue initial est publié dans Firestore).'
      );
    } finally {
      setBuying(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim()) return;
    let shopId = myShopProfile?.id;
    if (!shopId) {
      shopId = `pro_${user.uid}`;
      const comm = ABIDJAN_COMMUNES[0];
      await upsertProfessionalProfile(shopId, {
        ownerId: user.uid,
        category: 'shop',
        vetSubType: 'none',
        businessName: user.displayName || 'Ma Boutique Canine',
        tagline: 'Boutique canine partenaire',
        description: 'Accessoires, croquettes et soins pour chiens à Abidjan.',
        commune: user.commune || comm.name,
        city: 'Abidjan',
        lat: comm.lat,
        lng: comm.lng,
        basePriceFcfa: Number(newProdPrice) || 10000,
        coverImage: GENERATED_IMAGES.shopKibble,
        specialties: ['Alimentation', 'Accessoires'],
        services: [{ title: 'Livraison express Abidjan', priceFcfa: 2000, durationMin: 60 }],
      });
    }

    await createShopProduct({
      shopId,
      ownerId: user.uid,
      shopName: myShopProfile?.businessName || user.displayName || 'Ma Boutique Canine',
      category: newProdCat,
      name: newProdName.trim(),
      description: newProdDesc.trim() || 'Article de qualité sélectionné pour votre chien.',
      priceFcfa: Number(newProdPrice) || 10000,
      stock: Number(newProdStock) || 10,
      imageUrl:
        newProdCat === 'Accessoires' ? GENERATED_IMAGES.shopCollar : GENERATED_IMAGES.shopKibble,
    });
    setNewProdName('');
    setNewProdDesc('');
    setShowAddProd(false);
    setFeedback('Produit ajouté au catalogue en direct.');
  };

  if (mode === 'shop-manager') {
    return (
      <div className="space-y-6">
        <div className="rounded-3xl bg-gradient-to-br from-orange-50 via-white to-amber-50/40 dark:from-[#23100A] dark:via-[#2C140C] dark:to-[#140A06] border border-orange-200 dark:border-[#EA580C]/40 p-5 md:p-6 shadow-sm dark:shadow-none">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-orange-100 dark:bg-[#EA580C]/20 border border-orange-400 dark:border-[#EA580C] flex items-center justify-center text-orange-700 dark:text-[#FB923C]">
                <Store className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
                  {myShopProfile?.businessName || 'Espace Gérant Boutique'}
                </h2>
                <p className="text-xs text-orange-700 dark:text-[#FDBA74]">
                  Gestion du catalogue produits & commandes clients
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setManagerTab('catalog')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px] ${
                  managerTab === 'catalog'
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-white border border-orange-200 text-slate-700 dark:border-transparent dark:bg-[#33180E] dark:text-neutral-200'
                }`}
              >
                Mon catalogue ({myProducts.length})
              </button>
              <button
                onClick={() => setManagerTab('orders')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px] ${
                  managerTab === 'orders'
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-white border border-orange-200 text-slate-700 dark:border-transparent dark:bg-[#33180E] dark:text-neutral-200'
                }`}
              >
                Commandes ({orders.length})
              </button>
            </div>
          </div>
        </div>

        {feedback && (
          <div className="p-3.5 rounded-xl bg-orange-50 dark:bg-[#EA580C]/15 border border-orange-200 dark:border-[#EA580C]/35 text-xs text-orange-800 dark:text-[#FDBA74]">
            {feedback}
          </div>
        )}

        {managerTab === 'catalog' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Articles en vente</h3>
              <button
                onClick={() => setShowAddProd((v) => !v)}
                className="px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold flex items-center gap-1.5 min-h-[40px]"
              >
                <Plus className="w-4 h-4" />
                Nouveau produit
              </button>
            </div>

            {showAddProd && (
              <form
                onSubmit={handleAddProduct}
                className="p-5 rounded-2xl bg-white dark:bg-[#1D120E] border border-orange-200 dark:border-[#EA580C]/35 shadow-sm dark:shadow-none grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Nom du produit"
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#120A07] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                />
                <select
                  value={newProdCat}
                  onChange={(e) => setNewProdCat(e.target.value as ShopProduct['category'])}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#120A07] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                >
                  <option value="Alimentation">Alimentation</option>
                  <option value="Accessoires">Accessoires</option>
                  <option value="Jouets">Jouets</option>
                  <option value="Hygiene">Hygiène</option>
                </select>
                <input
                  type="number"
                  required
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(e.target.value)}
                  placeholder="Prix FCFA"
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#120A07] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white tabular-nums"
                />
                <input
                  type="number"
                  required
                  value={newProdStock}
                  onChange={(e) => setNewProdStock(e.target.value)}
                  placeholder="Stock"
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#120A07] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white tabular-nums"
                />
                <textarea
                  rows={2}
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  placeholder="Description du produit..."
                  className="sm:col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-[#120A07] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                />
                <div className="sm:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddProd(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] text-xs text-slate-700 dark:text-neutral-300"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-semibold"
                  >
                    Publier le produit
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {myProducts.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-white dark:bg-[#1D120E] border border-slate-200 dark:border-[#EA580C]/25 shadow-sm dark:shadow-none overflow-hidden flex flex-col"
                >
                  <img src={p.imageUrl} alt={p.name} className="w-full h-40 object-cover" />
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold text-orange-700 dark:text-[#FB923C]">
                        {p.category}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {p.name}
                      </h4>
                      <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
                        <span className="font-bold text-[#9A6F09] dark:text-[#D4AF37]">
                          {formatFcfa(p.priceFcfa)}
                        </span>
                        <span className="text-slate-500 dark:text-neutral-400">
                          Stock : {p.stock}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteShopProduct(p.id)}
                      className="w-full py-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-500/15 dark:hover:bg-red-500/25 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Retirer du catalogue
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-[#1D120E] border border-slate-200 dark:border-[#EA580C]/25 text-center text-xs text-slate-500 dark:text-neutral-400">
                Aucune commande reçue pour l’instant.
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#1D120E] border border-slate-200 dark:border-[#EA580C]/25 shadow-sm dark:shadow-none flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {ord.productName || 'Article'} × {ord.quantity}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-neutral-300 mt-0.5 tabular-nums">
                      Total : {formatFcfa(ord.totalFcfa)} · Réf : {ord.paymentRef || 'Sandbox'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {ord.status === 'paid' && (
                      <button
                        onClick={() => updateOrderStatus(ord.id, 'shipped')}
                        className="px-3 py-1.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <Truck className="w-3.5 h-3.5" /> Expédier
                      </button>
                    )}
                    {ord.status === 'shipped' && (
                      <button
                        onClick={() => updateOrderStatus(ord.id, 'delivered')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <Package className="w-3.5 h-3.5" /> Marquer livrée
                      </button>
                    )}
                    <span className="text-xs font-semibold text-orange-700 dark:text-[#FB923C] capitalize px-2">
                      {ord.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  // CLIENT MALL VIEW
  return (
    <div className="space-y-6">
      {/* Mall Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-orange-50 via-white to-amber-50/40 dark:from-[#23100A] dark:via-[#1B1210] dark:to-[#111111] border border-orange-200 dark:border-[#EA580C]/35 p-5 md:p-6 shadow-sm dark:shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-orange-700 dark:text-[#FB923C]">
              Centre Commercial Canin
            </span>
            <h2 className="text-xl md:text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">
              Boutiques & Produits pour votre chien
            </h2>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 dark:text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher croquettes, laisses..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#0D0D0D]/80 border border-slate-200 dark:border-white/15 focus:border-[#EA580C] outline-none text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Categories */}
        <div className="flex flex-wrap gap-2 mt-5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCat(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all min-h-[38px] ${
                selectedCat === cat
                  ? 'bg-[#EA580C] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-transparent dark:bg-[#232323] dark:text-neutral-300 dark:hover:bg-[#2F2F2F]'
              }`}
            >
              {cat === 'Hygiene' ? 'Hygiène' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Popular Shops */}
      {shops.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
            Boutiques populaires
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {shops.map((shop) => (
              <div
                key={shop.id}
                className="p-4 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 hover:border-[#EA580C]/55 shadow-sm dark:shadow-none transition-all flex items-center gap-3.5"
              >
                <img
                  src={shop.coverImage}
                  alt={shop.businessName}
                  className="w-16 h-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {shop.businessName}
                    </h4>
                    <span className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] flex items-center gap-1 tabular-nums">
                      <Star className="w-3 h-3 fill-[#D4AF37] text-[#D4AF37]" />
                      {shop.ratingAvg.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 flex items-center gap-1 mt-0.5 truncate">
                    <MapPin className="w-3 h-3 text-orange-600 dark:text-[#FB923C]" />
                    {shop.commune} · {shop.hoursText || '08:30 - 20:00'}
                  </p>
                  <div className="flex items-center gap-2 mt-2.5">
                    <button
                      onClick={() => onContactShop(shop)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2F2F2F] text-[11px] font-medium text-slate-800 dark:text-white flex items-center gap-1"
                    >
                      <MessageSquare className="w-3 h-3 text-orange-600 dark:text-[#FB923C]" /> Chat
                    </button>
                    <button
                      onClick={() => onOpenShopProfile(shop)}
                      className="px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 dark:bg-[#EA580C]/20 dark:hover:bg-[#EA580C]/35 text-[11px] font-semibold text-orange-700 dark:text-[#FDBA74]"
                    >
                      Fiche boutique
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Products Grid */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
          Produits en vedette
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredProducts.map((prod) => (
            <div
              key={prod.id}
              className="rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200 dark:border-white/10 hover:border-[#EA580C]/55 shadow-sm dark:shadow-none overflow-hidden flex flex-col transition-all"
            >
              <div className="relative h-44 bg-slate-100 dark:bg-[#121212]">
                <img
                  src={prod.imageUrl}
                  alt={prod.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-black/75 text-[10px] font-semibold text-orange-700 dark:text-[#FB923C] shadow-sm">
                  {prod.category === 'Hygiene' ? 'Hygiène' : prod.category}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                    {prod.shopName || 'Dog Paradise Shop'}
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 mt-0.5">
                    {prod.name}
                  </h4>
                </div>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums">
                      {formatFcfa(prod.priceFcfa)}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums">
                      Stock : {prod.stock}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedProduct(prod);
                      setQuantity(1);
                      setOrderReceipt(null);
                      setFeedback(null);
                    }}
                    className="w-full min-h-[42px] rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    Voir & Commander
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Product Detail & Sandbox Checkout Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#1A1A1A] border border-orange-200 dark:border-[#EA580C]/40 overflow-hidden shadow-2xl my-auto">
            <div className="relative h-52 bg-slate-100 dark:bg-[#111]">
              <img
                src={selectedProduct.imageUrl}
                alt={selectedProduct.name}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setSelectedProduct(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-black/70 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 md:p-6 space-y-4">
              {feedback && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
                  {feedback}
                </div>
              )}

              {orderReceipt ? (
                <div className="text-center space-y-4 py-4">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 dark:text-emerald-400 mx-auto" />
                  <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                    Commande confirmée (Sandbox)
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-neutral-300">
                    Référence :{' '}
                    <strong className="text-[#9A6F09] dark:text-[#D4AF37] font-mono">
                      {orderReceipt}
                    </strong>
                  </p>
                  <button
                    onClick={() => setSelectedProduct(null)}
                    className="w-full min-h-[44px] rounded-xl bg-[#EA580C] text-white text-sm font-semibold"
                  >
                    Fermer
                  </button>
                </div>
              ) : (
                <form onSubmit={handleBuyProduct} className="space-y-4">
                  <div>
                    <div className="text-xs text-orange-700 dark:text-[#FB923C] font-semibold">
                      {selectedProduct.shopName} · {selectedProduct.category}
                    </div>
                    <h3 className="text-lg font-bold font-display text-slate-900 dark:text-white mt-0.5">
                      {selectedProduct.name}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-neutral-300 mt-2 leading-relaxed">
                      {selectedProduct.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-white/10">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-neutral-400">
                        Prix unitaire
                      </div>
                      <div className="text-base font-bold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums">
                        {formatFcfa(selectedProduct.priceFcfa)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-[#232323] text-slate-900 dark:text-white font-bold"
                      >
                        -
                      </button>
                      <span className="w-8 text-center text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                        className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-[#232323] text-slate-900 dark:text-white font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'orange_money', label: 'Orange Money' },
                      { id: 'mtn_money', label: 'MTN MoMo' },
                      { id: 'moov_money', label: 'Moov Money' },
                      { id: 'card', label: 'Carte bancaire' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPayMethod(m.id as PaymentMethodId)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-semibold ${
                          payMethod === m.id
                            ? 'bg-orange-50 dark:bg-[#EA580C]/20 border-[#EA580C] text-orange-900 dark:text-white'
                            : 'bg-slate-50 dark:bg-[#141414] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    required
                    value={accountHint}
                    onChange={(e) => setAccountHint(e.target.value)}
                    placeholder="Numéro Mobile Money / 4 derniers chiffres carte"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white tabular-nums"
                  />

                  <button
                    type="submit"
                    disabled={buying}
                    className="w-full min-h-[46px] rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-sm flex items-center justify-center gap-2 tabular-nums"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {buying
                      ? 'Traitement Sandbox...'
                      : `Payer ${formatFcfa(selectedProduct.priceFcfa * quantity)} (Sandbox)`}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
