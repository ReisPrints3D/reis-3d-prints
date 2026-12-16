import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calculator,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  ExternalLink,
  Kanban,
  LayoutDashboard,
  Lock,
  MessageSquareText,
  Newspaper,
  Package,
  Palette,
  Paperclip,
  Pencil,
  Plus,
  Ruler,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  TrendingUp,
  Upload,
  UserPlus,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import {
  KanbanStage,
  Order,
  OrderOrigin,
  OrderPriority,
  PaymentStatus,
  Product,
} from '../lib/types'
import { BRAND_CONFIG } from '../lib/contacts'
import { Logo } from '../components/Logo'

type ActiveTab =
  | 'dashboard'
  | 'financial'
  | 'orders'
  | 'customers'
  | 'kanban'
  | 'calendar'
  | 'products'
  | 'materials'
  | 'suppliers'
  | 'purchases'
  | 'calculator'
  | 'news'

type FinancialSubTab = 'overview' | 'receivable' | 'payable' | 'expenses' | 'movements'
type ProductsSubView = 'list' | 'create'
type OrdersStatusFilter = 'pending' | 'finished' | 'all'
type OrdersSortField = 'age_desc' | 'age_asc' | 'customer' | 'price_desc' | 'price_asc' | 'due_date'
type CustomersSortField = 'name' | 'billed_desc' | 'orders_desc'
type KanbanViewTab = 'active' | 'finished'
type FinancialMovementFilter = 'all' | 'inflow' | 'outflow'
type FinancialPeriodMode = 'week' | 'month' | 'quarter' | 'year'

const KANBAN_ACTIVE_STAGES: string[] = BRAND_CONFIG.kanbanStages.filter(
  (s) => s !== 'Finalizado'
)

interface SizeEstimateTier {
  label: string
  sizeCm: string
  estimatedCost: string
  notes?: string
}

interface CatalogProduct extends Product {
  subcategory?: string | null
  sub_category?: string | null
  active?: boolean
  size_estimates?: SizeEstimateTier[]
}

interface CustomerItem {
  id: string
  name: string
  contact: string
  phone?: string | null
  whatsapp?: string | null
  instagram?: string | null
  email?: string | null
  channel?: string | null
  notes?: string | null
}

interface SupplierItem {
  id: string
  name: string
  contact?: string | null
  emailOrSite?: string | null
  location?: string | null
  articles: string[]
  notes?: string | null
}

type PurchaseLineKind = 'filament' | 'item'

interface PurchaseLineItem {
  id: string
  kind?: PurchaseLineKind
  label: string
  material?: string
  color?: string
  spools: number
  unitPrice: number
}

interface PurchaseItem {
  id: string
  supplierName: string
  description: string
  amount: number
  date: string
  status: 'Pendente' | 'Concluída'
  lines?: PurchaseLineItem[]
}

interface OrderLineItem {
  id: string
  productName: string
  qty: number
  unitPrice: number
  notes?: string
}

interface ManagedOrder extends Order {
  order_code?: string
  due_date?: string | null
  deposit_amount?: number
  items?: OrderLineItem[]
  attachments?: string[]
}

interface FairSaleItem {
  id: string
  fairTitle: string
  date: string
  totalSold: number
  fairCost: number
  notes?: string
}

interface PaymentSettings {
  mbway: string
  iban: string
  holder: string
  defaultNote: string
}

interface NewsItem {
  id: string
  title: string
  summary: string
  tag?: string | null
  image_url?: string | null
  active: boolean
  created_at?: string
}

interface FairEventItem {
  id: string
  title: string
  startDate: string
  endDate: string
  location?: string
}

const NEW_OPTION_VALUE = '__NEW_OPTION__'

const INITIAL_MATERIALS = ['PLA', 'PLA+', 'PLA Matte', 'PETG', 'ABS', 'TPU']
const INITIAL_COLORS = [
  'Azul Escuro',
  'Azul Claro',
  'Amarelo',
  'Preto',
  'Branco',
  'Cinza',
  'Vermelho',
  'Verde',
  'Dourado',
]

const LS_MATERIALS_KEY = 'r3dp_materials_list_v1'
const LS_COLORS_KEY = 'r3dp_colors_list_v1'
const LS_PAYMENT_KEY = 'r3dp_payment_settings_v1'
const LS_FAIR_SALES_KEY = 'r3dp_fair_sales_v1'
const LS_SIZE_ESTIMATES_KEY = 'r3dp_product_size_estimates_v1'
const LS_CUSTOMERS_META_KEY = 'r3dp_customers_meta_v1'
const LS_ORDERS_META_KEY = 'r3dp_orders_meta_v1'

const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  mbway: '',
  iban: '',
  holder: 'Reis 3D Prints',
  defaultNote: 'Pagamento por MBWay ou transferência antes do envio/entrega.',
}

const EXPECTED_PIN = import.meta.env.VITE_GESTAO_PIN || 'r3dp2026'

const getTodayIso = (): string => new Date().toISOString().slice(0, 10)

const toDateInputValue = (isoOrDate?: string | null): string => {
  if (!isoOrDate) return getTodayIso()
  const match = String(isoOrDate).match(/^(\d{4}-\d{2}-\d{2})/)
  if (match) return match[1]
  const parsed = new Date(isoOrDate)
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10)
  }
  return getTodayIso()
}

const toCreatedAtIsoFromDateInput = (
  dateInput: string,
  existingIso?: string | null
): string => {
  const cleanDate = dateInput || getTodayIso()
  const existingDatePart = existingIso ? toDateInputValue(existingIso) : null
  if (existingIso && existingDatePart === cleanDate) {
    return existingIso
  }
  const nowTimePart =
    existingIso && existingIso.includes('T')
      ? existingIso.split('T')[1]
      : new Date().toISOString().split('T')[1] || '12:00:00.000Z'
  return `${cleanDate}T${nowTimePart}`
}

const formatNewsDisplayDate = (isoOrDate?: string | null): string => {
  if (!isoOrDate) return ''
  const datePart = toDateInputValue(isoOrDate)
  const [y, m, d] = datePart.split('-').map(Number)
  if (!y || !m || !d) return datePart
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

const getOrderAgeDays = (ord: ManagedOrder): number | null => {
  const raw = ord.created_at
  if (!raw) return null
  const createdMs = Date.parse(String(raw))
  if (Number.isNaN(createdMs)) return null
  const diffDays = Math.floor((Date.now() - createdMs) / (1000 * 60 * 60 * 24))
  return Math.max(0, diffDays)
}

const isOrderOlderThan15Days = (ord: ManagedOrder): boolean => {
  if (isOrderFinished(ord)) return false
  const age = getOrderAgeDays(ord)
  return age !== null && age > 15
}

const extractMissingColumnName = (err: any): string | null => {
  const text = `${err?.message || ''} ${err?.details || ''} ${err?.hint || ''}`
  const match = text.match(/could not find the '([^']+)' column/i)
  if (match?.[1]) return match[1]
  const pgMatch = text.match(/column "([^"]+)"/i)
  if (pgMatch?.[1]) return pgMatch[1]
  return null
}

const safeSupabaseInsert = async (
  table: string,
  payload: Record<string, any>,
  selectSingle = true
): Promise<{ data: any; error: any }> => {
  if (!supabase) return { data: null, error: new Error('Supabase não inicializado') }
  const working: Record<string, any> = { ...payload }

  for (let attempt = 0; attempt < 15; attempt++) {
    const query = selectSingle
      ? supabase.from(table).insert(working).select().single()
      : supabase.from(table).insert(working)
    const res = await query
    if (!res.error) return res

    const missingCol = extractMissingColumnName(res.error)
    if (missingCol && Object.prototype.hasOwnProperty.call(working, missingCol)) {
      delete working[missingCol]
      continue
    }
    return res
  }

  return { data: null, error: new Error('Excedido limite de colunas em falta') }
}

const safeSupabaseUpdate = async (
  table: string,
  id: string,
  payload: Record<string, any>,
  selectSingle = false
): Promise<{ data: any; error: any }> => {
  if (!supabase) return { data: null, error: new Error('Supabase não inicializado') }
  const working: Record<string, any> = { ...payload }

  for (let attempt = 0; attempt < 15; attempt++) {
    const query = selectSingle
      ? supabase.from(table).update(working).eq('id', id).select().single()
      : supabase.from(table).update(working).eq('id', id)
    const res = await query
    if (!res.error) return res

    const missingCol = extractMissingColumnName(res.error)
    if (missingCol && Object.prototype.hasOwnProperty.call(working, missingCol)) {
      delete working[missingCol]
      continue
    }
    return res
  }

  return { data: null, error: new Error('Excedido limite de colunas em falta') }
}

const isFilamentPurchaseLine = (line: PurchaseLineItem): boolean => {
  if (line.kind === 'item') return false
  if (line.kind === 'filament') return true
  const combined = `${line.label || ''} ${line.material || ''}`.trim()
  if (
    /bico|nozzle|íman|iman|magnet|cola|glue|caixa|box|saco|bag|ferramenta|tool|peça|peca|acessório|acessorio|rolamento|parafuso|cabo|led|suporte|base/i.test(
      combined
    )
  ) {
    return false
  }
  return Boolean(line.material)
}

const makeDefaultSizeTiers = (baseCm = 20): SizeEstimateTier[] => {
  const b = Math.max(1, Number(baseCm) || 20)
  const smaller = Math.max(1, Math.round(b * 0.6))
  const larger = Math.round(b * 1.5)
  return [
    { label: 'Menor', sizeCm: String(smaller), estimatedCost: '0', notes: '' },
    { label: 'Base', sizeCm: String(b), estimatedCost: '0', notes: '' },
    { label: 'Maior', sizeCm: String(larger), estimatedCost: '0', notes: '' },
  ]
}

const suggestIntervalSizesFromBase = (baseRaw: string): [string, string] => {
  const base = Number(baseRaw)
  if (!Number.isFinite(base) || base <= 0) return ['12', '30']
  const smaller = Math.max(1, Math.round(base * 0.6))
  const larger = Math.round(base * 1.5)
  return [String(smaller), String(larger)]
}

const normalizeTiers = (raw?: SizeEstimateTier[] | null): SizeEstimateTier[] => {
  if (!Array.isArray(raw) || raw.length === 0) {
    return makeDefaultSizeTiers(20)
  }
  const labels = ['Menor', 'Base', 'Maior']
  return [0, 1, 2].map((idx) => {
    const item = raw[idx]
    return {
      label: item?.label || labels[idx],
      sizeCm: item?.sizeCm !== undefined ? String(item.sizeCm) : '',
      estimatedCost:
        item?.estimatedCost !== undefined ? String(item.estimatedCost) : '0',
      notes: item?.notes || '',
    }
  })
}

const getNextSequentialOrderCode = (existingOrders: ManagedOrder[]): string => {
  let maxNumber = 0
  for (const ord of existingOrders) {
    const codeStr = String(ord.order_code || '').trim()
    const match = codeStr.match(/^R3DP-(\d+)$/i)
    if (match) {
      const parsed = parseInt(match[1], 10)
      if (!Number.isNaN(parsed) && parsed > maxNumber) {
        maxNumber = parsed
      }
    }
  }
  return `R3DP-${String(maxNumber + 1).padStart(4, '0')}`
}

const getProductSubcat = (p: CatalogProduct): string =>
  (p.subcategory || p.sub_category || '').trim()

const isProductActive = (p: CatalogProduct): boolean => p.active !== false

const isOrderFinished = (o: ManagedOrder): boolean =>
  o.order_status === 'Terminada' || (o.kanban_stage as string) === 'Finalizado'

const getOrderPaidAmount = (o: ManagedOrder): number => {
  const total = Number(o.total_amount || 0)
  if (o.payment_status === 'Pago') return total
  if (o.payment_status === 'Sinal Pago') {
    const dep = Math.max(0, Number(o.deposit_amount || 0))
    return Math.min(total, dep)
  }
  return 0
}

const getOrderRemainingAmount = (o: ManagedOrder): number => {
  const total = Number(o.total_amount || 0)
  return Math.max(0, total - getOrderPaidAmount(o))
}

const getOrderMovementAmount = (o: ManagedOrder): number => {
  const finished = isOrderFinished(o)
  const paidAmount = getOrderPaidAmount(o)
  const isPartial = o.payment_status === 'Sinal Pago' && paidAmount > 0.009
  if (finished) return Number(o.total_amount || 0)
  if (isPartial) return paidAmount
  return 0
}

const splitMaterialAndColors = (
  raw?: string | null
): { material: string; colors: string } => {
  const value = (raw || '').trim()
  if (!value) return { material: 'PLA', colors: '' }

  if (value.includes('|')) {
    const [mat, ...rest] = value.split('|')
    return {
      material: mat.trim() || 'PLA',
      colors: rest.join('|').trim(),
    }
  }

  const parts = value
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length >= 2) {
    return {
      material: parts[0],
      colors: parts.slice(1).join(' · '),
    }
  }

  return { material: value, colors: '' }
}

const joinMaterialAndColors = (material: string, colors: string): string | null => {
  const mat = material.trim()
  const col = colors.trim()
  if (mat && col) return `${mat} | ${col}`
  if (mat) return mat
  if (col) return `Cores: ${col}`
  return null
}

const buildCustomerSummaryContact = (c: {
  phone?: string | null
  whatsapp?: string | null
  instagram?: string | null
  email?: string | null
  contact?: string | null
}): string => {
  const parts = [
    c.whatsapp?.trim() ? `WA: ${c.whatsapp.trim()}` : '',
    c.phone?.trim() && c.phone.trim() !== c.whatsapp?.trim()
      ? `Tel: ${c.phone.trim()}`
      : '',
    c.instagram?.trim() ? `IG: ${c.instagram.trim()}` : '',
    c.email?.trim() ? c.email.trim() : '',
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : (c.contact || '').trim()
}

const parseCustomerFieldsFromRow = (
  row: any,
  metaMap: Record<string, Partial<CustomerItem>>
): CustomerItem => {
  const meta = metaMap[row.id] || {}
  const rawContact = String(row.contact || '')
  const waMatch = rawContact.match(/WA:\s*([^·]+)/i)
  const telMatch = rawContact.match(/Tel:\s*([^·]+)/i)
  const igMatch = rawContact.match(/IG:\s*([^·]+)/i)
  const emailMatch = rawContact.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/)

  const whatsapp =
    row.whatsapp ??
    meta.whatsapp ??
    (waMatch ? waMatch[1].trim() : null)
  const phone =
    row.phone ??
    meta.phone ??
    (telMatch ? telMatch[1].trim() : null)
  const instagram =
    row.instagram ??
    meta.instagram ??
    (igMatch ? igMatch[1].trim() : null)
  const email =
    row.email ??
    meta.email ??
    (emailMatch ? emailMatch[1].trim() : null)

  return {
    id: row.id,
    name: row.name,
    contact: rawContact || buildCustomerSummaryContact({ whatsapp, phone, instagram, email }),
    whatsapp,
    phone,
    instagram,
    email,
    channel: row.channel ?? meta.channel ?? 'WhatsApp',
    notes: row.notes ?? meta.notes ?? null,
  }
}

const toIsoDateKey = (year: number, monthIndex0: number, day: number): string => {
  const m = String(monthIndex0 + 1).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  return `${year}-${m}-${d}`
}

const formatIsoFromDate = (date: Date): string =>
  toIsoDateKey(date.getFullYear(), date.getMonth(), date.getDate())

const extractDateKey = (dateStr?: string | null): string => {
  if (!dateStr) return ''
  const match = String(dateStr).match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : ''
}

const getPeriodDateRange = (
  mode: FinancialPeriodMode,
  opts: {
    refDateStr: string
    year: number
    monthIndex0: number
    quarter: 1 | 2 | 3 | 4
  }
): { start: string; end: string; label: string } => {
  if (mode === 'week') {
    const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(opts.refDateStr)
    const base = parsed
      ? new Date(Number(parsed[1]), Number(parsed[2]) - 1, Number(parsed[3]))
      : new Date()
    const y = base.getFullYear()
    const m = base.getMonth()
    const dayOfWeek = (base.getDay() + 6) % 7
    const startDate = new Date(y, m, base.getDate() - dayOfWeek)
    const endDate = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + 6
    )
    return {
      start: formatIsoFromDate(startDate),
      end: formatIsoFromDate(endDate),
      label: `Semana (${formatIsoFromDate(startDate)} a ${formatIsoFromDate(endDate)})`,
    }
  }

  if (mode === 'month') {
    const y = opts.year
    const m = Math.max(0, Math.min(11, opts.monthIndex0))
    const start = toIsoDateKey(y, m, 1)
    const lastDay = new Date(y, m + 1, 0).getDate()
    const end = toIsoDateKey(y, m, lastDay)
    const monthName = new Date(y, m, 1).toLocaleDateString('pt-PT', {
      month: 'long',
      year: 'numeric',
    })
    return {
      start,
      end,
      label: `${monthName} (${start} a ${end})`,
    }
  }

  if (mode === 'quarter') {
    const y = opts.year
    const startMonth = (opts.quarter - 1) * 3
    const endMonth = startMonth + 2
    const start = toIsoDateKey(y, startMonth, 1)
    const lastDay = new Date(y, endMonth + 1, 0).getDate()
    const end = toIsoDateKey(y, endMonth, lastDay)
    return {
      start,
      end,
      label: `T${opts.quarter} · ${y} (${start} a ${end})`,
    }
  }

  const y = opts.year
  const start = `${y}-01-01`
  const end = `${y}-12-31`
  return {
    start,
    end,
    label: `Ano ${y} (${start} a ${end})`,
  }
}

const isDateWithinRange = (
  dateStr: string | null | undefined,
  start: string,
  end: string
): boolean => {
  const key = extractDateKey(dateStr)
  if (!key) return true
  return key >= start && key <= end
}

const dateOccursInRange = (
  dateKey: string,
  startDate: string,
  endDate: string
): boolean => {
  const start = startDate || endDate
  const end = endDate || startDate
  if (!start || !end) return false
  const minD = start <= end ? start : end
  const maxD = start <= end ? end : start
  return dateKey >= minD && dateKey <= maxD
}

const getHolidaysForYear = (year: number): Record<string, string> => ({
  [`${year}-01-01`]: 'Ano Novo',
  [`${year}-04-25`]: 'Dia da Liberdade',
  [`${year}-05-01`]: 'Dia do Trabalador',
  [`${year}-06-10`]: 'Dia de Portugal',
  [`${year}-08-15`]: 'Assunção de Nossa Senhora',
  [`${year}-10-05`]: 'Implantação da República',
  [`${year}-11-01`]: 'Todos os Santos',
  [`${year}-12-01`]: 'Restauração da Independência',
  [`${year}-12-08`]: 'Imaculada Conceição',
  [`${year}-12-25`]: 'Dia de Natal',
})

const loadSavedStringArray = (key: string, fallback: string[]): string[] => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((x) => String(x))
    }
  } catch {
    // ignore storage errors
  }
  return fallback
}

const loadSavedJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...JSON.parse(raw) }
  } catch {
    return fallback
  }
}

const loadSavedArray = <T,>(key: string, fallback: T[]): T[] => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

const extractMonthKey = (dateStr?: string | null): string => {
  if (!dateStr) return ''
  const match = String(dateStr).match(/^(\d{4}-\d{2})/)
  return match ? match[1] : ''
}

