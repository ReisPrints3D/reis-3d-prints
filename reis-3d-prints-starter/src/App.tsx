import React, { useState } from 'react'
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom'
import {
  CheckCircle2,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { PublicLayout } from './components/PublicLayout'
import { HomePage } from './pages/HomePage'
import { ProductsPage } from './pages/ProductsPage'
import { CustomOrderPage } from './pages/CustomOrderPage'
import { ContactsPage } from './pages/ContactsPage'
import { ManagementPage } from './pages/ManagementPage'
import { CartProvider, SubmittedCartResult, useCart } from './lib/cart'

const CartDrawer: React.FC = () => {
  const {
    items,
    totalCount,
    isOpen,
    setIsOpen,
    updateQuantity,
    removeItem,
    clearCart,
    submitOrder,
  } = useCart()

  const [customerName, setCustomerName] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [instagram, setInstagram] = useState('')
  const [email, setEmail] = useState('')
  const [generalNotes, setGeneralNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [submittedResult, setSubmittedResult] = useState<SubmittedCartResult | null>(null)

  if (!isOpen) return null

  const handleClose = () => {
    setIsOpen(false)
    setErrorMsg(null)
    if (submittedResult) {
      setSubmittedResult(null)
      setGeneralNotes('')
    }
  }

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (items.length === 0) {
      setErrorMsg('O carrinho está vazio. Adiciona pelo menos uma peça antes de enviar.')
      return
    }

    const wa = whatsapp.trim()
    const ig = instagram.trim()
    const em = email.trim()

    if (!customerName.trim() || (!wa && !ig && !em)) {
      setErrorMsg(
        'Preenche o teu nome e pelo menos um contacto (WhatsApp, Instagram ou Email).'
      )
      return
    }

    setSubmitting(true)
    try {
      const result = await submitOrder({
        customerName,
        whatsapp: wa,
        instagram: ig,
        email: em,
        generalNotes,
      })
      setSubmittedResult(result)
      clearCart()
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'Não foi possível registar o pedido agora. Tenta novamente ou fala connosco.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-2xs flex justify-end"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col justify-between"
      >
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Carrinho de Orçamento
              </h2>
              <p className="text-xs text-slate-500">
                {totalCount === 0
                  ? 'Sem itens selecionados'
                  : `${totalCount} ${totalCount === 1 ? 'peça' : 'peças'} no pedido`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar carrinho"
            className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {submittedResult ? (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Pedido enviado para gestão
                </span>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Referência {submittedResult.orderCode}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  O teu pedido único ficou registado para análise e cálculo de preços.
                  Envia também o aviso direto por WhatsApp ou Email para sermos
                  notificados de imediato:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <a
                  href={submittedResult.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Avisar no WhatsApp</span>
                </a>

                <a
                  href={submittedResult.mailtoUrl}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition"
                >
                  <Mail className="w-4 h-4" />
                  <span>Avisar por Email</span>
                </a>
              </div>

              <pre className="text-left text-[11px] bg-white border border-slate-200 rounded-xl p-3.5 text-slate-700 whitespace-pre-wrap font-sans max-h-48 overflow-y-auto">
                {submittedResult.summaryText}
              </pre>

              <button
                type="button"
                onClick={handleClose}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline"
              >
                Continuar a navegar no site
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-3 border border-dashed border-slate-200 rounded-2xl bg-[#f8f9fb]">
              <ShoppingBag className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">
                Ainda não adicionaste peças ao carrinho.
              </p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                Junta produtos do catálogo ou peças personalizadas e envia apenas um pedido
                de orçamento no final.
              </p>
            </div>
          ) : (
            <>
              {/* Lista de itens */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Itens no pedido
                </h3>

                {items.map((item) => (
                  <div
                    key={item.id}
                    className="border border-slate-200 rounded-2xl p-3.5 bg-white space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        {item.kind === 'product' ? (
                          <>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
                              Catálogo · {item.product.category}
                            </span>
                            <p className="text-sm font-bold text-slate-900 truncate">
                              {item.product.name}
                            </p>
                            {item.product.materials_colors && (
                              <p className="text-[11px] text-slate-500">
                                {item.product.materials_colors}
                              </p>
                            )}
                            {item.notes && (
                              <p className="text-[11px] text-slate-600 italic">
                                Nota: {item.notes}
                              </p>
                            )}
                          </>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                              <Sparkles className="w-3 h-3" />
                              Peça Personalizada · {item.categoryHint}
                            </span>
                            <p className="text-sm font-bold text-slate-900">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-slate-600 line-clamp-2">
                              {item.description}
                            </p>
                            {(item.sizeText || item.colorsText || item.materialText) && (
                              <p className="text-[11px] text-slate-500">
                                {[
                                  item.sizeText ? `Tam: ${item.sizeText}` : '',
                                  item.colorsText ? `Cores: ${item.colorsText}` : '',
                                  item.materialText ? `Mat: ${item.materialText}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label="Remover item"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-[11px] font-medium text-slate-500">
                        Quantidade
                      </span>
                      <div className="inline-flex items-center gap-1.5 border border-slate-200 rounded-xl p-1">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          aria-label="Diminuir quantidade"
                          className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          aria-label="Aumentar quantidade"
                          className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Formulário de pedido único */}
              <form
                id="cart-checkout-form"
                onSubmit={handleCheckoutSubmit}
                className="space-y-4 border-t border-slate-200 pt-5"
              >
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Dados para o pedido de orçamento
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enviamos tudo num único pedido para a gestão e preparamos o aviso por
                    WhatsApp e Email.
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                    {errorMsg}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Nome *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex: Maria Santos"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      WhatsApp
                    </label>
                    <input
                      type="text"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="912 345 678"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Instagram
                    </label>
                    <input
                      type="text"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="@utilizador"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nome@exemplo.pt"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Observações adicionais (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={generalNotes}
                    onChange={(e) => setGeneralNotes(e.target.value)}
                    placeholder="Ex: entrega em mãos, cores preferidas, urgência..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>
              </form>
            </>
          )}
        </div>

        {/* Rodapé de ação */}
        {!submittedResult && items.length > 0 && (
          <div className="p-4 border-t border-slate-200 bg-[#f8f9fb] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={clearCart}
              className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition"
            >
              Limpar
            </button>

            <button
              type="submit"
              form="cart-checkout-form"
              disabled={submitting}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition"
            >
              <ShoppingBag className="w-4 h-4 text-amber-400" />
              <span>
                {submitting ? 'A enviar pedido...' : 'Pedir Orçamento do Carrinho'}
              </span>
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}

export function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/produtos" element={<ProductsPage />} />
            <Route path="/personalizados" element={<CustomOrderPage />} />
            <Route path="/contactos" element={<ContactsPage />} />
          </Route>
          <Route path="/gestao" element={<ManagementPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <CartDrawer />
      </BrowserRouter>
    </CartProvider>
  )
}

export default App
