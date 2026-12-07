import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import {
  Camera,
  Check,
  ClipboardList,
  Copy,
  Instagram,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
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

interface CatalogProduct extends Product {
  subcategory?: string | null
  sub_category?: string | null
}

interface OrderCartItem {
  product: CatalogProduct
  quantity: number
  notes: string
}

const getProductSubcategory = (p: CatalogProduct): string => {
  const raw = p.subcategory || p.sub_category || ''
  return raw.trim()
}

const getProductCategory = (p: CatalogProduct): string => {
  return (p.category || '').trim()
}

export const ProductsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialCat = searchParams.get('categoria') || 'Todos'
  const initialSub = searchParams.get('subcategoria') || 'Todas'

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCat)
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(initialSub)
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState<CatalogProduct[]>(DEMO_PRODUCTS)
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null)

  const [orderItems, setOrderItems] = useState<OrderCartItem[]>([])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null)
  const [copiedSummary, setCopiedSummary] = useState(false)

  useEffect(() => {
    const paramCat = searchParams.get('categoria')
    const paramSub = searchParams.get('subcategoria')
    setSelectedCategory(paramCat || 'Todos')
    setSelectedSubcategory(paramSub || 'Todas')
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
        setProducts(data as CatalogProduct[])
      }
    }
    fetchCatalog()
    return () => {
      active = false
    }
  }, [])

  // Categorias dinâmicas: apenas as que existem nos produtos atuais
  const categories = useMemo(() => {
    const set = new Set<string>()
    products.forEach((p) => {
      const cat = getProductCategory(p)
      if (cat) set.add(cat)
    })
    return ['Todos', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'))]
  }, [products])

  // Se uma categoria do URL já não existir nos produtos, volta para "Todos"
  useEffect(() => {
    if (selectedCategory !== 'Todos' && !categories.includes(selectedCategory)) {
      setSelectedCategory('Todos')
    }
  }, [categories, selectedCategory])

  const availableSubcategories = useMemo(() => {
    const pool =
      selectedCategory === 'Todos'
        ? products
        : products.filter((p) => getProductCategory(p) === selectedCategory)

    const set = new Set<string>()
    pool.forEach((p) => {
      const sub = getProductSubcategory(p)
      if (sub) set.add(sub)
    })

    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'))]
  }, [products, selectedCategory])

  useEffect(() => {
    if (
      selectedSubcategory !== 'Todas' &&
      !availableSubcategories.includes(selectedSubcategory)
    ) {
      setSelectedSubcategory('Todas')
    }
  }, [availableSubcategories, selectedSubcategory])

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const cat = getProductCategory(p)
      const matchesCat = selectedCategory === 'Todos' || cat === selectedCategory
      const sub = getProductSubcategory(p)
      const matchesSub =
        selectedSubcategory === 'Todas' || sub === selectedSubcategory
      const q = query.trim().toLowerCase()
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.materials_colors || '').toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        sub.toLowerCase().includes(q)
      return matchesCat && matchesSub && matchesQuery
    })
  }, [products, selectedCategory, selectedSubcategory, query])

  const syncUrlParams = (cat: string, sub: string) => {
    const next = new URLSearchParams(searchParams)
    if (cat === 'Todos') {
      next.delete('categoria')
    } else {
      next.set('categoria', cat)
    }

    if (!sub || sub === 'Todas') {
      next.delete('subcategoria')
    } else {
      next.set('subcategoria', sub)
    }

    setSearchParams(next)
  }

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat)
    setSelectedSubcategory('Todas')
    syncUrlParams(cat, 'Todas')
  }

  const handleSelectSubcategory = (sub: string) => {
    setSelectedSubcategory(sub)
    syncUrlParams(selectedCategory, sub)
  }

  const handleAddToOrder = (product: CatalogProduct) => {
    setOrderItems((prev) => {
      const idx = prev.findIndex((item) => item.product.id === product.id)
      if (idx >= 0) {
        const copy = [...prev]
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 }
        return copy
      }
      return [...prev, { product, quantity: 1, notes: '' }]
    })
    setAddedFeedbackId(product.id)
    setTimeout(() => {
      setAddedFeedbackId((curr) => (curr === product.id ? null : curr))
    }, 1500)
  }

  const updateItemQuantity = (productId: string, delta: number) => {
    setOrderItems((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    )
  }

  const updateItemNotes = (productId: string, notes: string) => {
    setOrderItems((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, notes } : item
      )
    )
  }

  const removeOrderItem = (productId: string) => {
    setOrderItems((prev) => prev.filter((item) => item.product.id !== productId))
  }

  const totalUnits = useMemo(
    () => orderItems.reduce((sum, item) => sum + item.quantity, 0),
    [orderItems]
  )

  const orderSummaryText = useMemo(() => {
    if (orderItems.length === 0) return ''
    const lines = orderItems.map((item, index) => {
      const sub = getProductSubcategory(item.product)
      const meta = [item.product.category, sub].filter(Boolean).join(' · ')
      const obs = item.notes.trim() ? ` — Obs: ${item.notes.trim()}` : ''
      return `${index + 1}. ${item.quantity}x ${item.product.name} (${meta})${obs}`
    })
    return [
      'Olá Reis 3D Prints! Gostava de pedir orçamento para a seguinte lista de peças:',
      '',
      ...lines,
      '',
      '(Sem pagamento no site — aguardo detalhes de tamanho, cor e orçamento.)',
    ].join('\n')
  }, [orderItems])

  const handleCopySummary = async () => {
    if (!orderSummaryText) return
    try {
      await navigator.clipboard.writeText(orderSummaryText)
      setCopiedSummary(true)
      setTimeout(() => setCopiedSummary(false), 2000)
    } catch {
      // ignora se o navegador bloquear clipboard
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
            Os preços variam conforme o tamanho, cor e nível de detalhe — adiciona peças
            ao teu pedido e envia a lista por WhatsApp, Email ou Instagram.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            <span>
              Lista de pedido ({totalUnits})
            </span>
          </button>

          <Link
            to="/personalizados"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-sm transition"
          >
            <Sparkles className="w-4 h-4" />
            <span>Quero algo diferente / personalizado</span>
          </Link>
        </div>
      </div>

      {/* Filters + Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => {
              const active = selectedCategory === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              )
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar peça..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>
        </div>

        {/* Subcategorias (quando existirem na BD para a seleção atual) */}
        {availableSubcategories.length > 1 && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">
              Subcategoria:
            </span>
            {availableSubcategories.map((sub) => {
              const active = selectedSubcategory === sub
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => handleSelectSubcategory(sub)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-amber-50/70 text-amber-900 hover:bg-amber-100 border border-amber-200/70'
                  }`}
                >
                  {sub}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <p className="text-slate-700 font-semibold">
            Nenhuma peça encontrada com este filtro.
          </p>
          <p className="text-sm text-slate-500">
            Podes limpar os filtros ou enviar um pedido personalizado com a tua ideia.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                handleSelectCategory('Todos')
                handleSelectSubcategory('Todas')
                setQuery('')
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Limpar filtros
            </button>
            <Link
              to="/personalizados"
              className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-sm font-semibold"
            >
              Peça Personalizada
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((product) => {
            const sub = getProductSubcategory(product)
            const isAdded = addedFeedbackId === product.id
            return (
              <article
                key={product.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between group hover:border-slate-300 transition"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(product)}
                    className="block w-full aspect-[4/3] bg-slate-100 overflow-hidden text-left"
                  >
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Camera className="w-8 h-8" />
                      </div>
                    )}
                  </button>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full">
                          {product.category}
                        </span>
                        {sub && (
                          <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                            {sub}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-slate-400">
                        Sob consulta
                      </span>
                    </div>

                    <h2
                      onClick={() => setSelectedProduct(product)}
                      className="font-display text-lg font-bold text-slate-900 cursor-pointer hover:text-amber-700 transition"
                    >
                      {product.name}
                    </h2>

                    {product.description && (
                      <p className="text-sm text-slate-600 line-clamp-2">
                        {product.description}
                      </p>
                    )}

                    {product.materials_colors && (
                      <p className="text-xs text-slate-500 pt-1">
                        <strong className="font-semibold text-slate-700">
                          Acabamentos:
                        </strong>{' '}
                        {product.materials_colors}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddToOrder(product)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition ${
                      isAdded
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Adicionado</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 text-amber-400" />
                        <span>Adicionar ao pedido</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedProduct(product)}
                    className="py-2.5 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold transition"
                  >
                    Detalhes
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Barra flutuante quando existem itens no pedido */}
      {orderItems.length > 0 && !drawerOpen && (
        <div className="sticky bottom-4 z-30 bg-slate-900 text-white rounded-2xl px-5 py-3.5 shadow-lg flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center shrink-0">
              {totalUnits}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">
                {orderItems.length}{' '}
                {orderItems.length === 1 ? 'peça selecionada' : 'peças selecionadas'} no
                pedido
              </p>
              <p className="text-xs text-slate-300 truncate">
                Pronto para enviar por WhatsApp, Email ou Instagram
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-bold shrink-0 transition"
          >
            Ver lista de pedido
          </button>
        </div>
      )}

      {/* Resumo / Lista de Pedido Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="bg-white w-full max-w-lg h-full shadow-2xl flex flex-col justify-between overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ClipboardList className="w-5 h-5 text-amber-600" />
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Resumo do Pedido
                  </h2>
                  <p className="text-xs text-slate-500">
                    Sem pagamentos no site · Orçamento por mensagem
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar lista de pedido"
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {orderItems.length === 0 ? (
                <div className="text-center py-12 space-y-2">
                  <p className="text-sm font-semibold text-slate-700">
                    Ainda não adicionaste nenhuma peça.
                  </p>
                  <p className="text-xs text-slate-500">
                    Clica em <strong>Adicionar ao pedido</strong> nos cartões do catálogo
                    para montar a tua lista.
                  </p>
                </div>
              ) : (
                orderItems.map(({ product, quantity, notes }) => (
                  <div
                    key={product.id}
                    className="border border-slate-200 rounded-xl p-3.5 space-y-2.5 bg-[#f8f9fb]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-semibold text-amber-700">
                          {product.category}
                          {getProductSubcategory(product)
                            ? ` · ${getProductSubcategory(product)}`
                            : ''}
                        </span>
                        <h3 className="font-bold text-sm text-slate-900">
                          {product.name}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeOrderItem(product.id)}
                        aria-label="Remover peça"
                        className="p-1.5 text-slate-400 hover:text-rose-600 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-600">
                        Quantidade:
                      </span>
                      <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2 py-1">
                        <button
                          type="button"
                          onClick={() => updateItemQuantity(product.id, -1)}
                          aria-label="Diminuir quantidade"
                          className="p-0.5 text-slate-600 hover:text-slate-900"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-bold text-slate-900 min-w-5 text-center">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateItemQuantity(product.id, 1)}
                          aria-label="Aumentar quantidade"
                          className="p-0.5 text-slate-600 hover:text-slate-900"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => updateItemNotes(product.id, e.target.value)}
                      placeholder="Cor, tamanho ou nota (opcional)..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>
                ))
              )}
            </div>

            {orderItems.length > 0 && (
              <div className="p-5 border-t border-slate-200 bg-white space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Total de peças na lista:</span>
                  <strong className="text-slate-900">{totalUnits} un.</strong>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <a
                    href={buildWhatsAppLink(orderSummaryText)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </a>

                  <a
                    href={buildMailtoLink(
                      `Pedido de Orçamento (${totalUnits} peças) — Reis 3D Prints`,
                      orderSummaryText
                    )}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Email</span>
                  </a>

                  <a
                    href={BRAND_CONFIG.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                  >
                    <Instagram className="w-4 h-4" />
                    <span>Instagram</span>
                  </a>
                </div>

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                >
                  {copiedSummary ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Resumo copiado (ideal para colar no Instagram)</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar lista para colar no Instagram</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] bg-slate-100">
              {selectedProduct.image_url ? (
                <img
                  src={selectedProduct.image_url}
                  alt={selectedProduct.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400">
                  <Camera className="w-10 h-10" />
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label="Fechar"
                className="absolute top-3 right-3 p-2 rounded-full bg-white/90 text-slate-800 hover:bg-white shadow"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1 rounded-full">
                  {selectedProduct.category}
                </span>
                {getProductSubcategory(selectedProduct) && (
                  <span className="text-xs font-medium text-slate-700 bg-slate-100 px-3 py-1 rounded-full">
                    {getProductSubcategory(selectedProduct)}
                  </span>
                )}
                <span className="text-xs text-slate-500">
                  Orçamento conforme dimensões e cor
                </span>
              </div>

              <h3 className="font-display text-2xl font-bold text-slate-900">
                {selectedProduct.name}
              </h3>

              <p className="text-sm text-slate-600 leading-relaxed">
                {selectedProduct.description ||
                  'Peça produzida em impressão 3D. Fala connosco para definir medidas, cor e detalhes.'}
              </p>

              {selectedProduct.materials_colors && (
                <div className="text-sm bg-[#f8f9fb] border border-slate-200/80 rounded-xl p-3">
                  <span className="font-semibold text-slate-800">Materiais / Cores: </span>
                  <span className="text-slate-600">{selectedProduct.materials_colors}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    handleAddToOrder(selectedProduct)
                    setSelectedProduct(null)
                    setDrawerOpen(true)
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Adicionar ao pedido</span>
                </button>

                <a
                  href={buildWhatsAppLink(
                    `Olá Reis 3D Prints! Vi "${selectedProduct.name}" no site e gostava de pedir orçamento.`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>

                <a
                  href={buildMailtoLink(
                    `Orçamento: ${selectedProduct.name}`,
                    `Olá Reis 3D Prints,\n\nGostaria de pedir orçamento para a peça "${selectedProduct.name}".\n\nDetalhes pretendidos (tamanho, cor, prazo): `
                  )}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-semibold transition"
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