export const ManagementPage: React.FC = () => {
  const [unlocked, setUnlocked] = useState<boolean>(
    () => sessionStorage.getItem('r3dp_gestao_ok') === '1'
  )
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(false)

  const [tab, setTab] = useState<ActiveTab>('dashboard')
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [orders, setOrders] = useState<ManagedOrder[]>([])
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([])
  const [purchases, setPurchases] = useState<PurchaseItem[]>([])
  const [newsList, setNewsList] = useState<NewsItem[]>([])
  const [customCategories, setCustomCategories] = useState<string[]>([])
  const [customSubcategories, setCustomSubcategories] = useState<string[]>([])
  const [toast, setToast] = useState<string | null>(null)
  const [brokenMediaUrls, setBrokenMediaUrls] = useState<Record<string, boolean>>({})

  const markMediaBroken = (url?: string | null) => {
    if (!url) return
    setBrokenMediaUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }))
  }

  const [savedSizeMap, setSavedSizeMap] = useState<Record<string, SizeEstimateTier[]>>(() =>
    loadSavedJson<Record<string, SizeEstimateTier[]>>(LS_SIZE_ESTIMATES_KEY, {})
  )
  const [customersMetaMap, setCustomersMetaMap] = useState<
    Record<string, Partial<CustomerItem>>
  >(() => loadSavedJson<Record<string, Partial<CustomerItem>>>(LS_CUSTOMERS_META_KEY, {}))
  const [ordersMetaMap, setOrdersMetaMap] = useState<
    Record<string, { deposit_amount?: number; items?: OrderLineItem[] }>
  >(() =>
    loadSavedJson<Record<string, { deposit_amount?: number; items?: OrderLineItem[] }>>(
      LS_ORDERS_META_KEY,
      {}
    )
  )

  const [finSubTab, setFinSubTab] = useState<FinancialSubTab>('overview')
  const [finPeriodMode, setFinPeriodMode] = useState<FinancialPeriodMode>('month')
  const [finReferenceDate, setFinReferenceDate] = useState<string>(() => getTodayIso())
  const [finYear, setFinYear] = useState<number>(() =>
    Math.max(2026, new Date().getFullYear())
  )
  const [finMonthIndex0, setFinMonthIndex0] = useState<number>(() =>
    new Date().getMonth()
  )
  const [finQuarter, setFinQuarter] = useState<1 | 2 | 3 | 4>(
    () => (Math.floor(new Date().getMonth() / 3) + 1) as 1 | 2 | 3 | 4
  )

  const [receivableSearch, setReceivableSearch] = useState('')
  const [ordersStatusFilter, setOrdersStatusFilter] = useState<OrdersStatusFilter>('pending')
  const [ordersSortBy, setOrdersSortBy] = useState<OrdersSortField>('age_desc')
  const [customersSortBy, setCustomersSortBy] = useState<CustomersSortField>('billed_desc')
  const [kanbanViewTab, setKanbanViewTab] = useState<KanbanViewTab>('active')

  const [finMovementFilter, setFinMovementFilter] =
    useState<FinancialMovementFilter>('all')
  const [finMonthFilter, setFinMonthFilter] = useState<string>('all')

  const [msgModalOrder, setMsgModalOrder] = useState<ManagedOrder | null>(null)
  const [msgTemplate, setMsgTemplate] = useState<'quote' | 'payment' | 'ready'>('quote')

  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(() =>
    loadSavedJson<PaymentSettings>(LS_PAYMENT_KEY, DEFAULT_PAYMENT_SETTINGS)
  )

  const [fairSales, setFairSales] = useState<FairSaleItem[]>(() =>
    loadSavedArray<FairSaleItem>(LS_FAIR_SALES_KEY, [])
  )
  const [quickFairTitle, setQuickFairTitle] = useState('')
  const [quickFairDate, setQuickFairDate] = useState(() => getTodayIso())
  const [quickFairTotal, setQuickFairTotal] = useState('')
  const [quickFairCost, setQuickFairCost] = useState('0')
  const [quickFairNotes, setQuickFairNotes] = useState('')
  const [editingFairSaleId, setEditingFairSaleId] = useState<string | null>(null)
  const [editFairSaleTitle, setEditFairSaleTitle] = useState('')
  const [editFairSaleTotal, setEditFairSaleTotal] = useState('')
  const [editFairSaleCost, setEditFairSaleCost] = useState('')
  const [editFairSaleNotes, setEditFairSaleNotes] = useState('')

  const [materialsList, setMaterialsList] = useState<string[]>(() =>
    loadSavedStringArray(LS_MATERIALS_KEY, INITIAL_MATERIALS)
  )
  const [colorsList, setColorsList] = useState<string[]>(() =>
    loadSavedStringArray(LS_COLORS_KEY, INITIAL_COLORS)
  )
  const [newMaterialInput, setNewMaterialInput] = useState('')
  const [newColorInput, setNewColorInput] = useState('')

  const [calYear, setCalYear] = useState<number>(() => new Date().getFullYear())
  const [calMonth, setCalMonth] = useState<number>(() => new Date().getMonth())
  const [showDeliveriesOnCal, setShowDeliveriesOnCal] = useState(true)
  const [showFairsOnCal, setShowFairsOnCal] = useState(true)
  const [showHolidaysOnCal, setShowHolidaysOnCal] = useState(true)
  const [fairs, setFairs] = useState<FairEventItem[]>([])
  const [newFairTitle, setNewFairTitle] = useState('')
  const [newFairStartDate, setNewFairStartDate] = useState(() => getTodayIso())
  const [newFairEndDate, setNewFairEndDate] = useState(() => getTodayIso())
  const [newFairLocation, setNewFairLocation] = useState('')

  const [productsSubView, setProductsSubView] = useState<ProductsSubView>('list')

  const [prodFilterCat, setProdFilterCat] = useState<string>('Todas')
  const [prodFilterSubcat, setProdFilterSubcat] = useState<string>('Todas')
  const [prodFilterStatus, setProdFilterStatus] = useState<'Todos' | 'Ativos' | 'Ocultos'>(
    'Todos'
  )
  const [prodFilterText, setProdFilterText] = useState<string>('')

  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false)
  const [custName, setCustName] = useState('')
  const [custPhone, setCustPhone] = useState('')
  const [custWhatsapp, setCustWhatsapp] = useState('')
  const [custInstagram, setCustInstagram] = useState('')
  const [custEmail, setCustEmail] = useState('')
  const [custChannel, setCustChannel] = useState('WhatsApp')
  const [custNotes, setCustNotes] = useState('')
  const [custSearch, setCustSearch] = useState('')

  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null)
  const [editCustName, setEditCustName] = useState('')
  const [editCustPhone, setEditCustPhone] = useState('')
  const [editCustWhatsapp, setEditCustWhatsapp] = useState('')
  const [editCustInstagram, setEditCustInstagram] = useState('')
  const [editCustEmail, setEditCustEmail] = useState('')
  const [editCustChannel, setEditCustChannel] = useState('WhatsApp')
  const [editCustNotes, setEditCustNotes] = useState('')

  const [supName, setSupName] = useState('')
  const [supContact, setSupContact] = useState('')
  const [supEmailOrSite, setSupEmailOrSite] = useState('')
  const [supLocation, setSupLocation] = useState('')
  const [supArticlesText, setSupArticlesText] = useState('PLA, PETG')
  const [supNotes, setSupNotes] = useState('')

  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null)
  const [editSupName, setEditSupName] = useState('')
  const [editSupContact, setEditSupContact] = useState('')
  const [editSupEmailOrSite, setEditSupEmailOrSite] = useState('')
  const [editSupLocation, setEditSupLocation] = useState('')
  const [editSupArticlesText, setEditSupArticlesText] = useState('')
  const [editSupNotes, setEditSupNotes] = useState('')

  const [showNewPurchaseForm, setShowNewPurchaseForm] = useState(false)
  const [purSupplier, setPurSupplier] = useState('')
  const [purDesc, setPurDesc] = useState('')
  const [purAmount, setPurAmount] = useState('0')
  const [purStatus, setPurStatus] = useState<'Pendente' | 'Concluída'>('Pendente')
  const [purLines, setPurLines] = useState<PurchaseLineItem[]>([])
  const [lineKind, setLineKind] = useState<PurchaseLineKind>('filament')
  const [lineLabel, setLineLabel] = useState('')
  const [lineMaterial, setLineMaterial] = useState('PLA')
  const [lineColor, setLineColor] = useState('Preto')
  const [lineSpools, setLineSpools] = useState('1')
  const [lineUnitPrice, setLineUnitPrice] = useState('16')

  const [editingPurchaseId, setEditingPurchaseId] = useState<string | null>(null)
  const [editPurSupplier, setEditPurSupplier] = useState('')
  const [editPurDesc, setEditPurDesc] = useState('')
  const [editPurAmount, setEditPurAmount] = useState('0')
  const [editPurDate, setEditPurDate] = useState('')
  const [editPurStatus, setEditPurStatus] = useState<'Pendente' | 'Concluída'>('Pendente')

  const [newProdName, setNewProdName] = useState('')
  const [newProdCat, setNewProdCat] = useState('')
  const [creatingNewCat, setCreatingNewCat] = useState(true)
  const [newCatInput, setNewCatInput] = useState('')

  const [newProdSubcat, setNewProdSubcat] = useState('')
  const [creatingNewSubcat, setCreatingNewSubcat] = useState(false)
  const [newSubcatInput, setNewSubcatInput] = useState('')

  const [newProdMaterial, setNewProdMaterial] = useState('PLA')
  const [newProdSelectedColors, setNewProdSelectedColors] = useState<string[]>([])
  const [newProdExtraColors, setNewProdExtraColors] = useState('')
  const [newProdDesc, setNewProdDesc] = useState('')
  const [newProdImg, setNewProdImg] = useState('')
  const [newProdActive, setNewProdActive] = useState(true)
  const [newProdSizeTiers, setNewProdSizeTiers] = useState<SizeEstimateTier[]>(() =>
    makeDefaultSizeTiers(20)
  )
  const [savingProd, setSavingProd] = useState(false)
  const [uploadingNewImg, setUploadingNewImg] = useState(false)

  const [editingProdId, setEditingProdId] = useState<string | null>(null)
  const [editProdName, setEditProdName] = useState('')
  const [editProdCat, setEditProdCat] = useState('')
  const [editingCreatingNewCat, setEditingCreatingNewCat] = useState(false)
  const [editNewCatInput, setEditNewCatInput] = useState('')

  const [editProdSubcat, setEditProdSubcat] = useState('')
  const [editingCreatingNewSubcat, setEditingCreatingNewSubcat] = useState(false)
  const [editNewSubcatInput, setEditNewSubcatInput] = useState('')

  const [editProdMaterial, setEditProdMaterial] = useState('')
  const [editProdSelectedColors, setEditProdSelectedColors] = useState<string[]>([])
  const [editProdExtraColors, setEditProdExtraColors] = useState('')
  const [editProdImg, setEditProdImg] = useState('')
  const [editProdDesc, setEditProdDesc] = useState('')
  const [editProdActive, setEditProdActive] = useState(true)
  const [editProdSizeTiers, setEditProdSizeTiers] = useState<SizeEstimateTier[]>(() =>
    makeDefaultSizeTiers(20)
  )
  const [savingEditProd, setSavingEditProd] = useState(false)
  const [uploadingEditImg, setUploadingEditImg] = useState(false)

  const [newNewsTitle, setNewNewsTitle] = useState('')
  const [newNewsTag, setNewNewsTag] = useState('Novidade')
  const [newNewsDate, setNewNewsDate] = useState(() => getTodayIso())
  const [newNewsSummary, setNewNewsSummary] = useState('')
  const [newNewsImg, setNewNewsImg] = useState('')
  const [newNewsActive, setNewNewsActive] = useState(true)
  const [savingNews, setSavingNews] = useState(false)
  const [uploadingNewsImg, setUploadingNewsImg] = useState(false)

  const [editingNewsId, setEditingNewsId] = useState<string | null>(null)
  const [editNewsTitle, setEditNewsTitle] = useState('')
  const [editNewsTag, setEditNewsTag] = useState('Novidade')
  const [editNewsDate, setEditNewsDate] = useState(() => getTodayIso())
  const [editNewsSummary, setEditNewsSummary] = useState('')
  const [editNewsImg, setEditNewsImg] = useState('')
  const [editNewsActive, setEditNewsActive] = useState(true)
  const [updatingNews, setUpdatingNews] = useState(false)
  const [uploadingEditNewsImg, setUploadingEditNewsImg] = useState(false)

  const [showNewOrder, setShowNewOrder] = useState(false)
  const [selectedExistingCustomerId, setSelectedExistingCustomerId] = useState('')
  const [ordCustomer, setOrdCustomer] = useState('')
  const [ordContact, setOrdContact] = useState('')
  const [ordOrigin, setOrdOrigin] = useState<OrderOrigin>('WhatsApp')
  const [selectedModelId, setSelectedModelId] = useState('')
  const [ordSizeTier, setOrdSizeTier] = useState<string>('Base')
  const [ordProduct, setOrdProduct] = useState('')
  const [ordQty, setOrdQty] = useState('1')
  const [ordDesc, setOrdDesc] = useState('')
  const [ordPriority, setOrdPriority] = useState<OrderPriority>('Normal')
  const [ordDueDate, setOrdDueDate] = useState('')
  const [ordPaymentStatus, setOrdPaymentStatus] = useState<PaymentStatus>('Não Pago')
  const [ordDepositAmount, setOrdDepositAmount] = useState('0')
  const [ordTotal, setOrdTotal] = useState('0')
  const [ordCost, setOrdCost] = useState('0')

  const [ordAttachments, setOrdAttachments] = useState<string[]>([])
  const [uploadingOrdAtt, setUploadingOrdAtt] = useState(false)
  const [ordLines, setOrdLines] = useState<OrderLineItem[]>([])
  const [newOrdLineProduct, setNewOrdLineProduct] = useState('')
  const [newOrdLineQty, setNewOrdLineQty] = useState('1')
  const [newOrdLinePrice, setNewOrdLinePrice] = useState('0')
  const [newOrdLineNotes, setNewOrdLineNotes] = useState('')

  const [editingOrderId, setEditingOrderId] = useState<string | null>(null)
  const [editOrdCustomer, setEditOrdCustomer] = useState('')
  const [editOrdContact, setEditOrdContact] = useState('')
  const [editOrdOrigin, setEditOrdOrigin] = useState<OrderOrigin>('WhatsApp')
  const [editOrdProduct, setEditOrdProduct] = useState('')
  const [editOrdDesc, setEditOrdDesc] = useState('')
  const [editOrdStage, setEditOrdStage] = useState<string>('Orçamento')
  const [editOrdPayment, setEditOrdPayment] = useState<PaymentStatus>('Não Pago')
  const [editOrdDeposit, setEditOrdDeposit] = useState('0')
  const [editOrdPriority, setEditOrdPriority] = useState<OrderPriority>('Normal')
  const [editOrdDueDate, setEditOrdDueDate] = useState('')
  const [editOrdTotal, setEditOrdTotal] = useState('0')
  const [editOrdCost, setEditOrdCost] = useState('0')
  const [editOrdAttachments, setEditOrdAttachments] = useState<string[]>([])
  const [uploadingEditOrdAtt, setUploadingEditOrdAtt] = useState(false)
  const [attachmentsModalOrder, setAttachmentsModalOrder] = useState<ManagedOrder | null>(null)
  const [editOrdLines, setEditOrdLines] = useState<OrderLineItem[]>([])
  const [editLineProduct, setEditLineProduct] = useState('')
  const [editLineQty, setEditLineQty] = useState('1')
  const [editLinePrice, setEditLinePrice] = useState('0')

  const [calcPricePerKg, setCalcPricePerKg] = useState('16')
  const [calcPriceManualEdited, setCalcPriceManualEdited] = useState(false)
  const [calcGrams, setCalcGrams] = useState('165')
  const [calcHours, setCalcHours] = useState('9')
  const [calcMinutes, setCalcMinutes] = useState('17')
  const [calcWatts, setCalcWatts] = useState('1000')
  const [calcKwhCost, setCalcKwhCost] = useState('0.158')
  const [calcPiecesCount, setCalcPiecesCount] = useState('5')
  const [calcProfitPercent, setCalcProfitPercent] = useState('250')
  const [calcCustomPrice, setCalcCustomPrice] = useState('12')

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 4500)
  }

  const averageFilamentPriceInfo = useMemo(() => {
    const prices: number[] = []

    for (const pur of purchases) {
      if (Array.isArray(pur.lines) && pur.lines.length > 0) {
        for (const line of pur.lines) {
          const spools = Number(line.spools || 0)
          const price = Number(line.unitPrice || 0)
          if (isFilamentPurchaseLine(line) && spools > 0 && price > 0) {
            for (let i = 0; i < spools; i++) {
              prices.push(price)
            }
          }
        }
      } else if (
        !/bico|nozzle|íman|iman|magnet|cola|glue|caixa|box|saco|bag|ferramenta|tool|peça|peca|acessório|acessorio|rolamento|parafuso|cabo|led|suporte|base/i.test(
          pur.description || ''
        ) &&
        /filamento|pla|petg|abs|tpu|asa|bobina/i.test(pur.description || '') &&
        Number(pur.amount || 0) > 0
      ) {
        const qtyMatch = String(pur.description || '').match(/(\d+)\s*x/i)
        const qty = qtyMatch ? Math.max(1, parseInt(qtyMatch[1], 10)) : 1
        const unit = Number(pur.amount) / qty
        for (let i = 0; i < qty; i++) {
          prices.push(unit)
        }
      }
    }

    if (prices.length === 0) {
      return { avgPrice: 16, samplesCount: 0, hasPurchasesData: false }
    }

    const total = prices.reduce((acc, val) => acc + val, 0)
    return {
      avgPrice: Number((total / prices.length).toFixed(2)),
      samplesCount: prices.length,
      hasPurchasesData: true,
    }
  }, [purchases])

  useEffect(() => {
    if (!calcPriceManualEdited) {
      setCalcPricePerKg(String(averageFilamentPriceInfo.avgPrice))
    }
  }, [averageFilamentPriceInfo.avgPrice, calcPriceManualEdited])

  const financialYearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear()
    const startYear = 2026
    const endYear = Math.max(2030, currentYear + 2)
    const list: number[] = []
    for (let y = startYear; y <= endYear; y++) {
      list.push(y)
    }
    return list
  }, [])

  useEffect(() => {
    if (!purSupplier && suppliers.length > 0) {
      setPurSupplier(suppliers[0].name)
    }
  }, [suppliers, purSupplier])

  useEffect(() => {
    try {
      localStorage.setItem(LS_MATERIALS_KEY, JSON.stringify(materialsList))
    } catch {
      // ignore
    }
  }, [materialsList])

  useEffect(() => {
    try {
      localStorage.setItem(LS_COLORS_KEY, JSON.stringify(colorsList))
    } catch {
      // ignore
    }
  }, [colorsList])

  useEffect(() => {
    try {
      localStorage.setItem(LS_PAYMENT_KEY, JSON.stringify(paymentSettings))
    } catch {
      // ignore
    }
  }, [paymentSettings])

  useEffect(() => {
    try {
      localStorage.setItem(LS_FAIR_SALES_KEY, JSON.stringify(fairSales))
    } catch {
      // ignore
    }
  }, [fairSales])

  useEffect(() => {
    try {
      localStorage.setItem(LS_SIZE_ESTIMATES_KEY, JSON.stringify(savedSizeMap))
    } catch {
      // ignore
    }
  }, [savedSizeMap])

  useEffect(() => {
    try {
      localStorage.setItem(LS_CUSTOMERS_META_KEY, JSON.stringify(customersMetaMap))
    } catch {
      // ignore
    }
  }, [customersMetaMap])

  useEffect(() => {
    try {
      localStorage.setItem(LS_ORDERS_META_KEY, JSON.stringify(ordersMetaMap))
    } catch {
      // ignore
    }
  }, [ordersMetaMap])

  const categoryOptions = useMemo(() => {
    const set = new Set<string>()
    customCategories.forEach((c) => {
      if (c.trim()) set.add(c.trim())
    })
    products.forEach((p) => {
      if (p.category && p.category.trim() && p.category !== 'Personalizados') {
        set.add(p.category.trim())
      }
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'))
  }, [products, customCategories])

  useEffect(() => {
    if (categoryOptions.length > 0 && !newProdCat && !creatingNewCat) {
      setNewProdCat(categoryOptions[0])
    }
  }, [categoryOptions, newProdCat, creatingNewCat])

  const getSubcategoryOptionsForCategory = (categoryName: string): string[] => {
    const set = new Set<string>()
    customSubcategories.forEach((s) => {
      if (s.trim()) set.add(s.trim())
    })
    products.forEach((p) => {
      const sub = getProductSubcat(p)
      if (!sub) return
      if (!categoryName || p.category === categoryName) {
        set.add(sub)
      }
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'))
  }

  const newSubcatOptions = useMemo(
    () => getSubcategoryOptionsForCategory(newProdCat),
    [products, customSubcategories, newProdCat]
  )

  const editSubcatOptions = useMemo(
    () => getSubcategoryOptionsForCategory(editProdCat),
    [products, customSubcategories, editProdCat]
  )

  const selectedCatalogModel = useMemo(
    () => products.find((p) => p.id === selectedModelId) || null,
    [products, selectedModelId]
  )

  const selectedModelTiers = useMemo(() => {
    if (!selectedCatalogModel) return []
    return normalizeTiers(
      selectedCatalogModel.size_estimates || savedSizeMap[selectedCatalogModel.id]
    )
  }, [selectedCatalogModel, savedSizeMap])

  const applyModelCostEstimate = (
    model: CatalogProduct | null,
    tierLabel: string,
    qtyRaw: string
  ) => {
    if (!model) return
    const tiers = normalizeTiers(model.size_estimates || savedSizeMap[model.id])
    const matchedTier =
      tiers.find((t) => t.label === tierLabel) || tiers[1] || tiers[0]
    const unitCost = Math.max(0, Number(matchedTier?.estimatedCost) || 0)
    const qtyNum = Math.max(1, Number(qtyRaw) || 1)
    setOrdCost((unitCost * qtyNum).toFixed(2))
  }

  const handleSelectModelForOrder = (modelId: string) => {
    setSelectedModelId(modelId)
    if (!modelId) return
    const model = products.find((p) => p.id === modelId)
    if (!model) return
    if (!ordProduct.trim()) {
      setOrdProduct(model.name)
    }
    applyModelCostEstimate(model, ordSizeTier, ordQty)
  }

  const refreshData = async () => {
    if (!isSupabaseConfigured || !supabase) return
    const [
      { data: pData },
      { data: oData },
      { data: nData },
      { data: cData },
      { data: sData },
      { data: purData },
      { data: fairData, error: fairError },
      { data: optData, error: optError },
    ] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('news').select('*').order('created_at', { ascending: false }),
      supabase.from('customers').select('*').order('created_at', { ascending: false }),
      supabase.from('suppliers').select('*').order('created_at', { ascending: false }),
      supabase.from('purchases').select('*').order('created_at', { ascending: false }),
      supabase.from('fair_sales').select('*').order('sale_date', { ascending: false }),
      supabase
        .from('catalog_options')
        .select('*')
        .order('created_at', { ascending: true }),
    ])

    if (pData) {
      setProducts(
        (pData as any[]).map((row) => ({
          ...row,
          size_estimates: Array.isArray(row.size_estimates)
            ? normalizeTiers(row.size_estimates)
            : savedSizeMap[row.id]
            ? normalizeTiers(savedSizeMap[row.id])
            : undefined,
        }))
      )
    }
    if (oData) {
      setOrders(
        (oData as any[]).map((row) => {
          const oMeta = ordersMetaMap[row.id] || {}
          return {
            ...row,
            attachments: Array.isArray(row.attachments) ? row.attachments : [],
            items: Array.isArray(row.items) ? row.items : oMeta.items || [],
            total_amount: Number(row.total_amount || 0),
            cost_amount: Number(row.cost_amount || 0),
            deposit_amount: Number(
              row.deposit_amount ?? row.depositAmount ?? oMeta.deposit_amount ?? 0
            ),
          }
        })
      )
    }
    if (nData) setNewsList(nData as NewsItem[])
    if (cData) {
      setCustomers(
        (cData as any[]).map((row) => parseCustomerFieldsFromRow(row, customersMetaMap))
      )
    }
    if (sData) {
      setSuppliers(
        (sData as any[]).map((row) => ({
          id: row.id,
          name: row.name,
          contact: row.contact || '',
          emailOrSite: row.email_or_site || row.emailOrSite || '',
          location: row.location || '',
          articles: Array.isArray(row.articles)
            ? row.articles
            : String(row.specialty || '')
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean),
          notes: row.notes || '',
        }))
      )
    }
    if (purData) {
      setPurchases(
        (purData as any[]).map((row) => ({
          id: row.id,
          supplierName: row.supplier_name || row.supplierName || 'Fornecedor',
          description: row.description,
          amount: Number(row.amount || 0),
          date: row.purchase_date || row.date || getTodayIso(),
          status: row.status === 'Concluída' ? 'Concluída' : 'Pendente',
          lines: Array.isArray(row.lines) ? row.lines : [],
        }))
      )
    }
    if (!fairError && fairData) {
      setFairSales(
        (fairData as any[]).map((row) => ({
          id: row.id,
          fairTitle: row.fair_title || row.fairTitle || 'Feira',
          date: row.sale_date || row.date || getTodayIso(),
          totalSold: Number(row.total_sold ?? row.totalSold ?? 0),
          fairCost: Number(row.fair_cost ?? row.fairCost ?? 0),
          notes: row.notes || undefined,
        }))
      )
    }
    if (!optError && optData && optData.length > 0) {
      const dbMats = (optData as any[])
        .filter((o) => o.kind === 'material')
        .map((o) => String(o.name))
      const dbCols = (optData as any[])
        .filter((o) => o.kind === 'color')
        .map((o) => String(o.name))
      if (dbMats.length > 0) setMaterialsList(dbMats)
      if (dbCols.length > 0) setColorsList(dbCols)
    }
  }

  useEffect(() => {
    if (unlocked) refreshData()
  }, [unlocked])

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault()
    if (pinInput.trim() === EXPECTED_PIN) {
      sessionStorage.setItem('r3dp_gestao_ok', '1')
      setUnlocked(true)
      setPinError(false)
    } else {
      setPinError(true)
    }
  }

  const handleAddMaterialOption = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newMaterialInput.trim()
    if (!clean) return

    if (isSupabaseConfigured && supabase) {
      const { error } = await safeSupabaseInsert(
        'catalog_options',
        { kind: 'material', name: clean },
        false
      )
      if (error && !String(error.message || '').toLowerCase().includes('duplicate')) {
        showToast(`Erro Supabase: ${error.message}`)
        return
      }
    }

    setMaterialsList((prev) => (prev.includes(clean) ? prev : [...prev, clean]))
    setNewMaterialInput('')
    showToast('Material guardado!')
  }

  const handleRemoveMaterialOption = async (mat: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('catalog_options')
        .delete()
        .eq('kind', 'material')
        .eq('name', mat)
      if (error) {
        showToast(`Erro Supabase: ${error.message}`)
        return
      }
    }
    setMaterialsList((prev) => prev.filter((m) => m !== mat))
    showToast('Material removido')
  }

  const handleAddColorOption = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newColorInput.trim()
    if (!clean) return

    if (isSupabaseConfigured && supabase) {
      const { error } = await safeSupabaseInsert(
        'catalog_options',
        { kind: 'color', name: clean },
        false
      )
      if (error && !String(error.message || '').toLowerCase().includes('duplicate')) {
        showToast(`Erro Supabase: ${error.message}`)
        return
      }
    }

    setColorsList((prev) => (prev.includes(clean) ? prev : [...prev, clean]))
    setNewColorInput('')
    showToast('Cor guardada!')
  }

  const handleRemoveColorOption = async (col: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('catalog_options')
        .delete()
        .eq('kind', 'color')
        .eq('name', col)
      if (error) {
        showToast(`Erro Supabase: ${error.message}`)
        return
      }
    }
    setColorsList((prev) => prev.filter((c) => c !== col))
    showToast('Cor removida')
  }

  const activePeriodRange = useMemo(
    () =>
      getPeriodDateRange(finPeriodMode, {
        refDateStr: finReferenceDate,
        year: finYear,
        monthIndex0: finMonthIndex0,
        quarter: finQuarter,
      }),
    [finPeriodMode, finReferenceDate, finYear, finMonthIndex0, finQuarter]
  )

  const periodOrders = useMemo(() => {
    return orders.filter((o) =>
      isDateWithinRange(
        o.created_at || o.due_date,
        activePeriodRange.start,
        activePeriodRange.end
      )
    )
  }, [orders, activePeriodRange])

  const periodFairSales = useMemo(() => {
    return fairSales.filter((f) =>
      isDateWithinRange(f.date, activePeriodRange.start, activePeriodRange.end)
    )
  }, [fairSales, activePeriodRange])

  const periodPurchases = useMemo(() => {
    return purchases.filter((p) =>
      isDateWithinRange(p.date, activePeriodRange.start, activePeriodRange.end)
    )
  }, [purchases, activePeriodRange])

  const metrics = useMemo(() => {
    const pendingOrders = orders.filter((o) => !isOrderFinished(o))
    const inProduction = pendingOrders.filter((o) => o.kanban_stage === 'Em Impressão').length
    const urgentCount = pendingOrders.filter((o) => o.priority === 'Urgente').length
    const quotesCount = pendingOrders.filter((o) => o.kanban_stage === 'Orçamento').length
    const olderThan15Count = pendingOrders.filter((o) => isOrderOlderThan15Days(o)).length

    const finishedOrPartialOrders = periodOrders.filter(
      (o) => getOrderMovementAmount(o) > 0.009
    )

    const ordersBilled = finishedOrPartialOrders.reduce(
      (acc, o) => acc + getOrderMovementAmount(o),
      0
    )
    const fairBilled = periodFairSales.reduce((acc, f) => acc + (f.totalSold || 0), 0)
    const totalBilled = ordersBilled + fairBilled

    const ordersPaid = periodOrders.reduce((acc, o) => acc + getOrderPaidAmount(o), 0)
    const totalReceived = ordersPaid + fairBilled
    const totalPendingReceivable = periodOrders.reduce(
      (acc, o) => acc + getOrderRemainingAmount(o),
      0
    )

    const totalPurchases = periodPurchases.reduce((acc, p) => acc + (p.amount || 0), 0)
    const completedPurchases = periodPurchases
      .filter((p) => p.status === 'Concluída')
      .reduce((acc, p) => acc + (p.amount || 0), 0)
    const pendingPurchases = periodPurchases
      .filter((p) => p.status === 'Pendente')
      .reduce((acc, p) => acc + (p.amount || 0), 0)

    const ordersCosts = periodOrders
      .filter((o) => isOrderFinished(o))
      .reduce((acc, o) => acc + (o.cost_amount || 0), 0)
    const fairCosts = periodFairSales.reduce((acc, f) => acc + (f.fairCost || 0), 0)
    const totalEstimatedCosts = ordersCosts + fairCosts

    const profitMinusPurchases = totalBilled - totalPurchases
    const profitMinusEstimatedCosts = totalBilled - totalEstimatedCosts

    const marginMinusPurchasesPct =
      totalBilled > 0 ? (profitMinusPurchases / totalBilled) * 100 : 0
    const marginMinusEstimatedPct =
      totalBilled > 0 ? (profitMinusEstimatedCosts / totalBilled) * 100 : 0

    return {
      activeCount: pendingOrders.length,
      inProduction,
      urgentCount,
      quotesCount,
      olderThan15Count,
      ordersBilled,
      fairBilled,
      totalBilled,
      totalReceived,
      totalPendingReceivable,
      totalPurchases,
      completedPurchases,
      pendingPurchases,
      ordersCosts,
      fairCosts,
      totalEstimatedCosts,
      profitMinusPurchases,
      profitMinusEstimatedCosts,
      marginMinusPurchasesPct,
      marginMinusEstimatedPct,
      profit: profitMinusEstimatedCosts,
    }
  }, [orders, periodOrders, periodFairSales, periodPurchases])

  const customerStatsMap = useMemo(() => {
    const map: Record<
      string,
      {
        ordersCount: number
        pendingCount: number
        totalAmount: number
        billedAmount: number
      }
    > = {}

    for (const ord of orders) {
      const key = (ord.customer_name || '').trim().toLowerCase()
      if (!key) continue
      if (!map[key]) {
        map[key] = {
          ordersCount: 0,
          pendingCount: 0,
          totalAmount: 0,
          billedAmount: 0,
        }
      }
      map[key].ordersCount += 1
      if (!isOrderFinished(ord)) {
        map[key].pendingCount += 1
      }
      map[key].totalAmount += Number(ord.total_amount || 0)
      map[key].billedAmount += getOrderMovementAmount(ord)
    }

    return map
  }, [orders])

  const receivableOrders = useMemo(() => {
    const q = receivableSearch.trim().toLowerCase()
    return periodOrders
      .filter((o) => getOrderRemainingAmount(o) > 0.009)
      .filter((o) => {
        if (!q) return true
        return (
          o.customer_name.toLowerCase().includes(q) ||
          String(o.order_code || '').toLowerCase().includes(q) ||
          (o.product_name || '').toLowerCase().includes(q)
        )
      })
  }, [periodOrders, receivableSearch])

  const payablePurchases = useMemo(() => {
    return periodPurchases.filter((p) => p.status === 'Pendente')
  }, [periodPurchases])

  const financialMovements = useMemo(() => {
    const entries: Array<{
      id: string
      type: 'inflow' | 'outflow'
      sourceLabel: string
      description: string
      date: string
      monthKey: string
      amount: number
      meta?: string
    }> = []

    periodOrders.forEach((o) => {
      const movAmount = getOrderMovementAmount(o)
      if (movAmount <= 0.009) return

      const finished = isOrderFinished(o)
      const dateStr = (o.created_at || '').slice(0, 10) || o.due_date || '—'
      const paidVal = getOrderPaidAmount(o)
      const remVal = getOrderRemainingAmount(o)

      entries.push({
        id: `fin-ord-${o.id}`,
        type: 'inflow',
        sourceLabel: finished ? 'Encomenda Finalizada' : 'Sinal / Parcial',
        description: `${o.order_code ? `${o.order_code} · ` : ''}${o.customer_name} — ${
          o.product_name || 'Peça 3D'
        }`,
        date: dateStr,
        monthKey: extractMonthKey(dateStr),
        amount: movAmount,
        meta: finished
          ? `${o.payment_status} · Custo: ${Number(o.cost_amount || 0).toFixed(2)} €`
          : `Sinal pago: ${paidVal.toFixed(2)} € · Em falta: ${remVal.toFixed(2)} €`,
      })
    })

    periodFairSales.forEach((f) => {
      entries.push({
        id: `fin-fair-${f.id}`,
        type: 'inflow',
        sourceLabel: 'Feira',
        description: f.fairTitle,
        date: f.date || '—',
        monthKey: extractMonthKey(f.date),
        amount: Number(f.totalSold || 0),
        meta: `Custo feira: ${Number(f.fairCost || 0).toFixed(2)} €`,
      })
    })

    periodPurchases.forEach((p) => {
      entries.push({
        id: `fin-pur-${p.id}`,
        type: 'outflow',
        sourceLabel: 'Compra',
        description: `${p.supplierName} — ${p.description}`,
        date: p.date || '—',
        monthKey: extractMonthKey(p.date),
        amount: Number(p.amount || 0),
        meta: p.status,
      })
    })

    return entries.sort((a, b) => b.date.localeCompare(a.date))
  }, [periodOrders, periodFairSales, periodPurchases])

  const financialMonthOptions = useMemo(() => {
    const set = new Set<string>()
    financialMovements.forEach((m) => {
      if (m.monthKey) set.add(m.monthKey)
    })
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [financialMovements])

  const filteredFinancialMovements = useMemo(() => {
    return financialMovements.filter((m) => {
      if (finMovementFilter !== 'all' && m.type !== finMovementFilter) return false
      if (finMonthFilter !== 'all' && m.monthKey !== finMonthFilter) return false
      return true
    })
  }, [financialMovements, finMovementFilter, finMonthFilter])

  const alerts = useMemo(() => {
    const pendingOrders = orders.filter((o) => !isOrderFinished(o))
    const urgentList = pendingOrders.filter((o) => o.priority === 'Urgente')
    const unpaidList = pendingOrders.filter((o) => getOrderRemainingAmount(o) > 0.009)
    const dueSoonList = pendingOrders.filter((o) => Boolean(o.due_date))
    const pendingPurchasesList = purchases.filter((p) => p.status === 'Pendente')

    return {
      urgentList,
      unpaidList,
      dueSoonList,
      pendingPurchasesList,
    }
  }, [orders, purchases])

  const calcResult = useMemo(() => {
    const pricePerKg = Math.max(0, Number(calcPricePerKg) || 0)
    const grams = Math.max(0, Number(calcGrams) || 0)
    const hours = Math.max(0, Number(calcHours) || 0)
    const minutes = Math.max(0, Number(calcMinutes) || 0)
    const totalMinutes = Math.round(hours * 60 + minutes)
    const totalHours = totalMinutes / 60
    const watts = Math.max(0, Number(calcWatts) || 0)
    const kwhCost = Math.max(0, Number(calcKwhCost) || 0)
    const pieces = Math.max(1, Math.floor(Number(calcPiecesCount) || 1))
    const profitPct = Math.max(0, Number(calcProfitPercent) || 0)
    const customPrice = Math.max(0, Number(calcCustomPrice) || 0)

    const printCost = (grams / 1000) * pricePerKg
    const energyCost = totalHours * (watts / 1000) * kwhCost
    const totalCost = printCost + energyCost
    const salePrice = totalCost * (1 + profitPct / 100)
    const unitCost = totalCost / pieces
    const unitSalePrice = salePrice / pieces

    const customProfitPercent =
      totalCost > 0 ? ((customPrice - totalCost) / totalCost) * 100 : 0
    const customProfitEuro = customPrice - totalCost
    const customUnitSalePrice = customPrice / pieces

    return {
      totalMinutes,
      printCost,
      energyCost,
      totalCost,
      salePrice,
      unitCost,
      unitSalePrice,
      customPrice,
      customProfitPercent,
      customProfitEuro,
      customUnitSalePrice,
    }
  }, [
    calcPricePerKg,
    calcGrams,
    calcHours,
    calcMinutes,
    calcWatts,
    calcKwhCost,
    calcPiecesCount,
    calcProfitPercent,
    calcCustomPrice,
  ])

  const prodFilterCategories = useMemo(() => {
    const set = new Set<string>()
    products.forEach((p) => {
      if (p.category?.trim()) set.add(p.category.trim())
    })
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'))]
  }, [products])

  const prodFilterSubcategories = useMemo(() => {
    const pool =
      prodFilterCat === 'Todas'
        ? products
        : products.filter((p) => p.category === prodFilterCat)
    const set = new Set<string>()
    pool.forEach((p) => {
      const sub = getProductSubcat(p)
      if (sub) set.add(sub)
    })
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'))]
  }, [products, prodFilterCat])

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = prodFilterCat === 'Todas' || p.category === prodFilterCat
      const sub = getProductSubcat(p)
      const matchesSub = prodFilterSubcat === 'Todas' || sub === prodFilterSubcat
      const activeFlag = isProductActive(p)
      const matchesStatus =
        prodFilterStatus === 'Todos' ||
        (prodFilterStatus === 'Ativos' && activeFlag) ||
        (prodFilterStatus === 'Ocultos' && !activeFlag)
      const q = prodFilterText.trim().toLowerCase()
      const matchesText =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.materials_colors || '').toLowerCase().includes(q) ||
        sub.toLowerCase().includes(q)
      return matchesCat && matchesSub && matchesStatus && matchesText
    })
  }, [products, prodFilterCat, prodFilterSubcat, prodFilterStatus, prodFilterText])

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1)
    const startOffset = (firstDay.getDay() + 6) % 7
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate()
    const holidays = getHolidaysForYear(calYear)

    const cells: Array<{
      day: number | null
      dateKey: string | null
      holiday?: string
      deliveries: ManagedOrder[]
      fairs: FairEventItem[]
    }> = []

    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, dateKey: null, deliveries: [], fairs: [] })
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const key = toIsoDateKey(calYear, calMonth, d)
      const dayDeliveries = orders.filter((o) => o.due_date === key)
      const dayFairs = fairs.filter((f) => dateOccursInRange(key, f.startDate, f.endDate))
      cells.push({
        day: d,
        dateKey: key,
        holiday: holidays[key],
        deliveries: dayDeliveries,
        fairs: dayFairs,
      })
    }

    return cells
  }, [calYear, calMonth, orders, fairs])

  const buildOrderMessageText = (
    ord: ManagedOrder,
    template: 'quote' | 'payment' | 'ready'
  ): string => {
    const code = ord.order_code || 'R3DP'
    const piece = ord.product_name || 'peça 3D'
    const total = Number(ord.total_amount || 0).toFixed(2)
    const rem = getOrderRemainingAmount(ord).toFixed(2)
    const payInfo = [
      paymentSettings.mbway ? `MBWay: ${paymentSettings.mbway}` : '',
      paymentSettings.iban ? `IBAN: ${paymentSettings.iban}` : '',
      paymentSettings.holder ? `Titular: ${paymentSettings.holder}` : '',
    ]
      .filter(Boolean)
      .join(' | ')

    if (template === 'payment') {
      const amountLine =
        ord.payment_status === 'Sinal Pago'
          ? `Valor em falta: ${rem} € (de ${total} € totais).`
          : `Total: ${total} €.`
      return `Olá ${ord.customer_name}, tudo bem? Seguem os dados para pagamento da encomenda ${code} (${piece}) — ${amountLine}${
        payInfo ? `\n${payInfo}` : ''
      }${paymentSettings.defaultNote ? `\n${paymentSettings.defaultNote}` : ''}`
    }

    if (template === 'ready') {
      return `Olá ${ord.customer_name}! A tua encomenda ${code} (${piece}) já está pronta. Avisa quando der mais jeito para combinar entrega ou levantamento!`
    }

    return `Olá ${ord.customer_name}! Obrigado pelo contacto com a ${BRAND_CONFIG.name}. Para a encomenda ${code} (${piece}), o valor estimado é ${total} €.${
      payInfo ? `\nDados de pagamento: ${payInfo}` : ''
    }`
  }

  const copyMessageToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      showToast('Mensagem copiada!')
    } catch {
      showToast('Não foi possível copiar automaticamente')
    }
  }

  const openWhatsAppForOrder = (ord: ManagedOrder, text: string) => {
    const digits = (ord.customer_contact || '').replace(/\D+/g, '')
    const encoded = encodeURIComponent(text)
    if (digits) {
      window.open(`https://wa.me/${digits}?text=${encoded}`, '_blank', 'noopener,noreferrer')
    } else {
      window.open(`https://wa.me/?text=${encoded}`, '_blank', 'noopener,noreferrer')
    }
  }

  const uploadImageToBucket = async (
    file: File,
    folder: 'produtos' | 'noticias'
  ): Promise<string | null> => {
    if (!file.type.startsWith('image/')) {
      showToast('Escolhe um ficheiro de imagem válido (JPG, PNG, WEBP...)')
      return null
    }
    if (!isSupabaseConfigured || !supabase) {
      showToast('Supabase não configurado — cola um URL manualmente.')
      return null
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const filePath = `${folder}/${safeName}`

    const { error: uploadError } = await supabase.storage
      .from('r3dp-media')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      })

    if (uploadError) throw uploadError

    const { data } = supabase.storage.from('r3dp-media').getPublicUrl(filePath)
    return data.publicUrl
  }

  const isVideoAttachmentUrl = (url: string): boolean =>
    /\.(mp4|mov|webm|ogg|m4v)(\?|$)/i.test(url)

  const getAttachmentDisplayName = (url: string, idx: number): string => {
    try {
      const clean = decodeURIComponent(url.split('?')[0])
      const tail = clean.split('/').pop() || ''
      const stripped = tail.replace(/^\d+-[a-z0-9]+-/i, '')
      return stripped || `Anexo ${idx + 1}`
    } catch {
      return `Anexo ${idx + 1}`
    }
  }

  const uploadOrderAttachmentToBucket = async (file: File): Promise<string | null> => {
    if (!isSupabaseConfigured || !supabase) {
      showToast('Supabase não configurado para enviar anexos.')
      return null
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || 'bin'
    const baseClean = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 32)
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${baseClean}.${ext}`
    const filePath = `encomendas/${safeName}`

    const { error: uploadError } = await supabase.storage
      .from('r3dp-media')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      })

    if (uploadError) throw uploadError

    const { data } = supabase.storage.from('r3dp-media').getPublicUrl(filePath)
    return data.publicUrl
  }

  const handleNewOrderAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    setUploadingOrdAtt(true)
    try {
      const uploaded: string[] = []
      for (const file of files) {
        const url = await uploadOrderAttachmentToBucket(file)
        if (url) uploaded.push(url)
      }
      if (uploaded.length > 0) {
        setOrdAttachments((prev) => [...prev, ...uploaded])
        showToast(`${uploaded.length} anexo(s) adicionado(s)!`)
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao carregar anexo')
    } finally {
      setUploadingOrdAtt(false)
      e.target.value = ''
    }
  }

  const handleEditOrderAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    setUploadingEditOrdAtt(true)
    try {
      const uploaded: string[] = []
      for (const file of files) {
        const url = await uploadOrderAttachmentToBucket(file)
        if (url) uploaded.push(url)
      }
      if (uploaded.length > 0) {
        setEditOrdAttachments((prev) => [...prev, ...uploaded])
        showToast(`${uploaded.length} anexo(s) adicionado(s)!`)
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao carregar anexo')
    } finally {
      setUploadingEditOrdAtt(false)
      e.target.value = ''
    }
  }

  const handleNewProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingNewImg(true)
    try {
      const url = await uploadImageToBucket(file, 'produtos')
      if (url) {
        setNewProdImg(url)
        showToast('Imagem carregada para o Storage!')
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao carregar imagem')
    } finally {
      setUploadingNewImg(false)
      e.target.value = ''
    }
  }

  const handleEditProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingEditImg(true)
    try {
      const url = await uploadImageToBucket(file, 'produtos')
      if (url) {
        setEditProdImg(url)
        showToast('Nova imagem carregada para o Storage!')
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao carregar imagem')
    } finally {
      setUploadingEditImg(false)
      e.target.value = ''
    }
  }

  const resolveFinalCategory = (
    selectedCat: string,
    creatingNew: boolean,
    newInput: string
  ): string => {
    if (creatingNew) {
      const clean = newInput.trim()
      if (clean) {
        setCustomCategories((prev) => (prev.includes(clean) ? prev : [...prev, clean]))
        return clean
      }
    }
    return selectedCat.trim() || 'Geral'
  }

  const resolveFinalSubcategory = (
    selectedSub: string,
    creatingNew: boolean,
    newInput: string
  ): string | null => {
    if (creatingNew) {
      const clean = newInput.trim()
      if (!clean) return null
      setCustomSubcategories((prev) => (prev.includes(clean) ? prev : [...prev, clean]))
      return clean
    }
    return selectedSub.trim() || null
  }

  const combineColorsString = (selected: string[], extra: string): string => {
    const merged = [
      ...selected.map((c) => c.trim()).filter(Boolean),
      ...extra
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
    ]
    return Array.from(new Set(merged)).join(', ')
  }

  const applySuggestedSizesToTiers = (
    tiers: SizeEstimateTier[],
    baseIndex = 1
  ): SizeEstimateTier[] => {
    const baseVal = tiers[baseIndex]?.sizeCm || '20'
    const [smaller, larger] = suggestIntervalSizesFromBase(baseVal)
    return tiers.map((t, idx) => {
      if (idx === 0) return { ...t, sizeCm: smaller }
      if (idx === 2) return { ...t, sizeCm: larger }
      return t
    })
  }

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProdName.trim()) return
    if (creatingNewCat && !newCatInput.trim()) {
      showToast('Escreve o nome da categoria.')
      return
    }
    setSavingProd(true)

    const finalCategory = resolveFinalCategory(newProdCat, creatingNewCat, newCatInput)
    const subcatValue = resolveFinalSubcategory(
      newProdSubcat,
      creatingNewSubcat,
      newSubcatInput
    )
    const combinedColors = combineColorsString(newProdSelectedColors, newProdExtraColors)
    const combinedMatColors = joinMaterialAndColors(newProdMaterial, combinedColors)
    const normalizedTiers = normalizeTiers(newProdSizeTiers)

    const payload: Record<string, any> = {
      name: newProdName.trim(),
      category: finalCategory,
      subcategory: subcatValue,
      description: newProdDesc.trim() || null,
      materials_colors: combinedMatColors,
      image_url: newProdImg.trim() || null,
      active: newProdActive,
      featured: false,
      size_estimates: normalizedTiers,
    }

    try {
      let createdId = `local-${Date.now()}`
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await safeSupabaseInsert('products', payload, true)
        if (error) throw error
        if (data) {
          createdId = (data as any).id
          setProducts((prev) => [
            {
              ...(data as CatalogProduct),
              subcategory: subcatValue,
              size_estimates: normalizedTiers,
            },
            ...prev,
          ])
        }
      } else {
        setProducts((prev) => [
          {
            id: createdId,
            ...(payload as CatalogProduct),
            created_at: new Date().toISOString(),
          },
          ...prev,
        ])
      }

      setSavedSizeMap((prev) => ({ ...prev, [createdId]: normalizedTiers }))
      setNewProdName('')
      setNewProdCat(finalCategory)
      setCreatingNewCat(false)
      setNewCatInput('')
      setNewProdSubcat('')
      setCreatingNewSubcat(false)
      setNewSubcatInput('')
      setNewProdSelectedColors([])
      setNewProdExtraColors('')
      setNewProdDesc('')
      setNewProdImg('')
      setNewProdSizeTiers(makeDefaultSizeTiers(20))
      setProductsSubView('list')
      showToast('Produto e estimativas de tamanho guardados!')
    } catch (err: any) {
      showToast(err?.message || 'Erro ao guardar produto')
    } finally {
      setSavingProd(false)
    }
  }

  const startEditingProduct = (prod: CatalogProduct) => {
    const parsed = splitMaterialAndColors(prod.materials_colors)
    const rawColors = parsed.colors
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
    const matched = rawColors.filter((c) => colorsList.includes(c))
    const unmatched = rawColors.filter((c) => !colorsList.includes(c))

    setEditingProdId(prod.id)
    setEditProdName(prod.name)
    setEditProdCat(prod.category)
    setEditingCreatingNewCat(false)
    setEditNewCatInput('')
    setEditProdSubcat(getProductSubcat(prod))
    setEditingCreatingNewSubcat(false)
    setEditNewSubcatInput('')
    setEditProdMaterial(parsed.material)
    setEditProdSelectedColors(matched)
    setEditProdExtraColors(unmatched.join(', '))
    setEditProdImg(prod.image_url || '')
    setEditProdDesc(prod.description || '')
    setEditProdActive(isProductActive(prod))
    setEditProdSizeTiers(
      normalizeTiers(prod.size_estimates || savedSizeMap[prod.id])
    )
  }

  const cancelEditingProduct = () => {
    setEditingProdId(null)
    setEditProdName('')
    setEditingCreatingNewCat(false)
    setEditNewCatInput('')
    setEditProdSubcat('')
    setEditingCreatingNewSubcat(false)
    setEditNewSubcatInput('')
    setEditProdMaterial('')
    setEditProdSelectedColors([])
    setEditProdExtraColors('')
    setEditProdImg('')
    setEditProdDesc('')
    setEditProdSizeTiers(makeDefaultSizeTiers(20))
  }

  const handleSaveEditedProduct = async (e: React.FormEvent, prod: CatalogProduct) => {
    e.preventDefault()
    if (!editProdName.trim()) return
    setSavingEditProd(true)

    const finalCategory = resolveFinalCategory(
      editProdCat,
      editingCreatingNewCat,
      editNewCatInput
    )
    const subcatValue = resolveFinalSubcategory(
      editProdSubcat,
      editingCreatingNewSubcat,
      editNewSubcatInput
    )
    const combinedColors = combineColorsString(editProdSelectedColors, editProdExtraColors)
    const combinedMatColors = joinMaterialAndColors(editProdMaterial, combinedColors)
    const normalizedTiers = normalizeTiers(editProdSizeTiers)

    const updatedFields: Record<string, any> = {
      name: editProdName.trim(),
      category: finalCategory,
      subcategory: subcatValue,
      materials_colors: combinedMatColors,
      image_url: editProdImg.trim() || null,
      description: editProdDesc.trim() || null,
      active: editProdActive,
      size_estimates: normalizedTiers,
    }

    try {
      if (isSupabaseConfigured && supabase && !prod.id.startsWith('local-')) {
        const { data, error } = await safeSupabaseUpdate(
          'products',
          prod.id,
          updatedFields,
          true
        )
        if (error) throw error
        setProducts((prev) =>
          prev.map((p) =>
            p.id === prod.id
              ? ({
                  ...(data || p),
                  ...updatedFields,
                } as CatalogProduct)
              : p
          )
        )
      } else {
        setProducts((prev) =>
          prev.map((p) => (p.id === prod.id ? { ...p, ...updatedFields } : p))
        )
      }
      setSavedSizeMap((prev) => ({ ...prev, [prod.id]: normalizedTiers }))
      setEditingProdId(null)
      showToast('Produto atualizado!')
    } catch (err: any) {
      showToast(err?.message || 'Erro ao atualizar produto')
    } finally {
      setSavingEditProd(false)
    }
  }

  const toggleProductActive = async (prod: CatalogProduct) => {
    const nextState = !isProductActive(prod)
    setProducts((prev) =>
      prev.map((p) => (p.id === prod.id ? { ...p, active: nextState } : p))
    )
    if (isSupabaseConfigured && supabase && !prod.id.startsWith('local-')) {
      await safeSupabaseUpdate('products', prod.id, { active: nextState }, false)
    }
    showToast(nextState ? 'Produto visível no site' : 'Produto ocultado do site')
  }

  const handleDeleteProduct = async (prod: CatalogProduct) => {
    setProducts((prev) => prev.filter((p) => p.id !== prod.id))
    if (editingProdId === prod.id) setEditingProdId(null)
    if (isSupabaseConfigured && supabase && !prod.id.startsWith('local-')) {
      await supabase.from('products').delete().eq('id', prod.id)
    }
    showToast('Produto removido')
  }

  const handleNewNewsImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingNewsImg(true)
    try {
      const url = await uploadImageToBucket(file, 'noticias')
      if (url) {
        setNewNewsImg(url)
        showToast('Imagem da notícia carregada!')
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao carregar imagem')
    } finally {
      setUploadingNewsImg(false)
      e.target.value = ''
    }
  }

  const handleEditNewsImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingEditNewsImg(true)
    try {
      const url = await uploadImageToBucket(file, 'noticias')
      if (url) {
        setEditNewsImg(url)
        showToast('Nova imagem da notícia carregada!')
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao carregar imagem')
    } finally {
      setUploadingEditNewsImg(false)
      e.target.value = ''
    }
  }

  const handleAddNews = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNewsTitle.trim() || !newNewsSummary.trim()) return
    setSavingNews(true)

    const createdAtIso = toCreatedAtIsoFromDateInput(newNewsDate)
    const payload: Record<string, any> = {
      title: newNewsTitle.trim(),
      tag: newNewsTag.trim() || 'Novidade',
      summary: newNewsSummary.trim(),
      image_url: newNewsImg.trim() || null,
      active: newNewsActive,
      created_at: createdAtIso,
    }

    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await safeSupabaseInsert('news', payload, true)
        if (!error && data) {
          setNewsList((prev) => [
            {
              ...(data as NewsItem),
              created_at: (data as NewsItem).created_at || createdAtIso,
            },
            ...prev,
          ])
        } else {
          setNewsList((prev) => [
            {
              id: `local-news-${Date.now()}`,
              title: payload.title,
              tag: payload.tag,
              summary: payload.summary,
              image_url: payload.image_url,
              active: payload.active,
              created_at: createdAtIso,
            },
            ...prev,
          ])
        }
      } else {
        setNewsList((prev) => [
          {
            id: `local-news-${Date.now()}`,
            title: payload.title,
            tag: payload.tag,
            summary: payload.summary,
            image_url: payload.image_url,
            active: payload.active,
            created_at: createdAtIso,
          },
          ...prev,
        ])
      }

      setNewNewsTitle('')
      setNewNewsSummary('')
      setNewNewsImg('')
      setNewNewsDate(getTodayIso())
      showToast('Notícia adicionada!')
    } catch (err: any) {
      showToast(err?.message || 'Erro ao guardar notícia')
    } finally {
      setSavingNews(false)
    }
  }

  const startEditingNews = (item: NewsItem) => {
    setEditingNewsId(item.id)
    setEditNewsTitle(item.title || '')
    setEditNewsTag(item.tag || 'Novidade')
    setEditNewsDate(toDateInputValue(item.created_at))
    setEditNewsSummary(item.summary || '')
    setEditNewsImg(item.image_url || '')
    setEditNewsActive(Boolean(item.active))
  }

  const cancelEditingNews = () => {
    setEditingNewsId(null)
    setEditNewsTitle('')
    setEditNewsTag('Novidade')
    setEditNewsDate(getTodayIso())
    setEditNewsSummary('')
    setEditNewsImg('')
    setEditNewsActive(true)
  }

  const handleSaveEditedNews = async (e: React.FormEvent, item: NewsItem) => {
    e.preventDefault()
    if (!editNewsTitle.trim() || !editNewsSummary.trim()) return

    setUpdatingNews(true)
    const nextCreatedAt = toCreatedAtIsoFromDateInput(editNewsDate, item.created_at)
    const updatedPayload: Record<string, any> = {
      title: editNewsTitle.trim(),
      tag: editNewsTag.trim() || 'Novidade',
      summary: editNewsSummary.trim(),
      image_url: editNewsImg.trim() || null,
      active: editNewsActive,
      created_at: nextCreatedAt,
    }

    try {
      if (isSupabaseConfigured && supabase && !item.id.startsWith('local-news-')) {
        const { data, error } = await safeSupabaseUpdate(
          'news',
          item.id,
          updatedPayload,
          true
        )
        if (error) {
          showToast(`Erro ao atualizar notícia: ${error.message}`)
          return
        }
        const finalCreatedAt = (data as NewsItem | null)?.created_at || nextCreatedAt
        setNewsList((prev) =>
          prev.map((n) =>
            n.id === item.id
              ? {
                  ...n,
                  title: updatedPayload.title,
                  tag: updatedPayload.tag,
                  summary: updatedPayload.summary,
                  image_url: updatedPayload.image_url,
                  active: updatedPayload.active,
                  created_at: finalCreatedAt,
                }
              : n
          )
        )
        cancelEditingNews()
        showToast('Notícia e data atualizadas!')
        return
      }

      setNewsList((prev) =>
        prev.map((n) =>
          n.id === item.id
            ? {
                ...n,
                title: updatedPayload.title,
                tag: updatedPayload.tag,
                summary: updatedPayload.summary,
                image_url: updatedPayload.image_url,
                active: updatedPayload.active,
                created_at: nextCreatedAt,
              }
            : n
        )
      )
      cancelEditingNews()
      showToast('Notícia e data atualizadas!')
    } finally {
      setUpdatingNews(false)
    }
  }

  const toggleNewsActive = async (item: NewsItem) => {
    const nextState = !item.active
    setNewsList((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, active: nextState } : n))
    )
    if (isSupabaseConfigured && supabase && !item.id.startsWith('local-news-')) {
      await safeSupabaseUpdate('news', item.id, { active: nextState }, false)
    }
    showToast(nextState ? 'Notícia ativa na Página Inicial' : 'Notícia ocultada')
  }

  const handleDeleteNews = async (item: NewsItem) => {
    setNewsList((prev) => prev.filter((n) => n.id !== item.id))
    if (editingNewsId === item.id) cancelEditingNews()
    if (isSupabaseConfigured && supabase && !item.id.startsWith('local-news-')) {
      await supabase.from('news').delete().eq('id', item.id)
    }
    showToast('Notícia removida')
  }

  const handleSelectExistingCustomerForOrder = (customerId: string) => {
    setSelectedExistingCustomerId(customerId)
    const found = customers.find((c) => c.id === customerId)
    if (found) {
      setOrdCustomer(found.name)
      setOrdContact(buildCustomerSummaryContact(found))
      if (
        found.channel === 'WhatsApp' ||
        found.channel === 'Instagram' ||
        found.channel === 'Site'
      ) {
        setOrdOrigin(found.channel as OrderOrigin)
      }
    }
  }

  const handleAddNewOrderLine = () => {
    const cleanName = newOrdLineProduct.trim() || ordProduct.trim() || 'Peça 3D'
    const qtyNum = Math.max(1, Number(newOrdLineQty) || 1)
    const unitNum = Math.max(0, Number(newOrdLinePrice) || 0)

    const line: OrderLineItem = {
      id: `oline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productName: cleanName,
      qty: qtyNum,
      unitPrice: unitNum,
      notes: newOrdLineNotes.trim() || undefined,
    }

    const nextLines = [...ordLines, line]
    setOrdLines(nextLines)
    const sum = nextLines.reduce((acc, l) => acc + l.qty * l.unitPrice, 0)
    if (sum > 0) setOrdTotal(sum.toFixed(2))
    setNewOrdLineProduct('')
    setNewOrdLineQty('1')
    setNewOrdLinePrice('0')
    setNewOrdLineNotes('')
  }

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ordCustomer.trim() || !ordContact.trim()) return

    let finalProductLabel = ''
    if (ordLines.length > 0) {
      finalProductLabel = ordLines
        .map((l) => `${l.qty}x ${l.productName}`)
        .join(' + ')
    } else {
      const qtyNum = Math.max(1, Number(ordQty) || 1)
      const baseProduct = ordProduct.trim() || selectedCatalogModel?.name || 'Peça 3D'
      const tierSuffix =
        selectedCatalogModel && ordSizeTier
          ? ` (${ordSizeTier}${
              selectedModelTiers.find((t) => t.label === ordSizeTier)?.sizeCm
                ? ` · ${selectedModelTiers.find((t) => t.label === ordSizeTier)?.sizeCm} cm`
                : ''
            })`
          : ''
      finalProductLabel =
        qtyNum > 1
          ? `${qtyNum}x ${baseProduct}${tierSuffix}`
          : `${baseProduct}${tierSuffix}`
    }

    const modelSummaryNote = selectedCatalogModel
      ? `Modelo: ${selectedCatalogModel.name} · Escala: ${ordSizeTier} · Qtd: ${Math.max(
          1,
          Number(ordQty) || 1
        )} · Custo est.: ${(Number(ordCost) || 0).toFixed(2)} €`
      : ''

    const finalDescription =
      [ordDesc.trim(), modelSummaryNote].filter(Boolean).join(' · ') || null

    const linesTotal = ordLines.reduce((acc, l) => acc + l.qty * l.unitPrice, 0)
    const numericTotal =
      ordLines.length > 0 && Number(ordTotal) === 0 ? linesTotal : Number(ordTotal) || 0
    const depositVal =
      ordPaymentStatus === 'Sinal Pago'
        ? Math.min(numericTotal, Math.max(0, Number(ordDepositAmount) || 0))
        : ordPaymentStatus === 'Pago'
        ? numericTotal
        : 0

    const code = getNextSequentialOrderCode(orders)
    const newOrderPayload: Record<string, any> = {
      order_code: code,
      customer_name: ordCustomer.trim(),
      customer_contact: ordContact.trim(),
      origin: ordOrigin,
      is_custom: !selectedCatalogModel,
      product_name: finalProductLabel,
      description: finalDescription,
      attachments: ordAttachments,
      items: ordLines,
      kanban_stage: 'Orçamento' as KanbanStage,
      order_status: 'Ativa' as const,
      payment_status: ordPaymentStatus,
      deposit_amount: depositVal,
      priority: ordPriority,
      due_date: ordDueDate || null,
      total_amount: numericTotal,
      cost_amount: Number(ordCost) || 0,
    }

    let createdId = `ord-${Date.now()}`
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await safeSupabaseInsert('orders', newOrderPayload, true)
      if (error) {
        showToast(`Erro ao criar encomenda: ${error.message}`)
        return
      }
      if (data) {
        createdId = (data as any).id
        setOrders((prev) => [
          {
            ...(data as any),
            attachments: Array.isArray((data as any).attachments)
              ? (data as any).attachments
              : ordAttachments,
            items: Array.isArray((data as any).items)
              ? (data as any).items
              : ordLines,
            total_amount: Number((data as any).total_amount ?? numericTotal),
            cost_amount: Number((data as any).cost_amount ?? 0),
            deposit_amount: Number((data as any).deposit_amount ?? depositVal),
          },
          ...prev,
        ])
      }
    } else {
      setOrders((prev) => [
        {
          id: createdId,
          ...(newOrderPayload as ManagedOrder),
          created_at: new Date().toISOString(),
        },
        ...prev,
      ])
    }

    setOrdersMetaMap((prev) => ({
      ...prev,
      [createdId]: { deposit_amount: depositVal, items: ordLines },
    }))

    setSelectedExistingCustomerId('')
    setSelectedModelId('')
    setOrdSizeTier('Base')
    setOrdCustomer('')
    setOrdContact('')
    setOrdProduct('')
    setOrdQty('1')
    setOrdDesc('')
    setOrdDueDate('')
    setOrdPaymentStatus('Não Pago')
    setOrdDepositAmount('0')
    setOrdTotal('0')
    setOrdCost('0')
    setOrdAttachments([])
    setOrdLines([])
    setShowNewOrder(false)
    showToast(`Encomenda ${code} criada!`)
  }

  const startEditingOrder = (ord: ManagedOrder) => {
    const oMeta = ordersMetaMap[ord.id] || {}
    setEditingOrderId(ord.id)
    setEditOrdCustomer(ord.customer_name)
    setEditOrdContact(ord.customer_contact)
    setEditOrdOrigin(ord.origin)
    setEditOrdProduct(ord.product_name || '')
    setEditOrdDesc(ord.description || '')
    setEditOrdStage(
      (ord.kanban_stage as string) === 'Finalizado' ? 'Pronto' : (ord.kanban_stage as string)
    )
    setEditOrdPayment(ord.payment_status)
    setEditOrdDeposit(String(ord.deposit_amount ?? oMeta.deposit_amount ?? 0))
    setEditOrdPriority(ord.priority)
    setEditOrdDueDate(ord.due_date || '')
    setEditOrdTotal(String(ord.total_amount ?? 0))
    setEditOrdCost(String(ord.cost_amount ?? 0))
    setEditOrdAttachments(
      Array.isArray(ord.attachments)
        ? ord.attachments
            .map((a: any) => (typeof a === 'string' ? a : a?.url || ''))
            .filter(Boolean)
        : []
    )
    setEditOrdLines(
      Array.isArray(ord.items) && ord.items.length > 0 ? ord.items : oMeta.items || []
    )
    setEditLineProduct('')
    setEditLineQty('1')
    setEditLinePrice('0')
  }

  const handleAddEditOrderLine = () => {
    const cleanName = editLineProduct.trim() || 'Peça 3D'
    const qtyNum = Math.max(1, Number(editLineQty) || 1)
    const unitNum = Math.max(0, Number(editLinePrice) || 0)
    const line: OrderLineItem = {
      id: `eline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productName: cleanName,
      qty: qtyNum,
      unitPrice: unitNum,
    }
    const nextLines = [...editOrdLines, line]
    setEditOrdLines(nextLines)
    const sum = nextLines.reduce((acc, l) => acc + l.qty * l.unitPrice, 0)
    if (sum > 0) setEditOrdTotal(sum.toFixed(2))
    setEditLineProduct('')
    setEditLineQty('1')
    setEditLinePrice('0')
  }

  const handleSaveEditedOrder = async (e: React.FormEvent, ord: ManagedOrder) => {
    e.preventDefault()
    if (!editOrdCustomer.trim() || !editOrdContact.trim()) return

    const summaryFromLines =
      editOrdLines.length > 0
        ? editOrdLines.map((l) => `${l.qty}x ${l.productName}`).join(' + ')
        : editOrdProduct.trim() || 'Peça 3D'

    const totalVal = Number(editOrdTotal) || 0
    const depositVal =
      editOrdPayment === 'Sinal Pago'
        ? Math.min(totalVal, Math.max(0, Number(editOrdDeposit) || 0))
        : editOrdPayment === 'Pago'
        ? totalVal
        : 0

    const updatedFields: Record<string, any> = {
      customer_name: editOrdCustomer.trim(),
      customer_contact: editOrdContact.trim(),
      origin: editOrdOrigin,
      product_name: summaryFromLines,
      description: editOrdDesc.trim() || null,
      attachments: editOrdAttachments,
      items: editOrdLines,
      kanban_stage: editOrdStage,
      payment_status: editOrdPayment,
      deposit_amount: depositVal,
      priority: editOrdPriority,
      due_date: editOrdDueDate || null,
      total_amount: totalVal,
      cost_amount: Number(editOrdCost) || 0,
    }

    if (isSupabaseConfigured && supabase && !ord.id.startsWith('ord-')) {
      const { error } = await safeSupabaseUpdate(
        'orders',
        ord.id,
        updatedFields,
        false
      )
      if (error) {
        showToast(`Erro ao atualizar encomenda: ${error.message}`)
        return
      }
    }

    setOrdersMetaMap((prev) => ({
      ...prev,
      [ord.id]: { deposit_amount: depositVal, items: editOrdLines },
    }))
    setOrders((prev) =>
      prev.map((item) => (item.id === ord.id ? { ...item, ...updatedFields } : item))
    )
    setEditingOrderId(null)
    showToast(`Encomenda ${ord.order_code || ''} atualizada!`)
  }

  const handleDeleteOrder = async (ord: ManagedOrder) => {
    const confirmed = window.confirm(
      `Eliminar a encomenda ${ord.order_code || ord.customer_name}? Esta ação não pode ser anulada.`
    )
    if (!confirmed) return

    if (isSupabaseConfigured && supabase && !ord.id.startsWith('ord-')) {
      const { error } = await supabase.from('orders').delete().eq('id', ord.id)
      if (error) {
        showToast(`Erro ao eliminar encomenda: ${error.message}`)
        return
      }
    }

    setOrders((prev) => prev.filter((item) => item.id !== ord.id))
    if (editingOrderId === ord.id) setEditingOrderId(null)
    if (msgModalOrder?.id === ord.id) setMsgModalOrder(null)
    showToast(`Encomenda ${ord.order_code || ''} eliminada!`)
  }

  const toggleOrderFinished = async (ord: ManagedOrder) => {
    const nextFinished = !isOrderFinished(ord)
    const nextStatus = nextFinished ? 'Terminada' : 'Ativa'
    const nextStage =
      !nextFinished && (ord.kanban_stage as string) === 'Finalizado'
        ? 'Pronto'
        : ord.kanban_stage

    setOrders((prev) =>
      prev.map((o) =>
        o.id === ord.id
          ? ({
              ...o,
              order_status: nextStatus,
              kanban_stage: nextStage as KanbanStage,
            } as ManagedOrder)
          : o
      )
    )
    if (isSupabaseConfigured && supabase && !ord.id.startsWith('ord-')) {
      const { error } = await safeSupabaseUpdate(
        'orders',
        ord.id,
        { order_status: nextStatus, kanban_stage: nextStage },
        false
      )
      if (error) {
        showToast(`Erro ao atualizar estado: ${error.message}`)
        return
      }
    }
    showToast(
      nextFinished
        ? 'Encomenda marcada como Finalizada'
        : 'Encomenda movida para Pendentes'
    )
  }

  const updateOrderStage = async (orderId: string, stage: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? ({
              ...o,
              kanban_stage: stage as KanbanStage,
            } as ManagedOrder)
          : o
      )
    )
    if (isSupabaseConfigured && supabase && !orderId.startsWith('ord-')) {
      const { error } = await safeSupabaseUpdate(
        'orders',
        orderId,
        { kanban_stage: stage },
        false
      )
      if (error) {
        showToast(`Erro ao mudar etapa: ${error.message}`)
        return
      }
    }
    showToast(`Etapa atualizada para "${stage}"`)
  }

  const updateOrderPayment = async (
    orderId: string,
    payment: PaymentStatus,
    explicitDeposit?: number
  ) => {
    const target = orders.find((o) => o.id === orderId)
    const total = Number(target?.total_amount || 0)
    const nextDeposit =
      explicitDeposit !== undefined
        ? Math.min(total, Math.max(0, explicitDeposit))
        : payment === 'Pago'
        ? total
        : payment === 'Sinal Pago'
        ? Math.min(total, Math.max(0, Number(target?.deposit_amount || 0)))
        : 0

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, payment_status: payment, deposit_amount: nextDeposit }
          : o
      )
    )
    setOrdersMetaMap((prev) => ({
      ...prev,
      [orderId]: { ...(prev[orderId] || {}), deposit_amount: nextDeposit },
    }))

    if (isSupabaseConfigured && supabase && !orderId.startsWith('ord-')) {
      const { error } = await safeSupabaseUpdate(
        'orders',
        orderId,
        { payment_status: payment, deposit_amount: nextDeposit },
        false
      )
      if (error) {
        showToast(`Erro ao atualizar pagamento: ${error.message}`)
        return
      }
    }
    showToast(
      payment === 'Sinal Pago'
        ? `Sinal registado: ${nextDeposit.toFixed(2)} €`
        : `Pagamento: ${payment}`
    )
  }

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault()
    const summary = buildCustomerSummaryContact({
      phone: custPhone,
      whatsapp: custWhatsapp,
      instagram: custInstagram,
      email: custEmail,
    })
    if (!custName.trim() || !summary) {
      showToast('Preenche o nome e pelo menos um contacto.')
      return
    }

    const extraNotes = [
      custNotes.trim(),
      custChannel ? `Canal: ${custChannel}` : '',
    ]
      .filter(Boolean)
      .join(' · ')

    const payload: Record<string, any> = {
      name: custName.trim(),
      contact: summary,
      phone: custPhone.trim() || null,
      whatsapp: custWhatsapp.trim() || null,
      instagram: custInstagram.trim() || null,
      email: custEmail.trim() || null,
      channel: custChannel,
      notes: extraNotes || null,
    }

    let createdId = `cust-${Date.now()}`
    const createdCustomer: CustomerItem = {
      id: createdId,
      name: custName.trim(),
      contact: summary,
      phone: custPhone.trim() || null,
      whatsapp: custWhatsapp.trim() || null,
      instagram: custInstagram.trim() || null,
      email: custEmail.trim() || null,
      channel: custChannel,
      notes: custNotes.trim() || null,
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await safeSupabaseInsert('customers', payload, true)
      if (error) {
        showToast(`Erro ao guardar cliente na BD: ${error.message}`)
        return
      }
      if (data) {
        createdId = (data as any).id
        createdCustomer.id = createdId
      }
    }

    setCustomersMetaMap((prev) => ({
      ...prev,
      [createdId]: {
        phone: createdCustomer.phone,
        whatsapp: createdCustomer.whatsapp,
        instagram: createdCustomer.instagram,
        email: createdCustomer.email,
        channel: createdCustomer.channel,
        notes: createdCustomer.notes,
      },
    }))
    setCustomers((prev) => [createdCustomer, ...prev])

    setCustName('')
    setCustPhone('')
    setCustWhatsapp('')
    setCustInstagram('')
    setCustEmail('')
    setCustNotes('')
    setShowNewCustomerForm(false)
    showToast('Cliente guardado!')
  }

  const startEditingCustomer = (cust: CustomerItem) => {
    setEditingCustomerId(cust.id)
    setEditCustName(cust.name)
    setEditCustPhone(cust.phone || '')
    setEditCustWhatsapp(cust.whatsapp || '')
    setEditCustInstagram(cust.instagram || '')
    setEditCustEmail(cust.email || '')
    setEditCustChannel(cust.channel || 'WhatsApp')
    setEditCustNotes(cust.notes || '')
  }

  const handleSaveEditedCustomer = async (e: React.FormEvent, cust: CustomerItem) => {
    e.preventDefault()
    const summary =
      buildCustomerSummaryContact({
        phone: editCustPhone,
        whatsapp: editCustWhatsapp,
        instagram: editCustInstagram,
        email: editCustEmail,
        contact: cust.contact,
      }) || cust.contact

    if (!editCustName.trim() || !summary) return

    const extraNotes = [
      editCustNotes.trim(),
      editCustChannel ? `Canal: ${editCustChannel}` : '',
    ]
      .filter(Boolean)
      .join(' · ')

    const dbPayload: Record<string, any> = {
      name: editCustName.trim(),
      contact: summary,
      phone: editCustPhone.trim() || null,
      whatsapp: editCustWhatsapp.trim() || null,
      instagram: editCustInstagram.trim() || null,
      email: editCustEmail.trim() || null,
      channel: editCustChannel,
      notes: extraNotes || null,
    }

    if (isSupabaseConfigured && supabase && !cust.id.startsWith('cust-')) {
      const { error } = await safeSupabaseUpdate(
        'customers',
        cust.id,
        dbPayload,
        false
      )
      if (error) {
        showToast(`Erro ao atualizar cliente: ${error.message}`)
        return
      }
    }

    const stateFields: Partial<CustomerItem> = {
      name: editCustName.trim(),
      contact: summary,
      phone: editCustPhone.trim() || null,
      whatsapp: editCustWhatsapp.trim() || null,
      instagram: editCustInstagram.trim() || null,
      email: editCustEmail.trim() || null,
      channel: editCustChannel,
      notes: editCustNotes.trim() || null,
    }

    setCustomersMetaMap((prev) => ({
      ...prev,
      [cust.id]: { ...stateFields },
    }))
    setCustomers((prev) =>
      prev.map((c) => (c.id === cust.id ? { ...c, ...stateFields } : c))
    )
    setEditingCustomerId(null)
    showToast('Cliente atualizado!')
  }

  const handleDeleteCustomer = async (cust: CustomerItem) => {
    if (isSupabaseConfigured && supabase && !cust.id.startsWith('cust-')) {
      const { error } = await supabase.from('customers').delete().eq('id', cust.id)
      if (error) {
        showToast(`Erro ao eliminar cliente: ${error.message}`)
        return
      }
    }
    setCustomers((prev) => prev.filter((c) => c.id !== cust.id))
    if (editingCustomerId === cust.id) setEditingCustomerId(null)
    showToast('Cliente removido')
  }

  const parseArticles = (raw: string): string[] =>
    Array.from(
      new Set(
        raw
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean)
      )
    )

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supName.trim()) return

    const articlesArr = parseArticles(supArticlesText)
    const extraNotes = [
      supEmailOrSite.trim() ? `Site/Email: ${supEmailOrSite.trim()}` : '',
      supLocation.trim() ? `Local: ${supLocation.trim()}` : '',
      supNotes.trim(),
    ]
      .filter(Boolean)
      .join(' · ')

    const dbPayload: Record<string, any> = {
      name: supName.trim(),
      contact: supContact.trim() || null,
      email_or_site: supEmailOrSite.trim() || null,
      location: supLocation.trim() || null,
      specialty: articlesArr.join(', ') || null,
      articles: articlesArr,
      notes: extraNotes || null,
    }

    const createdSup: SupplierItem = {
      id: `sup-${Date.now()}`,
      name: supName.trim(),
      contact: supContact.trim(),
      emailOrSite: supEmailOrSite.trim(),
      location: supLocation.trim(),
      articles: articlesArr,
      notes: supNotes.trim(),
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await safeSupabaseInsert('suppliers', dbPayload, true)
      if (error) {
        showToast(`Erro ao gravar fornecedor na BD: ${error.message}`)
        return
      }
      if (data) {
        createdSup.id = (data as any).id
      }
    }

    setSuppliers((prev) => [createdSup, ...prev])
    setSupName('')
    setSupContact('')
    setSupEmailOrSite('')
    setSupLocation('')
    setSupArticlesText('')
    setSupNotes('')
    showToast('Fornecedor guardado!')
  }

  const startEditingSupplier = (sup: SupplierItem) => {
    setEditingSupplierId(sup.id)
    setEditSupName(sup.name)
    setEditSupContact(sup.contact || '')
    setEditSupEmailOrSite(sup.emailOrSite || '')
    setEditSupLocation(sup.location || '')
    setEditSupArticlesText((sup.articles || []).join(', '))
    setEditSupNotes(sup.notes || '')
  }

  const handleSaveEditedSupplier = async (e: React.FormEvent, sup: SupplierItem) => {
    e.preventDefault()
    if (!editSupName.trim()) return

    const articlesArr = parseArticles(editSupArticlesText)
    const extraNotes = [
      editSupEmailOrSite.trim() ? `Site/Email: ${editSupEmailOrSite.trim()}` : '',
      editSupLocation.trim() ? `Local: ${editSupLocation.trim()}` : '',
      editSupNotes.trim(),
    ]
      .filter(Boolean)
      .join(' · ')

    const updated: Partial<SupplierItem> = {
      name: editSupName.trim(),
      contact: editSupContact.trim(),
      emailOrSite: editSupEmailOrSite.trim(),
      location: editSupLocation.trim(),
      articles: articlesArr,
      notes: editSupNotes.trim(),
    }

    if (isSupabaseConfigured && supabase && !sup.id.startsWith('sup-')) {
      const { error } = await safeSupabaseUpdate(
        'suppliers',
        sup.id,
        {
          name: updated.name,
          contact: updated.contact || null,
          email_or_site: updated.emailOrSite || null,
          location: updated.location || null,
          specialty: articlesArr.join(', ') || null,
          articles: articlesArr,
          notes: extraNotes || null,
        },
        false
      )
      if (error) {
        showToast(`Erro ao atualizar fornecedor: ${error.message}`)
        return
      }
    }

    setSuppliers((prev) =>
      prev.map((s) => (s.id === sup.id ? { ...s, ...updated } : s))
    )
    setEditingSupplierId(null)
    showToast('Fornecedor atualizado!')
  }

  const handleDeleteSupplier = async (sup: SupplierItem) => {
    if (isSupabaseConfigured && supabase && !sup.id.startsWith('sup-')) {
      const { error } = await supabase.from('suppliers').delete().eq('id', sup.id)
      if (error) {
        showToast(`Erro ao eliminar fornecedor: ${error.message}`)
        return
      }
    }
    setSuppliers((prev) => prev.filter((s) => s.id !== sup.id))
    if (editingSupplierId === sup.id) setEditingSupplierId(null)
    showToast('Fornecedor removido')
  }

  const handleAddPurchaseLine = () => {
    const spoolsNum = Math.max(1, Number(lineSpools) || 1)
    const unitNum = Math.max(0, Number(lineUnitPrice) || 0)

    const isFilament = lineKind === 'filament'
    const cleanLabel = isFilament
      ? lineLabel.trim() || `${lineMaterial} ${lineColor}`.trim() || 'Bobina de filamento'
      : lineLabel.trim() || 'Item / Consumível'

    const item: PurchaseLineItem = {
      id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: isFilament ? 'filament' : 'item',
      label: cleanLabel,
      material: isFilament ? lineMaterial : undefined,
      color: isFilament ? lineColor : undefined,
      spools: spoolsNum,
      unitPrice: unitNum,
    }

    const nextLines = [...purLines, item]
    setPurLines(nextLines)
    const linesSum = nextLines.reduce((acc, l) => acc + l.spools * l.unitPrice, 0)
    if (linesSum > 0) setPurAmount(linesSum.toFixed(2))
    setLineLabel('')
  }

  const handleAddPurchase = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!purDesc.trim() && purLines.length === 0) return

    const supplierLabel = purSupplier.trim() || suppliers[0]?.name || 'Fornecedor'
    const linesSum = purLines.reduce((acc, l) => acc + l.spools * l.unitPrice, 0)
    const numericAmount = Number(purAmount) > 0 ? Number(purAmount) : linesSum
    const finalDesc =
      purDesc.trim() || purLines.map((l) => `${l.spools}x ${l.label}`).join(', ')
    const today = getTodayIso()

    const dbPayload: Record<string, any> = {
      supplier_name: supplierLabel,
      description: finalDesc,
      amount: numericAmount,
      purchase_date: today,
      status: purStatus,
      lines: purLines,
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await safeSupabaseInsert('purchases', dbPayload, true)
      if (error) {
        showToast(`Erro ao gravar compra na BD: ${error.message}`)
        return
      }
      if (data) {
        const created: PurchaseItem = {
          id: (data as any).id,
          supplierName: (data as any).supplier_name || supplierLabel,
          description: (data as any).description,
          amount: Number((data as any).amount || 0),
          date: (data as any).purchase_date || today,
          status: (data as any).status === 'Concluída' ? 'Concluída' : 'Pendente',
          lines: Array.isArray((data as any).lines) ? (data as any).lines : purLines,
        }
        setPurchases((prev) => [created, ...prev])
      }
    } else {
      setPurchases((prev) => [
        {
          id: `pur-${Date.now()}`,
          supplierName: supplierLabel,
          description: finalDesc,
          amount: numericAmount,
          date: today,
          status: purStatus,
          lines: purLines,
        },
        ...prev,
      ])
    }

    setPurDesc('')
    setPurAmount('0')
    setPurLines([])
    setShowNewPurchaseForm(false)
    showToast('Compra registada!')
  }

  const startEditingPurchase = (pur: PurchaseItem) => {
    setEditingPurchaseId(pur.id)
    setEditPurSupplier(pur.supplierName)
    setEditPurDesc(pur.description)
    setEditPurAmount(String(pur.amount ?? 0))
    setEditPurDate(pur.date || '')
    setEditPurStatus(pur.status)
  }

  const handleSaveEditedPurchase = async (e: React.FormEvent, pur: PurchaseItem) => {
    e.preventDefault()
    if (!editPurDesc.trim()) return

    const updatedFields: Partial<PurchaseItem> = {
      supplierName: editPurSupplier.trim() || pur.supplierName,
      description: editPurDesc.trim(),
      amount: Math.max(0, Number(editPurAmount) || 0),
      date: editPurDate || pur.date,
      status: editPurStatus,
    }

    if (isSupabaseConfigured && supabase && !pur.id.startsWith('pur-')) {
      const { error } = await safeSupabaseUpdate(
        'purchases',
        pur.id,
        {
          supplier_name: updatedFields.supplierName,
          description: updatedFields.description,
          amount: updatedFields.amount,
          purchase_date: updatedFields.date,
          status: updatedFields.status,
        },
        false
      )
      if (error) {
        showToast(`Erro ao atualizar compra: ${error.message}`)
        return
      }
    }

    setPurchases((prev) =>
      prev.map((item) => (item.id === pur.id ? { ...item, ...updatedFields } : item))
    )
    setEditingPurchaseId(null)
    showToast('Compra atualizada!')
  }

  const handleDeletePurchase = async (pur: PurchaseItem) => {
    if (isSupabaseConfigured && supabase && !pur.id.startsWith('pur-')) {
      const { error } = await supabase.from('purchases').delete().eq('id', pur.id)
      if (error) {
        showToast(`Erro ao eliminar compra: ${error.message}`)
        return
      }
    }

    setPurchases((prev) => prev.filter((item) => item.id !== pur.id))
    if (editingPurchaseId === pur.id) setEditingPurchaseId(null)
    showToast('Compra eliminada!')
  }

  const handleAddFair = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFairTitle.trim() || !newFairStartDate) return
    const finalEnd = newFairEndDate || newFairStartDate
    setFairs((prev) => [
      ...prev,
      {
        id: `fair-${Date.now()}`,
        title: newFairTitle.trim(),
        startDate: newFairStartDate,
        endDate: finalEnd,
        location: newFairLocation.trim() || undefined,
      },
    ])
    setNewFairTitle('')
    setNewFairLocation('')
    showToast('Feira adicionada ao calendário!')
  }

  const handleAddQuickFairSale = async (e: React.FormEvent) => {
    e.preventDefault()
    const soldNum = Number(quickFairTotal) || 0
    if (!quickFairTitle.trim() || soldNum <= 0) return

    const saleDate = quickFairDate || getTodayIso()
    const costNum = Math.max(0, Number(quickFairCost) || 0)
    const notesVal = quickFairNotes.trim() || undefined

    let createdSale: FairSaleItem = {
      id: `fsale-${Date.now()}`,
      fairTitle: quickFairTitle.trim(),
      date: saleDate,
      totalSold: soldNum,
      fairCost: costNum,
      notes: notesVal,
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await safeSupabaseInsert(
        'fair_sales',
        {
          fair_title: createdSale.fairTitle,
          sale_date: createdSale.date,
          total_sold: createdSale.totalSold,
          fair_cost: createdSale.fairCost,
          notes: createdSale.notes || null,
        },
        true
      )

      if (!error && data) {
        createdSale = {
          id: (data as any).id,
          fairTitle: (data as any).fair_title,
          date: (data as any).sale_date,
          totalSold: Number((data as any).total_sold || 0),
          fairCost: Number((data as any).fair_cost || 0),
          notes: (data as any).notes || undefined,
        }
      }
    }

    setFairSales((prev) => [createdSale, ...prev])
    setQuickFairTitle('')
    setQuickFairTotal('')
    setQuickFairCost('0')
    setQuickFairNotes('')
    showToast('Total da feira registado!')
  }

  const startEditingFairSale = (item: FairSaleItem) => {
    setEditingFairSaleId(item.id)
    setEditFairSaleTitle(item.fairTitle)
    setEditFairSaleTotal(String(item.totalSold))
    setEditFairSaleCost(String(item.fairCost))
    setEditFairSaleNotes(item.notes || '')
  }

  const handleSaveFairSale = async (e: React.FormEvent, id: string) => {
    e.preventDefault()
    const currentItem = fairSales.find((f) => f.id === id)
    if (!currentItem) return

    const updated: FairSaleItem = {
      ...currentItem,
      fairTitle: editFairSaleTitle.trim() || currentItem.fairTitle,
      totalSold: Math.max(0, Number(editFairSaleTotal) || 0),
      fairCost: Math.max(0, Number(editFairSaleCost) || 0),
      notes: editFairSaleNotes.trim() || undefined,
    }

    if (isSupabaseConfigured && supabase && !id.startsWith('fsale-')) {
      const { error } = await safeSupabaseUpdate(
        'fair_sales',
        id,
        {
          fair_title: updated.fairTitle,
          total_sold: updated.totalSold,
          fair_cost: updated.fairCost,
          notes: updated.notes || null,
        },
        false
      )
      if (error) {
        showToast(`Erro ao atualizar feira na BD: ${error.message}`)
        return
      }
    }

    setFairSales((prev) => prev.map((f) => (f.id === id ? updated : f)))
    setEditingFairSaleId(null)
    showToast('Detalhes da feira atualizados!')
  }

  const handleDeleteFairSale = async (item: FairSaleItem) => {
    if (isSupabaseConfigured && supabase && !item.id.startsWith('fsale-')) {
      const { error } = await supabase.from('fair_sales').delete().eq('id', item.id)
      if (error) {
        showToast(`Erro ao eliminar feira na BD: ${error.message}`)
        return
      }
    }
    setFairSales((prev) => prev.filter((x) => x.id !== item.id))
    if (editingFairSaleId === item.id) setEditingFairSaleId(null)
    showToast('Registo de feira removido')
  }

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#f8f9fb] flex items-center justify-center p-4">
        <form
          onSubmit={handleUnlock}
          className="bg-white border border-slate-200 rounded-2xl p-7 max-w-sm w-full space-y-5 shadow-2xs"
        >
          <div className="flex items-center justify-between">
            <Logo className="h-8 w-auto text-slate-900" showSubtext />
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
          </div>

          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Área de Gestão
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Introduz o código de acesso para gerir encomendas, produção e catálogo.
            </p>
          </div>

          {pinError && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
              Código incorreto. Verifica `VITE_GESTAO_PIN` (padrão: `r3dp2026`).
            </p>
          )}

          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Código de acesso..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition"
          >
            Entrar na Gestão
          </button>

          <div className="text-center">
            <Link to="/" className="text-xs text-slate-500 hover:text-slate-800">
              ← Voltar ao site público
            </Link>
          </div>
        </form>
      </div>
    )
  }

  const matchesSearch = (o: ManagedOrder) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      o.customer_name.toLowerCase().includes(q) ||
      String(o.order_code || '').toLowerCase().includes(q) ||
      (o.product_name || '').toLowerCase().includes(q) ||
      o.customer_contact.toLowerCase().includes(q)
    )
  }

  const filteredOrders = orders
    .filter((o) => {
      const finished = isOrderFinished(o)
      if (ordersStatusFilter === 'pending' && finished) return false
      if (ordersStatusFilter === 'finished' && !finished) return false
      return matchesSearch(o)
    })
    .sort((a, b) => {
      if (ordersSortBy === 'customer') {
        return (a.customer_name || '').localeCompare(b.customer_name || '', 'pt')
      }
      if (ordersSortBy === 'price_desc') {
        return Number(b.total_amount || 0) - Number(a.total_amount || 0)
      }
      if (ordersSortBy === 'price_asc') {
        return Number(a.total_amount || 0) - Number(b.total_amount || 0)
      }
      if (ordersSortBy === 'due_date') {
        const da = a.due_date || '9999-12-31'
        const db = b.due_date || '9999-12-31'
        return da.localeCompare(db)
      }
      const ta = Date.parse(String(a.created_at || '')) || 0
      const tb = Date.parse(String(b.created_at || '')) || 0
      return ordersSortBy === 'age_asc' ? tb - ta : ta - tb
    })

  const kanbanOrdersPool = orders.filter((o) => {
    const finished = isOrderFinished(o)
    if (kanbanViewTab === 'active' && finished) return false
    if (kanbanViewTab === 'finished' && !finished) return false
    return matchesSearch(o)
  })

  const filteredCustomers = customers
    .filter((c) => {
      const q = custSearch.trim().toLowerCase()
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.contact.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.whatsapp || '').toLowerCase().includes(q) ||
        (c.instagram || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q)
      )
    })
    .sort((a, b) => {
      const sa = customerStatsMap[(a.name || '').trim().toLowerCase()] || {
        ordersCount: 0,
        pendingCount: 0,
        totalAmount: 0,
        billedAmount: 0,
      }
      const sb = customerStatsMap[(b.name || '').trim().toLowerCase()] || {
        ordersCount: 0,
        pendingCount: 0,
        totalAmount: 0,
        billedAmount: 0,
      }
      if (customersSortBy === 'orders_desc') {
        return sb.ordersCount - sa.ordersCount || a.name.localeCompare(b.name, 'pt')
      }
      if (customersSortBy === 'name') {
        return a.name.localeCompare(b.name, 'pt')
      }
      return (
        sb.billedAmount - sa.billedAmount ||
        sb.totalAmount - sa.totalAmount ||
        a.name.localeCompare(b.name, 'pt')
      )
    })

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('pt-PT', {
    month: 'long',
    year: 'numeric',
  })

  const navBtnClass = (id: ActiveTab) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition text-left w-full ${
      tab === id
        ? 'bg-slate-900 text-white'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

  const currentMessageText = msgModalOrder
    ? buildOrderMessageText(msgModalOrder, msgTemplate)
    : ''

  const renderSizeTiersEditor = (
    tiers: SizeEstimateTier[],
    onChange: (next: SizeEstimateTier[]) => void
  ) => {
    const normalized = normalizeTiers(tiers)
    const [sugSmall, sugLarge] = suggestIntervalSizesFromBase(
      normalized[1]?.sizeCm || '20'
    )

    return (
      <div className="p-4 rounded-2xl border border-slate-200 bg-[#f8f9fb] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-amber-600" />
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Estimativa de Custo por Tamanho (em cm · 3 escalas)
              </div>
              <p className="text-[11px] text-slate-500">
                Define o tamanho base (ex.: 10 cm, 20 cm ou 30 cm) e os outros 2 tamanhos para simular custos.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onChange(applySuggestedSizesToTiers(normalized, 1))}
            className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[11px] font-semibold text-amber-950 shrink-0"
          >
            Sugerir intervalo ({sugSmall} cm / {normalized[1]?.sizeCm || '20'} cm / {sugLarge} cm)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {normalized.map((tier, idx) => (
            <div
              key={`${tier.label}-${idx}`}
              className="p-3 rounded-xl bg-white border border-slate-200 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">{tier.label}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  Escala {idx + 1}/3
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                    Tamanho (cm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={tier.sizeCm}
                    onChange={(e) => {
                      const val = e.target.value
                      onChange(
                        normalized.map((item, i) =>
                          i === idx ? { ...item, sizeCm: val } : item
                        )
                      )
                    }}
                    placeholder="cm"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                    Custo Est. (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={tier.estimatedCost}
                    onChange={(e) => {
                      const val = e.target.value
                      onChange(
                        normalized.map((item, i) =>
                          i === idx ? { ...item, estimatedCost: val } : item
                        )
                      )
                    }}
                    placeholder="0.00"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f8f9fb] text-slate-900 flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 lg:p-5 flex flex-col justify-between gap-5">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <Logo className="h-8 w-auto text-slate-900" showSubtext />
            <Link
              to="/"
              title="Ver site público"
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2.5 mb-1">
              Geral
            </div>
            <button
              type="button"
              onClick={() => setTab('dashboard')}
              className={navBtnClass('dashboard')}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span>Dashboard</span>
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2.5 mb-1">
              Ações Rápidas
            </div>
            <button
              type="button"
              onClick={() => {
                setTab('orders')
                setShowNewOrder(true)
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-slate-950 w-full text-left transition"
            >
              <Plus className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Nova Encomenda</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('customers')
                setShowNewCustomerForm(true)
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-slate-950 w-full text-left transition"
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Novo Cliente</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('purchases')
                setShowNewPurchaseForm(true)
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-slate-950 w-full text-left transition"
            >
              <ShoppingCart className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Nova Compra</span>
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2.5 mb-1">
              Financeiro
            </div>
            <button
              type="button"
              onClick={() => setTab('financial')}
              className={navBtnClass('financial')}
            >
              <Wallet className="w-4 h-4 shrink-0" />
              <span>Financeiro</span>
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2.5 mb-1">
              Comercial
            </div>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={navBtnClass('orders')}
            >
              <ClipboardList className="w-4 h-4 shrink-0" />
              <span>Encomendas</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('customers')}
              className={navBtnClass('customers')}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Clientes</span>
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2.5 mb-1">
              Oficina &amp; Produção
            </div>
            <button
              type="button"
              onClick={() => setTab('kanban')}
              className={navBtnClass('kanban')}
            >
              <Kanban className="w-4 h-4 shrink-0" />
              <span>Produção (Kanban)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('calendar')}
              className={navBtnClass('calendar')}
            >
              <CalendarIcon className="w-4 h-4 shrink-0" />
              <span>Calendário &amp; Feiras</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('calculator')}
              className={navBtnClass('calculator')}
            >
              <Calculator className="w-4 h-4 shrink-0" />
              <span>Calculadora 3D</span>
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2.5 mb-1">
              Inventário &amp; Compras
            </div>
            <button
              type="button"
              onClick={() => setTab('products')}
              className={navBtnClass('products')}
            >
              <Package className="w-4 h-4 shrink-0" />
              <span>Produtos</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('materials')}
              className={navBtnClass('materials')}
            >
              <Palette className="w-4 h-4 shrink-0" />
              <span>Materiais &amp; Cores</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('suppliers')}
              className={navBtnClass('suppliers')}
            >
              <Building2 className="w-4 h-4 shrink-0" />
              <span>Fornecedores</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('purchases')}
              className={navBtnClass('purchases')}
            >
              <ShoppingCart className="w-4 h-4 shrink-0" />
              <span>Compras</span>
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2.5 mb-1">
              Website
            </div>
            <button
              type="button"
              onClick={() => setTab('news')}
              className={navBtnClass('news')}
            >
              <Newspaper className="w-4 h-4 shrink-0" />
              <span>Notícias (Home)</span>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-2">
          <div className="text-[11px] text-slate-500 px-2">
            Estado DB:{' '}
            <span className="font-semibold text-slate-800">
              {isSupabaseConfigured ? 'Supabase Ligado' : 'Modo Local'}
            </span>
          </div>
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao Website</span>
          </Link>
        </div>
      </aside>

      <div className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toast}</span>
          </div>
        )}

        {msgModalOrder && (
          <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 max-w-lg w-full space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Mensagem Pronta · {msgModalOrder.customer_name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {msgModalOrder.order_code || 'R3DP'} · {msgModalOrder.customer_contact}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMsgModalOrder(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setMsgTemplate('quote')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                    msgTemplate === 'quote'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  Orçamento
                </button>
                <button
                  type="button"
                  onClick={() => setMsgTemplate('payment')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                    msgTemplate === 'payment'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  Dados Pagamento
                </button>
                <button
                  type="button"
                  onClick={() => setMsgTemplate('ready')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                    msgTemplate === 'ready'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  Pronto a Levantar
                </button>
              </div>

              <textarea
                rows={5}
                readOnly
                value={currentMessageText}
                className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800"
              />

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => copyMessageToClipboard(currentMessageText)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar Resumo</span>
                </button>
                <button
                  type="button"
                  onClick={() => openWhatsAppForOrder(msgModalOrder, currentMessageText)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <MessageSquareText className="w-3.5 h-3.5" />
                  <span>Abrir WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {attachmentsModalOrder && (
          <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 max-w-3xl w-full max-h-[88vh] overflow-y-auto space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Anexos da Encomenda · {attachmentsModalOrder.order_code || 'R3DP'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {attachmentsModalOrder.customer_name} —{' '}
                    {attachmentsModalOrder.product_name || 'Pedido'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachmentsModalOrder(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {Array.isArray(attachmentsModalOrder.attachments) &&
              attachmentsModalOrder.attachments.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {attachmentsModalOrder.attachments.map((rawAtt: any, idx: number) => {
                    const url = typeof rawAtt === 'string' ? rawAtt : rawAtt?.url
                    const label = getAttachmentDisplayName(url || '', idx)
                    if (!url || brokenMediaUrls[url]) {
                      return (
                        <div
                          key={`${url || 'missing'}-${idx}`}
                          className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 flex flex-col justify-between gap-2"
                        >
                          <div className="h-36 rounded-lg border border-dashed border-amber-300 bg-white/80 flex flex-col items-center justify-center gap-1.5 p-3 text-center text-amber-900">
                            <AlertTriangle className="w-5 h-5 text-amber-600" />
                            <span className="text-xs font-semibold">
                              Anexo em falta ou quebrado
                            </span>
                            <span className="text-[11px] text-amber-800/80 line-clamp-2 break-all">
                              {label}
                            </span>
                          </div>
                          <div className="text-[11px] font-medium text-amber-900 truncate">
                            {label}
                          </div>
                        </div>
                      )
                    }

                    const isVideo = isVideoAttachmentUrl(url)
                    const isImage =
                      !isVideo &&
                      /\.(jpg|jpeg|png|webp|gif|bmp|svg)(\?|$)/i.test(url)

                    return (
                      <div
                        key={`${url}-${idx}`}
                        className="rounded-xl border border-slate-200 bg-[#f8f9fb] p-2.5 flex flex-col justify-between gap-2"
                      >
                        {isVideo ? (
                          <video
                            src={url}
                            controls
                            onError={() => markMediaBroken(url)}
                            className="w-full h-40 rounded-lg object-cover bg-slate-900"
                          />
                        ) : isImage ? (
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="block overflow-hidden rounded-lg bg-white border border-slate-100"
                          >
                            <img
                              src={url}
                              alt={label}
                              onError={() => markMediaBroken(url)}
                              className="w-full h-40 object-cover hover:scale-105 transition"
                            />
                          </a>
                        ) : (
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="h-40 rounded-lg bg-white border border-slate-200 flex flex-col items-center justify-center gap-1.5 text-slate-600 hover:bg-slate-50 p-3 text-center"
                          >
                            <Paperclip className="w-6 h-6 text-amber-600" />
                            <span className="text-xs font-semibold break-all line-clamp-2">
                              {label}
                            </span>
                          </a>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] font-medium text-slate-600 truncate">
                            {label}
                          </span>
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:underline shrink-0"
                          >
                            <span>Abrir</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Esta encomenda não tem anexos associados.
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    const target = attachmentsModalOrder
                    setAttachmentsModalOrder(null)
                    startEditingOrder(target)
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Gerir Anexos na Encomenda</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAttachmentsModalOrder(null)}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar cliente, código, produto..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('orders')
                setShowNewOrder(true)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Encomenda</span>
            </button>
          </div>
        </div>

        {/* DASHBOARD */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">Dashboard</h1>
              <p className="text-sm text-slate-500">
                Centro de operações — Reis 3D Prints
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <h2 className="font-display text-sm font-bold text-slate-900">
                    Central de Alertas
                  </h2>
                </div>
                <span className="text-xs text-slate-500">Atenção rápida</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setOrdersStatusFilter('pending')
                    setTab('orders')
                  }}
                  className="text-left p-3.5 rounded-xl border border-rose-200/80 bg-rose-50/50 hover:bg-rose-50 transition"
                >
                  <div className="text-xs font-bold text-rose-800">Urgentes</div>
                  <div className="text-xl font-display font-bold text-slate-900 mt-1">
                    {alerts.urgentList.length}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Encomendas prioritárias pendentes
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFinSubTab('receivable')
                    setTab('financial')
                  }}
                  className="text-left p-3.5 rounded-xl border border-amber-200/80 bg-amber-50/50 hover:bg-amber-50 transition"
                >
                  <div className="text-xs font-bold text-amber-900">Por Liquidar</div>
                  <div className="text-xl font-display font-bold text-slate-900 mt-1">
                    {alerts.unpaidList.length}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Com saldo ou sinal em aberto
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOrdersStatusFilter('pending')
                    setOrdersSortBy('age_desc')
                    setTab('orders')
                  }}
                  className="text-left p-3.5 rounded-xl border border-orange-200/80 bg-orange-50/50 hover:bg-orange-50 transition"
                >
                  <div className="text-xs font-bold text-orange-900">Com +15 Dias</div>
                  <div className="text-xl font-display font-bold text-slate-900 mt-1">
                    {metrics.olderThan15Count}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Pendentes há mais de 15 dias
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFinSubTab('payable')
                    setTab('financial')
                  }}
                  className="text-left p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition"
                >
                  <div className="text-xs font-bold text-slate-800">A Pagar</div>
                  <div className="text-xl font-display font-bold text-slate-900 mt-1">
                    {alerts.pendingPurchasesList.length}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Compras pendentes a fornecedores
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Encomendas Pendentes
                </span>
                <div className="text-3xl font-display font-bold text-slate-900 mt-2">
                  {metrics.activeCount}
                </div>
                <span className="text-xs text-slate-500 mt-1 block">
                  {metrics.quotesCount} em orçamento
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
                  Em Impressão
                </span>
                <div className="text-3xl font-display font-bold text-slate-900 mt-2">
                  {metrics.inProduction}
                </div>
                <span className="text-xs text-slate-500 mt-1 block">
                  {metrics.urgentCount} urgentes
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Faturado / Recebido
                  </span>
                  <Wallet className="w-4 h-4 text-slate-400" />
                </div>
                <div className="text-2xl sm:text-3xl font-display font-bold text-slate-900 mt-2">
                  {metrics.totalBilled.toFixed(2)} €
                </div>
                <span className="text-xs text-emerald-700 font-medium mt-1 block">
                  Recebido: {metrics.totalReceived.toFixed(2)} €
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Margem Estimada
                  </span>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl sm:text-3xl font-display font-bold text-slate-900 mt-2">
                  {metrics.profit.toFixed(2)} €
                </div>
                <span className="text-xs text-slate-500 mt-1 block">
                  Fechadas/parciais − custos fechados
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-slate-700" />
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Dados de Pagamento (MBWay / Transferência para mensagens prontas)
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    MBWay
                  </label>
                  <input
                    type="text"
                    value={paymentSettings.mbway}
                    onChange={(e) =>
                      setPaymentSettings((prev) => ({ ...prev, mbway: e.target.value }))
                    }
                    placeholder="Ex: 912 345 678"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    IBAN
                  </label>
                  <input
                    type="text"
                    value={paymentSettings.iban}
                    onChange={(e) =>
                      setPaymentSettings((prev) => ({ ...prev, iban: e.target.value }))
                    }
                    placeholder="PT50 0000..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Titular
                  </label>
                  <input
                    type="text"
                    value={paymentSettings.holder}
                    onChange={(e) =>
                      setPaymentSettings((prev) => ({ ...prev, holder: e.target.value }))
                    }
                    placeholder="Reis 3D Prints"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* FINANCEIRO */}
        {tab === 'financial' && (
          <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Financeiro
                </h1>
                <p className="text-sm text-slate-500">
                  Encomendas finalizadas ou com sinal pago e feiras — intervalo ativo:{' '}
                  <span className="font-semibold text-slate-700">
                    {activePeriodRange.label}
                  </span>
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      ['week', 'Semana'],
                      ['month', 'Mês'],
                      ['quarter', 'Trimestre'],
                      ['year', 'Ano completo'],
                    ] as const
                  ).map(([modeId, modeLabel]) => (
                    <button
                      key={modeId}
                      type="button"
                      onClick={() => setFinPeriodMode(modeId)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                        finPeriodMode === modeId
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {modeLabel}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {finPeriodMode === 'week' && (
                    <input
                      type="date"
                      min="2026-01-01"
                      value={finReferenceDate}
                      onChange={(e) => {
                        if (e.target.value) setFinReferenceDate(e.target.value)
                      }}
                      className="px-2.5 py-1 rounded-xl border border-slate-200 text-xs font-medium text-slate-700"
                    />
                  )}

                  {finPeriodMode === 'month' && (
                    <>
                      <select
                        value={finMonthIndex0}
                        onChange={(e) => setFinMonthIndex0(Number(e.target.value))}
                        className="px-2.5 py-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
                      >
                        {Array.from({ length: 12 }, (_, idx) => {
                          const label = new Date(2026, idx, 1).toLocaleDateString('pt-PT', {
                            month: 'long',
                          })
                          return (
                            <option key={idx} value={idx} className="capitalize">
                              {label}
                            </option>
                          )
                        })}
                      </select>
                      <select
                        value={finYear}
                        onChange={(e) => setFinYear(Number(e.target.value))}
                        className="px-2.5 py-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
                      >
                        {financialYearOptions.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                    </>
                  )}

                  {finPeriodMode === 'quarter' && (
                    <>
                      <select
                        value={finQuarter}
                        onChange={(e) =>
                          setFinQuarter(Number(e.target.value) as 1 | 2 | 3 | 4)
                        }
                        className="px-2.5 py-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
                      >
                        <option value={1}>T1 (Jan–Mar)</option>
                        <option value={2}>T2 (Abr–Jun)</option>
                        <option value={3}>T3 (Jul–Set)</option>
                        <option value={4}>T4 (Out–Dez)</option>
                      </select>
                      <select
                        value={finYear}
                        onChange={(e) => setFinYear(Number(e.target.value))}
                        className="px-2.5 py-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
                      >
                        {financialYearOptions.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                    </>
                  )}

                  {finPeriodMode === 'year' && (
                    <select
                      value={finYear}
                      onChange={(e) => setFinYear(Number(e.target.value))}
                      className="px-2.5 py-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
                    >
                      {financialYearOptions.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-2xl p-1.5">
              {(
                [
                  ['overview', 'Resumo'],
                  ['receivable', `A Receber (${receivableOrders.length})`],
                  ['payable', `A Pagar (${payablePurchases.length})`],
                  ['expenses', 'Despesas'],
                  ['movements', 'Movimentos'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFinSubTab(id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                    finSubTab === id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {finSubTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Total Faturado (Fechadas / Parciais)
                      </span>
                      <Wallet className="w-4 h-4 text-slate-500" />
                    </div>
                    <div className="text-3xl font-display font-bold text-slate-900">
                      {metrics.totalBilled.toFixed(2)} €
                    </div>
                    <div className="text-xs text-slate-500 space-y-0.5 pt-1 border-t border-slate-100">
                      <div className="flex justify-between">
                        <span>Encomendas (finalizadas/sinal):</span>
                        <span className="font-semibold text-slate-700">
                          {metrics.ordersBilled.toFixed(2)} €
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Feiras:</span>
                        <span className="font-semibold text-slate-700">
                          {metrics.fairBilled.toFixed(2)} €
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Recebido / Por receber:</span>
                        <span className="font-semibold text-emerald-700">
                          {metrics.totalReceived.toFixed(2)} €{' '}
                          <span className="text-amber-700">
                            / {metrics.totalPendingReceivable.toFixed(2)} €
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Fluxo Caixa (Faturado − Compras)
                      </span>
                      <ShoppingCart className="w-4 h-4 text-slate-600" />
                    </div>
                    <div
                      className={`text-3xl font-display font-bold ${
                        metrics.profitMinusPurchases >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {metrics.profitMinusPurchases.toFixed(2)} €
                    </div>
                    <div className="text-xs text-slate-500 space-y-0.5 pt-1 border-t border-slate-100">
                      <div className="flex justify-between">
                        <span>Faturado:</span>
                        <span className="font-semibold text-slate-700">
                          {metrics.totalBilled.toFixed(2)} €
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Total compras:</span>
                        <span className="font-semibold text-rose-700">
                          −{metrics.totalPurchases.toFixed(2)} €
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Margem face ao faturado:</span>
                        <span className="font-semibold text-slate-800">
                          {metrics.marginMinusPurchasesPct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                        Margem Peças (Faturado − Custos Peças)
                      </span>
                      <TrendingUp className="w-4 h-4 text-amber-700" />
                    </div>
                    <div
                      className={`text-3xl font-display font-bold ${
                        metrics.profitMinusEstimatedCosts >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {metrics.profitMinusEstimatedCosts.toFixed(2)} €
                    </div>
                    <div className="text-xs text-slate-500 space-y-0.5 pt-1 border-t border-slate-100">
                      <div className="flex justify-between">
                        <span>Custos encomendas finalizadas:</span>
                        <span className="font-semibold text-slate-700">
                          {metrics.ordersCosts.toFixed(2)} €
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Custos feiras:</span>
                        <span className="font-semibold text-slate-700">
                          {metrics.fairCosts.toFixed(2)} €
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Margem face ao faturado:</span>
                        <span className="font-semibold text-slate-800">
                          {metrics.marginMinusEstimatedPct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Recebido (incl. Sinais &amp; Feiras)
                    </div>
                    <div className="text-2xl font-display font-bold text-emerald-700 mt-1">
                      {metrics.totalReceived.toFixed(2)} €
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                      A Receber (Em Falta)
                    </div>
                    <div className="text-2xl font-display font-bold text-amber-800 mt-1">
                      {metrics.totalPendingReceivable.toFixed(2)} €
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                      A Pagar (Compras Pendentes)
                    </div>
                    <div className="text-2xl font-display font-bold text-rose-700 mt-1">
                      {metrics.pendingPurchases.toFixed(2)} €
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Custo Médio Filamento (Compras)
                    </div>
                    <div className="text-2xl font-display font-bold text-slate-900 mt-1">
                      {averageFilamentPriceInfo.avgPrice.toFixed(2)} €/kg
                    </div>
                  </div>
                </div>
              </div>
            )}

            {finSubTab === 'receivable' && (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      A Receber ({receivableOrders.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Saldo em falta: {metrics.totalPendingReceivable.toFixed(2)} €
                    </p>
                  </div>
                  <input
                    type="text"
                    value={receivableSearch}
                    onChange={(e) => setReceivableSearch(e.target.value)}
                    placeholder="Pesquisar cliente, código ou peça..."
                    className="w-full sm:w-72 px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[780px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <th className="py-3 px-3">Código / Cliente</th>
                        <th className="py-3 px-3">Peça</th>
                        <th className="py-3 px-3">Estado</th>
                        <th className="py-3 px-3 text-right">Total</th>
                        <th className="py-3 px-3 text-right">Recebido / Sinal</th>
                        <th className="py-3 px-3 text-right">Em Falta</th>
                        <th className="py-3 px-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {receivableOrders.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 px-3 text-center text-xs text-slate-500"
                          >
                            Não há valores em falta a receber neste período.
                          </td>
                        </tr>
                      ) : (
                        receivableOrders.map((ord) => {
                          const paidVal = getOrderPaidAmount(ord)
                          const remVal = getOrderRemainingAmount(ord)
                          return (
                            <tr key={ord.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-3">
                                <div className="font-semibold text-slate-900">
                                  {ord.customer_name}
                                </div>
                                <div className="text-xs text-slate-500 font-mono">
                                  {ord.order_code || 'R3DP-0001'}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-xs text-slate-700">
                                {ord.product_name || 'Peça 3D'}
                              </td>
                              <td className="py-3 px-3">
                                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800">
                                  {ord.payment_status}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right font-semibold text-slate-900">
                                {Number(ord.total_amount || 0).toFixed(2)} €
                              </td>
                              <td className="py-3 px-3 text-right text-xs font-semibold text-emerald-700">
                                {paidVal.toFixed(2)} €
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-amber-800">
                                {remVal.toFixed(2)} €
                              </td>
                              <td className="py-3 px-3 text-right whitespace-nowrap space-x-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMsgModalOrder(ord)
                                    setMsgTemplate('payment')
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  MBWay / Msg
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateOrderPayment(ord.id, 'Pago')}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold"
                                >
                                  Marcar Pago
                                </button>
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {finSubTab === 'payable' && (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      A Pagar ({payablePurchases.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Compras a fornecedores pendentes: {metrics.pendingPurchases.toFixed(2)} €
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('purchases')
                      setShowNewPurchaseForm(true)
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    + Nova Compra
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[680px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <th className="py-3 px-3">Data</th>
                        <th className="py-3 px-3">Fornecedor</th>
                        <th className="py-3 px-3">Descrição</th>
                        <th className="py-3 px-3 text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {payablePurchases.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-8 px-3 text-center text-xs text-slate-500"
                          >
                            Não existem compras pendentes a pagar neste período.
                          </td>
                        </tr>
                      ) : (
                        payablePurchases.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-3 font-mono text-xs text-slate-500">
                              {p.date}
                            </td>
                            <td className="py-3 px-3 font-semibold text-slate-900">
                              {p.supplierName}
                            </td>
                            <td className="py-3 px-3 text-slate-700">{p.description}</td>
                            <td className="py-3 px-3 text-right font-bold text-rose-700">
                              {p.amount.toFixed(2)} €
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {finSubTab === 'expenses' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Compras a Fornecedores (Saída Real)
                    </div>
                    <div className="text-2xl font-display font-bold text-slate-900 mt-1">
                      {metrics.totalPurchases.toFixed(2)} €
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Inclui bobinas, peças e consumíveis comprados
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                      Custos das Peças Finalizadas (Slicer)
                    </div>
                    <div className="text-2xl font-display font-bold text-slate-900 mt-1">
                      {metrics.totalEstimatedCosts.toFixed(2)} €
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Encomendas: {metrics.ordersCosts.toFixed(2)} € · Feiras:{' '}
                      {metrics.fairCosts.toFixed(2)} € (referência unitária, não soma às compras)
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Custos de Feiras
                    </div>
                    <div className="text-2xl font-display font-bold text-slate-900 mt-1">
                      {metrics.fairCosts.toFixed(2)} €
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[740px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <th className="py-3 px-4">Data</th>
                        <th className="py-3 px-4">Tipo</th>
                        <th className="py-3 px-4">Fornecedor / Origem</th>
                        <th className="py-3 px-4">Descrição</th>
                        <th className="py-3 px-4 text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {periodPurchases.map((p) => (
                        <tr key={`exp-pur-${p.id}`} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono text-xs text-slate-500">
                            {p.date}
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-800">
                              Compra ({p.status})
                            </span>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {p.supplierName}
                          </td>
                          <td className="py-3 px-4 text-slate-700">{p.description}</td>
                          <td className="py-3 px-4 text-right font-bold text-rose-700">
                            {p.amount.toFixed(2)} €
                          </td>
                        </tr>
                      ))}
                      {periodOrders
                        .filter((o) => isOrderFinished(o) && Number(o.cost_amount || 0) > 0)
                        .map((o) => (
                          <tr key={`exp-ord-${o.id}`} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-mono text-xs text-slate-500">
                              {(o.created_at || '').slice(0, 10) || o.due_date || '—'}
                            </td>
                            <td className="py-3 px-4">
                              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800">
                                Custo Peça (Ref. Slicer)
                              </span>
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900">
                              {o.customer_name}
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              {o.product_name || 'Peça 3D'}
                              {o.description ? ` · ${o.description}` : ''}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-sky-800">
                              {Number(o.cost_amount || 0).toFixed(2)} €
                            </td>
                          </tr>
                        ))}
                      {periodFairSales
                        .filter((f) => f.fairCost > 0)
                        .map((f) => (
                          <tr key={`exp-fair-${f.id}`} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-mono text-xs text-slate-500">
                              {f.date}
                            </td>
                            <td className="py-3 px-4">
                              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800">
                                Custo Feira
                              </span>
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900">
                              {f.fairTitle}
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              {f.notes || 'Despesa associada à feira'}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-amber-800">
                              {f.fairCost.toFixed(2)} €
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {finSubTab === 'movements' && (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Movimentos
                    </h2>
                    <p className="text-xs text-slate-500">
                      Encomendas entram quando finalizadas ou pagas parcialmente ·{' '}
                      {filteredFinancialMovements.length} registo(s)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
                      {(
                        [
                          ['all', 'Todos'],
                          ['inflow', 'Entradas'],
                          ['outflow', 'Compras'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setFinMovementFilter(id)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                            finMovementFilter === id
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <select
                      value={finMonthFilter}
                      onChange={(e) => setFinMonthFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                    >
                      <option value="all">Todos os meses</option>
                      {financialMonthOptions.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[700px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <th className="py-3 px-3">Data</th>
                        <th className="py-3 px-3">Tipo</th>
                        <th className="py-3 px-3">Descrição</th>
                        <th className="py-3 px-3">Detalhe</th>
                        <th className="py-3 px-3 text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredFinancialMovements.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-6 px-3 text-center text-xs text-slate-500"
                          >
                            Sem movimentos contabilizados para os filtros selecionados.
                          </td>
                        </tr>
                      ) : (
                        filteredFinancialMovements.map((m) => (
                          <tr key={m.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-3 font-mono text-xs text-slate-600">
                              {m.date}
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                                  m.type === 'inflow'
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-rose-50 text-rose-800'
                                }`}
                              >
                                {m.sourceLabel}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-medium text-slate-900">
                              {m.description}
                            </td>
                            <td className="py-3 px-3 text-xs text-slate-500">
                              {m.meta || '—'}
                            </td>
                            <td
                              className={`py-3 px-3 text-right font-bold ${
                                m.type === 'inflow'
                                  ? 'text-emerald-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {m.type === 'inflow' ? '+' : '−'}
                              {m.amount.toFixed(2)} €
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ENCOMENDAS */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Encomendas &amp; Pedidos Personalizados
                </h1>
                <p className="text-sm text-slate-500">
                  {filteredOrders.length} encomendas na vista atual ·{' '}
                  <span className="font-semibold text-orange-800">
                    {metrics.olderThan15Count} com +15 dias
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewOrder(!showNewOrder)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {showNewOrder ? 'Fechar Formulário' : '+ Nova Encomenda'}
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOrdersStatusFilter('pending')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                    ordersStatusFilter === 'pending'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Pendentes ({orders.filter((o) => !isOrderFinished(o)).length})
                </button>
                <button
                  type="button"
                  onClick={() => setOrdersStatusFilter('finished')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                    ordersStatusFilter === 'finished'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Finalizadas ({orders.filter((o) => isOrderFinished(o)).length})
                </button>
                <button
                  type="button"
                  onClick={() => setOrdersStatusFilter('all')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                    ordersStatusFilter === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Todas ({orders.length})
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-500">Ordenar por:</label>
                <select
                  value={ordersSortBy}
                  onChange={(e) => setOrdersSortBy(e.target.value as OrdersSortField)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  <option value="age_desc">Antiguidade (mais antigas primeiro)</option>
                  <option value="age_asc">Antiguidade (mais recentes primeiro)</option>
                  <option value="customer">Cliente (A → Z)</option>
                  <option value="price_desc">Preço (maior → menor)</option>
                  <option value="price_asc">Preço (menor → maior)</option>
                  <option value="due_date">Data pedida / entrega</option>
                </select>
              </div>
            </div>

            {showNewOrder && (
              <form
                onSubmit={handleCreateOrder}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-xs font-bold text-slate-700">
                    Próximo código sequencial:{' '}
                    <span className="font-mono text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md">
                      {getNextSequentialOrderCode(orders)}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Cliente Existente (opcional)
                    </label>
                    <select
                      value={selectedExistingCustomerId}
                      onChange={(e) => handleSelectExistingCustomerForOrder(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50"
                    >
                      <option value="">
                        Selecionar cliente existente (ou preencher novo abaixo)...
                      </option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({buildCustomerSummaryContact(c)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Nome do Cliente *
                    </label>
                    <input
                      type="text"
                      required
                      value={ordCustomer}
                      onChange={(e) => setOrdCustomer(e.target.value)}
                      placeholder="Ex: João Silva"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Contacto *
                    </label>
                    <input
                      type="text"
                      required
                      value={ordContact}
                      onChange={(e) => setOrdContact(e.target.value)}
                      placeholder="WhatsApp / @Instagram / Email"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Origem
                    </label>
                    <select
                      value={ordOrigin}
                      onChange={(e) => setOrdOrigin(e.target.value as OrderOrigin)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Instagram">Instagram</option>
                      <option value="Site">Site</option>
                      <option value="Outro">Outro</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Modelo do Catálogo (opcional)
                    </label>
                    <select
                      value={selectedModelId}
                      onChange={(e) => handleSelectModelForOrder(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50"
                    >
                      <option value="">Sem modelo fixo (manual / personalizado)</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.category})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Tamanho / Escala do Modelo
                    </label>
                    <select
                      value={ordSizeTier}
                      onChange={(e) => {
                        const nextTier = e.target.value
                        setOrdSizeTier(nextTier)
                        applyModelCostEstimate(selectedCatalogModel, nextTier, ordQty)
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      {selectedCatalogModel
                        ? selectedModelTiers.map((t) => (
                            <option key={t.label} value={t.label}>
                              {t.label}
                              {t.sizeCm ? ` (${t.sizeCm} cm)` : ''} · Custo est.:{' '}
                              {Number(t.estimatedCost || 0).toFixed(2)} €
                            </option>
                          ))
                        : ['Menor', 'Base', 'Maior'].map((lbl) => (
                            <option key={lbl} value={lbl}>
                              {lbl}
                            </option>
                          ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Peça / Produto Rápido
                    </label>
                    <input
                      type="text"
                      value={ordProduct}
                      onChange={(e) => setOrdProduct(e.target.value)}
                      placeholder="Ex: Suporte comando"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Quantidade (un.)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={ordQty}
                      onChange={(e) => {
                        const nextQty = e.target.value
                        setOrdQty(nextQty)
                        applyModelCostEstimate(selectedCatalogModel, ordSizeTier, nextQty)
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Data Pedida / Entrega
                    </label>
                    <input
                      type="date"
                      value={ordDueDate}
                      onChange={(e) => setOrdDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Prioridade
                    </label>
                    <select
                      value={ordPriority}
                      onChange={(e) => setOrdPriority(e.target.value as OrderPriority)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="Normal">Normal</option>
                      <option value="Urgente">Urgente</option>
                      <option value="Baixa">Baixa</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Valor de Venda (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={ordTotal}
                      onChange={(e) => setOrdTotal(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Custo Slicer (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={ordCost}
                      onChange={(e) => setOrdCost(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Estado de Pagamento
                    </label>
                    <select
                      value={ordPaymentStatus}
                      onChange={(e) =>
                        setOrdPaymentStatus(e.target.value as PaymentStatus)
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="Não Pago">Não Pago</option>
                      <option value="Sinal Pago">Sinal Pago</option>
                      <option value="Pago">Pago</option>
                    </select>
                  </div>

                  {ordPaymentStatus === 'Sinal Pago' && (
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-1">
                        Valor do Sinal Pago (€)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={ordDepositAmount}
                        onChange={(e) => setOrdDepositAmount(e.target.value)}
                        placeholder="Ex: 10.00"
                        className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/50 text-sm font-semibold"
                      />
                    </div>
                  )}

                  <div
                    className={
                      ordPaymentStatus === 'Sinal Pago'
                        ? 'sm:col-span-1'
                        : 'sm:col-span-2'
                    }
                  >
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Notas (cor, filamento, medidas...)
                    </label>
                    <input
                      type="text"
                      value={ordDesc}
                      onChange={(e) => setOrdDesc(e.target.value)}
                      placeholder="Ex: PLA Matte preto, 20 cm..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Anexos / Referências da Encomenda (fotos, vídeos, STL, PDF...)
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-amber-600" />
                      <span>
                        {uploadingOrdAtt ? 'A carregar...' : '+ Anexar Ficheiros'}
                      </span>
                      <input
                        type="file"
                        multiple
                        onChange={handleNewOrderAttachmentUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {ordAttachments.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {ordAttachments.map((url, idx) => {
                        const isVideo = isVideoAttachmentUrl(url)
                        const isImage =
                          !isVideo &&
                          /\.(jpg|jpeg|png|webp|gif|bmp|svg)(\?|$)/i.test(url)
                        const label = getAttachmentDisplayName(url, idx)
                        const isBroken = Boolean(brokenMediaUrls[url])
                        return (
                          <div
                            key={`${url}-${idx}`}
                            className={`relative rounded-xl border p-1.5 space-y-1 ${
                              isBroken
                                ? 'border-amber-300 bg-amber-50/60'
                                : 'border-slate-200 bg-[#f8f9fb]'
                            }`}
                          >
                            {isBroken ? (
                              <div className="h-24 rounded-lg bg-white border border-dashed border-amber-300 flex flex-col items-center justify-center p-2 text-center text-amber-900">
                                <AlertTriangle className="w-4 h-4 text-amber-600 mb-1" />
                                <span className="text-[10px] font-semibold">
                                  Anexo em falta/quebrado
                                </span>
                              </div>
                            ) : isVideo ? (
                              <video
                                src={url}
                                onError={() => markMediaBroken(url)}
                                className="w-full h-24 rounded-lg object-cover bg-slate-900"
                              />
                            ) : isImage ? (
                              <a href={url} target="_blank" rel="noreferrer">
                                <img
                                  src={url}
                                  alt={label}
                                  onError={() => markMediaBroken(url)}
                                  className="w-full h-24 rounded-lg object-cover"
                                />
                              </a>
                            ) : (
                              <a
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className="h-24 rounded-lg bg-white border border-slate-200 flex flex-col items-center justify-center p-2 text-center"
                              >
                                <Paperclip className="w-4 h-4 text-amber-600 mb-1" />
                                <span className="text-[10px] font-semibold text-slate-700 line-clamp-2 break-all">
                                  {label}
                                </span>
                              </a>
                            )}
                            <div className="flex items-center justify-between gap-1 px-0.5">
                              <a
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[10px] font-semibold text-slate-700 hover:underline truncate"
                              >
                                {label}
                              </a>
                              <button
                                type="button"
                                onClick={() =>
                                  setOrdAttachments((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                title="Remover anexo"
                                className="text-slate-400 hover:text-rose-600 shrink-0"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Linhas de produtos diferentes na encomenda (opcional)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={newOrdLineProduct}
                      onChange={(e) => setNewOrdLineProduct(e.target.value)}
                      placeholder="Produto / peça"
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <input
                      type="number"
                      min="1"
                      value={newOrdLineQty}
                      onChange={(e) => setNewOrdLineQty(e.target.value)}
                      placeholder="Qtd"
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={newOrdLinePrice}
                      onChange={(e) => setNewOrdLinePrice(e.target.value)}
                      placeholder="Preço un. (€)"
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      value={newOrdLineNotes}
                      onChange={(e) => setNewOrdLineNotes(e.target.value)}
                      placeholder="Cor / detalhe"
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddNewOrderLine}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold"
                    >
                      + Linha
                    </button>
                  </div>

                  {ordLines.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {ordLines.map((l) => (
                        <span
                          key={l.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-950"
                        >
                          <span>
                            {l.qty}x {l.productName} ({(l.qty * l.unitPrice).toFixed(2)} €)
                            {l.notes ? ` · ${l.notes}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setOrdLines((prev) => prev.filter((x) => x.id !== l.id))
                            }
                            className="text-amber-700 hover:text-rose-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold"
                  >
                    Guardar Encomenda
                  </button>
                </div>
              </form>
            )}

            {editingOrderId && (
              <div className="bg-white border-2 border-slate-900 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Alterar Encomenda
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingOrderId(null)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {orders
                  .filter((o) => o.id === editingOrderId)
                  .map((ord) => (
                    <form
                      key={ord.id}
                      onSubmit={(e) => handleSaveEditedOrder(e, ord)}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Cliente *
                          </label>
                          <input
                            type="text"
                            required
                            value={editOrdCustomer}
                            onChange={(e) => setEditOrdCustomer(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Contacto *
                          </label>
                          <input
                            type="text"
                            required
                            value={editOrdContact}
                            onChange={(e) => setEditOrdContact(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Peça / Resumo
                          </label>
                          <input
                            type="text"
                            value={editOrdProduct}
                            onChange={(e) => setEditOrdProduct(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Etapa
                          </label>
                          <select
                            value={editOrdStage}
                            onChange={(e) => setEditOrdStage(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          >
                            {KANBAN_ACTIVE_STAGES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Pagamento
                          </label>
                          <select
                            value={editOrdPayment}
                            onChange={(e) =>
                              setEditOrdPayment(e.target.value as PaymentStatus)
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          >
                            <option value="Não Pago">Não Pago</option>
                            <option value="Sinal Pago">Sinal Pago</option>
                            <option value="Pago">Pago</option>
                          </select>
                        </div>
                        {editOrdPayment === 'Sinal Pago' && (
                          <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-1">
                              Valor do Sinal Pago (€)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={editOrdDeposit}
                              onChange={(e) => setEditOrdDeposit(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/50 text-sm font-semibold"
                            />
                          </div>
                        )}
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Prioridade
                          </label>
                          <select
                            value={editOrdPriority}
                            onChange={(e) =>
                              setEditOrdPriority(e.target.value as OrderPriority)
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          >
                            <option value="Baixa">Baixa</option>
                            <option value="Normal">Normal</option>
                            <option value="Urgente">Urgente</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Data Pedida / Entrega
                          </label>
                          <input
                            type="date"
                            value={editOrdDueDate}
                            onChange={(e) => setEditOrdDueDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Valor de Venda (€)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={editOrdTotal}
                            onChange={(e) => setEditOrdTotal(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Custo Slicer (€)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={editOrdCost}
                            onChange={(e) => setEditOrdCost(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Notas da Encomenda
                          </label>
                          <input
                            type="text"
                            value={editOrdDesc}
                            onChange={(e) => setEditOrdDesc(e.target.value)}
                            placeholder="Alterações / notas da encomenda..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Anexos da Encomenda ({editOrdAttachments.length})
                          </span>
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer">
                            <Upload className="w-3.5 h-3.5 text-amber-600" />
                            <span>
                              {uploadingEditOrdAtt ? 'A carregar...' : '+ Adicionar Anexo'}
                            </span>
                            <input
                              type="file"
                              multiple
                              onChange={handleEditOrderAttachmentUpload}
                              className="hidden"
                            />
                          </label>
                        </div>

                        {editOrdAttachments.length === 0 ? (
                          <p className="text-xs text-slate-400">
                            Nenhum anexo nesta encomenda.
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {editOrdAttachments.map((url, idx) => {
                              const isVideo = isVideoAttachmentUrl(url)
                              const isImage =
                                !isVideo &&
                                /\.(jpg|jpeg|png|webp|gif|bmp|svg)(\?|$)/i.test(url)
                              const label = getAttachmentDisplayName(url, idx)
                              const isBroken = Boolean(brokenMediaUrls[url])
                              return (
                                <div
                                  key={`${url}-${idx}`}
                                  className={`rounded-xl border p-2 space-y-1.5 ${
                                    isBroken
                                      ? 'border-amber-300 bg-amber-50/60'
                                      : 'border-slate-200 bg-[#f8f9fb]'
                                  }`}
                                >
                                  {isBroken ? (
                                    <div className="h-28 rounded-lg bg-white border border-dashed border-amber-300 flex flex-col items-center justify-center p-2 text-center text-amber-900">
                                      <AlertTriangle className="w-4 h-4 text-amber-600 mb-1" />
                                      <span className="text-[10px] font-semibold">
                                        Anexo em falta/quebrado
                                      </span>
                                    </div>
                                  ) : isVideo ? (
                                    <video
                                      src={url}
                                      controls
                                      onError={() => markMediaBroken(url)}
                                      className="w-full h-28 rounded-lg object-cover bg-slate-900"
                                    />
                                  ) : isImage ? (
                                    <a href={url} target="_blank" rel="noreferrer">
                                      <img
                                        src={url}
                                        alt={label}
                                        onError={() => markMediaBroken(url)}
                                        className="w-full h-28 rounded-lg object-cover hover:opacity-90 transition"
                                      />
                                    </a>
                                  ) : (
                                    <a
                                      href={url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="h-28 rounded-lg bg-white border border-slate-200 flex flex-col items-center justify-center p-2 text-center hover:bg-slate-50"
                                    >
                                      <Paperclip className="w-5 h-5 text-amber-600 mb-1" />
                                      <span className="text-[11px] font-semibold text-slate-700 line-clamp-2 break-all">
                                        {label}
                                      </span>
                                    </a>
                                  )}
                                  <div className="flex items-center justify-between gap-1">
                                    <a
                                      href={url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:underline truncate"
                                    >
                                      <span className="truncate">{label}</span>
                                      <ExternalLink className="w-3 h-3 shrink-0" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditOrdAttachments((prev) =>
                                          prev.filter((_, i) => i !== idx)
                                        )
                                      }
                                      title="Remover anexo"
                                      className="text-slate-400 hover:text-rose-600 shrink-0"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Itens da encomenda
                          </span>
                          {editOrdLines.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const sum = editOrdLines.reduce(
                                  (acc, l) => acc + l.qty * l.unitPrice,
                                  0
                                )
                                setEditOrdTotal(sum.toFixed(2))
                              }}
                              className="text-[11px] font-semibold text-amber-700 hover:underline"
                            >
                              Somar linhas no total (
                              {editOrdLines
                                .reduce((acc, l) => acc + l.qty * l.unitPrice, 0)
                                .toFixed(2)}{' '}
                              €)
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <input
                            type="text"
                            value={editLineProduct}
                            onChange={(e) => setEditLineProduct(e.target.value)}
                            placeholder="Adicionar item / peça"
                            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                          />
                          <input
                            type="number"
                            min="1"
                            value={editLineQty}
                            onChange={(e) => setEditLineQty(e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
                          />
                          <input
                            type="number"
                            step="0.01"
                            value={editLinePrice}
                            onChange={(e) => setEditLinePrice(e.target.value)}
                            placeholder="Preço un. (€)"
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
                          />
                          <button
                            type="button"
                            onClick={handleAddEditOrderLine}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold"
                          >
                            + Adicionar Linha
                          </button>
                        </div>
                        {editOrdLines.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {editOrdLines.map((l) => (
                              <span
                                key={l.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-medium"
                              >
                                <span>
                                  {l.qty}x {l.productName} ({(l.qty * l.unitPrice).toFixed(2)} €)
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditOrdLines((prev) =>
                                      prev.filter((x) => x.id !== l.id)
                                    )
                                  }
                                  className="text-slate-400 hover:text-rose-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingOrderId(null)}
                          className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                        >
                          Guardar Alterações
                        </button>
                      </div>
                    </form>
                  ))}
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1020px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-4">Código / Antiguidade</th>
                    <th className="py-3.5 px-4">Cliente</th>
                    <th className="py-3.5 px-4">Peça / Detalhes</th>
                    <th className="py-3.5 px-4">Etapa</th>
                    <th className="py-3.5 px-4">Pagamento</th>
                    <th className="py-3.5 px-4 text-right">Valor</th>
                    <th className="py-3.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-8 px-4 text-center text-xs text-slate-500"
                      >
                        Nenhuma encomenda encontrada.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((ord) => {
                      const finished = isOrderFinished(ord)
                      const ageDays = getOrderAgeDays(ord)
                      const over15Days = isOrderOlderThan15Days(ord)
                      const currentStageVal = KANBAN_ACTIVE_STAGES.includes(
                        ord.kanban_stage as string
                      )
                        ? ord.kanban_stage
                        : 'Pronto'

                      return (
                        <tr
                          key={ord.id}
                          className={
                            over15Days
                              ? 'bg-orange-50/50 hover:bg-orange-50/80'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-3.5 px-4">
                            <div className="font-mono text-xs font-semibold text-slate-700">
                              {ord.order_code || '—'}
                            </div>
                            {ageDays !== null && (
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    over15Days
                                      ? 'bg-orange-100 text-orange-900 border border-orange-300'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {over15Days ? `⚠ +15d (${ageDays}d)` : `${ageDays}d`}
                                </span>
                              </div>
                            )}
                            {ord.due_date && (
                              <div className="text-[10px] text-slate-500 mt-1">
                                Pedida/Entrega: {ord.due_date}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">
                              {ord.customer_name}
                            </div>
                            <div className="text-xs text-slate-500">
                              {ord.customer_contact}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <div className="font-medium text-slate-800 truncate">
                              {ord.product_name || 'Pedido'}
                            </div>
                            {ord.description && (
                              <div className="text-xs text-slate-500 line-clamp-1">
                                {ord.description}
                              </div>
                            )}
                            {Array.isArray(ord.attachments) && ord.attachments.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                {ord.attachments.slice(0, 3).map((rawAtt: any, idx: number) => {
                                  const url =
                                    typeof rawAtt === 'string' ? rawAtt : rawAtt?.url
                                  const label = getAttachmentDisplayName(url || '', idx)
                                  if (!url || brokenMediaUrls[url]) {
                                    return (
                                      <span
                                        key={`${url || 'missing'}-${idx}`}
                                        title={`Anexo em falta ou quebrado: ${label}`}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-300 bg-amber-50 text-[10px] font-semibold text-amber-900"
                                      >
                                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                                        <span>Em falta</span>
                                      </span>
                                    )
                                  }
                                  const isVideo = isVideoAttachmentUrl(url)
                                  const isImage =
                                    !isVideo &&
                                    /\.(jpg|jpeg|png|webp|gif|bmp|svg)(\?|$)/i.test(url)
                                  return isImage ? (
                                    <a
                                      key={`${url}-${idx}`}
                                      href={url}
                                      target="_blank"
                                      rel="noreferrer"
                                      title={`Abrir anexo ${idx + 1}`}
                                      className="block w-8 h-8 rounded-md overflow-hidden border border-slate-200 bg-slate-100 shrink-0 hover:ring-2 hover:ring-amber-400"
                                    >
                                      <img
                                        src={url}
                                        alt={`Anexo ${idx + 1}`}
                                        onError={() => markMediaBroken(url)}
                                        className="w-full h-full object-cover"
                                      />
                                    </a>
                                  ) : (
                                    <a
                                      key={`${url}-${idx}`}
                                      href={url}
                                      target="_blank"
                                      rel="noreferrer"
                                      title={label}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold text-slate-700"
                                    >
                                      {isVideo ? (
                                        <Video className="w-3 h-3 text-amber-600" />
                                      ) : (
                                        <Paperclip className="w-3 h-3 text-amber-600" />
                                      )}
                                      <span className="max-w-[70px] truncate">{label}</span>
                                    </a>
                                  )
                                })}
                                <button
                                  type="button"
                                  onClick={() => setAttachmentsModalOrder(ord)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[10px] font-bold text-amber-900"
                                >
                                  <Paperclip className="w-3 h-3" />
                                  <span>
                                    {ord.attachments.length}{' '}
                                    {ord.attachments.length === 1 ? 'anexo' : 'anexos'}
                                  </span>
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={currentStageVal as string}
                              onChange={(e) => updateOrderStage(ord.id, e.target.value)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                            >
                              {KANBAN_ACTIVE_STAGES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={ord.payment_status}
                              onChange={(e) =>
                                updateOrderPayment(
                                  ord.id,
                                  e.target.value as PaymentStatus
                                )
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                            >
                              <option value="Não Pago">Não Pago</option>
                              <option value="Sinal Pago">Sinal Pago</option>
                              <option value="Pago">Pago</option>
                            </select>
                            {ord.payment_status === 'Sinal Pago' && (
                              <div className="mt-1 flex items-center gap-1">
                                <span className="text-[10px] text-amber-800 font-semibold">
                                  Sinal:
                                </span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  defaultValue={String(ord.deposit_amount ?? 0)}
                                  onBlur={(e) =>
                                    updateOrderPayment(
                                      ord.id,
                                      'Sinal Pago',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-16 px-1.5 py-0.5 rounded border border-amber-300 bg-amber-50 text-[11px] font-semibold"
                                />
                                <span className="text-[10px] text-slate-500">€</span>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-slate-900">
                            <div>{Number(ord.total_amount || 0).toFixed(2)} €</div>
                            {ord.payment_status === 'Sinal Pago' && (
                              <div className="text-[10px] text-amber-800 font-medium">
                                Falta: {getOrderRemainingAmount(ord).toFixed(2)} €
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={() => toggleOrderFinished(ord)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                                finished
                                  ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              }`}
                            >
                              {finished ? 'Reabrir' : 'Finalizar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditingOrder(ord)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                            >
                              Alterar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMsgModalOrder(ord)
                                setMsgTemplate('quote')
                              }}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                            >
                              Msg
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOrder(ord)}
                              title="Eliminar encomenda"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center align-middle"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CLIENTES */}
        {tab === 'customers' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Clientes
                </h1>
                <p className="text-sm text-slate-500">
                  {filteredCustomers.length} cliente(s) registado(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewCustomerForm(!showNewCustomerForm)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-semibold"
              >
                <UserPlus className="w-4 h-4" />
                <span>{showNewCustomerForm ? 'Fechar Formulário' : '+ Novo Cliente'}</span>
              </button>
            </div>

            {showNewCustomerForm && (
              <form
                onSubmit={handleAddCustomer}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Nome do Cliente *
                    </label>
                    <input
                      type="text"
                      required
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      placeholder="Nome completo ou empresa"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Telemóvel
                    </label>
                    <input
                      type="text"
                      value={custPhone}
                      onChange={(e) => setCustPhone(e.target.value)}
                      placeholder="Ex: 912 345 678"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      WhatsApp
                    </label>
                    <input
                      type="text"
                      value={custWhatsapp}
                      onChange={(e) => setCustWhatsapp(e.target.value)}
                      placeholder="Ex: +351 912 345 678"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Instagram
                    </label>
                    <input
                      type="text"
                      value={custInstagram}
                      onChange={(e) => setCustInstagram(e.target.value)}
                      placeholder="Ex: @cliente_3d"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Email
                    </label>
                    <input
                      type="text"
                      value={custEmail}
                      onChange={(e) => setCustEmail(e.target.value)}
                      placeholder="cliente@exemplo.pt"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Canal Principal
                    </label>
                    <select
                      value={custChannel}
                      onChange={(e) => setCustChannel(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Instagram">Instagram</option>
                      <option value="Site">Site</option>
                      <option value="Presencial / Feira">Presencial / Feira</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Notas / Preferências
                    </label>
                    <input
                      type="text"
                      value={custNotes}
                      onChange={(e) => setCustNotes(e.target.value)}
                      placeholder="Preferências de cores, entregas, observações..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    Guardar Cliente
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-3.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={custSearch}
                  onChange={(e) => setCustSearch(e.target.value)}
                  placeholder="Pesquisar por nome, telefone, WhatsApp, @instagram, email ou notas..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-500">Ordenar:</label>
                <select
                  value={customersSortBy}
                  onChange={(e) =>
                    setCustomersSortBy(e.target.value as CustomersSortField)
                  }
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  <option value="billed_desc">Maior valor faturado</option>
                  <option value="orders_desc">Mais encomendas</option>
                  <option value="name">Nome (A → Z)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCustomers.map((cust) => {
                const stats = customerStatsMap[(cust.name || '').trim().toLowerCase()] || {
                  ordersCount: 0,
                  pendingCount: 0,
                  totalAmount: 0,
                  billedAmount: 0,
                }
                const isEditing = editingCustomerId === cust.id

                return (
                  <div
                    key={cust.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 flex flex-col justify-between"
                  >
                    {isEditing ? (
                      <form
                        onSubmit={(e) => handleSaveEditedCustomer(e, cust)}
                        className="space-y-2.5"
                      >
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                            Nome *
                          </label>
                          <input
                            type="text"
                            required
                            value={editCustName}
                            onChange={(e) => setEditCustName(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                              Telemóvel
                            </label>
                            <input
                              type="text"
                              value={editCustPhone}
                              onChange={(e) => setEditCustPhone(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                              WhatsApp
                            </label>
                            <input
                              type="text"
                              value={editCustWhatsapp}
                              onChange={(e) => setEditCustWhatsapp(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                              Instagram
                            </label>
                            <input
                              type="text"
                              value={editCustInstagram}
                              onChange={(e) => setEditCustInstagram(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                              Email
                            </label>
                            <input
                              type="text"
                              value={editCustEmail}
                              onChange={(e) => setEditCustEmail(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                            Canal
                          </label>
                          <select
                            value={editCustChannel}
                            onChange={(e) => setEditCustChannel(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                          >
                            <option value="WhatsApp">WhatsApp</option>
                            <option value="Instagram">Instagram</option>
                            <option value="Site">Site</option>
                            <option value="Presencial / Feira">Presencial / Feira</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                            Notas
                          </label>
                          <input
                            type="text"
                            value={editCustNotes}
                            onChange={(e) => setEditCustNotes(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                          />
                        </div>
                        <div className="flex justify-end gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingCustomerId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                          >
                            Guardar
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-display text-base font-bold text-slate-900">
                                {cust.name}
                              </h3>
                              <p className="text-xs text-slate-600 mt-0.5">
                                {cust.contact}
                              </p>
                            </div>
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                              {cust.channel || 'Cliente'}
                            </span>
                          </div>

                          <div className="space-y-0.5 text-xs text-slate-600 pt-1">
                            {cust.whatsapp && (
                              <div>
                                <span className="font-semibold text-slate-500">
                                  WhatsApp:
                                </span>{' '}
                                {cust.whatsapp}
                              </div>
                            )}
                            {cust.phone && cust.phone !== cust.whatsapp && (
                              <div>
                                <span className="font-semibold text-slate-500">
                                  Telemóvel:
                                </span>{' '}
                                {cust.phone}
                              </div>
                            )}
                            {cust.instagram && (
                              <div>
                                <span className="font-semibold text-slate-500">
                                  Instagram:
                                </span>{' '}
                                {cust.instagram}
                              </div>
                            )}
                            {cust.email && (
                              <div>
                                <span className="font-semibold text-slate-500">
                                  Email:
                                </span>{' '}
                                {cust.email}
                              </div>
                            )}
                          </div>

                          {cust.notes && (
                            <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                              {cust.notes}
                            </p>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-100 space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">
                              Encomendas:{' '}
                              <strong className="text-slate-900">
                                {stats.ordersCount}
                              </strong>
                              {stats.pendingCount > 0 && (
                                <span className="text-amber-700 font-semibold">
                                  {' '}
                                  ({stats.pendingCount} pend.)
                                </span>
                              )}
                            </span>
                            <span className="font-bold text-slate-900">
                              Faturado: {stats.billedAmount.toFixed(2)} €
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedExistingCustomerId(cust.id)
                                setOrdCustomer(cust.name)
                                setOrdContact(buildCustomerSummaryContact(cust))
                                setShowNewOrder(true)
                                setTab('orders')
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold"
                            >
                              + Nova Encomenda
                            </button>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEditingCustomer(cust)}
                                title="Editar cliente"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomer(cust)}
                                title="Eliminar cliente"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* KANBAN */}
        {tab === 'kanban' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Produção (Kanban)
                </h1>
                <p className="text-sm text-slate-500">
                  Acompanha o estado de produção das encomendas
                </p>
              </div>

              <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setKanbanViewTab('active')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    kanbanViewTab === 'active'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Em Curso ({orders.filter((o) => !isOrderFinished(o)).length})
                </button>
                <button
                  type="button"
                  onClick={() => setKanbanViewTab('finished')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    kanbanViewTab === 'finished'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Finalizadas ({orders.filter((o) => isOrderFinished(o)).length})
                </button>
              </div>
            </div>

            {kanbanViewTab === 'active' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                {KANBAN_ACTIVE_STAGES.map((stage) => {
                  const stageOrders = kanbanOrdersPool.filter(
                    (o) =>
                      (o.kanban_stage || 'Orçamento') === stage ||
                      (stage === 'Pronto' &&
                        !KANBAN_ACTIVE_STAGES.includes(o.kanban_stage as string))
                  )
                  return (
                    <div
                      key={stage}
                      className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3 min-h-[260px]"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                          {stage}
                        </span>
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          {stageOrders.length}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {stageOrders.map((ord) => {
                          const ageDays = getOrderAgeDays(ord)
                          const over15Days = isOrderOlderThan15Days(ord)
                          return (
                            <div
                              key={ord.id}
                              className={`p-3 rounded-xl border space-y-2 ${
                                over15Days
                                  ? 'border-orange-300 bg-orange-50/50'
                                  : 'border-slate-200/80 bg-[#f8f9fb]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-mono font-semibold text-slate-500">
                                  {ord.order_code || 'R3DP'}
                                </span>
                                <div className="flex items-center gap-1">
                                  {ageDays !== null && (
                                    <span
                                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                        over15Days
                                          ? 'bg-orange-200 text-orange-950'
                                          : 'bg-slate-200/70 text-slate-700'
                                      }`}
                                    >
                                      {ageDays}d
                                    </span>
                                  )}
                                  {ord.priority === 'Urgente' && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                                      Urgente
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="text-xs font-bold text-slate-900">
                                {ord.customer_name}
                              </div>
                              <div className="text-xs text-slate-600 line-clamp-2">
                                {ord.product_name || 'Pedido'}
                              </div>
                              {Array.isArray(ord.attachments) &&
                                ord.attachments.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setAttachmentsModalOrder(ord)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[10px] font-bold text-amber-900"
                                  >
                                    <Paperclip className="w-3 h-3" />
                                    <span>
                                      {ord.attachments.length}{' '}
                                      {ord.attachments.length === 1
                                        ? 'anexo'
                                        : 'anexos'}
                                    </span>
                                  </button>
                                )}

                              <div className="flex items-center justify-between pt-1 gap-1.5">
                                <select
                                  value={
                                    KANBAN_ACTIVE_STAGES.includes(
                                      ord.kanban_stage as string
                                    )
                                      ? ord.kanban_stage
                                      : 'Pronto'
                                  }
                                  onChange={(e) =>
                                    updateOrderStage(ord.id, e.target.value)
                                  }
                                  className="text-[11px] px-2 py-1 rounded-lg border border-slate-200 bg-white font-medium flex-1 min-w-0"
                                >
                                  {KANBAN_ACTIVE_STAGES.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  onClick={() => toggleOrderFinished(ord)}
                                  className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 shrink-0"
                                >
                                  Concluir
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Encomendas Finalizadas ({kanbanOrdersPool.length})
                </div>
                {kanbanOrdersPool.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Ainda não existem encomendas finalizadas.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {kanbanOrdersPool.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-[#f8f9fb] space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-semibold text-slate-500">
                            {ord.order_code || 'R3DP'}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Finalizada
                          </span>
                        </div>
                        <div className="text-sm font-bold text-slate-900">
                          {ord.customer_name}
                        </div>
                        <div className="text-xs text-slate-600">
                          {ord.product_name || 'Pedido'}
                        </div>
                        <div className="flex items-center justify-between pt-1 text-xs">
                          <span className="font-semibold text-slate-800">
                            {Number(ord.total_amount || 0).toFixed(2)} €
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleOrderFinished(ord)}
                            className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900"
                          >
                            Reabrir
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* CALENDÁRIO & FEIRAS */}
        {tab === 'calendar' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Calendário &amp; Feiras
                </h1>
                <p className="text-sm text-slate-500">
                  Datas pedidas/entregas, feiras e feriados
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalMonth(11)
                      setCalYear((y) => y - 1)
                    } else {
                      setCalMonth((m) => m - 1)
                    }
                  }}
                  className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold capitalize px-2 min-w-[140px] text-center">
                  {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalMonth(0)
                      setCalYear((y) => y + 1)
                    } else {
                      setCalMonth((m) => m + 1)
                    }
                  }}
                  className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 bg-white border border-slate-200 rounded-2xl px-4 py-3 text-xs font-medium">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showDeliveriesOnCal}
                  onChange={(e) => setShowDeliveriesOnCal(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  Datas Pedidas / Entregas
                </span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showFairsOnCal}
                  onChange={(e) => setShowFairsOnCal(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                  Feiras
                </span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showHolidaysOnCal}
                  onChange={(e) => setShowHolidaysOnCal(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  Feriados
                </span>
              </label>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400 pb-2">
                <div>Seg</div>
                <div>Ter</div>
                <div>Qua</div>
                <div>Qui</div>
                <div>Sex</div>
                <div>Sáb</div>
                <div>Dom</div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {calendarCells.map((cell, idx) => {
                  if (!cell.day) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="min-h-[84px] rounded-xl bg-slate-50/40"
                      />
                    )
                  }
                  return (
                    <div
                      key={cell.dateKey}
                      className="min-h-[84px] rounded-xl border border-slate-200/80 p-1.5 sm:p-2 flex flex-col justify-between bg-white"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-800">
                          {cell.day}
                        </span>
                        {showHolidaysOnCal && cell.holiday && (
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 truncate max-w-[85px]">
                            {cell.holiday}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 mt-1">
                        {showFairsOnCal &&
                          cell.fairs.map((f) => (
                            <div
                              key={f.id}
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 truncate"
                            >
                              {f.title}
                            </div>
                          ))}
                        {showDeliveriesOnCal &&
                          cell.deliveries.map((d) => (
                            <div
                              key={d.id}
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 truncate"
                            >
                              {d.customer_name} · {d.product_name || 'Entrega'}
                            </div>
                          ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-emerald-700" />
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Agendar Feira no Calendário
                  </h2>
                </div>

                <form onSubmit={handleAddFair} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Nome da Feira / Evento *
                    </label>
                    <input
                      type="text"
                      required
                      value={newFairTitle}
                      onChange={(e) => setNewFairTitle(e.target.value)}
                      placeholder="Ex: Feira de Artesanato de Braga"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Data Início *
                      </label>
                      <input
                        type="date"
                        required
                        value={newFairStartDate}
                        onChange={(e) => setNewFairStartDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Data Fim
                      </label>
                      <input
                        type="date"
                        value={newFairEndDate}
                        onChange={(e) => setNewFairEndDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Local (opcional)
                    </label>
                    <input
                      type="text"
                      value={newFairLocation}
                      onChange={(e) => setNewFairLocation(e.target.value)}
                      placeholder="Ex: Parque de Exposições"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    Adicionar Feira ao Calendário
                  </button>
                </form>

                {fairs.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    {fairs.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{f.title}</div>
                          <div className="text-slate-500">
                            {f.startDate}
                            {f.endDate !== f.startDate ? ` a ${f.endDate}` : ''}
                            {f.location ? ` · ${f.location}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setFairs((prev) => prev.filter((x) => x.id !== f.id))
                          }
                          className="text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-amber-600" />
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Registar Total Vendido numa Feira
                  </h2>
                </div>

                <form onSubmit={handleAddQuickFairSale} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Feira *
                      </label>
                      <input
                        type="text"
                        required
                        value={quickFairTitle}
                        onChange={(e) => setQuickFairTitle(e.target.value)}
                        placeholder="Ex: Mercado de Natal"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Data
                      </label>
                      <input
                        type="date"
                        value={quickFairDate}
                        onChange={(e) => setQuickFairDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Total Vendido (€) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={quickFairTotal}
                        onChange={(e) => setQuickFairTotal(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Custo Feira / Banca (€)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={quickFairCost}
                        onChange={(e) => setQuickFairCost(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Notas (opcional)
                    </label>
                    <input
                      type="text"
                      value={quickFairNotes}
                      onChange={(e) => setQuickFairNotes(e.target.value)}
                      placeholder="Ex: Peças que mais saíram, troco, etc."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-semibold"
                  >
                    Guardar Venda da Feira
                  </button>
                </form>

                {fairSales.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    {fairSales.map((fs) => {
                      const isEditingFair = editingFairSaleId === fs.id
                      return (
                        <div
                          key={fs.id}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2 text-xs"
                        >
                          {isEditingFair ? (
                            <form
                              onSubmit={(e) => handleSaveFairSale(e, fs.id)}
                              className="space-y-2"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input
                                  type="text"
                                  value={editFairSaleTitle}
                                  onChange={(e) =>
                                    setEditFairSaleTitle(e.target.value)
                                  }
                                  placeholder="Nome da feira"
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editFairSaleTotal}
                                  onChange={(e) =>
                                    setEditFairSaleTotal(e.target.value)
                                  }
                                  placeholder="Total vendido (€)"
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editFairSaleCost}
                                  onChange={(e) =>
                                    setEditFairSaleCost(e.target.value)
                                  }
                                  placeholder="Custo feira (€)"
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                                />
                              </div>
                              <input
                                type="text"
                                value={editFairSaleNotes}
                                onChange={(e) => setEditFairSaleNotes(e.target.value)}
                                placeholder="Notas da feira"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingFairSaleId(null)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="submit"
                                  className="px-3 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold"
                                >
                                  Guardar
                                </button>
                              </div>
                            </form>
                          ) : (
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-bold text-slate-900">
                                  {fs.fairTitle} ·{' '}
                                  <span className="text-emerald-700">
                                    +{fs.totalSold.toFixed(2)} €
                                  </span>
                                </div>
                                <div className="text-slate-500">
                                  {fs.date} · Custo: {fs.fairCost.toFixed(2)} €
                                </div>
                                {fs.notes && (
                                  <div className="text-slate-600 mt-0.5">
                                    {fs.notes}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => startEditingFairSale(fs)}
                                  title="Editar feira"
                                  className="p-1 text-slate-500 hover:text-slate-900"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteFairSale(fs)}
                                  title="Eliminar registo de feira"
                                  className="p-1 text-slate-400 hover:text-rose-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* CALCULADORA 3D */}
        {tab === 'calculator' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Calculadora de Custos &amp; Preço 3D
              </h1>
              <p className="text-sm text-slate-500">
                Simula custo de filamento, energia, preço sugerido e margem
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Preço Filamento (€/kg)
                      </label>
                      {averageFilamentPriceInfo.hasPurchasesData && (
                        <button
                          type="button"
                          onClick={() => {
                            setCalcPriceManualEdited(false)
                            setCalcPricePerKg(
                              String(averageFilamentPriceInfo.avgPrice)
                            )
                          }}
                          className="text-[10px] font-semibold text-amber-800 hover:underline"
                        >
                          Média compras: {averageFilamentPriceInfo.avgPrice.toFixed(2)} €
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      value={calcPricePerKg}
                      onChange={(e) => {
                        setCalcPriceManualEdited(true)
                        setCalcPricePerKg(e.target.value)
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">
                      {averageFilamentPriceInfo.hasPurchasesData
                        ? `Calculado com base em ${averageFilamentPriceInfo.samplesCount} bobina(s) registada(s) em Compras`
                        : 'Valor base padrão (atualiza automaticamente ao registar bobinas em Compras)'}
                    </span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Peso Total (gramas)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={calcGrams}
                      onChange={(e) => setCalcGrams(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Tempo (Horas)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={calcHours}
                      onChange={(e) => setCalcHours(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Tempo (Minutos)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={calcMinutes}
                      onChange={(e) => setCalcMinutes(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Potência Impressora (W)
                    </label>
                    <input
                      type="number"
                      step="10"
                      value={calcWatts}
                      onChange={(e) => setCalcWatts(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Custo Energia (€/kWh)
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={calcKwhCost}
                      onChange={(e) => setCalcKwhCost(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Nº de Peças na Placa
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={calcPiecesCount}
                      onChange={(e) => setCalcPiecesCount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Margem / Markup (%)
                    </label>
                    <input
                      type="number"
                      step="5"
                      value={calcProfitPercent}
                      onChange={(e) => setCalcProfitPercent(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Simular Preço de Venda Total (€)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={calcCustomPrice}
                    onChange={(e) => setCalcCustomPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Resultados da Simulação
                </h2>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="p-3.5 rounded-xl bg-slate-50">
                    <div className="text-[11px] text-slate-500">Custo Filamento</div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {calcResult.printCost.toFixed(2)} €
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50">
                    <div className="text-[11px] text-slate-500">Custo Energia</div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {calcResult.energyCost.toFixed(2)} €
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200/70">
                    <div className="text-[11px] text-amber-900 font-semibold">
                      Custo Total Produção
                    </div>
                    <div className="text-xl font-display font-bold text-slate-950 mt-0.5">
                      {calcResult.totalCost.toFixed(2)} €
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      {calcResult.unitCost.toFixed(2)} € / peça
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/70">
                    <div className="text-[11px] text-emerald-900 font-semibold">
                      Preço Sugerido ({calcProfitPercent}%)
                    </div>
                    <div className="text-xl font-display font-bold text-emerald-900 mt-0.5">
                      {calcResult.salePrice.toFixed(2)} €
                    </div>
                    <div className="text-[11px] text-emerald-800 mt-0.5">
                      {calcResult.unitSalePrice.toFixed(2)} € / peça
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-[#f8f9fb] space-y-1.5 text-xs">
                  <div className="font-bold text-slate-800">
                    Simulação com Preço Definido ({calcResult.customPrice.toFixed(2)} €)
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Preço por peça:</span>
                    <span className="font-bold text-slate-900">
                      {calcResult.customUnitSalePrice.toFixed(2)} €
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Lucro estimado:</span>
                    <span
                      className={`font-bold ${
                        calcResult.customProfitEuro >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {calcResult.customProfitEuro.toFixed(2)} € (
                      {calcResult.customProfitPercent.toFixed(1)}%)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PRODUTOS */}
        {tab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Catálogo de Produtos
                </h1>
                <p className="text-sm text-slate-500">
                  {products.length} produto(s) no catálogo ·{' '}
                  {products.filter((p) => isProductActive(p)).length} ativo(s)
                </p>
              </div>

              <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setProductsSubView('list')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    productsSubView === 'list'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Lista de Produtos ({products.length})
                </button>
                <button
                  type="button"
                  onClick={() => setProductsSubView('create')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    productsSubView === 'create'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  + Adicionar Produto
                </button>
              </div>
            </div>

            {productsSubView === 'create' && (
              <form
                onSubmit={handleAddProduct}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Novo Produto do Catálogo
                  </h2>
                  <button
                    type="button"
                    onClick={() => setProductsSubView('list')}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                  >
                    ← Voltar à lista
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Nome do Produto *
                    </label>
                    <input
                      type="text"
                      required
                      value={newProdName}
                      onChange={(e) => setNewProdName(e.target.value)}
                      placeholder="Ex: Dragão Articulado"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Categoria *
                    </label>
                    {categoryOptions.length === 0 || creatingNewCat ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          required
                          value={newCatInput}
                          onChange={(e) => setNewCatInput(e.target.value)}
                          placeholder="Escreve a categoria..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                        {categoryOptions.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setCreatingNewCat(false)}
                            className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 shrink-0"
                          >
                            Existente
                          </button>
                        )}
                      </div>
                    ) : (
                      <select
                        value={newProdCat}
                        onChange={(e) => {
                          if (e.target.value === NEW_OPTION_VALUE) {
                            setCreatingNewCat(true)
                            setNewCatInput('')
                          } else {
                            setNewProdCat(e.target.value)
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        {categoryOptions.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                        <option value={NEW_OPTION_VALUE}>+ Nova categoria...</option>
                      </select>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Subcategoria (opcional)
                    </label>
                    {creatingNewSubcat ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={newSubcatInput}
                          onChange={(e) => setNewSubcatInput(e.target.value)}
                          placeholder="Nova subcategoria..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setCreatingNewSubcat(false)}
                          className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 shrink-0"
                        >
                          Lista
                        </button>
                      </div>
                    ) : (
                      <select
                        value={newProdSubcat}
                        onChange={(e) => {
                          if (e.target.value === NEW_OPTION_VALUE) {
                            setCreatingNewSubcat(true)
                            setNewSubcatInput('')
                          } else {
                            setNewProdSubcat(e.target.value)
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="">Sem subcategoria</option>
                        {newSubcatOptions.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                        <option value={NEW_OPTION_VALUE}>+ Nova subcategoria...</option>
                      </select>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Material
                    </label>
                    <select
                      value={newProdMaterial}
                      onChange={(e) => setNewProdMaterial(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      {materialsList.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4 space-y-2">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Cores Disponíveis (seleciona várias ou escreve extra)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {colorsList.map((col) => {
                        const active = newProdSelectedColors.includes(col)
                        return (
                          <button
                            key={col}
                            type="button"
                            onClick={() =>
                              setNewProdSelectedColors((prev) =>
                                prev.includes(col)
                                  ? prev.filter((x) => x !== col)
                                  : [...prev, col]
                              )
                            }
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                              active
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {col}
                          </button>
                        )
                      })}
                    </div>
                    <input
                      type="text"
                      value={newProdExtraColors}
                      onChange={(e) => setNewProdExtraColors(e.target.value)}
                      placeholder="Outras cores separadas por vírgula (ex: Roxo, Rosa Pastel)..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4 space-y-2">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Imagem do Produto (Carregar ficheiro ou URL)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={newProdImg}
                        onChange={(e) => setNewProdImg(e.target.value)}
                        placeholder="https://... (ou carrega um ficheiro ao lado)"
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                      <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5 text-amber-600" />
                        <span>
                          {uploadingNewImg ? 'A carregar...' : 'Carregar Foto'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleNewProductImageUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {newProdImg && (
                      <div className="flex items-center gap-3 pt-1">
                        <img
                          src={newProdImg}
                          alt="Pré-visualização"
                          className="w-14 h-14 rounded-xl object-cover border border-slate-200"
                        />
                        <span className="text-xs text-slate-500 truncate">
                          {newProdImg}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Descrição
                    </label>
                    <input
                      type="text"
                      value={newProdDesc}
                      onChange={(e) => setNewProdDesc(e.target.value)}
                      placeholder="Descrição curta da peça..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                {renderSizeTiersEditor(newProdSizeTiers, setNewProdSizeTiers)}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newProdActive}
                      onChange={(e) => setNewProdActive(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Visível no site público</span>
                  </label>

                  <button
                    type="submit"
                    disabled={savingProd || uploadingNewImg}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-slate-950 text-xs font-semibold"
                  >
                    {savingProd ? 'A guardar...' : 'Guardar Produto'}
                  </button>
                </div>
              </form>
            )}

            {productsSubView === 'list' && (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Pesquisar Produto
                    </label>
                    <input
                      type="text"
                      value={prodFilterText}
                      onChange={(e) => setProdFilterText(e.target.value)}
                      placeholder="Nome, cor, material..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Categoria
                    </label>
                    <select
                      value={prodFilterCat}
                      onChange={(e) => {
                        setProdFilterCat(e.target.value)
                        setProdFilterSubcat('Todas')
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                    >
                      {prodFilterCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Subcategoria
                    </label>
                    <select
                      value={prodFilterSubcat}
                      onChange={(e) => setProdFilterSubcat(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                    >
                      {prodFilterSubcategories.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Estado no Site
                    </label>
                    <select
                      value={prodFilterStatus}
                      onChange={(e) =>
                        setProdFilterStatus(
                          e.target.value as 'Todos' | 'Ativos' | 'Ocultos'
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                    >
                      <option value="Todos">Todos</option>
                      <option value="Ativos">Ativos (visíveis)</option>
                      <option value="Ocultos">Ocultos</option>
                    </select>
                  </div>
                </div>

                {editingProdId && (
                  <div className="bg-white border-2 border-slate-900 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-base font-bold text-slate-900">
                        Editar Produto
                      </h2>
                      <button
                        type="button"
                        onClick={cancelEditingProduct}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {products
                      .filter((p) => p.id === editingProdId)
                      .map((prod) => (
                        <form
                          key={prod.id}
                          onSubmit={(e) => handleSaveEditedProduct(e, prod)}
                          className="space-y-4"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                Nome *
                              </label>
                              <input
                                type="text"
                                required
                                value={editProdName}
                                onChange={(e) => setEditProdName(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                Categoria *
                              </label>
                              {editingCreatingNewCat ? (
                                <div className="flex gap-1">
                                  <input
                                    type="text"
                                    required
                                    value={editNewCatInput}
                                    onChange={(e) =>
                                      setEditNewCatInput(e.target.value)
                                    }
                                    placeholder="Nova categoria..."
                                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setEditingCreatingNewCat(false)}
                                    className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold"
                                  >
                                    Lista
                                  </button>
                                </div>
                              ) : (
                                <select
                                  value={editProdCat}
                                  onChange={(e) => {
                                    if (e.target.value === NEW_OPTION_VALUE) {
                                      setEditingCreatingNewCat(true)
                                      setEditNewCatInput('')
                                    } else {
                                      setEditProdCat(e.target.value)
                                    }
                                  }}
                                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                >
                                  {Array.from(
                                    new Set([
                                      ...categoryOptions,
                                      editProdCat,
                                    ].filter(Boolean))
                                  ).map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                  <option value={NEW_OPTION_VALUE}>
                                    + Nova categoria...
                                  </option>
                                </select>
                              )}
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                Subcategoria
                              </label>
                              {editingCreatingNewSubcat ? (
                                <div className="flex gap-1">
                                  <input
                                    type="text"
                                    value={editNewSubcatInput}
                                    onChange={(e) =>
                                      setEditNewSubcatInput(e.target.value)
                                    }
                                    placeholder="Nova subcategoria..."
                                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setEditingCreatingNewSubcat(false)}
                                    className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold"
                                  >
                                    Lista
                                  </button>
                                </div>
                              ) : (
                                <select
                                  value={editProdSubcat}
                                  onChange={(e) => {
                                    if (e.target.value === NEW_OPTION_VALUE) {
                                      setEditingCreatingNewSubcat(true)
                                      setEditNewSubcatInput('')
                                    } else {
                                      setEditProdSubcat(e.target.value)
                                    }
                                  }}
                                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                >
                                  <option value="">Sem subcategoria</option>
                                  {Array.from(
                                    new Set([
                                      ...editSubcatOptions,
                                      editProdSubcat,
                                    ].filter(Boolean))
                                  ).map((s) => (
                                    <option key={s} value={s}>
                                      {s}
                                    </option>
                                  ))}
                                  <option value={NEW_OPTION_VALUE}>
                                    + Nova subcategoria...
                                  </option>
                                </select>
                              )}
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                Material
                              </label>
                              <select
                                value={editProdMaterial}
                                onChange={(e) => setEditProdMaterial(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                              >
                                {Array.from(
                                  new Set([
                                    ...materialsList,
                                    editProdMaterial,
                                  ].filter(Boolean))
                                ).map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="sm:col-span-2 lg:col-span-4 space-y-1.5">
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Cores Disponíveis
                              </label>
                              <div className="flex flex-wrap gap-1.5">
                                {colorsList.map((col) => {
                                  const active = editProdSelectedColors.includes(col)
                                  return (
                                    <button
                                      key={col}
                                      type="button"
                                      onClick={() =>
                                        setEditProdSelectedColors((prev) =>
                                          prev.includes(col)
                                            ? prev.filter((x) => x !== col)
                                            : [...prev, col]
                                        )
                                      }
                                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                                        active
                                          ? 'bg-slate-900 text-white border-slate-900'
                                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                      }`}
                                    >
                                      {col}
                                    </button>
                                  )
                                })}
                              </div>
                              <input
                                type="text"
                                value={editProdExtraColors}
                                onChange={(e) =>
                                  setEditProdExtraColors(e.target.value)
                                }
                                placeholder="Outras cores separadas por vírgula..."
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                              />
                            </div>

                            <div className="sm:col-span-2 lg:col-span-4 space-y-1.5">
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Imagem do Produto
                              </label>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={editProdImg}
                                  onChange={(e) => setEditProdImg(e.target.value)}
                                  placeholder="URL da imagem..."
                                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                />
                                <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer shrink-0">
                                  <Upload className="w-3.5 h-3.5 text-amber-600" />
                                  <span>
                                    {uploadingEditImg ? 'A carregar...' : 'Trocar Foto'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleEditProductImageUpload}
                                    className="hidden"
                                  />
                                </label>
                              </div>
                            </div>

                            <div className="sm:col-span-2 lg:col-span-4">
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                Descrição
                              </label>
                              <input
                                type="text"
                                value={editProdDesc}
                                onChange={(e) => setEditProdDesc(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                              />
                            </div>
                          </div>

                          {renderSizeTiersEditor(editProdSizeTiers, setEditProdSizeTiers)}

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editProdActive}
                                onChange={(e) => setEditProdActive(e.target.checked)}
                                className="rounded border-slate-300"
                              />
                              <span>Visível no site público</span>
                            </label>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={cancelEditingProduct}
                                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                              >
                                Cancelar
                              </button>
                              <button
                                type="submit"
                                disabled={savingEditProd || uploadingEditImg}
                                className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                              >
                                {savingEditProd
                                  ? 'A guardar...'
                                  : 'Guardar Alterações'}
                              </button>
                            </div>
                          </div>
                        </form>
                      ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredProducts.length === 0 ? (
                    <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                      Nenhum produto corresponde aos filtros selecionados.
                    </div>
                  ) : (
                    filteredProducts.map((prod) => {
                      const active = isProductActive(prod)
                      const sub = getProductSubcat(prod)
                      const tiers = normalizeTiers(
                        prod.size_estimates || savedSizeMap[prod.id]
                      )

                      return (
                        <div
                          key={prod.id}
                          className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
                        >
                          <div>
                            {prod.image_url && !brokenMediaUrls[prod.image_url] ? (
                              <img
                                src={prod.image_url}
                                alt={prod.name}
                                onError={() => markMediaBroken(prod.image_url)}
                                className="w-full h-40 object-cover bg-slate-100"
                              />
                            ) : (
                              <div className="w-full h-40 bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                                {prod.image_url && brokenMediaUrls[prod.image_url]
                                  ? 'Imagem indisponível'
                                  : 'Sem imagem'}
                              </div>
                            )}

                            <div className="p-4 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full">
                                  {prod.category}
                                  {sub ? ` · ${sub}` : ''}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                    active
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  {active ? 'Ativo' : 'Oculto'}
                                </span>
                              </div>

                              <h3 className="font-display text-base font-bold text-slate-900">
                                {prod.name}
                              </h3>
                              {prod.materials_colors && (
                                <p className="text-xs text-slate-500">
                                  {prod.materials_colors}
                                </p>
                              )}
                              {prod.description && (
                                <p className="text-xs text-slate-600 line-clamp-2">
                                  {prod.description}
                                </p>
                              )}

                              <div className="pt-1.5 flex flex-wrap gap-1.5">
                                {tiers.map((t, idx) => (
                                  <span
                                    key={`${t.label}-${idx}`}
                                    className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700"
                                  >
                                    {t.label}
                                    {t.sizeCm ? ` ${t.sizeCm}cm` : ''}:{' '}
                                    {Number(t.estimatedCost || 0).toFixed(2)}€
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => toggleProductActive(prod)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950"
                            >
                              {active ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  <span>Ocultar</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Mostrar</span>
                                </>
                              )}
                            </button>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEditingProduct(prod)}
                                title="Editar produto"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(prod)}
                                title="Eliminar produto"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MATERIAIS & CORES */}
        {tab === 'materials' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Materiais &amp; Cores
              </h1>
              <p className="text-sm text-slate-500">
                Gere os tipos de filamento e cores disponíveis ao criar/editar produtos e compras
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Materiais ({materialsList.length})
                </h2>

                <form onSubmit={handleAddMaterialOption} className="flex gap-2">
                  <input
                    type="text"
                    value={newMaterialInput}
                    onChange={(e) => setNewMaterialInput(e.target.value)}
                    placeholder="Novo material (ex: ASA, Silk PLA, Wood)..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold shrink-0"
                  >
                    + Adicionar
                  </button>
                </form>

                <div className="flex flex-wrap gap-2">
                  {materialsList.map((mat) => (
                    <span
                      key={mat}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-800"
                    >
                      <span>{mat}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveMaterialOption(mat)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Cores ({colorsList.length})
                </h2>

                <form onSubmit={handleAddColorOption} className="flex gap-2">
                  <input
                    type="text"
                    value={newColorInput}
                    onChange={(e) => setNewColorInput(e.target.value)}
                    placeholder="Nova cor (ex: Roxo, Laranja Neon, Bronze)..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold shrink-0"
                  >
                    + Adicionar
                  </button>
                </form>

                <div className="flex flex-wrap gap-2">
                  {colorsList.map((col) => (
                    <span
                      key={col}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200/70 text-xs font-semibold text-amber-950"
                    >
                      <span>{col}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveColorOption(col)}
                        className="text-amber-700/60 hover:text-rose-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* FORNECEDORES */}
        {tab === 'suppliers' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Fornecedores
              </h1>
              <p className="text-sm text-slate-500">
                {suppliers.length} fornecedor(es) registado(s) e respetivos artigos
              </p>
            </div>

            <form
              onSubmit={handleAddSupplier}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Nome do Fornecedor *
                  </label>
                  <input
                    type="text"
                    required
                    value={supName}
                    onChange={(e) => setSupName(e.target.value)}
                    placeholder="Ex: Bambu Lab / 3DJake / Loja Local"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Telefone / Contacto
                  </label>
                  <input
                    type="text"
                    value={supContact}
                    onChange={(e) => setSupContact(e.target.value)}
                    placeholder="Telefone ou pessoa de contacto"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Site ou Email
                  </label>
                  <input
                    type="text"
                    value={supEmailOrSite}
                    onChange={(e) => setSupEmailOrSite(e.target.value)}
                    placeholder="https://... ou email@fornecedor.pt"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Localização / País
                  </label>
                  <input
                    type="text"
                    value={supLocation}
                    onChange={(e) => setSupLocation(e.target.value)}
                    placeholder="Ex: Portugal, UE, Online..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Artigos Fornecidos (separados por vírgula)
                  </label>
                  <input
                    type="text"
                    value={supArticlesText}
                    onChange={(e) => setSupArticlesText(e.target.value)}
                    placeholder="Ex: PLA, PETG, Nozzles, Ímanes"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Notas
                  </label>
                  <input
                    type="text"
                    value={supNotes}
                    onChange={(e) => setSupNotes(e.target.value)}
                    placeholder="Prazos de envio, portes grátis, condições..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  Adicionar Fornecedor
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {suppliers.map((sup) => {
                const isEditing = editingSupplierId === sup.id
                return (
                  <div
                    key={sup.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                  >
                    {isEditing ? (
                      <form
                        onSubmit={(e) => handleSaveEditedSupplier(e, sup)}
                        className="space-y-2.5"
                      >
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                            Nome *
                          </label>
                          <input
                            type="text"
                            required
                            value={editSupName}
                            onChange={(e) => setEditSupName(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                              Contacto
                            </label>
                            <input
                              type="text"
                              value={editSupContact}
                              onChange={(e) => setEditSupContact(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                              Localização
                            </label>
                            <input
                              type="text"
                              value={editSupLocation}
                              onChange={(e) => setEditSupLocation(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                            Site ou Email
                          </label>
                          <input
                            type="text"
                            value={editSupEmailOrSite}
                            onChange={(e) => setEditSupEmailOrSite(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                            Artigos (vírgula)
                          </label>
                          <input
                            type="text"
                            value={editSupArticlesText}
                            onChange={(e) => setEditSupArticlesText(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                            Notas
                          </label>
                          <input
                            type="text"
                            value={editSupNotes}
                            onChange={(e) => setEditSupNotes(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                          />
                        </div>
                        <div className="flex justify-end gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingSupplierId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                          >
                            Guardar
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-base font-bold text-slate-900">
                              {sup.name}
                            </h3>
                            {sup.contact && (
                              <p className="text-xs text-slate-600 mt-0.5">
                                {sup.contact}
                              </p>
                            )}
                            {sup.emailOrSite && (
                              <p className="text-xs text-slate-500 mt-0.5 break-all">
                                {sup.emailOrSite}
                              </p>
                            )}
                            {sup.location && (
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                {sup.location}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditingSupplier(sup)}
                              title="Editar fornecedor"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSupplier(sup)}
                              title="Eliminar fornecedor"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {Array.isArray(sup.articles) && sup.articles.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {sup.articles.map((art, idx) => (
                              <span
                                key={`${art}-${idx}`}
                                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200/60"
                              >
                                {art}
                              </span>
                            ))}
                          </div>
                        )}

                        {sup.notes && (
                          <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                            {sup.notes}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* COMPRAS */}
        {tab === 'purchases' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Compras a Fornecedores
                </h1>
                <p className="text-sm text-slate-500">
                  Regista bobinas de filamento e consumíveis/itens — média atual:{' '}
                  <span className="font-semibold text-slate-800">
                    {averageFilamentPriceInfo.avgPrice.toFixed(2)} €/kg
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPurchaseForm(!showNewPurchaseForm)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>{showNewPurchaseForm ? 'Fechar Formulário' : '+ Nova Compra'}</span>
              </button>
            </div>

            {showNewPurchaseForm && (
              <form
                onSubmit={handleAddPurchase}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Fornecedor
                    </label>
                    <select
                      value={purSupplier}
                      onChange={(e) => setPurSupplier(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      {suppliers.length === 0 && (
                        <option value="Fornecedor">Fornecedor</option>
                      )}
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Descrição da Compra
                    </label>
                    <input
                      type="text"
                      value={purDesc}
                      onChange={(e) => setPurDesc(e.target.value)}
                      placeholder="Ex: 4x PLA Preto + Bicos 0.4mm"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Valor Total (€)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={purAmount}
                        onChange={(e) => setPurAmount(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Estado
                      </label>
                      <select
                        value={purStatus}
                        onChange={(e) =>
                          setPurStatus(
                            e.target.value as 'Pendente' | 'Concluída'
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="Pendente">Pendente</option>
                        <option value="Concluída">Concluída</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#f8f9fb] border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Detalhe de Bobinas ou Outros Itens
                    </div>

                    <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 gap-0.5">
                      <button
                        type="button"
                        onClick={() => setLineKind('filament')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                          lineKind === 'filament'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Filamento (Bobina)
                      </button>
                      <button
                        type="button"
                        onClick={() => setLineKind('item')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                          lineKind === 'item'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Outro Item / Peça
                      </button>
                    </div>
                  </div>

                  {lineKind === 'filament' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                      <select
                        value={lineMaterial}
                        onChange={(e) => setLineMaterial(e.target.value)}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                      >
                        {materialsList.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <select
                        value={lineColor}
                        onChange={(e) => setLineColor(e.target.value)}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                      >
                        {colorsList.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        value={lineSpools}
                        onChange={(e) => setLineSpools(e.target.value)}
                        placeholder="Bobinas"
                        className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={lineUnitPrice}
                        onChange={(e) => setLineUnitPrice(e.target.value)}
                        placeholder="€/bobina"
                        className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddPurchaseLine}
                        className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold"
                      >
                        + Bobina
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        value={lineLabel}
                        onChange={(e) => setLineLabel(e.target.value)}
                        placeholder="Ex: Bico 0.4mm, Ímanes, Cola..."
                        className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <input
                        type="number"
                        min="1"
                        value={lineSpools}
                        onChange={(e) => setLineSpools(e.target.value)}
                        placeholder="Qtd"
                        className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={lineUnitPrice}
                        onChange={(e) => setLineUnitPrice(e.target.value)}
                        placeholder="Preço un. (€)"
                        className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddPurchaseLine}
                        className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold"
                      >
                        + Item
                      </button>
                    </div>
                  )}

                  {purLines.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {purLines.map((l) => (
                        <span
                          key={l.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium"
                        >
                          <span>
                            {l.spools}x {l.label} ({(l.spools * l.unitPrice).toFixed(2)}{' '}
                            €)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPurLines((prev) => prev.filter((x) => x.id !== l.id))
                            }
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    Registar Compra
                  </button>
                </div>
              </form>
            )}

            {editingPurchaseId && (
              <div className="bg-white border-2 border-slate-900 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Editar Compra
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingPurchaseId(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {purchases
                  .filter((p) => p.id === editingPurchaseId)
                  .map((pur) => (
                    <form
                      key={pur.id}
                      onSubmit={(e) => handleSaveEditedPurchase(e, pur)}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Data
                          </label>
                          <input
                            type="date"
                            value={editPurDate}
                            onChange={(e) => setEditPurDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Fornecedor
                          </label>
                          <input
                            type="text"
                            value={editPurSupplier}
                            onChange={(e) => setEditPurSupplier(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                          />
                        </div>
                        <div className="lg:col-span-2">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Descrição *
                          </label>
                          <input
                            type="text"
                            required
                            value={editPurDesc}
                            onChange={(e) => setEditPurDesc(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                              Valor (€)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={editPurAmount}
                              onChange={(e) => setEditPurAmount(e.target.value)}
                              className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                              Estado
                            </label>
                            <select
                              value={editPurStatus}
                              onChange={(e) =>
                                setEditPurStatus(
                                  e.target.value as 'Pendente' | 'Concluída'
                                )
                              }
                              className="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                            >
                              <option value="Pendente">Pendente</option>
                              <option value="Concluída">Concluída</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPurchaseId(null)}
                          className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                        >
                          Guardar Alterações
                        </button>
                      </div>
                    </form>
                  ))}
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-4">Data</th>
                    <th className="py-3.5 px-4">Fornecedor</th>
                    <th className="py-3.5 px-4">Descrição</th>
                    <th className="py-3.5 px-4">Estado</th>
                    <th className="py-3.5 px-4 text-right">Valor</th>
                    <th className="py-3.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {purchases.map((pur) => (
                    <tr key={pur.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-500">
                        {pur.date}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {pur.supplierName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{pur.description}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                            pur.status === 'Concluída'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {pur.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                        {pur.amount.toFixed(2)} €
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => startEditingPurchase(pur)}
                          title="Editar compra"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center align-middle"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePurchase(pur)}
                          title="Eliminar compra"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center align-middle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* NOTÍCIAS (HOME) */}
        {tab === 'news' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Notícias &amp; Avisos (Página Inicial)
              </h1>
              <p className="text-sm text-slate-500">
                Publica e ajusta novidades, feiras ou promoções exibidas na Home
              </p>
            </div>

            <form
              onSubmit={handleAddNews}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Título *
                  </label>
                  <input
                    type="text"
                    required
                    value={newNewsTitle}
                    onChange={(e) => setNewNewsTitle(e.target.value)}
                    placeholder="Ex: Novas cores PLA Matte em stock"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Etiqueta
                  </label>
                  <input
                    type="text"
                    value={newNewsTag}
                    onChange={(e) => setNewNewsTag(e.target.value)}
                    placeholder="Novidade / Feira / Promoção"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Data da Notícia
                  </label>
                  <input
                    type="date"
                    value={newNewsDate}
                    onChange={(e) => setNewNewsDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Imagem da Notícia (Carregar ficheiro ou URL)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newNewsImg}
                    onChange={(e) => setNewNewsImg(e.target.value)}
                    placeholder="https://... (opcional)"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      {uploadingNewsImg ? 'A carregar...' : 'Carregar Foto'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleNewNewsImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Resumo *
                </label>
                <textarea
                  rows={2}
                  required
                  value={newNewsSummary}
                  onChange={(e) => setNewNewsSummary(e.target.value)}
                  placeholder="Escreve a mensagem que aparece na página inicial..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newNewsActive}
                    onChange={(e) => setNewNewsActive(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Ativa na Página Inicial</span>
                </label>

                <button
                  type="submit"
                  disabled={savingNews || uploadingNewsImg}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-slate-950 text-xs font-semibold"
                >
                  {savingNews ? 'A publicar...' : 'Publicar Notícia'}
                </button>
              </div>
            </form>

            <div className="space-y-3">
              {newsList.map((item) => {
                const isEditing = editingNewsId === item.id
                const formattedDate = formatNewsDisplayDate(item.created_at)

                return (
                  <div
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                  >
                    {isEditing ? (
                      <form
                        onSubmit={(e) => handleSaveEditedNews(e, item)}
                        className="space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                              Título *
                            </label>
                            <input
                              type="text"
                              required
                              value={editNewsTitle}
                              onChange={(e) => setEditNewsTitle(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                              Etiqueta
                            </label>
                            <input
                              type="text"
                              value={editNewsTag}
                              onChange={(e) => setEditNewsTag(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                              Data da Notícia
                            </label>
                            <input
                              type="date"
                              value={editNewsDate}
                              onChange={(e) => setEditNewsDate(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Imagem (URL ou Ficheiro)
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={editNewsImg}
                              onChange={(e) => setEditNewsImg(e.target.value)}
                              placeholder="https://... (opcional)"
                              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                            />
                            <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer shrink-0">
                              <Upload className="w-3.5 h-3.5 text-amber-600" />
                              <span>
                                {uploadingEditNewsImg
                                  ? 'A carregar...'
                                  : 'Trocar Foto'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleEditNewsImageUpload}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Resumo *
                          </label>
                          <textarea
                            rows={2}
                            required
                            value={editNewsSummary}
                            onChange={(e) => setEditNewsSummary(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editNewsActive}
                              onChange={(e) => setEditNewsActive(e.target.checked)}
                              className="rounded border-slate-300"
                            />
                            <span>Ativa na Página Inicial</span>
                          </label>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={cancelEditingNews}
                              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={updatingNews || uploadingEditNewsImg}
                              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold"
                            >
                              {updatingNews ? 'A guardar...' : 'Guardar Alterações'}
                            </button>
                          </div>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                          {item.image_url && !brokenMediaUrls[item.image_url] && (
                            <img
                              src={item.image_url}
                              alt={item.title}
                              onError={() => markMediaBroken(item.image_url)}
                              className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          )}
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-900">
                                {item.tag || 'Novidade'}
                              </span>
                              {formattedDate && (
                                <span className="text-[11px] font-medium text-slate-500">
                                  {formattedDate}
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                  item.active
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {item.active ? 'Ativa' : 'Oculta'}
                              </span>
                            </div>
                            <h3 className="font-display text-base font-bold text-slate-900">
                              {item.title}
                            </h3>
                            <p className="text-xs text-slate-600">{item.summary}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditingNews(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleNewsActive(item)}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold"
                          >
                            {item.active ? 'Ocultar' : 'Ativar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNews(item)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
```[cite: 5]
