import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowUpDown,
  Camera,
  Instagram,
  Mail,
  MessageCircle,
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

type SortOption = 'custom' | 'name_asc' | 'name_desc' | 'category'

interface CatalogProductItem extends Product {
  subcategory?: string | null
  sub_category?: string | null
  active?: boolean
  sort_order?: number | null
}

const LS_PRODUCT_ORDER_KEY = 'r3dp_product_sort_order_v1'

const getSubcategory = (p: CatalogProductItem): string =>
  (p.subcategory || p.sub_category || '').trim()

const loadLocalOrderMap = (): Record<string, number> => {
  try {
    const raw = localStorage.getItem(LS_PRODUCT_ORDER_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const sortByDefinedOrder = (
  list: CatalogProductItem[],
  localOrderMap: Record<string, number>
): CatalogProductItem[] => {
  return [...list]
    .map((item, idx) => {
      const dbOrder =
        typeof item.sort_order === 'number' && Number.isFinite(item.sort_order)
          ? item.sort_order
          : undefined
      const lsOrder =
        typeof localOrderMap[item.id] === 'number' &&
        Number.isFinite(localOrderMap[item.id])
          ? localOrderMap[item.id]
          : undefined

      const rank = dbOrder ?? lsOrder ?? idx
      return { item, idx, rank }
    })
    .sort((a, b) => a.rank - b.rank || a.idx - b.idx)
    .map((entry) => entry.item)
}

export const ProductsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialCat = searchParams.get('categoria') || 'Todos'

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCat)
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('Todas')
  const [sortBy, setSortBy] = useState<SortOption>('custom')
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState<CatalogProductItem[]>(() =>
    sortByDefinedOrder(DEMO_PRODUCTS as CatalogProductItem[], loadLocalOrderMap())
  )
  const [selectedProduct, setSelectedProduct] =
    useState<CatalogProductItem | null>(null)
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({})

  useEffect(() => {
    const paramCat = searchParams.get('categoria')
    if (paramCat) {
      setSelectedCategory(paramCat)
      setSelectedSubcategory('Todas')
    }
  }, [searchParams])

  useEffect(() => {
    let active = true

    async function fetchCatalog() {
      const localMap = loadLocalOrderMap()

      if (!isSupabaseConfigured || !supabase) {
        if (active) {
          setProducts(
            sortByDefinedOrder(DEMO_PRODUCTS as CatalogProductItem[], localMap)
          )
        }
        return
      }

      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('active', true)

      if (!error && data && data.length > 0 && active) {
        const visible = (data as CatalogProductItem[]).filter(
          (p) => p.active !== false
        )
        setProducts(sortByDefinedOrder(visible, localMap))
      }
    }

    fetchCatalog()
    return () => {
      active = false
    }
  }, [])

  const orderedBaseProducts = useMemo(() => {
    const localMap = loadLocalOrderMap()
    return sortByDefinedOrder(products, localMap)
  }, [products])

  const categories = useMemo(() => {
    const set = new Set<string>()
    orderedBaseProducts.forEach((p) => {
      const cat = (p.category || '').trim()
      if (cat && cat !== 'Personalizados') set.add(cat)
    })
    return ['Todos', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'))]
  }, [orderedBaseProducts])

  const subcategories = useMemo(() => {
    const pool =
      selectedCategory === 'Todos'
        ? orderedBaseProducts
        : orderedBaseProducts.filter((p) => p.category === selectedCategory)
    const set = new Set<string>()
    pool.forEach((p) => {
      const sub = getSubcategory(p)
      if (sub) set.add(sub)
    })
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'))]
  }, [orderedBaseProducts, selectedCategory])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()

    const matching = orderedBaseProducts.filter((p) => {
      const matchesCat =
        selectedCategory === 'Todos' || p.category === selectedCategory
      const sub = getSubcategory(p)
      const matchesSub =
        selectedSubcategory === 'Todas' || sub === selectedSubcategory
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.materials_colors || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        sub.toLowerCase().includes(q)

      return matchesCat && matchesSub && matchesQuery
    })

    if (sortBy === 'custom') {
      return matching
    }

    const withIndex = matching.map((item, idx) => ({ item, idx }))

    if (sortBy === 'name_asc') {
      return withIndex
        .sort(
          (a, b) =>
            a.item.name.localeCompare(b.item.name, 'pt') || a.idx - b.idx
        )
        .map((x) => x.item)
    }

    if (sortBy === 'name_desc') {
      return withIndex
        .sort(
          (a, b) =>
            b.item.name.localeCompare(a.item.name, 'pt') || a.idx - b.idx
        )
        .map((x) => x.item)
    }

    return withIndex
      .sort((a, b) => {
        const catCmp = (a.item.category || '').localeCompare(
          b.item.category || '',
          'pt'
        )
        if (catCmp !== 0) return catCmp
        return a.idx - b.idx
      })
      .map((x) => x.item)
  }, [
    orderedBaseProducts,
    selectedCategory,
    selectedSubcategory,
    query,
    sortBy,
  ])

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat)
    setSelectedSubcategory('Todas')
    if (cat === 'Todos') {
      searchParams.delete('categoria')
      setSearchParams(searchParams)
    } else {
      setSearchParams({ categoria: cat })
    }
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
            Os preços variam conforme o tamanho, cor e nível de detalhe — clica numa peça para pedir orçamento direto por WhatsApp, Instagram ou Email.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar peça, cor, material..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>

          <div className="relative inline-flex items-center">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              aria-label="Ordenar catálogo"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            >
              <option value="custom">Ordem definida / Destaques</option>
              <option value="name_asc">Nome (A–Z)</option>
              <option value="name_desc">Nome (Z–A)</option>
              <option value="category">Categoria</option>
            </select>
          </div>
        </div>
      </div>

      {/* Filtro inteligente de categorias */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => {
          const active = selectedCategory === cat
          return (
            <button
              key={cat}
              type="button"
              onClick={() => handleSelectCategory(cat)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          )
        })}
      </div>

      {/* Filtro inteligente de subcategorias */}
      {subcategories.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Subcategoria:
          </span>
          {subcategories.map((sub) => {
            const active = selectedSubcategory === sub
            return (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSubcategory(sub)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {sub}
              </button>
            )
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <p className="font-display font-bold text-slate-900">
            Nenhuma peça encontrada com estes filtros
          </p>
          <p className="text-xs text-slate-500">
            Tenta limpar a pesquisa ou selecionar outra categoria/subcategoria.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((prod) => {
            const sub = getSubcategory(prod)
            const hasBrokenImg = Boolean(
              prod.image_url && brokenImages[prod.image_url]
            )

            return (
              <article
                key={prod.id}
                onClick={() => setSelectedProduct(prod)}
                className="group cursor-pointer bg-white border border-slate-200/90 rounded-2xl overflow-hidden hover:border-amber-400/70 hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
                    {prod.image_url && !hasBrokenImg ? (
                      <img
                        src={prod.image_url}
                        alt={prod.name}
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [prod.image_url!]: true,
                          }))
                        }
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1.5">
                        <Camera className="w-7 h-7" />
                        <span className="text-xs font-medium">
                          Foto em breve
                        </span>
                      </div>
                    )}

                    {prod.featured && (
                      <span className="inline-flex items-center gap-1 absolute top-3 left-3 px-2.5 py-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold uppercase tracking-wider">
                        <Sparkles className="w-3 h-3" />
                        <span>Destaque</span>
                      </span>
                    )}
                  </div>

                  <div className="p-4 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                      {prod.category}
                      {sub ? ` · ${sub}` : ''}
                    </div>
                    <h2 className="font-display text-lg font-bold text-slate-900 group-hover:text-amber-700 transition">
                      {prod.name}
                    </h2>
                    {prod.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {prod.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 bg-[#f8f9fb] border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600 truncate">
                    {prod.materials_colors || 'Várias cores e tamanhos'}
                  </span>
                  <span className="text-xs font-bold text-slate-900 shrink-0">
                    Pedir orçamento →
                  </span>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Modal de detalhe e pedido de orçamento */}
      {selectedProduct && (
        <div
          onClick={() => setSelectedProduct(null)}
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full overflow-hidden shadow-xl"
          >
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="bg-slate-100 min-h-[240px] flex items-center justify-center overflow-hidden">
                {selectedProduct.image_url &&
                !brokenImages[selectedProduct.image_url] ? (
                  <img
                    src={selectedProduct.image_url}
                    alt={selectedProduct.name}
                    onError={() =>
                      setBrokenImages((prev) => ({
                        ...prev,
                        [selectedProduct.image_url!]: true,
                      }))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-slate-400">
                    <Camera className="w-8 h-8" />
                    <span className="text-xs">Sem fotografia</span>
                  </div>
                )}
              </div>

              <div className="p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                      {selectedProduct.category}
                      {getSubcategory(selectedProduct)
                        ? ` · ${getSubcategory(selectedProduct)}`
                        : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <h2 className="font-display text-2xl font-bold text-slate-900">
                    {selectedProduct.name}
                  </h2>

                  {selectedProduct.description && (
                    <p className="text-sm text-slate-600">
                      {selectedProduct.description}
                    </p>
                  )}

                  {selectedProduct.materials_colors && (
                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-700">
                      <span className="font-bold text-slate-900">
                        Materiais &amp; Cores:{' '}
                      </span>
                      {selectedProduct.materials_colors}
                    </div>
                  )}
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Pedir orçamento desta peça
                  </div>

                  <a
                    href={buildWhatsAppLink(
                      `Olá ${BRAND_CONFIG.name}! Gostava de pedir orçamento para: ${selectedProduct.name}.`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </a>

                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={BRAND_CONFIG.instagramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 transition"
                    >
                      <Instagram className="w-3.5 h-3.5" />
                      <span>Instagram</span>
                    </a>

                    <a
                      href={buildMailtoLink(
                        `Orçamento — ${selectedProduct.name}`,
                        `Olá ${BRAND_CONFIG.name},\n\nGostava de pedir orçamento para o produto: ${selectedProduct.name}.\nTamanho/Cor pretendidos:\n`
                      )}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 transition"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Email</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
