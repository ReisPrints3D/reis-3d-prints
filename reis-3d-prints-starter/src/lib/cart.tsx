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
const CART_UPDATED_EVENT = 'r3dp:cart-updated'
const LAST_ORDER_SEQ_KEY = 'r3dp_last_order_seq_v1'

const formatOrderCode = (seqNumber: number): string => {
  const safeNum = Math.max(1, Math.floor(seqNumber))
  return `R3DP-${String(safeNum).padStart(4, '0')}`
}

const extractSeqFromCode = (code?: string | null): number => {
  if (!code) return 0
  const match = String(code).trim().match(/^R3DP-(\d+)$/i)
  if (!match) return 0
  const parsed = parseInt(match[1], 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

const readStoredLastSeq = (): number => {
  try {
    const raw = localStorage.getItem(LAST_ORDER_SEQ_KEY)
    const parsed = raw ? parseInt(raw, 10) : 0
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  } catch {
    return 0
  }
}

const writeStoredLastSeq = (seq: number): void => {
  try {
    localStorage.setItem(LAST_ORDER_SEQ_KEY, String(Math.max(0, seq)))
  } catch {
    // Ignora falhas de armazenamento local
  }
}

const generateNextOrderCode = async (): Promise<string> => {
  let maxSeq = readStoredLastSeq()

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.from('orders').select('order_code')
      if (!error && Array.isArray(data)) {
        for (const row of data as Array<{ order_code?: string | null }>) {
          const seq = extractSeqFromCode(row.order_code)
          if (seq > maxSeq) {
            maxSeq = seq
          }
        }
      }
    } catch {
      // Se falhar a leitura, mantém o último número local conhecido
    }
  }

  const nextSeq = maxSeq + 1
  writeStoredLastSeq(nextSeq)
  return formatOrderCode(nextSeq)
}

const readItemsFromStorage = (): CartItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (it): it is CartItem =>
        Boolean(it) &&
        typeof it === 'object' &&
        (it.kind === 'product' || it.kind === 'custom') &&
        typeof it.id === 'string'
    )
  } catch {
    return []
  }
}

const writeItemsToStorage = (nextItems: CartItem[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems))
    window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: nextItems }))
  } catch {
    // Ignora falhas de armazenamento local
  }
}

const CartContext = createContext<CartContextValue | null>(null)

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => readItemsFromStorage())
  const [isOpen, setIsOpenState] = useState(false)

  const setIsOpen = (open: boolean) => {
    if (open) {
      setItems(readItemsFromStorage())
    }
    setIsOpenState(open)
  }

  useEffect(() => {
    const handleSync = () => {
      setItems(readItemsFromStorage())
    }
    window.addEventListener(CART_UPDATED_EVENT, handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  const updateStateAndStorage = (updater: (prev: CartItem[]) => CartItem[]) => {
    setItems((prev) => {
      const current = prev.length > 0 ? prev : readItemsFromStorage()
      const next = updater(current)
      writeItemsToStorage(next)
      return next
    })
  }

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + Math.max(1, Number(item.quantity) || 1), 0),
    [items]
  )

  const addProduct = (product: Product, quantity = 1, notes?: string) => {
    const qty = Math.max(1, Number(quantity) || 1)
    const cleanNotes = notes?.trim() || ''

    updateStateAndStorage((prev) => {
      const existingIndex = prev.findIndex(
        (it) =>
          it.kind === 'product' &&
          it.product?.id === product.id &&
          (it.notes || '') === cleanNotes
      )

      if (existingIndex >= 0) {
        const next = [...prev]
        const current = next[existingIndex] as CatalogCartItem
        next[existingIndex] = {
          ...current,
          quantity: Math.max(1, Number(current.quantity) || 1) + qty,
        }
        return next
      }

      const newItem: CatalogCartItem = {
        kind: 'product',
        id: `prod-${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
      quantity: Math.max(1, Number(item.quantity) || 1),
    }
    updateStateAndStorage((prev) => [...prev, newItem])
  }

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(itemId)
      return
    }
    updateStateAndStorage((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, quantity: Math.max(1, Number(quantity) || 1) } : it
      )
    )
  }

  const removeItem = (itemId: string) => {
    updateStateAndStorage((prev) => prev.filter((it) => it.id !== itemId))
  }

  const clearCart = () => {
    updateStateAndStorage(() => [])
  }

  const buildSummaryText = (input?: Partial<SubmitCartOrderInput>): string => {
    const currentItems = items.length > 0 ? items : readItemsFromStorage()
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

    currentItems.forEach((item, idx) => {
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
    const currentItems = items.length > 0 ? items : readItemsFromStorage()
    const currentCount = currentItems.reduce(
      (sum, item) => sum + Math.max(1, Number(item.quantity) || 1),
      0
    )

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

    const orderCode = await generateNextOrderCode()
    const summaryText = buildSummaryText(input)

    const allAttachments: AttachmentItem[] = currentItems.flatMap((it) =>
      it.kind === 'custom' && it.attachments ? it.attachments : []
    )

    const hasCustomItem = currentItems.some((it) => it.kind === 'custom')
    const shortItemsTitle =
      currentItems.length === 1
        ? currentItems[0].kind === 'product'
          ? `${currentItems[0].product.name} (x${currentItems[0].quantity})`
          : `${currentItems[0].title} (x${currentItems[0].quantity})`
        : `${currentItems.length} itens (${currentCount} unid.) — ${name}`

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
