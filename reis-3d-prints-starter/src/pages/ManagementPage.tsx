import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  Filter,
  FolderKanban,
  HelpCircle,
  Kanban,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Newspaper,
  Package,
  Palette,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  Wallet,
  Wrench,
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
import { BRAND_CONFIG, DEMO_ORDERS, DEMO_PRODUCTS } from '../lib/contacts'
import { Logo } from '../components/Logo'

// ============================================================================
// TIPOS E INTERFACES
// ============================================================================

export type ActiveTab =
  | 'dashboard'
  | 'orders'
  | 'kanban'
  | 'products'
  | 'news'
  | 'customers'
  | 'suppliers'
  | 'purchases'
  | 'calendar'
  | 'calculator'
  | 'finance'

export type FinancialSubTab = 'overview' | 'receivables' | 'payables' | 'expenses' | 'movements'
export type FinancialPeriodMode = 'week' | 'month' | 'quarter' | 'year'
export type OrdersStatusFilter = 'pending' | 'completed' | 'all'
export type KanbanViewTab = 'active' | 'completed'
export type FinancialMovementFilter = 'all' | 'income' | 'expense'

export interface PurchaseLineItem {
  id: string
  label: string
  itemType?: 'filament' | 'other'
  material?: string
  color?: string
  spools: number
  unitPrice: number
}

export interface PurchaseItem {
  id: string
  supplierName: string
  description: string
  amount: number
  date: string
  status: 'Pendente' | 'Concluída'
  lines?: PurchaseLineItem[]
}

export interface SupplierItem {
  id: string
  name: string
  contact?: string
  email?: string
  phone?: string
  category?: string
  notes?: string
}

export interface CustomerItem {
  id: string
  name: string
  contact?: string
  email?: string
  phone?: string
  notes?: string
}

export interface NewsItem {
  id: string
  title: string
  summary: string
  content?: string
  imageUrl?: string
  date?: string
  active: boolean
}

export interface FairEventItem {
  id: string
  title: string
  startDate: string
  endDate: string
  location?: string
}

export interface FairSaleItem {
  id: string
  fairTitle: string
  date: string
  totalSold: number
  fairCost: number
  notes?: string
}

export interface SizeEstimateTier {
  label: string
  maxCm: number
  grams: number
  hours: number
  minutes: number
  cost: number
}

export interface PaymentSettings {
  mbwayPhone: string
  iban: string
  accountHolder: string
  entityRef: string
  notes: string
}

export interface CatalogProduct extends Product {
  subcategory?: string
}

export interface ManagedOrder extends Order {
  customer_name?: string
  customer_contact?: string
  product_name?: string
  description?: string
  due_date?: string
  notes?: string
  size_label?: string
  quantity?: number
}

// ============================================================================
// CONSTANTES E HELPERS
// ============================================================================

const EXPECTED_PIN = import.meta.env.VITE_GESTAO_PIN || 'r3dp2026'

const LS_MATERIALS_KEY = 'r3dp_materials_v1'
const LS_COLORS_KEY = 'r3dp_colors_v1'
const LS_PAYMENT_KEY = 'r3dp_payment_settings_v1'
const LS_FAIR_SALES_KEY = 'r3dp_fair_sales_v1'
const LS_SIZE_ESTIMATES_KEY = 'r3dp_size_estimates_v1'

const INITIAL_MATERIALS = ['PLA', 'PLA Silk', 'PLA Glow', 'PETG', 'ABS', 'TPU']
const INITIAL_COLORS = [
  'Preto',
  'Branco',
  'Cinzento',
  'Vermelho',
  'Azul',
  'Verde',
  'Amarelo',
  'Laranja',
  'Dourado',
  'Prateado',
  'Roxo',
  'Rosa',
  'Transparente',
]

const KANBAN_STAGES: KanbanStage[] = [
  'Orçamento',
  'Aguarda Sinal',
  'Em Impressão',
  'Pós-Processamento',
  'Pronto / Embalado',
]

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  mbwayPhone: '',
  iban: '',
  accountHolder: BRAND_CONFIG.name || 'Reis 3D Prints',
  entityRef: '',
  notes: '',
}

const DEMO_CUSTOMERS: CustomerItem[] = [
  { id: 'cust-1', name: 'Cliente Exemplo', contact: 'WhatsApp', notes: 'Contacto inicial' },
]

const DEMO_SUPPLIERS: SupplierItem[] = [
  { id: 'sup-1', name: 'AliExpress', category: 'Filamentos & Consumíveis' },
  { id: 'sup-2', name: 'Bambu Lab', category: 'Filamentos & Peças' },
]

const DEMO_PURCHASES: PurchaseItem[] = []

const DEMO_NEWS: NewsItem[] = [
  {
    id: 'news-1',
    title: 'Novas cores PLA Silk e PETG disponíveis',
    summary: 'Já podes encomendar peças personalizadas com novos acabamentos metálicos e mate.',
    date: '2026-12-01',
    active: true,
  },
]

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
  [`${year}-05-01`]: 'Dia do Trabalhador',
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

const isMissingColumnError = (err: any, colName: string): boolean => {
  const msg = String(err?.message || err?.details || '').toLowerCase()
  return (
    msg.includes(colName.toLowerCase()) &&
    (msg.includes('column') || msg.includes('schema cache'))
  )
}

