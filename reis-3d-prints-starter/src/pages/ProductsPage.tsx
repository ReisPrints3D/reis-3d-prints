import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import {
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

export const ProductsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialCat = searchParams.get('categoria') || 'Todos'

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCat)
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)

  useEffect(() => {
    const paramCat = searchParams.get('categoria')
    if (paramCat) setSelectedCategory(paramCat)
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

  const categories = ['Todos', ...BRAND_CONFIG.categories.filter((c) => c !== 'Personalizados')]

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'Todos' || p.category === selectedCategory
      const q = query.trim().toLowerCase()
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.materials_colors || '').toLowerCase().includes(q)
      return matchesCat && matchesQuery
    })
  }, [products, selectedCategory, query])

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat)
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
            Exposição & Catálogo
          </span>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-1">
            Produtos Reis 3D Prints
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Os preços variam conforme o tamanho, cor e nível de detalhe — clica numa peça
            para pedir orçamento direto por WhatsApp, Instagram ou Email.
          </p>
        </div>

        <Link
          to="/personalizados"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-sm transition self-start md:self-auto"
        >
          <Sparkles className="w-4 h-4" />
          <span>Quero algo diferente / personalizado</span>
        </Link>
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
          {filtered.map((product) => (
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full">
                      {product.category}
                    </span>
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
                      <strong className="font-semibold text-slate-700">Acabamentos:</strong>{' '}
                      {product.materials_colors}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 pb-5 pt-2 flex items-center gap-2">
                <a
                  href={buildWhatsAppLink(
                    `Olá Reis 3D Prints! Gostava de pedir orçamento para "${product.name}" (${product.category}).`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedProduct(product)}
                  className="py-2.5 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold transition"
                >
                  Detalhes
                </button>
              </div>
            </article>
          ))}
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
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
                  href={BRAND_CONFIG.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition"
                >
                  <Instagram className="w-4 h-4" />
                  <span>Instagram</span>
                </a>

                <a
                  href={buildMailtoLink(
                    `Orçamento: ${selectedProduct.name}`,
                    `Olá Reis 3D Prints,

Gostaria de pedir orçamento para a peça "${selectedProduct.name}".

Detalhes pretendidos (tamanho, cor, prazo): `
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
