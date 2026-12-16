import React, { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import {
  Instagram,
  Mail,
  Menu,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  X,
  Lock,
} from 'lucide-react'
import { Logo } from './Logo'
import { BRAND_CONFIG, buildWhatsAppLink } from '../lib/contacts'
import { useCart } from '../lib/cart'

const FOOTER_LOGO_TEXT =
  'Onde as tuas ideias ganham forma. Orçamentos à medida sem compromisso.'
const LS_QUOTE_CART_KEY = 'r3dp_quote_cart_v1'
const QUOTE_CART_EVENT = 'r3dp:quote-cart-changed'

const readStoredCartCount = (): number => {
  try {
    const raw = localStorage.getItem(LS_QUOTE_CART_KEY)
    if (!raw) return 0
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return 0
    return parsed.reduce(
      (sum: number, item: { qty?: number }) => sum + Math.max(1, Number(item?.qty) || 1),
      0
    )
  } catch {
    return 0
  }
}

export const PublicLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { totalCount, setIsOpen } = useCart()
  const [syncedCount, setSyncedCount] = useState<number>(() =>
    readStoredCartCount()
  )

  useEffect(() => {
    const updateCount = () => {
      setSyncedCount(readStoredCartCount())
    }
    updateCount()
    window.addEventListener(QUOTE_CART_EVENT, updateCount)
    window.addEventListener('storage', updateCount)
    return () => {
      window.removeEventListener(QUOTE_CART_EVENT, updateCount)
      window.removeEventListener('storage', updateCount)
    }
  }, [totalCount])

  const effectiveCount =
    typeof totalCount === 'number' && totalCount > 0 ? totalCount : syncedCount

  const handleOpenCart = () => {
    setSyncedCount(readStoredCartCount())
    setIsOpen(true)
  }

  const navLinks = [
    { to: '/', label: 'Início', end: true },
    { to: '/produtos', label: 'Produtos', end: false },
    { to: '/personalizados', label: 'Peça Personalizada', end: false },
    { to: '/contactos', label: 'Contactos', end: false },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f9fb] text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="text-slate-900 hover:opacity-90 transition">
            <Logo className="h-9 w-auto" showSubtext />
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3.5 py-2 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenCart}
              aria-label="Abrir carrinho de orçamento"
              className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 text-sm font-semibold transition"
            >
              <ShoppingBag className="w-4 h-4 text-amber-600" />
              <span>Carrinho</span>
              {effectiveCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-amber-500 text-slate-950 text-[11px] font-bold">
                  {effectiveCount}
                </span>
              )}
            </button>

            <a
              href={BRAND_CONFIG.instagramUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram Reis 3D Prints"
              className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 transition"
            >
              <Instagram className="w-4 h-4" />
            </a>

            <a
              href={buildWhatsAppLink(
                'Olá Reis 3D Prints! Vi o vosso site e gostaria de falar convosco.'
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={handleOpenCart}
              aria-label="Abrir carrinho de orçamento"
              className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold"
            >
              <ShoppingBag className="w-4 h-4 text-amber-600" />
              {effectiveCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold">
                  {effectiveCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Abrir menu"
              className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                    isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 flex items-center gap-2">
              <a
                href={buildWhatsAppLink('Olá Reis 3D Prints! Gostaria de pedir informações.')}
                target="_blank"
                rel="noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </a>
              <a
                href={BRAND_CONFIG.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-sm font-semibold"
              >
                <Instagram className="w-4 h-4" />
                Instagram
              </a>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Floating WhatsApp Button */}
      <a
        href={buildWhatsAppLink(
          'Olá Reis 3D Prints! Tenho uma questão sobre impressão 3D.'
        )}
        target="_blank"
        rel="noreferrer"
        aria-label="Falar no WhatsApp"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5"
      >
        <MessageCircle className="w-5 h-5" />
        <span className="hidden sm:inline">Falar no WhatsApp</span>
      </a>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <Logo className="h-9 w-auto text-slate-900" showSubtext />
            <p className="text-sm text-slate-600 leading-relaxed">
              {FOOTER_LOGO_TEXT}
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Navegação
            </h3>
            <ul className="space-y-1.5 text-sm text-slate-600">
              <li>
                <Link to="/produtos" className="hover:text-slate-900 transition">
                  Catálogo de Produtos
                </Link>
              </li>
              <li>
                <Link
                  to="/personalizados"
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 transition"
                >
                  <span>Pedir Peça Personalizada</span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                </Link>
              </li>
              <li>
                <Link to="/contactos" className="hover:text-slate-900 transition">
                  Contactos e Informações
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Canais Diretos
            </h3>
            <div className="space-y-2 text-sm text-slate-600">
              <a
                href={buildWhatsAppLink('Olá Reis 3D Prints!')}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 hover:text-emerald-700 transition"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>WhatsApp: {BRAND_CONFIG.whatsappDisplay}</span>
              </a>
              <a
                href={BRAND_CONFIG.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 hover:text-slate-900 transition"
              >
                <Instagram className="w-4 h-4 text-pink-600" />
                <span>Instagram: {BRAND_CONFIG.instagramHandle}</span>
              </a>
              <a
                href={`mailto:${BRAND_CONFIG.email}`}
                className="flex items-center gap-2 hover:text-slate-900 transition"
              >
                <Mail className="w-4 h-4 text-amber-600" />
                <span>{BRAND_CONFIG.email}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 bg-[#f8f9fb]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} Reis 3D Prints. Todos os direitos reservados.</span>
            <Link
              to="/gestao"
              className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-700 transition"
              title="Área de Gestão"
            >
              <Lock className="w-3 h-3" />
              <span>Gestão</span>
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