const getPeriodRange = (
  mode: FinancialPeriodMode,
  refDateStr: string,
  year: number,
  monthIndex0: number,
  quarter: 1 | 2 | 3 | 4
): { start: string; end: string; label: string } => {
  if (mode === 'year') {
    return {
      start: `${year}-01-01`,
      end: `${year}-12-31`,
      label: `Ano ${year}`,
    }
  }
  if (mode === 'quarter') {
    const startMonth = (quarter - 1) * 3 + 1
    const endMonth = startMonth + 2
    const lastDay = new Date(year, endMonth, 0).getDate()
    const sm = String(startMonth).padStart(2, '0')
    const em = String(endMonth).padStart(2, '0')
    return {
      start: `${year}-${sm}-01`,
      end: `${year}-${em}-${String(lastDay).padStart(2, '0')}`,
      label: `${quarter}º Trimestre ${year}`,
    }
  }
  if (mode === 'week') {
    const base = refDateStr ? new Date(`${refDateStr}T12:00:00`) : new Date()
    const day = base.getDay()
    const diffToMonday = day === 0 ? -6 : 1 - day
    const monday = new Date(base)
    monday.setDate(base.getDate() + diffToMonday)
    const sunday = new Date(monday)
    sunday.setDate(monday.getDate() + 6)
    const fmt = (d: Date) => d.toISOString().slice(0, 10)
    return {
      start: fmt(monday),
      end: fmt(sunday),
      label: `Semana ${fmt(monday)} a ${fmt(sunday)}`,
    }
  }
  const mm = String(monthIndex0 + 1).padStart(2, '0')
  const lastDay = new Date(year, monthIndex0 + 1, 0).getDate()
  return {
    start: `${year}-${mm}-01`,
    end: `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
    label: `${MONTH_NAMES_PT[monthIndex0]} ${year}`,
  }
}

// ============================================================================
// COMPONENTE PRINCIPAL: ManagementPage
// ============================================================================

export const ManagementPage: React.FC = () => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    return sessionStorage.getItem('r3dp_gestao_ok') === '1'
  })
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(false)

  const [tab, setTab] = useState<ActiveTab>('dashboard')
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState<CatalogProduct[]>(
    DEMO_PRODUCTS as CatalogProduct[]
  )
  const [orders, setOrders] = useState<ManagedOrder[]>(DEMO_ORDERS as ManagedOrder[])
  const [customers, setCustomers] = useState<CustomerItem[]>(DEMO_CUSTOMERS)
  const [suppliers, setSuppliers] = useState<SupplierItem[]>(DEMO_SUPPLIERS)
  const [purchases, setPurchases] = useState<PurchaseItem[]>(DEMO_PURCHASES)
  const [newsList, setNewsList] = useState<NewsItem[]>(DEMO_NEWS)
  const [customCategories, setCustomCategories] = useState<string[]>([])
  const [customSubcategories, setCustomSubcategories] = useState<string[]>([])
  const [toast, setToast] = useState<string | null>(null)

  // Filtros e estados de Encomendas / Kanban
  const [ordersStatusFilter, setOrdersStatusFilter] = useState<OrdersStatusFilter>('pending')
  const [kanbanViewTab, setKanbanViewTab] = useState<KanbanViewTab>('active')
  const [msgModalOrder, setMsgModalOrder] = useState<ManagedOrder | null>(null)
  const [msgTemplate, setMsgTemplate] = useState<'quote' | 'payment' | 'ready'>('quote')

  // Novo Produto
  const [newProdName, setNewProdName] = useState('')
  const [newProdCat, setNewProdCat] = useState(BRAND_CONFIG.categories?.[0] || 'Geral')
  const [newProdSubcat, setNewProdSubcat] = useState('')
  const [creatingNewCat, setCreatingNewCat] = useState(false)
  const [newProdDesc, setNewProdDesc] = useState('')
  const [newProdMat, setNewProdMat] = useState('PLA+ · Várias cores')
  const [newProdImg, setNewProdImg] = useState('')
  const [newProdActive, setNewProdActive] = useState(true)
  const [savingProd, setSavingProd] = useState(false)
  const newProdFileRef = useRef<HTMLInputElement | null>(null)

  // Edição de Produto
  const [editingProdId, setEditingProdId] = useState<string | null>(null)
  const [editProdName, setEditProdName] = useState('')
  const [editProdCat, setEditProdCat] = useState('')
  const [editProdSubcat, setEditProdSubcat] = useState('')
  const [editProdDesc, setEditProdDesc] = useState('')
  const [editProdMat, setEditProdMat] = useState('')
  const [editProdImg, setEditProdImg] = useState('')
  const [editProdActive, setEditProdActive] = useState(true)

  // Notícias (Home)
  const [newsTitle, setNewsTitle] = useState('')
  const [newsSummary, setNewsSummary] = useState('')
  const [newsContent, setNewsContent] = useState('')
  const [newsImageUrl, setNewsImageUrl] = useState('')
  const [newsDate, setNewsDate] = useState('2026-12-09')
  const [newsActive, setNewsActive] = useState(true)
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null)
  const newsFileRef = useRef<HTMLInputElement | null>(null)

  // Nova Encomenda
  const [showNewOrder, setShowNewOrder] = useState(false)
  const [ordCustomer, setOrdCustomer] = useState('')
  const [ordContact, setOrdContact] = useState('')
  const [ordOrigin, setOrdOrigin] = useState<OrderOrigin>('WhatsApp')
  const [ordProduct, setOrdProduct] = useState('')
  const [ordSizeLabel, setOrdSizeLabel] = useState('Base')
  const [ordQuantity, setOrdQuantity] = useState('1')
  const [ordDesc, setOrdDesc] = useState('')
  const [ordPriority, setOrdPriority] = useState<OrderPriority>('Normal')
  const [ordDueDate, setOrdDueDate] = useState('')
  const [ordTotal, setOrdTotal] = useState('0')
  const [ordCost, setOrdCost] = useState('0')

  // Clientes
  const [newCustName, setNewCustName] = useState('')
  const [newCustContact, setNewCustContact] = useState('')
  const [newCustEmail, setNewCustEmail] = useState('')
  const [newCustPhone, setNewCustPhone] = useState('')
  const [newCustNotes, setNewCustNotes] = useState('')

  // Fornecedores
  const [newSupName, setNewSupName] = useState('')
  const [newSupContact, setNewSupContact] = useState('')
  const [newSupEmail, setNewSupEmail] = useState('')
  const [newSupPhone, setNewSupPhone] = useState('')
  const [newSupCat, setNewSupCat] = useState('')
  const [newSupNotes, setNewSupNotes] = useState('')

  // Compras (Criação + Linhas)
  const [showNewPurchaseForm, setShowNewPurchaseForm] = useState(false)
  const [purSupplier, setPurSupplier] = useState('')
  const [purDesc, setPurDesc] = useState('')
  const [purAmount, setPurAmount] = useState('0')
  const [purStatus, setPurStatus] = useState<'Pendente' | 'Concluída'>('Pendente')
  const [purLines, setPurLines] = useState<PurchaseLineItem[]>([])

  const [lineItemType, setLineItemType] = useState<'filament' | 'other'>('filament')
  const [lineLabel, setLineLabel] = useState('')
  const [lineMaterial, setLineMaterial] = useState('PLA')
  const [lineColor, setLineColor] = useState('Preto')
  const [lineSpools, setLineSpools] = useState('1')
  const [lineUnitPrice, setLineUnitPrice] = useState('16')

  // Edição de Compra (Incluindo Linhas)
  const [editingPurchaseId, setEditingPurchaseId] = useState<string | null>(null)
  const [editPurSupplier, setEditPurSupplier] = useState('')
  const [editPurDesc, setEditPurDesc] = useState('')
  const [editPurAmount, setEditPurAmount] = useState('0')
  const [editPurDate, setEditPurDate] = useState('')
  const [editPurStatus, setEditPurStatus] = useState<'Pendente' | 'Concluída'>('Pendente')
  const [editPurLines, setEditPurLines] = useState<PurchaseLineItem[]>([])

  const [editLineItemType, setEditLineItemType] = useState<'filament' | 'other'>('filament')
  const [editLineLabel, setEditLineLabel] = useState('')
  const [editLineMaterial, setEditLineMaterial] = useState('PLA')
  const [editLineColor, setEditLineColor] = useState('Preto')
  const [editLineSpools, setEditLineSpools] = useState('1')
  const [editLineUnitPrice, setEditLineUnitPrice] = useState('16')

  // Materiais, Cores e Estimativas de Tamanho
  const [materialsList, setMaterialsList] = useState<string[]>(() =>
    loadSavedStringArray(LS_MATERIALS_KEY, INITIAL_MATERIALS)
  )
  const [colorsList, setColorsList] = useState<string[]>(() =>
    loadSavedStringArray(LS_COLORS_KEY, INITIAL_COLORS)
  )
  const [newMaterialInput, setNewMaterialInput] = useState('')
  const [newColorInput, setNewColorInput] = useState('')
  const [savedSizeMap, setSavedSizeMap] = useState<Record<string, SizeEstimateTier[]>>(() =>
    loadSavedJson<Record<string, SizeEstimateTier[]>>(LS_SIZE_ESTIMATES_KEY, {})
  )

  // Calendário & Feiras
  const [calYear, setCalYear] = useState<number>(2026)
  const [calMonth, setCalMonth] = useState<number>(11)
  const [showDeliveriesOnCal, setShowDeliveriesOnCal] = useState(true)
  const [showFairsOnCal, setShowFairsOnCal] = useState(true)
  const [showHolidaysOnCal, setShowHolidaysOnCal] = useState(true)
  const [fairs, setFairs] = useState<FairEventItem[]>([])
  const [newFairTitle, setNewFairTitle] = useState('')
  const [newFairStartDate, setNewFairStartDate] = useState('2026-12-19')
  const [newFairEndDate, setNewFairEndDate] = useState('2026-12-20')
  const [newFairLocation, setNewFairLocation] = useState('')

  // Vendas rápidas em Feiras
  const [fairSales, setFairSales] = useState<FairSaleItem[]>(() =>
    loadSavedArray<FairSaleItem>(LS_FAIR_SALES_KEY, [])
  )
  const [quickFairTitle, setQuickFairTitle] = useState('')
  const [quickFairDate, setQuickFairDate] = useState('2026-12-07')
  const [quickFairTotal, setQuickFairTotal] = useState('')
  const [quickFairCost, setQuickFairCost] = useState('0')
  const [quickFairNotes, setQuickFairNotes] = useState('')
  const [editingFairSaleId, setEditingFairSaleId] = useState<string | null>(null)
  const [editFairSaleTitle, setEditFairSaleTitle] = useState('')
  const [editFairSaleTotal, setEditFairSaleTotal] = useState('')
  const [editFairSaleCost, setEditFairSaleCost] = useState('')
  const [editFairSaleNotes, setEditFairSaleNotes] = useState('')

  // Definições de Pagamento
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(() =>
    loadSavedJson<PaymentSettings>(LS_PAYMENT_KEY, DEFAULT_PAYMENT_SETTINGS)
  )

  // Calculadora 3D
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

  // Financeiro
  const [finSubTab, setFinSubTab] = useState<FinancialSubTab>('overview')
  const [finPeriodMode, setFinPeriodMode] = useState<FinancialPeriodMode>('month')
  const [finReferenceDate, setFinReferenceDate] = useState<string>('2026-12-09')
  const [finYear, setFinYear] = useState<number>(2026)
  const [finMonthIndex0, setFinMonthIndex0] = useState<number>(11)
  const [finQuarter, setFinQuarter] = useState<1 | 2 | 3 | 4>(4)
  const [receivableSearch, setReceivableSearch] = useState('')
  const [finMovementFilter, setFinMovementFilter] = useState<FinancialMovementFilter>('all')
  const [finMonthFilter, setFinMonthFilter] = useState<string>('all')

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 4000)
  }

  // ============================================================================
  // CÁLCULO MÉDIO €/KG (APENAS LINHAS DE FILAMENTO)
  // ============================================================================

  const averageFilamentPriceInfo = useMemo(() => {
    const prices: number[] = []

    for (const pur of purchases) {
      if (Array.isArray(pur.lines) && pur.lines.length > 0) {
        for (const line of pur.lines) {
          const matName = (line.material || '').trim()
          const isExplicitOther = line.itemType === 'other'
          const isGenericBundle = /^vários$|^varios$|^outro/i.test(matName)
          const matchesNonFilamentLabel =
            /bico|nozzle|íman|iman|caixa|embalagem|cola|lubrific|correia|peça|ferramenta|consum[íi]vel/i.test(
              `${line.label || ''} ${pur.description || ''}`
            )

          const isFilamentLine =
            !isExplicitOther &&
            !isGenericBundle &&
            !matchesNonFilamentLabel &&
            (line.itemType === 'filament' ||
              Boolean(matName) ||
              /filamento|pla|petg|abs|tpu|asa|bobina/i.test(
                `${line.label || ''} ${pur.description || ''}`
              ))

          const spools = Number(line.spools || 0)
          const price = Number(line.unitPrice || 0)
          if (isFilamentLine && spools > 0 && price > 0) {
            for (let i = 0; i < spools; i++) {
              prices.push(price)
            }
          }
        }
      } else if (
        !/bico|nozzle|íman|iman|caixa|embalagem|vários|varios/i.test(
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

  // ============================================================================
  // PERSISTÊNCIA LOCAL E CARREGAMENTO SUPABASE
  // ============================================================================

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

  const refreshData = async () => {
    if (!isSupabaseConfigured || !supabase) return
    try {
      const [
        { data: pData },
        { data: oData },
        { data: cData },
        { data: sData },
        { data: purData },
        { data: nData },
      ] = await Promise.all([
        supabase.from('products').select('*').order('created_at', { ascending: false }),
        supabase.from('orders').select('*').order('created_at', { ascending: false }),
        supabase.from('customers').select('*').order('created_at', { ascending: false }),
        supabase.from('suppliers').select('*').order('created_at', { ascending: false }),
        supabase.from('purchases').select('*').order('purchase_date', { ascending: false }),
        supabase.from('news').select('*').order('created_at', { ascending: false }),
      ])

      if (pData && pData.length > 0) setProducts(pData as CatalogProduct[])
      if (oData && oData.length > 0) {
        setOrders(
          (oData as any[]).map((row) => ({
            ...row,
            attachments: Array.isArray(row.attachments) ? row.attachments : [],
            total_amount: Number(row.total_amount || 0),
            cost_amount: Number(row.cost_amount || 0),
          }))
        )
      }
      if (cData && cData.length > 0) setCustomers(cData as CustomerItem[])
      if (sData && sData.length > 0) setSuppliers(sData as SupplierItem[])
      if (purData) {
        setPurchases(
          (purData as any[]).map((row) => ({
            id: row.id,
            supplierName: row.supplier_name || 'Fornecedor',
            description: row.description || '',
            amount: Number(row.amount || 0),
            date: row.purchase_date || row.date || '',
            status: row.status === 'Concluída' ? 'Concluída' : 'Pendente',
            lines: Array.isArray(row.lines) ? row.lines : [],
          }))
        )
      }
      if (nData && nData.length > 0) {
        setNewsList(
          (nData as any[]).map((row) => ({
            id: row.id,
            title: row.title || '',
            summary: row.summary || '',
            content: row.content || '',
            imageUrl: row.image_url || row.imageUrl || '',
            date: row.published_at || row.date || '',
            active: row.active !== false,
          }))
        )
      }
    } catch (err: any) {
      showToast(`Aviso na sincronização: ${err?.message || 'erro ao ler dados'}`)
    }
  }

  useEffect(() => {
    if (unlocked) refreshData()
  }, [unlocked])

  // ============================================================================
  // OPÇÕES DERIVADAS (CATEGORIAS, SUBCATEGORIAS, PERÍODOS)
  // ============================================================================

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(BRAND_CONFIG.categories || [])
    customCategories.forEach((c) => {
      if (c.trim()) set.add(c.trim())
    })
    products.forEach((p) => {
      if (p.category && p.category.trim()) set.add(p.category.trim())
    })
    return Array.from(set)
  }, [products, customCategories])

  const subcategoryOptions = useMemo(() => {
    const set = new Set<string>(customSubcategories)
    products.forEach((p) => {
      if (p.subcategory && p.subcategory.trim()) set.add(p.subcategory.trim())
    })
    return Array.from(set)
  }, [products, customSubcategories])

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

  const activePeriod = useMemo(
    () =>
      getPeriodRange(
        finPeriodMode,
        finReferenceDate,
        finYear,
        finMonthIndex0,
        finQuarter
      ),
    [finPeriodMode, finReferenceDate, finYear, finMonthIndex0, finQuarter]
  )

  // ============================================================================
  // MÉTRICAS GERAIS E FINANCEIRAS
  // ============================================================================

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.order_status !== 'Terminada')
    const inProduction = activeOrders.filter((o) => o.kanban_stage === 'Em Impressão').length
    const urgentCount = activeOrders.filter((o) => o.priority === 'Urgente').length
    const quotesCount = activeOrders.filter((o) => o.kanban_stage === 'Orçamento').length

    const totalBilled = orders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0)
    const totalReceived = orders
      .filter((o) => o.payment_status === 'Pago')
      .reduce((acc, o) => acc + Number(o.total_amount || 0), 0)
    const totalReceivable = Math.max(0, totalBilled - totalReceived)

    const ordersCosts = orders.reduce((acc, o) => acc + Number(o.cost_amount || 0), 0)
    const purchasesCosts = purchases.reduce((acc, p) => acc + Number(p.amount || 0), 0)
    const fairsCosts = fairSales.reduce((acc, f) => acc + Number(f.fairCost || 0), 0)
    const fairsSold = fairSales.reduce((acc, f) => acc + Number(f.totalSold || 0), 0)

    const totalCosts = ordersCosts + purchasesCosts + fairsCosts
    const netProfit = totalBilled + fairsSold - totalCosts

    return {
      activeCount: activeOrders.length,
      inProduction,
      urgentCount,
      quotesCount,
      totalBilled,
      totalReceived,
      totalReceivable,
      ordersCosts,
      purchasesCosts,
      fairsCosts,
      fairsSold,
      totalCosts,
      netProfit,
    }
  }, [orders, purchases, fairSales])

  const filteredPeriodOrders = useMemo(() => {
    return orders.filter((o) => {
      const d = (o.due_date || (o as any).created_at || '').slice(0, 10)
      if (!d) return finPeriodMode === 'year'
      return d >= activePeriod.start && d <= activePeriod.end
    })
  }, [orders, activePeriod, finPeriodMode])

  const filteredPeriodPurchases = useMemo(() => {
    return purchases.filter((p) => {
      const d = (p.date || '').slice(0, 10)
      if (!d) return finPeriodMode === 'year'
      return d >= activePeriod.start && d <= activePeriod.end
    })
  }, [purchases, activePeriod, finPeriodMode])

  const filteredPeriodFairSales = useMemo(() => {
    return fairSales.filter((f) => {
      const d = (f.date || '').slice(0, 10)
      if (!d) return finPeriodMode === 'year'
      return d >= activePeriod.start && d <= activePeriod.end
    })
  }, [fairSales, activePeriod, finPeriodMode])

  const periodMetrics = useMemo(() => {
    const billed = filteredPeriodOrders.reduce(
      (acc, o) => acc + Number(o.total_amount || 0),
      0
    )
    const receivedOrders = filteredPeriodOrders
      .filter((o) => o.payment_status === 'Pago')
      .reduce((acc, o) => acc + Number(o.total_amount || 0), 0)
    const fairsIncome = filteredPeriodFairSales.reduce(
      (acc, f) => acc + Number(f.totalSold || 0),
      0
    )
    const ordersCost = filteredPeriodOrders.reduce(
      (acc, o) => acc + Number(o.cost_amount || 0),
      0
    )
    const purchasesCost = filteredPeriodPurchases.reduce(
      (acc, p) => acc + Number(p.amount || 0),
      0
    )
    const fairsCost = filteredPeriodFairSales.reduce(
      (acc, f) => acc + Number(f.fairCost || 0),
      0
    )
    const totalIncome = receivedOrders + fairsIncome
    const totalExpenses = ordersCost + purchasesCost + fairsCost
    return {
      billed,
      totalIncome,
      ordersCost,
      purchasesCost,
      fairsCost,
      totalExpenses,
      net: billed + fairsIncome - totalExpenses,
    }
  }, [filteredPeriodOrders, filteredPeriodPurchases, filteredPeriodFairSales])

  // ============================================================================
  // CALCULADORA 3D
  // ============================================================================

  const calculatorResult = useMemo(() => {
    const priceKg = Math.max(0, Number(calcPricePerKg) || 0)
    const grams = Math.max(0, Number(calcGrams) || 0)
    const hours = Math.max(0, Number(calcHours) || 0)
    const minutes = Math.max(0, Number(calcMinutes) || 0)
    const watts = Math.max(0, Number(calcWatts) || 0)
    const kwhCost = Math.max(0, Number(calcKwhCost) || 0)
    const pieces = Math.max(1, Number(calcPiecesCount) || 1)
    const profitPct = Math.max(0, Number(calcProfitPercent) || 0)

    const filamentCost = (grams / 1000) * priceKg
    const totalHours = hours + minutes / 60
    const energyCost = (watts / 1000) * totalHours * kwhCost
    const batchBaseCost = filamentCost + energyCost
    const unitBaseCost = batchBaseCost / pieces
    const batchSuggestedPrice = batchBaseCost * (1 + profitPct / 100)
    const unitSuggestedPrice = batchSuggestedPrice / pieces

    return {
      filamentCost,
      energyCost,
      batchBaseCost,
      unitBaseCost,
      batchSuggestedPrice,
      unitSuggestedPrice,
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
  ])

  // ============================================================================
  // HANDLERS DE AUTENTICAÇÃO, PRODUTOS, NOTÍCIAS E ENCOMENDAS
  // ============================================================================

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

  const handleLogout = () => {
    sessionStorage.removeItem('r3dp_gestao_ok')
    setUnlocked(false)
    setPinInput('')
  }

  const uploadMediaFile = async (
    file: File,
    folder: 'produtos' | 'noticias'
  ): Promise<string | null> => {
    if (!isSupabaseConfigured || !supabase) {
      return URL.createObjectURL(file)
    }
    const ext = file.name.split('.').pop() || 'jpg'
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
    const { error } = await supabase.storage.from('r3dp-media').upload(path, file)
    if (error) {
      showToast(`Erro ao carregar imagem: ${error.message}`)
      return null
    }
    const { data } = supabase.storage.from('r3dp-media').getPublicUrl(path)
    return data?.publicUrl || null
  }

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProdName.trim()) return
    setSavingProd(true)

    const payload: Record<string, any> = {
      name: newProdName.trim(),
      category: newProdCat.trim() || 'Geral',
      subcategory: newProdSubcat.trim() || undefined,
      description: newProdDesc.trim(),
      material_hint: newProdMat.trim() || 'PLA+',
      image_url: newProdImg.trim() || undefined,
      active: newProdActive,
    }

    if (isSupabaseConfigured && supabase) {
      let { data, error } = await supabase
        .from('products')
        .insert(payload)
        .select()
        .single()
      if (error && isMissingColumnError(error, 'subcategory')) {
        const { subcategory: _omit, ...withoutSub } = payload
        const retry = await supabase.from('products').insert(withoutSub).select().single()
        data = retry.data
        error = retry.error
      }
      if (!error && data) {
        setProducts((prev) => [{ ...(data as any), subcategory: payload.subcategory }, ...prev])
      } else if (error) {
        showToast(`Guardado localmente (aviso BD): ${error.message}`)
        setProducts((prev) => [
          { id: `prod-${Date.now()}`, ...(payload as CatalogProduct) },
          ...prev,
        ])
      }
    } else {
      setProducts((prev) => [
        { id: `prod-${Date.now()}`, ...(payload as CatalogProduct) },
        ...prev,
      ])
    }

    setNewProdName('')
    setNewProdSubcat('')
    setNewProdDesc('')
    setNewProdImg('')
    setSavingProd(false)
    showToast('Produto adicionado ao catálogo!')
  }

  const startEditingProduct = (prod: CatalogProduct) => {
    setEditingProdId(prod.id)
    setEditProdName(prod.name)
    setEditProdCat(prod.category || 'Geral')
    setEditProdSubcat(prod.subcategory || '')
    setEditProdDesc(prod.description || '')
    setEditProdMat(prod.material_hint || '')
    setEditProdImg(prod.image_url || '')
    setEditProdActive(prod.active !== false)
  }

  const handleSaveEditedProduct = async (e: React.FormEvent, prod: CatalogProduct) => {
    e.preventDefault()
    const updated: CatalogProduct = {
      ...prod,
      name: editProdName.trim() || prod.name,
      category: editProdCat.trim() || prod.category,
      subcategory: editProdSubcat.trim() || undefined,
      description: editProdDesc.trim(),
      material_hint: editProdMat.trim(),
      image_url: editProdImg.trim() || undefined,
      active: editProdActive,
    }

    if (isSupabaseConfigured && supabase && !prod.id.startsWith('prod-')) {
      const { error } = await supabase
        .from('products')
        .update({
          name: updated.name,
          category: updated.category,
          description: updated.description,
          material_hint: updated.material_hint,
          image_url: updated.image_url || null,
          active: updated.active,
        })
        .eq('id', prod.id)
      if (error) {
        showToast(`Erro ao atualizar produto: ${error.message}`)
        return
      }
    }

    setProducts((prev) => prev.map((p) => (p.id === prod.id ? updated : p)))
    setEditingProdId(null)
    showToast('Produto atualizado!')
  }

  const handleDeleteProduct = async (prod: CatalogProduct) => {
    if (isSupabaseConfigured && supabase && !prod.id.startsWith('prod-')) {
      const { error } = await supabase.from('products').delete().eq('id', prod.id)
      if (error) {
        showToast(`Erro ao eliminar produto: ${error.message}`)
        return
      }
    }
    setProducts((prev) => prev.filter((p) => p.id !== prod.id))
    showToast('Produto removido!')
  }

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newsTitle.trim()) return

    const itemData: NewsItem = {
      id: editingNewsId || `news-${Date.now()}`,
      title: newsTitle.trim(),
      summary: newsSummary.trim(),
      content: newsContent.trim(),
      imageUrl: newsImageUrl.trim() || undefined,
      date: newsDate || '2026-12-09',
      active: newsActive,
    }

    if (isSupabaseConfigured && supabase) {
      const dbRow = {
        title: itemData.title,
        summary: itemData.summary,
        content: itemData.content,
        image_url: itemData.imageUrl || null,
        published_at: itemData.date,
        active: itemData.active,
      }
      if (editingNewsId && !editingNewsId.startsWith('news-')) {
        const { error } = await supabase.from('news').update(dbRow).eq('id', editingNewsId)
        if (error) showToast(`Aviso BD notícias: ${error.message}`)
      } else {
        const { data, error } = await supabase.from('news').insert(dbRow).select().single()
        if (!error && data) itemData.id = (data as any).id
      }
    }

    if (editingNewsId) {
      setNewsList((prev) => prev.map((n) => (n.id === editingNewsId ? itemData : n)))
      setEditingNewsId(null)
    } else {
      setNewsList((prev) => [itemData, ...prev])
    }

    setNewsTitle('')
    setNewsSummary('')
    setNewsContent('')
    setNewsImageUrl('')
    showToast('Notícia guardada!')
  }

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ordCustomer.trim()) return

    const qtyNum = Math.max(1, Number(ordQuantity) || 1)
    const sizeInfo = ordSizeLabel && ordSizeLabel !== 'Base' ? ` [${ordSizeLabel}]` : ''
    const productTitle =
      (ordProduct.trim() || 'Peça Personalizada') +
      (qtyNum > 1 ? ` (${qtyNum}x)` : '') +
      sizeInfo

    const newOrder: ManagedOrder = {
      id: `ord-${Date.now()}`,
      customer_name: ordCustomer.trim(),
      customer_contact: ordContact.trim(),
      origin: ordOrigin,
      product_name: productTitle,
      description: ordDesc.trim(),
      size_label: ordSizeLabel,
      quantity: qtyNum,
      priority: ordPriority,
      kanban_stage: 'Orçamento',
      order_status: 'Em Curso',
      payment_status: 'Por Pagar' as PaymentStatus,
      due_date: ordDueDate || undefined,
      total_amount: Math.max(0, Number(ordTotal) || 0),
      cost_amount: Math.max(0, Number(ordCost) || 0),
      attachments: [],
    } as ManagedOrder

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('orders')
        .insert({
          customer_name: newOrder.customer_name,
          customer_contact: newOrder.customer_contact,
          origin: newOrder.origin,
          product_name: newOrder.product_name,
          description: newOrder.description,
          priority: newOrder.priority,
          kanban_stage: newOrder.kanban_stage,
          order_status: newOrder.order_status,
          payment_status: newOrder.payment_status,
          due_date: newOrder.due_date || null,
          total_amount: newOrder.total_amount,
          cost_amount: newOrder.cost_amount,
        })
        .select()
        .single()
      if (!error && data) {
        newOrder.id = (data as any).id
      }
    }

    setOrders((prev) => [newOrder, ...prev])
    setOrdCustomer('')
    setOrdContact('')
    setOrdProduct('')
    setOrdDesc('')
    setOrdTotal('0')
    setOrdCost('0')
    setShowNewOrder(false)
    showToast('Encomenda criada!')
  }

  const handleAdvanceKanban = async (ord: ManagedOrder) => {
    const idx = KANBAN_STAGES.indexOf(ord.kanban_stage as KanbanStage)
    const nextStage =
      idx >= 0 && idx < KANBAN_STAGES.length - 1
        ? KANBAN_STAGES[idx + 1]
        : 'Pronto / Embalado'

    if (isSupabaseConfigured && supabase && !ord.id.startsWith('ord-')) {
      await supabase.from('orders').update({ kanban_stage: nextStage }).eq('id', ord.id)
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === ord.id ? { ...o, kanban_stage: nextStage } : o))
    )
    showToast(`Movida para "${nextStage}"`)
  }

  const handleToggleOrderCompleted = async (ord: ManagedOrder) => {
    const nextStatus = ord.order_status === 'Terminada' ? 'Em Curso' : 'Terminada'
    if (isSupabaseConfigured && supabase && !ord.id.startsWith('ord-')) {
      await supabase.from('orders').update({ order_status: nextStatus }).eq('id', ord.id)
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === ord.id ? { ...o, order_status: nextStatus } : o))
    )
    showToast(
      nextStatus === 'Terminada' ? 'Encomenda marcada como terminada!' : 'Encomenda reaberta!'
    )
  }

  const handleToggleOrderPaid = async (ord: ManagedOrder) => {
    const nextPayment: PaymentStatus = ord.payment_status === 'Pago' ? 'Por Pagar' : 'Pago'
    if (isSupabaseConfigured && supabase && !ord.id.startsWith('ord-')) {
      await supabase.from('orders').update({ payment_status: nextPayment }).eq('id', ord.id)
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === ord.id ? { ...o, payment_status: nextPayment } : o))
    )
    showToast(`Estado de pagamento: ${nextPayment}`)
  }

  // ============================================================================
  // HANDLERS DE CLIENTES, FORNECEDORES E COMPRAS (INCLUINDO LINHAS)
  // ============================================================================

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCustName.trim()) return
    const item: CustomerItem = {
      id: `cust-${Date.now()}`,
      name: newCustName.trim(),
      contact: newCustContact.trim() || undefined,
      email: newCustEmail.trim() || undefined,
      phone: newCustPhone.trim() || undefined,
      notes: newCustNotes.trim() || undefined,
    }
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from('customers').insert(item).select().single()
      if (!error && data) item.id = (data as any).id
    }
    setCustomers((prev) => [item, ...prev])
    setNewCustName('')
    setNewCustContact('')
    setNewCustEmail('')
    setNewCustPhone('')
    setNewCustNotes('')
    showToast('Cliente adicionado!')
  }

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSupName.trim()) return
    const item: SupplierItem = {
      id: `sup-${Date.now()}`,
      name: newSupName.trim(),
      contact: newSupContact.trim() || undefined,
      email: newSupEmail.trim() || undefined,
      phone: newSupPhone.trim() || undefined,
      category: newSupCat.trim() || undefined,
      notes: newSupNotes.trim() || undefined,
    }
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from('suppliers').insert(item).select().single()
      if (!error && data) item.id = (data as any).id
    }
    setSuppliers((prev) => [item, ...prev])
    setNewSupName('')
    setNewSupContact('')
    setNewSupEmail('')
    setNewSupPhone('')
    setNewSupCat('')
    setNewSupNotes('')
    showToast('Fornecedor adicionado!')
  }

  const handleAddPurchaseLine = () => {
    const isOther = lineItemType === 'other'
    const cleanLabel = isOther
      ? lineLabel.trim() || 'Item / Consumível'
      : lineLabel.trim() || `${lineMaterial} ${lineColor}`.trim() || 'Bobina'

    const spoolsNum = Math.max(1, Number(lineSpools) || 1)
    const unitNum = Math.max(0, Number(lineUnitPrice) || 0)
    const item: PurchaseLineItem = {
      id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel,
      itemType: isOther ? 'other' : 'filament',
      material: isOther ? undefined : lineMaterial,
      color: isOther ? undefined : lineColor,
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
      purDesc.trim() ||
      purLines.map((l) => `${l.spools}x ${l.label}`).join(', ')
    const today = new Date().toISOString().slice(0, 10)

    const dbPayload: Record<string, any> = {
      supplier_name: supplierLabel,
      description: finalDesc,
      amount: numericAmount,
      purchase_date: today,
      status: purStatus,
      lines: purLines,
    }

    if (isSupabaseConfigured && supabase) {
      let { data, error } = await supabase
        .from('purchases')
        .insert(dbPayload)
        .select()
        .single()

      if (error && isMissingColumnError(error, 'lines')) {
        const { lines: _omit, ...withoutLines } = dbPayload
        const retry = await supabase
          .from('purchases')
          .insert(withoutLines)
          .select()
          .single()
        data = retry.data
        error = retry.error
      }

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
    showToast('Compra registada na base de dados!')
  }

  const startEditingPurchase = (pur: PurchaseItem) => {
    setEditingPurchaseId(pur.id)
    setEditPurSupplier(pur.supplierName)
    setEditPurDesc(pur.description)
    setEditPurAmount(String(pur.amount ?? 0))
    setEditPurDate(pur.date || '')
    setEditPurStatus(pur.status)
    setEditPurLines(Array.isArray(pur.lines) ? pur.lines : [])
    setEditLineItemType('filament')
    setEditLineLabel('')
    setEditLineMaterial('PLA')
    setEditLineColor('Preto')
    setEditLineSpools('1')
    setEditLineUnitPrice('16')
  }

  const handleAddEditPurchaseLine = () => {
    const isOther = editLineItemType === 'other'
    const cleanLabel = isOther
      ? editLineLabel.trim() || 'Item / Consumível'
      : editLineLabel.trim() || `${editLineMaterial} ${editLineColor}`.trim() || 'Bobina'

    const spoolsNum = Math.max(1, Number(editLineSpools) || 1)
    const unitNum = Math.max(0, Number(editLineUnitPrice) || 0)

    const newLine: PurchaseLineItem = {
      id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel,
      itemType: isOther ? 'other' : 'filament',
      material: isOther ? undefined : editLineMaterial,
      color: isOther ? undefined : editLineColor,
      spools: spoolsNum,
      unitPrice: unitNum,
    }

    const nextLines = [...editPurLines, newLine]
    setEditPurLines(nextLines)
    const sum = nextLines.reduce((acc, l) => acc + l.spools * l.unitPrice, 0)
    if (sum > 0) setEditPurAmount(sum.toFixed(2))
    setEditLineLabel('')
  }

  const handleRemoveEditPurchaseLine = (lineId: string) => {
    const nextLines = editPurLines.filter((l) => l.id !== lineId)
    setEditPurLines(nextLines)
    const sum = nextLines.reduce((acc, l) => acc + l.spools * l.unitPrice, 0)
    setEditPurAmount(sum.toFixed(2))
  }

  const handleUpdateEditPurchaseLine = (
    lineId: string,
    patch: Partial<PurchaseLineItem>
  ) => {
    const nextLines = editPurLines.map((l) => (l.id === lineId ? { ...l, ...patch } : l))
    setEditPurLines(nextLines)
    const sum = nextLines.reduce((acc, l) => acc + l.spools * l.unitPrice, 0)
    if (sum > 0) setEditPurAmount(sum.toFixed(2))
  }

  const handleSaveEditedPurchase = async (e: React.FormEvent, pur: PurchaseItem) => {
    e.preventDefault()
    const linesSum = editPurLines.reduce((acc, l) => acc + l.spools * l.unitPrice, 0)
    const finalDesc =
      editPurDesc.trim() ||
      editPurLines.map((l) => `${l.spools}x ${l.label}`).join(', ') ||
      pur.description

    const updatedFields: Partial<PurchaseItem> = {
      supplierName: editPurSupplier.trim() || pur.supplierName,
      description: finalDesc,
      amount: Math.max(0, Number(editPurAmount) || linesSum),
      date: editPurDate || pur.date,
      status: editPurStatus,
      lines: editPurLines,
    }

    if (isSupabaseConfigured && supabase && !pur.id.startsWith('pur-')) {
      const payload: Record<string, any> = {
        supplier_name: updatedFields.supplierName,
        description: updatedFields.description,
        amount: updatedFields.amount,
        purchase_date: updatedFields.date,
        status: updatedFields.status,
        lines: updatedFields.lines,
      }

      let { error } = await supabase
        .from('purchases')
        .update(payload)
        .eq('id', pur.id)

      if (error && isMissingColumnError(error, 'lines')) {
        const { lines: _omit, ...withoutLines } = payload
        const retry = await supabase
          .from('purchases')
          .update(withoutLines)
          .eq('id', pur.id)
        error = retry.error
      }

      if (error) {
        showToast(`Erro ao atualizar compra: ${error.message}`)
        return
      }
    }

    setPurchases((prev) =>
      prev.map((item) => (item.id === pur.id ? { ...item, ...updatedFields } : item))
    )
    setEditingPurchaseId(null)
    showToast('Compra e linhas atualizadas!')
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

  // ============================================================================
  // HANDLERS DE CALENDÁRIO E FEIRAS
  // ============================================================================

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

    const saleDate = quickFairDate || new Date().toISOString().slice(0, 10)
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
      const { data, error } = await supabase
        .from('fair_sales')
        .insert({
          fair_title: createdSale.fairTitle,
          sale_date: createdSale.date,
          total_sold: createdSale.totalSold,
          fair_cost: createdSale.fairCost,
          notes: createdSale.notes || null,
        })
        .select()
        .single()

      if (error) {
        showToast(`Guardado localmente (aviso BD fair_sales): ${error.message}`)
      } else if (data) {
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

  const handleSaveFairSale = (e: React.FormEvent, id: string) => {
    e.preventDefault()
    setFairSales((prev) =>
      prev.map((f) =>
        f.id === id
          ? {
              ...f,
              fairTitle: editFairSaleTitle.trim() || f.fairTitle,
              totalSold: Math.max(0, Number(editFairSaleTotal) || 0),
              fairCost: Math.max(0, Number(editFairSaleCost) || 0),
              notes: editFairSaleNotes.trim() || undefined,
            }
          : f
      )
    )
    setEditingFairSaleId(null)
    showToast('Detalhes da feira atualizados!')
  }

  // ============================================================================
  // ECRÃ DE BLOQUEIO POR PIN
  // ============================================================================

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
            <h1 className="text-lg font-bold text-slate-900">Área de Gestão</h1>
            <p className="text-xs text-slate-500 mt-1">
              Introduz o PIN de acesso para gerir encomendas, produção, compras e finanças.
            </p>
          </div>

          <div>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value)
                setPinError(false)
              }}
              placeholder="PIN de gestão"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
            />
            {pinError && (
              <p className="text-xs text-rose-600 mt-1.5 font-medium">
                PIN incorreto. Tenta novamente.
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
          >
            Entrar
          </button>

          <div className="text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar ao site público
            </Link>
          </div>
        </form>
      </div>
    )
  }

  // ============================================================================
  // NAVEGAÇÃO LATERAL E LAYOUT PRINCIPAL
  // ============================================================================

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'finance', label: 'Financeiro', icon: <Wallet className="w-4 h-4" /> },
    { id: 'orders', label: 'Encomendas', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'customers', label: 'Clientes', icon: <Users className="w-4 h-4" /> },
    { id: 'kanban', label: 'Produção (Kanban)', icon: <Kanban className="w-4 h-4" /> },
    { id: 'calendar', label: 'Calendário & Feiras', icon: <Calendar className="w-4 h-4" /> },
    { id: 'calculator', label: 'Calculadora 3D', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'products', label: 'Catálogo', icon: <Package className="w-4 h-4" /> },
    { id: 'news', label: 'Notícias (Home)', icon: <Newspaper className="w-4 h-4" /> },
    { id: 'purchases', label: 'Compras', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'suppliers', label: 'Fornecedores', icon: <Building2 className="w-4 h-4" /> },
  ]

  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate()
  const firstDayOffset = (new Date(calYear, calMonth, 1).getDay() + 6) % 7
  const holidaysMap = getHolidaysForYear(calYear)

  return (
    <div className="min-h-screen bg-[#f8f9fb] text-slate-900 flex flex-col lg:flex-row">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col justify-between shrink-0">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <Logo className="h-7 w-auto text-slate-900" showSubtext />
            <Link
              to="/"
              title="Ver site público"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100"
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>

          {/* Ações Rápidas */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2">
              Ações Rápidas
            </div>
            <button
              type="button"
              onClick={() => {
                setTab('orders')
                setShowNewOrder(true)
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#f59e0b]/15 text-amber-900 text-xs font-bold hover:bg-[#f59e0b]/25"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova Encomenda
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('purchases')
                setShowNewPurchaseForm(true)
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Nova Compra
            </button>
          </div>

          {/* Menu Principal */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        <div className="pt-4 mt-6 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={refreshData}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sincronizar
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </aside>

      {/* Área Principal */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
        {/* Barra superior de pesquisa rápida */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-2xs">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar cliente, encomenda, produto ou fornecedor..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#f8f9fb] border border-slate-200 text-xs focus:outline-none focus:bg-white"
            />
          </div>
          <div className="text-xs text-slate-500">
            Média filamento (Calculadora):{' '}
            <strong className="text-slate-900">
              {averageFilamentPriceInfo.avgPrice.toFixed(2)} €/kg
            </strong>{' '}
            ({averageFilamentPriceInfo.samplesCount} bobinas)
          </div>
        </div>

        {/* =================================================================== */}
        {/* DASHBOARD                                                           */}
        {/* =================================================================== */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
              <p className="text-sm text-slate-500">
                Visão geral da operação, produção em curso e resumo financeiro.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Encomendas Ativas
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {metrics.activeCount}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {metrics.inProduction} em impressão · {metrics.urgentCount} urgentes
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Total Faturado
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {metrics.totalBilled.toFixed(2)} €
                </div>
                <div className="text-xs text-emerald-700 mt-1">
                  Recebido: {metrics.totalReceived.toFixed(2)} €
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Por Receber
                </div>
                <div className="text-2xl font-bold text-amber-700 mt-1">
                  {metrics.totalReceivable.toFixed(2)} €
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {metrics.quotesCount} orçamentos em aberto
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Resultado Líquido Estimado
                </div>
                <div
                  className={`text-2xl font-bold mt-1 ${
                    metrics.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {metrics.netProfit.toFixed(2)} €
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Custos totais: {metrics.totalCosts.toFixed(2)} €
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* FINANCEIRO                                                          */}
        {/* =================================================================== */}
        {tab === 'finance' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Financeiro</h2>
                <p className="text-sm text-slate-500">
                  Período ativo: <strong>{activePeriod.label}</strong> ({activePeriod.start} a{' '}
                  {activePeriod.end})
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['week', 'month', 'quarter', 'year'] as FinancialPeriodMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setFinPeriodMode(m)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                      finPeriodMode === m
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {m === 'week'
                      ? 'Semana'
                      : m === 'month'
                      ? 'Mês'
                      : m === 'quarter'
                      ? 'Trimestre'
                      : 'Ano'}
                  </button>
                ))}

                {finPeriodMode === 'week' && (
                  <input
                    type="date"
                    value={finReferenceDate}
                    onChange={(e) => setFinReferenceDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                )}

                {finPeriodMode === 'month' && (
                  <select
                    value={finMonthIndex0}
                    onChange={(e) => setFinMonthIndex0(Number(e.target.value))}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    {MONTH_NAMES_PT.map((name, idx) => (
                      <option key={name} value={idx}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}

                {finPeriodMode === 'quarter' && (
                  <select
                    value={finQuarter}
                    onChange={(e) => setFinQuarter(Number(e.target.value) as 1 | 2 | 3 | 4)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    <option value={1}>1º Trimestre</option>
                    <option value={2}>2º Trimestre</option>
                    <option value={3}>3º Trimestre</option>
                    <option value={4}>4º Trimestre</option>
                  </select>
                )}

                <select
                  value={finYear}
                  onChange={(e) => setFinYear(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  {financialYearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs font-bold uppercase text-slate-400">
                  Entradas no Período
                </div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">
                  {periodMetrics.totalIncome.toFixed(2)} €
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Faturado encomendas: {periodMetrics.billed.toFixed(2)} €
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs font-bold uppercase text-slate-400">
                  Custos / Despesas no Período
                </div>
                <div className="text-2xl font-bold text-rose-600 mt-1">
                  {periodMetrics.totalExpenses.toFixed(2)} €
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Compras: {periodMetrics.purchasesCost.toFixed(2)} € · Encomendas:{' '}
                  {periodMetrics.ordersCost.toFixed(2)} € · Feiras:{' '}
                  {periodMetrics.fairsCost.toFixed(2)} €
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs font-bold uppercase text-slate-400">
                  Saldo Líquido do Período
                </div>
                <div
                  className={`text-2xl font-bold mt-1 ${
                    periodMetrics.net >= 0 ? 'text-slate-900' : 'text-rose-600'
                  }`}
                >
                  {periodMetrics.net.toFixed(2)} €
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* ENCOMENDAS                                                          */}
        {/* =================================================================== */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Encomendas</h2>
                <p className="text-sm text-slate-500">
                  Registo e acompanhamento de encomendas de clientes.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(['pending', 'completed', 'all'] as OrdersStatusFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setOrdersStatusFilter(f)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                      ordersStatusFilter === f
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {f === 'pending' ? 'Em Curso' : f === 'completed' ? 'Terminadas' : 'Todas'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowNewOrder((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f59e0b] text-slate-950 text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  Nova Encomenda
                </button>
              </div>
            </div>

            {showNewOrder && (
              <form
                onSubmit={handleCreateOrder}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Cliente *
                    </label>
                    <input
                      type="text"
                      value={ordCustomer}
                      onChange={(e) => setOrdCustomer(e.target.value)}
                      placeholder="Nome do cliente"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Contacto / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={ordContact}
                      onChange={(e) => setOrdContact(e.target.value)}
                      placeholder="Ex: 912 345 678 ou @cliente"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Origem
                    </label>
                    <select
                      value={ordOrigin}
                      onChange={(e) => setOrdOrigin(e.target.value as OrderOrigin)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Instagram">Instagram</option>
                      <option value="Website">Website</option>
                      <option value="Feira">Feira</option>
                      <option value="Outro">Outro</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Produto / Modelo
                    </label>
                    <input
                      type="text"
                      list="catalog-products-datalist"
                      value={ordProduct}
                      onChange={(e) => setOrdProduct(e.target.value)}
                      placeholder="Seleciona ou escreve o modelo"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                    <datalist id="catalog-products-datalist">
                      {products.map((p) => (
                        <option key={p.id} value={p.name} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Tamanho
                    </label>
                    <select
                      value={ordSizeLabel}
                      onChange={(e) => setOrdSizeLabel(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      <option value="Menor">Menor</option>
                      <option value="Base">Base</option>
                      <option value="Maior">Maior</option>
                      <option value="Personalizado">Personalizado</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Quantidade
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={ordQuantity}
                      onChange={(e) => setOrdQuantity(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Prioridade
                    </label>
                    <select
                      value={ordPriority}
                      onChange={(e) => setOrdPriority(e.target.value as OrderPriority)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      <option value="Baixa">Baixa</option>
                      <option value="Normal">Normal</option>
                      <option value="Alta">Alta</option>
                      <option value="Urgente">Urgente</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Data de Entrega
                    </label>
                    <input
                      type="date"
                      value={ordDueDate}
                      onChange={(e) => setOrdDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Preço Total (€)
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
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Custo Estimado (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={ordCost}
                      onChange={(e) => setOrdCost(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Detalhes / Cores / Notas
                  </label>
                  <input
                    type="text"
                    value={ordDesc}
                    onChange={(e) => setOrdDesc(e.target.value)}
                    placeholder="Ex: PLA Silk Dourado, entregar até sexta..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewOrder(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                  >
                    Guardar Encomenda
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#f8f9fb] text-[11px] font-bold uppercase text-slate-500">
                      <th className="py-3 px-4">Cliente</th>
                      <th className="py-3 px-4">Modelo / Detalhes</th>
                      <th className="py-3 px-4">Etapa</th>
                      <th className="py-3 px-4">Pagamento</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {orders
                      .filter((o) => {
                        if (ordersStatusFilter === 'pending')
                          return o.order_status !== 'Terminada'
                        if (ordersStatusFilter === 'completed')
                          return o.order_status === 'Terminada'
                        return true
                      })
                      .filter((o) => {
                        if (!search.trim()) return true
                        const q = search.toLowerCase()
                        return (
                          (o.customer_name || '').toLowerCase().includes(q) ||
                          (o.product_name || '').toLowerCase().includes(q)
                        )
                      })
                      .map((ord) => (
                        <tr key={ord.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            <div>{ord.customer_name}</div>
                            {ord.due_date && (
                              <div className="text-[11px] text-slate-400">
                                Entrega: {ord.due_date}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            <div>{ord.product_name}</div>
                            {ord.description && (
                              <div className="text-xs text-slate-400">{ord.description}</div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800">
                              {ord.kanban_stage}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => handleToggleOrderPaid(ord)}
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                ord.payment_status === 'Pago'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {ord.payment_status}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900">
                            {Number(ord.total_amount || 0).toFixed(2)} €
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => handleToggleOrderCompleted(ord)}
                              className="text-xs font-semibold text-emerald-700 hover:underline"
                            >
                              {ord.order_status === 'Terminada' ? 'Reabrir' : 'Concluir'}
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* PRODUÇÃO (KANBAN)                                                   */}
        {/* =================================================================== */}
        {tab === 'kanban' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Produção (Kanban)</h2>
                <p className="text-sm text-slate-500">
                  Fluxo de impressão, pós-processamento e preparação para entrega.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setKanbanViewTab('active')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                    kanbanViewTab === 'active'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  Em Curso
                </button>
                <button
                  type="button"
                  onClick={() => setKanbanViewTab('completed')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                    kanbanViewTab === 'completed'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  Finalizadas
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
              {KANBAN_STAGES.map((stage) => {
                const cards = orders.filter((o) =>
                  kanbanViewTab === 'completed'
                    ? o.order_status === 'Terminada' && o.kanban_stage === stage
                    : o.order_status !== 'Terminada' && o.kanban_stage === stage
                )
                return (
                  <div
                    key={stage}
                    className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">{stage}</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {cards.length}
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {cards.map((card) => (
                        <div
                          key={card.id}
                          className="p-3 rounded-xl bg-[#f8f9fb] border border-slate-200 space-y-2"
                        >
                          <div className="text-xs font-bold text-slate-900">
                            {card.customer_name}
                          </div>
                          <div className="text-xs text-slate-600">{card.product_name}</div>
                          <div className="flex items-center justify-between pt-1">
                            <button
                              type="button"
                              onClick={() => handleAdvanceKanban(card)}
                              className="text-[11px] font-semibold text-slate-700 hover:text-slate-950 underline"
                            >
                              Avançar etapa
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleOrderCompleted(card)}
                              className="text-[11px] font-semibold text-emerald-700 hover:underline"
                            >
                              Terminar
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* CATÁLOGO                                                            */}
        {/* =================================================================== */}
        {tab === 'products' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Catálogo de Produtos</h2>
              <p className="text-sm text-slate-500">
                Gerir modelos, categorias, subcategorias e imagens do catálogo.
              </p>
            </div>

            <form
              onSubmit={handleCreateProduct}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Nome do Produto *
                  </label>
                  <input
                    type="text"
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    placeholder="Ex: Dragão Articulado"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Categoria
                  </label>
                  <select
                    value={newProdCat}
                    onChange={(e) => setNewProdCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Subcategoria (Opcional)
                  </label>
                  <input
                    type="text"
                    list="subcat-datalist"
                    value={newProdSubcat}
                    onChange={(e) => setNewProdSubcat(e.target.value)}
                    placeholder="Ex: Articulados, Porta-chaves..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <datalist id="subcat-datalist">
                    {subcategoryOptions.map((sc) => (
                      <option key={sc} value={sc} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Material Sugerido
                  </label>
                  <input
                    type="text"
                    value={newProdMat}
                    onChange={(e) => setNewProdMat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    URL ou Upload de Imagem
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newProdImg}
                      onChange={(e) => setNewProdImg(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                    <input
                      ref={newProdFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        const url = await uploadMediaFile(file, 'produtos')
                        if (url) setNewProdImg(url)
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => newProdFileRef.current?.click()}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                    >
                      Carregar
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Descrição
                </label>
                <input
                  type="text"
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  placeholder="Descrição curta do produto..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={newProdActive}
                    onChange={(e) => setNewProdActive(e.target.checked)}
                  />
                  Visível no catálogo público
                </label>
                <button
                  type="submit"
                  disabled={savingProd}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                >
                  {savingProd ? 'A guardar...' : 'Adicionar Produto'}
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase text-amber-700">
                        {prod.category}
                        {prod.subcategory ? ` · ${prod.subcategory}` : ''}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          prod.active !== false
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {prod.active !== false ? 'Ativo' : 'Oculto'}
                      </span>
                    </div>
                    <div className="font-bold text-slate-900">{prod.name}</div>
                    {prod.description && (
                      <p className="text-xs text-slate-500 line-clamp-2">{prod.description}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => startEditingProduct(prod)}
                      className="text-xs font-semibold text-slate-700 hover:underline"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(prod)}
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      Apagar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* NOTÍCIAS (HOME)                                                     */}
        {/* =================================================================== */}
        {tab === 'news' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Notícias (Home)</h2>
              <p className="text-sm text-slate-500">
                Novidades, promoções ou lançamentos apresentados na página inicial.
              </p>
            </div>

            <form
              onSubmit={handleSaveNews}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Título *
                  </label>
                  <input
                    type="text"
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    placeholder="Título da notícia"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    value={newsDate}
                    onChange={(e) => setNewsDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Resumo
                </label>
                <input
                  type="text"
                  value={newsSummary}
                  onChange={(e) => setNewsSummary(e.target.value)}
                  placeholder="Resumo curto..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={newsActive}
                    onChange={(e) => setNewsActive(e.target.checked)}
                  />
                  Publicada na Home
                </label>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                >
                  {editingNewsId ? 'Atualizar Notícia' : 'Publicar Notícia'}
                </button>
              </div>
            </form>

            <div className="space-y-2.5">
              {newsList.map((n) => (
                <div
                  key={n.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{n.title}</div>
                    {n.summary && <div className="text-xs text-slate-500">{n.summary}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewsList((prev) => prev.filter((x) => x.id !== n.id))}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Apagar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* CLIENTES                                                            */}
        {/* =================================================================== */}
        {tab === 'customers' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Clientes</h2>
              <p className="text-sm text-slate-500">
                Contactos e notas de clientes habituais e encomendas personalizadas.
              </p>
            </div>

            <form
              onSubmit={handleAddCustomer}
              className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 shadow-2xs"
            >
              <input
                type="text"
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                placeholder="Nome do cliente *"
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
                placeholder="Telefone / WhatsApp"
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                value={newCustNotes}
                onChange={(e) => setNewCustNotes(e.target.value)}
                placeholder="Notas"
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                + Adicionar Cliente
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {customers.map((c) => (
                <div key={c.id} className="p-4 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">{c.name}</div>
                    <div className="text-xs text-slate-500">
                      {[c.phone, c.contact, c.notes].filter(Boolean).join(' · ') || 'Sem notas'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* FORNECEDORES                                                         */}
        {/* =================================================================== */}
        {tab === 'suppliers' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Fornecedores</h2>
              <p className="text-sm text-slate-500">
                Fornecedores de filamentos, consumíveis e peças de impressão 3D.
              </p>
            </div>

            <form
              onSubmit={handleAddSupplier}
              className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 shadow-2xs"
            >
              <input
                type="text"
                value={newSupName}
                onChange={(e) => setNewSupName(e.target.value)}
                placeholder="Nome do fornecedor *"
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                value={newSupCat}
                onChange={(e) => setNewSupCat(e.target.value)}
                placeholder="Categoria (ex: Filamentos)"
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                value={newSupNotes}
                onChange={(e) => setNewSupNotes(e.target.value)}
                placeholder="Notas / Website"
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                + Adicionar Fornecedor
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {suppliers.map((s) => (
                <div key={s.id} className="p-4 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">{s.name}</div>
                    <div className="text-xs text-slate-500">
                      {[s.category, s.notes].filter(Boolean).join(' · ') || 'Sem detalhes'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* COMPRAS (FILAMENTO VS OUTRO/CONSUMÍVEL + EDIÇÃO DE LINHAS)          */}
        {/* =================================================================== */}
        {tab === 'purchases' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Compras</h2>
                <p className="text-sm text-slate-500">
                  Controlo de bobinas (filamento), consumíveis/outros itens e pagamentos a fornecedores.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPurchaseForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                <Plus className="w-4 h-4" />
                Nova Compra
              </button>
            </div>

            {showNewPurchaseForm && (
              <form
                onSubmit={handleAddPurchase}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Fornecedor *
                    </label>
                    <select
                      value={purSupplier}
                      onChange={(e) => setPurSupplier(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                      {suppliers.length === 0 && (
                        <option value="Fornecedor">Fornecedor</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Descrição Geral (Opcional se usares linhas)
                    </label>
                    <input
                      type="text"
                      value={purDesc}
                      onChange={(e) => setPurDesc(e.target.value)}
                      placeholder="Ex: Encomenda mensal ou bicos + filamento"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Estado
                    </label>
                    <select
                      value={purStatus}
                      onChange={(e) =>
                        setPurStatus(
                          e.target.value === 'Concluída' ? 'Concluída' : 'Pendente'
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      <option value="Pendente">Pendente</option>
                      <option value="Concluída">Concluída</option>
                    </select>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#f8f9fb] border border-slate-200 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Bobinas ou Outros Itens Comprados (apenas bobinas de filamento alimentam a média €/kg na Calculadora 3D)
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                    <select
                      value={lineItemType === 'other' ? '__OTHER__' : lineMaterial}
                      onChange={(e) => {
                        if (e.target.value === '__OTHER__') {
                          setLineItemType('other')
                        } else {
                          setLineItemType('filament')
                          setLineMaterial(e.target.value)
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                    >
                      <option value="__OTHER__">Outro / Consumível</option>
                      {materialsList.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>

                    {lineItemType === 'filament' ? (
                      <select
                        value={lineColor}
                        onChange={(e) => setLineColor(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                      >
                        {colorsList.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="px-2.5 py-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-100/70 text-[11px] text-slate-500 flex items-center">
                        Não conta p/ €/kg
                      </div>
                    )}

                    <input
                      type="text"
                      value={lineLabel}
                      onChange={(e) => setLineLabel(e.target.value)}
                      placeholder={
                        lineItemType === 'other'
                          ? 'Ex: Bicos 0.4mm, Ímanes, Caixas...'
                          : 'Rótulo opcional'
                      }
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                    <input
                      type="number"
                      min="1"
                      value={lineSpools}
                      onChange={(e) => setLineSpools(e.target.value)}
                      placeholder="Qtd"
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={lineUnitPrice}
                      onChange={(e) => setLineUnitPrice(e.target.value)}
                      placeholder="€/un."
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddPurchaseLine}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                    >
                      + Bobina / Item
                    </button>
                  </div>

                  {purLines.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {purLines.map((l) => (
                        <span
                          key={l.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium"
                        >
                          <span>
                            {l.spools}x {l.label}
                            {l.itemType !== 'other' && (l.material || l.color)
                              ? ` (${[l.material, l.color].filter(Boolean).join(' · ')})`
                              : ' · Consumível'}
                            {' — '}
                            {(l.spools * l.unitPrice).toFixed(2)} €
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

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Valor Total (€):
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={purAmount}
                      onChange={(e) => setPurAmount(e.target.value)}
                      className="w-32 px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-semibold"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#f59e0b] text-slate-950 text-sm font-bold hover:bg-[#e59000]"
                  >
                    Registar Compra
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#f8f9fb] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Data</th>
                      <th className="py-3 px-4">Fornecedor</th>
                      <th className="py-3 px-4">Descrição / Itens</th>
                      <th className="py-3 px-4">Estado</th>
                      <th className="py-3 px-4 text-right">Valor</th>
                      <th className="py-3 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {purchases.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          Nenhuma compra registada.
                        </td>
                      </tr>
                    ) : (
                      purchases.map((pur) => {
                        const isEditing = editingPurchaseId === pur.id
                        return (
                          <React.Fragment key={pur.id}>
                            <tr className="hover:bg-slate-50/70">
                              <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                                {pur.date || '—'}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-900">
                                {pur.supplierName}
                              </td>
                              <td className="py-3 px-4 text-slate-700">
                                <div>{pur.description}</div>
                                {Array.isArray(pur.lines) && pur.lines.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {pur.lines.map((l) => (
                                      <span
                                        key={l.id}
                                        className="inline-block px-2 py-0.5 rounded bg-slate-100 text-[11px] text-slate-600"
                                      >
                                        {l.spools}x {l.label}{' '}
                                        {l.itemType === 'other'
                                          ? '(Consumível)'
                                          : `(${l.material || 'Filamento'})`}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                    pur.status === 'Concluída'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-amber-50 text-amber-700'
                                  }`}
                                >
                                  {pur.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                                {Number(pur.amount || 0).toFixed(2)} €
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    isEditing
                                      ? setEditingPurchaseId(null)
                                      : startEditingPurchase(pur)
                                  }
                                  className="text-xs font-semibold text-slate-700 hover:text-slate-950 underline"
                                >
                                  {isEditing ? 'Fechar' : 'Editar'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePurchase(pur)}
                                  className="text-xs font-semibold text-rose-600 hover:text-rose-800"
                                >
                                  Eliminar
                                </button>
                              </td>
                            </tr>

                            {isEditing && (
                              <tr className="bg-[#f8f9fb]">
                                <td colSpan={6} className="p-4">
                                  <form
                                    onSubmit={(e) => handleSaveEditedPurchase(e, pur)}
                                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-4"
                                  >
                                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                                      <div>
                                        <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                                          Fornecedor
                                        </label>
                                        <input
                                          type="text"
                                          value={editPurSupplier}
                                          onChange={(e) => setEditPurSupplier(e.target.value)}
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                                        />
                                      </div>
                                      <div className="sm:col-span-2">
                                        <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                                          Descrição
                                        </label>
                                        <input
                                          type="text"
                                          value={editPurDesc}
                                          onChange={(e) => setEditPurDesc(e.target.value)}
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                                          Data
                                        </label>
                                        <input
                                          type="date"
                                          value={editPurDate}
                                          onChange={(e) => setEditPurDate(e.target.value)}
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                                          Estado
                                        </label>
                                        <select
                                          value={editPurStatus}
                                          onChange={(e) =>
                                            setEditPurStatus(
                                              e.target.value === 'Concluída'
                                                ? 'Concluída'
                                                : 'Pendente'
                                            )
                                          }
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                                        >
                                          <option value="Pendente">Pendente</option>
                                          <option value="Concluída">Concluída</option>
                                        </select>
                                      </div>
                                    </div>

                                    <div className="space-y-2 border-t border-slate-100 pt-3">
                                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        Linhas da Compra (Filamento ou Outro / Consumível)
                                      </div>

                                      {editPurLines.length > 0 && (
                                        <div className="space-y-1.5">
                                          {editPurLines.map((l) => (
                                            <div
                                              key={l.id}
                                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                                            >
                                              <div className="flex flex-wrap items-center gap-2">
                                                <select
                                                  value={
                                                    l.itemType === 'other'
                                                      ? 'other'
                                                      : 'filament'
                                                  }
                                                  onChange={(e) =>
                                                    handleUpdateEditPurchaseLine(l.id, {
                                                      itemType:
                                                        e.target.value === 'other'
                                                          ? 'other'
                                                          : 'filament',
                                                      material:
                                                        e.target.value === 'other'
                                                          ? undefined
                                                          : l.material || 'PLA',
                                                    })
                                                  }
                                                  className="px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                                                >
                                                  <option value="filament">Filamento</option>
                                                  <option value="other">
                                                    Outro / Consumível
                                                  </option>
                                                </select>
                                                <input
                                                  type="text"
                                                  value={l.label}
                                                  onChange={(e) =>
                                                    handleUpdateEditPurchaseLine(l.id, {
                                                      label: e.target.value,
                                                    })
                                                  }
                                                  className="px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                                                />
                                                <input
                                                  type="number"
                                                  min="1"
                                                  value={l.spools}
                                                  onChange={(e) =>
                                                    handleUpdateEditPurchaseLine(l.id, {
                                                      spools: Math.max(
                                                        1,
                                                        Number(e.target.value) || 1
                                                      ),
                                                    })
                                                  }
                                                  className="w-16 px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                                                />
                                                <span className="text-slate-400">×</span>
                                                <input
                                                  type="number"
                                                  step="0.01"
                                                  value={l.unitPrice}
                                                  onChange={(e) =>
                                                    handleUpdateEditPurchaseLine(l.id, {
                                                      unitPrice: Math.max(
                                                        0,
                                                        Number(e.target.value) || 0
                                                      ),
                                                    })
                                                  }
                                                  className="w-20 px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                                                />
                                                <span className="font-semibold text-slate-700">
                                                  = {(l.spools * l.unitPrice).toFixed(2)} €
                                                </span>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveEditPurchaseLine(l.id)}
                                                className="text-rose-600 hover:text-rose-800 text-xs font-semibold"
                                              >
                                                Remover linha
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 pt-1">
                                        <select
                                          value={
                                            editLineItemType === 'other'
                                              ? '__OTHER__'
                                              : editLineMaterial
                                          }
                                          onChange={(e) => {
                                            if (e.target.value === '__OTHER__') {
                                              setEditLineItemType('other')
                                            } else {
                                              setEditLineItemType('filament')
                                              setEditLineMaterial(e.target.value)
                                            }
                                          }}
                                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                                        >
                                          <option value="__OTHER__">Outro / Consumível</option>
                                          {materialsList.map((m) => (
                                            <option key={m} value={m}>
                                              {m}
                                            </option>
                                          ))}
                                        </select>

                                        {editLineItemType === 'filament' ? (
                                          <select
                                            value={editLineColor}
                                            onChange={(e) => setEditLineColor(e.target.value)}
                                            className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                                          >
                                            {colorsList.map((c) => (
                                              <option key={c} value={c}>
                                                {c}
                                              </option>
                                            ))}
                                          </select>
                                        ) : (
                                          <div className="px-2 py-1.5 rounded-lg border border-dashed border-slate-200 bg-slate-100 text-[11px] text-slate-500 flex items-center">
                                            Não conta p/ €/kg
                                          </div>
                                        )}

                                        <input
                                          type="text"
                                          value={editLineLabel}
                                          onChange={(e) => setEditLineLabel(e.target.value)}
                                          placeholder={
                                            editLineItemType === 'other'
                                              ? 'Ex: Bicos 0.4mm, Ímanes...'
                                              : 'Rótulo opcional'
                                          }
                                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                                        />
                                        <input
                                          type="number"
                                          min="1"
                                          value={editLineSpools}
                                          onChange={(e) => setEditLineSpools(e.target.value)}
                                          placeholder="Qtd"
                                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                                        />
                                        <input
                                          type="number"
                                          step="0.01"
                                          value={editLineUnitPrice}
                                          onChange={(e) =>
                                            setEditLineUnitPrice(e.target.value)
                                          }
                                          placeholder="€/un."
                                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                                        />
                                        <button
                                          type="button"
                                          onClick={handleAddEditPurchaseLine}
                                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900"
                                        >
                                          + Nova Linha
                                        </button>
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                                      <div className="flex items-center gap-2">
                                        <label className="text-xs font-semibold text-slate-600">
                                          Total (€):
                                        </label>
                                        <input
                                          type="number"
                                          step="0.01"
                                          value={editPurAmount}
                                          onChange={(e) => setEditPurAmount(e.target.value)}
                                          className="w-28 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-bold"
                                        />
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setEditingPurchaseId(null)}
                                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                        >
                                          Cancelar
                                        </button>
                                        <button
                                          type="submit"
                                          className="px-4 py-1.5 rounded-lg bg-[#f59e0b] text-slate-950 text-xs font-bold hover:bg-[#e59000]"
                                        >
                                          Guardar Alterações
                                        </button>
                                      </div>
                                    </div>
                                  </form>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* CALENDÁRIO & FEIRAS                                                 */}
        {/* =================================================================== */}
        {tab === 'calendar' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Calendário & Feiras</h2>
                <p className="text-sm text-slate-500">
                  {MONTH_NAMES_PT[calMonth]} {calYear} — entregas, feiras e feriados.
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
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                >
                  Anterior
                </button>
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
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                >
                  Seguinte
                </button>
              </div>
            </div>

            <form
              onSubmit={handleAddFair}
              className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5 shadow-2xs"
            >
              <input
                type="text"
                value={newFairTitle}
                onChange={(e) => setNewFairTitle(e.target.value)}
                placeholder="Nome da feira / evento"
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <input
                type="date"
                value={newFairStartDate}
                onChange={(e) => setNewFairStartDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <input
                type="date"
                value={newFairEndDate}
                onChange={(e) => setNewFairEndDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                + Adicionar Feira
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase text-slate-400 mb-2">
                <div>Seg</div>
                <div>Ter</div>
                <div>Qua</div>
                <div>Qui</div>
                <div>Sex</div>
                <div>Sáb</div>
                <div>Dom</div>
              </div>
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: firstDayOffset }).map((_, i) => (
                  <div key={`empty-${i}`} className="min-h-[84px] rounded-xl bg-slate-50/40" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1
                  const dateKey = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(
                    day
                  ).padStart(2, '0')}`
                  const dayDeliveries = showDeliveriesOnCal
                    ? orders.filter((o) => o.due_date === dateKey)
                    : []
                  const dayFairs = showFairsOnCal
                    ? fairs.filter((f) => dateOccursInRange(dateKey, f.startDate, f.endDate))
                    : []
                  const holiday = showHolidaysOnCal ? holidaysMap[dateKey] : undefined

                  return (
                    <div
                      key={dateKey}
                      className="min-h-[84px] p-1.5 rounded-xl border border-slate-100 bg-[#f8f9fb]/60 space-y-1 text-left"
                    >
                      <div className="text-xs font-bold text-slate-700">{day}</div>
                      {holiday && (
                        <div className="text-[10px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-medium truncate">
                          {holiday}
                        </div>
                      )}
                      {dayFairs.map((f) => (
                        <div
                          key={f.id}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold truncate"
                        >
                          {f.title}
                        </div>
                      ))}
                      {dayDeliveries.map((o) => (
                        <div
                          key={o.id}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 truncate"
                        >
                          {o.customer_name}
                        </div>
                      ))}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* CALCULADORA 3D                                                      */}
        {/* =================================================================== */}
        {tab === 'calculator' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Calculadora de Custos 3D</h2>
              <p className="text-sm text-slate-500">
                Estima o custo de filamento + energia elétrica e sugere preço de venda.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-2xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Preço Filamento (€/kg)
                    </label>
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
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Peso Total (g)
                    </label>
                    <input
                      type="number"
                      value={calcGrams}
                      onChange={(e) => setCalcGrams(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Horas
                    </label>
                    <input
                      type="number"
                      value={calcHours}
                      onChange={(e) => setCalcHours(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Minutos
                    </label>
                    <input
                      type="number"
                      value={calcMinutes}
                      onChange={(e) => setCalcMinutes(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Nº Peças
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={calcPiecesCount}
                      onChange={(e) => setCalcPiecesCount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Potência (W)
                    </label>
                    <input
                      type="number"
                      value={calcWatts}
                      onChange={(e) => setCalcWatts(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Tarifa (€/kWh)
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
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      Margem (%)
                    </label>
                    <input
                      type="number"
                      value={calcProfitPercent}
                      onChange={(e) => setCalcProfitPercent(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-2xs">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Custo Filamento:</span>
                  <span className="font-semibold">
                    {calculatorResult.filamentCost.toFixed(2)} €
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Custo Energia:</span>
                  <span className="font-semibold">
                    {calculatorResult.energyCost.toFixed(2)} €
                  </span>
                </div>
                <div className="flex justify-between text-sm pt-2 border-t border-slate-100">
                  <span className="font-semibold text-slate-800">
                    Custo Base Unitário ({calcPiecesCount} un.):
                  </span>
                  <span className="font-bold text-slate-900">
                    {calculatorResult.unitBaseCost.toFixed(2)} €
                  </span>
                </div>
                <div className="flex justify-between text-base pt-2 border-t border-slate-100">
                  <span className="font-bold text-slate-900">
                    Preço Sugerido por Peça:
                  </span>
                  <span className="font-bold text-emerald-700">
                    {calculatorResult.unitSuggestedPrice.toFixed(2)} €
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default ManagementPage
