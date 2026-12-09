import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import {
  Camera,
  Check,
  Instagram,
  Mail,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { Product } from '../lib/types'
import {
  BRAND_CONFIG,
  DEMO_PRODUCTS,
  buildMailtoLink,
  buildWhatsAppLink,
} from '../lib/contacts'
import { useCart } from '../lib/cart'

type ProductWithSubcategory = Product & {
  subcategory?: string | null
}

const HIDDEN_CATEGORIES = new Set([
  'Personalizados',
  'Decoração',
  'Sazonais',
  'Organização',
  'Personagens',
  'Iluminação',
])

const getSubcategory = (product: Product): string => {
  const value = (product as ProductWithSubcategory).subcategory
  return typeof value === 'string' ? value.trim() : ''
}

export const ProductsPage: React.FC = () => {
  const { addProduct } = useCart()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialCat = searchParams.get('categoria') || 'Todos'
  const initialSubcat = searchParams.get('subcategoria') || 'Todas'

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCat)
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(
    initialCat === 'Todos' ? 'Todas' : initialSubcat
  )
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [addedId, setAddedId] = useState<string | null>(null)

  useEffect(() => {
    const paramCat = searchParams.get('categoria')
    const paramSubcat = searchParams.get('subcategoria')
    if (paramCat) {
      setSelectedCategory(paramCat)
      setSelectedSubcategory(paramCat === 'Todos' ? 'Todas' : paramSubcat || 'Todas')
    }
  }, [searchParams])

  useEffect(() => {
    let active = true
    async function fetchCatalog() {
      if (!isSupabaseConfigured || !supabase) return
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('active', true)
        .order('created_at', { ascending: false })

      if (!error && data && data.length > 0 && active) {
        setProducts(data as Product[])
      }
    }
    fetchCatalog()
    return () => {
      active = false
    }
  }, [])

  const categories = useMemo(() => {
    const set = new Set<string>(['Todos'])
    BRAND_CONFIG.categories
      .filter((c) => !HIDDEN_CATEGORIES.has(c))
      .forEach((c) => set.add(c))
    products.forEach((p) => {
      if (p.category && !HIDDEN_CATEGORIES.has(p.category)) set.add(p.category)
    })
    return Array.from(set)
  }, [products])

  const subcategories = useMemo(() => {
    if (selectedCategory === 'Todos') return []
    const set = new Set<string>()
    products.forEach((p) => {
      if (p.category === selectedCategory) {
        const sub = getSubcategory(p)
        if (sub) set.add(sub)
      }
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'))
  }, [products, selectedCategory])

  useEffect(() => {
    if (selectedCategory === 'Todos') {
      if (selectedSubcategory !== 'Todas') setSelectedSubcategory('Todas')
      return
    }
    if (
      selectedSubcategory !== 'Todas' &&
      subcategories.length > 0 &&
      !subcategories.includes(selectedSubcategory)
    ) {
      setSelectedSubcategory('Todas')
    }
  }, [selectedCategory, selectedSubcategory, subcategories])

  const syncUrlParams = (cat: string, subcat: string) => {
    const next = new URLSearchParams(searchParams)
    if (cat === 'Todos') {
      next.delete('categoria')
      next.delete('subcategoria')
    } else {
      next.set('categoria', cat)
      if (subcat && subcat !== 'Todas') {
        next.set('subcategoria', subcat)
      } else {
        next.delete('subcategoria')
      }
    }
    setSearchParams(next)
  }

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchesCat =
        selectedCategory === 'Todos' || p.category === selectedCategory
      const sub = getSubcategory(p)
      const matchesSubcat =
        selectedCategory === 'Todos' ||
        selectedSubcategory === 'Todas' ||
        sub === selectedSubcategory
      const q = query.trim().toLowerCase()
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        sub.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.materials_colors || '').toLowerCase().includes(q)
      return matchesCat && matchesSubcat && matchesQuery
    })
  }, [products, selectedCategory, selectedSubcategory, query])

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat)
    setSelectedSubcategory('Todas')
    syncUrlParams(cat, 'Todas')
  }

  const handleSelectSubcategory = (subcat: string) => {
    setSelectedSubcategory(subcat)
    syncUrlParams(selectedCategory, subcat)
  }

  const handleResetFilters = () => {
    setQuery('')
    setSelectedCategory('Todos')
    setSelectedSubcategory('Todas')
    syncUrlParams('Todos', 'Todas')
  }

  const handleAddToCart = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation()
    addProduct(product, 1)
    setAddedId(product.id)
    window.setTimeout(() => {
      setAddedId((prev) => (prev === product.id ? null : prev))
    }, 1400)
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
            Exposição &amp; Catálogo
          </span>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-1">
            Produtos Reis 3D Prints
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Os preços variam conforme o tamanho, cor e nível de detalhe — adiciona peças ao
            carrinho para pedir um orçamento conjunto ou clica numa peça para ver detalhes.
          </p>
        </div>

        <Link
          to="/personalizados"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-semibold transition self-start md:self-auto"
        >
          <Sparkles className="w-4 h-4" />
          <span>Pedido Personalizado</span>
        </Link>
      </div>

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar peça, cor..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>
        </div>

        {selectedCategory !== 'Todos' && subcategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Subcategoria:
            </span>
            <button
              type="button"
              onClick={() => handleSelectSubcategory('Todas')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                selectedSubcategory === 'Todas'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'bg-amber-50/70 border border-amber-200/80 text-amber-900 hover:bg-amber-100'
              }`}
            >
              Todas
            </button>
            {subcategories.map((subcat) => (
              <button
                key={subcat}
                type="button"
                onClick={() => handleSelectSubcategory(subcat)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                  selectedSubcategory === subcat
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-amber-50/70 border border-amber-200/80 text-amber-900 hover:bg-amber-100'
                }`}
              >
                {subcat}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800">
            Nenhuma peça encontrada com esse filtro.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((prod) => {
            const sub = getSubcategory(prod)
            const isAdded = addedId === prod.id
            return (
              <div
                key={prod.id}
                onClick={() => setSelectedProduct(prod)}
                className="group cursor-pointer bg-white border border-slate-200 hover:border-amber-400 rounded-2xl overflow-hidden transition flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    {prod.image_url ? (
                      <img
                        src={prod.image_url}
                        alt={prod.name}
                        className="w-full h-full object-cover group-hover:scale-103 transition duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1">
                        <Camera className="w-6 h-6" />
                        <span className="text-xs">Sem fotografia</span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-600">
                      <span>{prod.category}</span>
                      {sub && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="text-slate-500">{sub}</span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      {prod.name}
                    </h2>
                    {prod.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {prod.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 truncate">
                    {prod.materials_colors || 'Sob orçamento'}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => handleAddToCart(e, prod)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold shrink-0 transition ${
                      isAdded
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Adicionado</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 text-amber-400" />
                        <span>Adicionar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {selectedProduct && (
        <div
          onClick={() => setSelectedProduct(null)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-2xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-xl"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600">
                <span>{selectedProduct.category}</span>
                {getSubcategory(selectedProduct) && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-500">
                      {getSubcategory(selectedProduct)}
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedProduct.image_url && (
              <div className="aspect-[16/10] bg-slate-100">
                <img
                  src={selectedProduct.image_url}
                  alt={selectedProduct.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-5 space-y-4">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  {selectedProduct.name}
                </h3>
                {selectedProduct.materials_colors && (
                  <p className="text-xs font-medium text-slate-500 mt-1">
                    {selectedProduct.materials_colors}
                  </p>
                )}
                {selectedProduct.description && (
                  <p className="text-sm text-slate-600 mt-2">
                    {selectedProduct.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  handleAddToCart(e, selectedProduct)
                  setSelectedProduct(null)
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-semibold transition"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar ao Carrinho de Orçamento</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <a
                  href={buildWhatsAppLink(
                    `Olá Reis 3D Prints! Gostava de pedir orçamento para: ${selectedProduct.name}.`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>

                <a
                  href={BRAND_CONFIG.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                >
                  <Instagram className="w-4 h-4" />
                  <span>Instagram</span>
                </a>

                <a
                  href={buildMailtoLink(
                    `Orçamento — ${selectedProduct.name}`,
                    `Olá Reis 3D Prints,\n\nGostava de pedir orçamento para a peça: ${selectedProduct.name}.`
                  )}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition"
                >
                  <Mail className="w-4 h-4" />
                  <span>Email</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProductsPage
