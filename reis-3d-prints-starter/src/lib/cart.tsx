import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, isSupabaseConfigured } from './supabase'
import { AttachmentItem, Product } from './types'
import { buildMailtoLink, buildWhatsAppLink } from './contacts'

export const QUOTE_RESPONSE_SLA = 'até 3 dias úteis'

export interface CatalogCartItem {
  kind: 'product'
  id: string
  product: Product
  quantity: number
  notes?: string
}

export interface CustomCartItem {
  kind: 'custom'
  id: string
  title: string
  categoryHint: string
  quantity: number
  sizeText?: string
  colorsText?: string
  materialText?: string
  description: string
  attachments?: AttachmentItem[]
}

export type CartItem = CatalogCartItem | CustomCartItem

export interface SubmitCartOrderInput {
  customerName: string
  whatsapp?: string
  instagram?: string
  email?: string
  generalNotes?: string
}

export interface SubmittedCartResult {
  orderCode: string
  summaryText: string
  whatsappUrl: string
  mailtoUrl: string
  savedToDatabase: boolean
}

interface CartContextValue {
  items: CartItem[]
  totalCount: number
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  addProduct: (product: Product, quantity?: number, notes?: string) => void
  addCustomItem: (item: Omit<CustomCartItem, 'kind'>) => void
  updateQuantity: (itemId: string, quantity: number) => void
  removeItem: (itemId: string) => void
  clearCart: () => void
  buildSummaryText: (input?: Partial<SubmitCartOrderInput>) => string
  copySummaryToClipboard: (input?: Partial<SubmitCartOrderInput>) => Promise<boolean>
  submitOrder: (input: SubmitCartOrderInput) => Promise<SubmittedCartResult>
}

const STORAGE_KEY = 'r3dp_cart_items_v1'

const CartContext = createContext<CartContextValue | null>(null)

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })

  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Ignora falhas de armazenamento local
    }
  }, [items])

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + Math.max(1, item.quantity || 1), 0),
    [items]
  )

  const addProduct = (product: Product, quantity = 1, notes?: string) => {
    const qty = Math.max(1, quantity)
    const cleanNotes = notes?.trim() || ''

    setItems((prev) => {
      const existingIndex = prev.findIndex(
        (it) =>
          it.kind === 'product' &&
          it.product.id === product.id &&
          (it.notes || '') === cleanNotes
      )
      if (existingIndex >= 0) {
        const next = [...prev]
        const current = next[existingIndex] as CatalogCartItem
        next[existingIndex] = {
          ...current,
          quantity: current.quantity + qty,
        }
        return next
      }
      const newItem: CatalogCartItem = {
        kind: 'product',
        id: `prod-${product.id}-${Date.now()}`,
        product,
        quantity: qty,
        notes: cleanNotes || undefined,
      }
      return [...prev, newItem]
    })
  }

  const addCustomItem = (item: Omit<CustomCartItem, 'kind'>) => {
    const newItem: CustomCartItem = {
      ...item,
      kind: 'custom',
      quantity: Math.max(1, item.quantity || 1),
    }
    setItems((prev) => [...prev, newItem])
  }

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(itemId)
      return
    }
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, quantity: Math.max(1, quantity) } : it))
    )
  }

  const removeItem = (itemId: string) => {
    setItems((prev) => prev.filter((it) => it.id !== itemId))
  }

  const clearCart = () => {
    setItems([])
  }

  const buildSummaryText = (input?: Partial<SubmitCartOrderInput>): string => {
    const lines: string[] = [
      'Lista para orçamento — Reis 3D Prints',
      `Tempo estimado de resposta: ${QUOTE_RESPONSE_SLA}`,
    ]

    if (input?.customerName?.trim()) {
      lines.push(`Cliente: ${input.customerName.trim()}`)
    }

    const contacts = [
      input?.whatsapp?.trim() ? `WhatsApp: ${input.whatsapp.trim()}` : '',
      input?.instagram?.trim() ? `Instagram: ${input.instagram.trim()}` : '',
      input?.email?.trim() ? `Email: ${input.email.trim()}` : '',
    ].filter(Boolean)

    if (contacts.length > 0) {
      lines.push(`Contactos: ${contacts.join(' · ')}`)
    }

    lines.push('')
    lines.push('Itens solicitados:')

    items.forEach((item, idx) => {
      if (item.kind === 'product') {
        const meta = [
          `Catálogo (${item.product.category})`,
          item.product.materials_colors ? `Ref: ${item.product.materials_colors}` : '',
          item.notes ? `Notas: ${item.notes}` : '',
        ]
          .filter(Boolean)
          .join(' | ')
        lines.push(`${idx + 1}. ${item.product.name} (x${item.quantity}) — ${meta}`)
      } else {
        const details = [
          `Peça Personalizada (${item.categoryHint})`,
          item.sizeText?.trim() ? `Tamanho: ${item.sizeText.trim()}` : '',
          item.colorsText?.trim() ? `Cores: ${item.colorsText.trim()}` : '',
          item.materialText?.trim() ? `Material: ${item.materialText.trim()}` : '',
          item.attachments && item.attachments.length > 0
            ? `Anexos: ${item.attachments.length}`
            : '',
        ]
          .filter(Boolean)
          .join(' | ')
        lines.push(`${idx + 1}. ${item.title} (x${item.quantity}) — ${details}`)
        lines.push(`   Descrição: ${item.description.trim()}`)
      }
    })

    if (input?.generalNotes?.trim()) {
      lines.push('')
      lines.push(`Observações gerais: ${input.generalNotes.trim()}`)
    }

    return lines.join('\n')
  }

  const copySummaryToClipboard = async (
    input?: Partial<SubmitCartOrderInput>
  ): Promise<boolean> => {
    const text = buildSummaryText(input)
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        return true
      }
    } catch {
      // Fallback para ambientes sem permissão direta de clipboard
    }
    try {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(textarea)
      return ok
    } catch {
      return false
    }
  }

  const submitOrder = async (input: SubmitCartOrderInput): Promise<SubmittedCartResult> => {
    const wa = input.whatsapp?.trim() || ''
    const ig = input.instagram?.trim() || ''
    const em = input.email?.trim() || ''
    const name = input.customerName.trim()

    const contactSummary = [
      wa ? `WhatsApp: ${wa}` : '',
      ig ? `Instagram: ${ig}` : '',
      em ? `Email: ${em}` : '',
    ]
      .filter(Boolean)
      .join(' · ')

    const orderCode = `R3DP-${String(Math.floor(1000 + Math.random() * 9000))}`
    const summaryText = buildSummaryText(input)

    const allAttachments: AttachmentItem[] = items.flatMap((it) =>
      it.kind === 'custom' && it.attachments ? it.attachments : []
    )

    const hasCustomItem = items.some((it) => it.kind === 'custom')
    const shortItemsTitle =
      items.length === 1
        ? items[0].kind === 'product'
          ? `${items[0].product.name} (x${items[0].quantity})`
          : `${items[0].title} (x${items[0].quantity})`
        : `${items.length} itens (${totalCount} unid.) — ${name}`

    let savedToDatabase = false

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('orders').insert({
        order_code: orderCode,
        customer_name: name,
        customer_contact: contactSummary,
        origin: 'Site',
        is_custom: hasCustomItem,
        product_name: shortItemsTitle,
        description: summaryText,
        attachments: allAttachments,
        kanban_stage: 'Orçamento',
        order_status: 'Ativa',
        payment_status: 'Não Pago',
        priority: 'Normal',
        total_amount: 0,
        cost_amount: 0,
      })

      if (error) {
        throw error
      }
      savedToDatabase = true
    }

    const whatsappUrl = buildWhatsAppLink(
      `Novo pedido de orçamento (${orderCode}) — ${name}.\n\n${summaryText}`
    )

    const mailtoUrl = buildMailtoLink(
      `Novo Pedido de Orçamento ${orderCode} — ${name}`,
      summaryText
    )

    return {
      orderCode,
      summaryText,
      whatsappUrl,
      mailtoUrl,
      savedToDatabase,
    }
  }

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalCount,
      isOpen,
      setIsOpen,
      addProduct,
      addCustomItem,
      updateQuantity,
      removeItem,
      clearCart,
      buildSummaryText,
      copySummaryToClipboard,
      submitOrder,
    }),
    [items, totalCount, isOpen]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export const useCart = (): CartContextValue => {
  const ctx = useContext(CartContext)
  if (!ctx) {
    throw new Error('useCart deve ser usado dentro de um CartProvider')
  }
  return ctx
}
