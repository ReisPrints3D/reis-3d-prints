import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  ExternalLink,
  Kanban,
  LayoutDashboard,
  Lock,
  Newspaper,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  TrendingUp,
  Upload,
  UserPlus,
  Users,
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
import { BRAND_CONFIG, DEMO_ORDERS, DEMO_PRODUCTS } from '../lib/contacts'
import { Logo } from '../components/Logo'

type ActiveTab =
  | 'dashboard'
  | 'orders'
  | 'customers'
  | 'kanban'
  | 'products'
  | 'suppliers'
  | 'purchases'
  | 'calculator'
  | 'news'

interface CatalogProduct extends Product {
  subcategory?: string | null
  sub_category?: string | null
  active?: boolean
}

interface CustomerItem {
  id: string
  name: string
  contact: string
  channel?: string | null
  notes?: string | null
}

interface SupplierItem {
  id: string
  name: string
  contact?: string | null
  specialty?: string | null
  notes?: string | null
}

interface PurchaseItem {
  id: string
  supplierName: string
  description: string
  amount: number
  date: string
  status: 'Pendente' | 'Concluída'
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

const NEW_OPTION_VALUE = '__NEW_OPTION__'

const DEMO_CUSTOMERS: CustomerItem[] = [
  {
    id: 'cust-1',
    name: 'Diogo Ferreira',
    contact: '912 345 678',
    channel: 'WhatsApp',
    notes: 'Prefere PLA Matte e entrega em mão.',
  },
  {
    id: 'cust-2',
    name: 'Mariana Costa',
    contact: '@mariana.costa.ig',
    channel: 'Instagram',
    notes: 'Encomenda peças decorativas e litofanias.',
  },
]

const DEMO_SUPPLIERS: SupplierItem[] = [
  {
    id: 'sup-1',
    name: 'Bambu Lab / Filamentos 3D',
    contact: 'loja@exemplo-3d.pt',
    specialty: 'PLA+, PLA Matte, PETG',
    notes: 'Encomendas de bobinas por lote.',
  },
]

const DEMO_PURCHASES: PurchaseItem[] = [
  {
    id: 'pur-1',
    supplierName: 'Bambu Lab / Filamentos 3D',
    description: '4x Bobinas PLA+ (Preto, Branco, Cinza, Azul)',
    amount: 68.0,
    date: '2026-12-03',
    status: 'Concluída',
  },
]

const DEMO_NEWS: NewsItem[] = [
  {
    id: 'demo-news-1',
    title: 'Novos filamentos PLA Matte e Silk disponíveis',
    summary:
      'Já podes pedir peças decorativas, suportes e brindes com novos acabamentos mate e brilho acetinado.',
    tag: 'Novidade',
    image_url: null,
    active: true,
    created_at: new Date().toISOString(),
  },
]

const EXPECTED_PIN = import.meta.env.VITE_GESTAO_PIN || 'r3dp2026'

const getProductSubcat = (p: CatalogProduct): string =>
  (p.subcategory || p.sub_category || '').trim()

const isProductActive = (p: CatalogProduct): boolean => p.active !== false

const splitMaterialAndColors = (raw?: string | null): { material: string; colors: string } => {
  const value = (raw || '').trim()
  if (!value) return { material: 'PLA+', colors: '' }

  if (value.includes('|')) {
    const [mat, ...rest] = value.split('|')
    return {
      material: mat.trim() || 'PLA+',
      colors: rest.join('|').trim(),
    }
  }

  const parts = value.split('·').map((s) => s.trim()).filter(Boolean)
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

export const ManagementPage: React.FC = () => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    return sessionStorage.getItem('r3dp_gestao_ok') === '1'
  })
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(false)

  const [tab, setTab] = useState<ActiveTab>('dashboard')
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState<CatalogProduct[]>(DEMO_PRODUCTS)
  const [orders, setOrders] = useState<Order[]>(DEMO_ORDERS)
  const [customers, setCustomers] = useState<CustomerItem[]>(DEMO_CUSTOMERS)
  const [suppliers, setSuppliers] = useState<SupplierItem[]>(DEMO_SUPPLIERS)
  const [purchases, setPurchases] = useState<PurchaseItem[]>(DEMO_PURCHASES)
  const [newsList, setNewsList] = useState<NewsItem[]>(DEMO_NEWS)
  const [customCategories, setCustomCategories] = useState<string[]>([])
  const [customSubcategories, setCustomSubcategories] = useState<string[]>([])
  const [toast, setToast] = useState<string | null>(null)

  // Filtros avançados de Produtos
  const [prodFilterCat, setProdFilterCat] = useState<string>('Todas')
  const [prodFilterSubcat, setProdFilterSubcat] = useState<string>('Todas')
  const [prodFilterText, setProdFilterText] = useState<string>('')

  // Novo Cliente
  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false)
  const [custName, setCustName] = useState('')
  const [custContact, setCustContact] = useState('')
  const [custChannel, setCustChannel] = useState('WhatsApp')
  const [custNotes, setCustNotes] = useState('')
  const [custSearch, setCustSearch] = useState('')

  // Editar Cliente
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null)
  const [editCustName, setEditCustName] = useState('')
  const [editCustContact, setEditCustContact] = useState('')
  const [editCustChannel, setEditCustChannel] = useState('WhatsApp')
  const [editCustNotes, setEditCustNotes] = useState('')

  // Novo Fornecedor
  const [supName, setSupName] = useState('')
  const [supContact, setSupContact] = useState('')
  const [supSpecialty, setSupSpecialty] = useState('PLA / PETG')
  const [supNotes, setSupNotes] = useState('')

  // Nova Compra
  const [showNewPurchaseForm, setShowNewPurchaseForm] = useState(false)
  const [purSupplier, setPurSupplier] = useState('')
  const [purDesc, setPurDesc] = useState('')
  const [purAmount, setPurAmount] = useState('0')
  const [purStatus, setPurStatus] = useState<'Pendente' | 'Concluída'>('Pendente')

  // New Product Form
  const [newProdName, setNewProdName] = useState('')
  const [newProdCat, setNewProdCat] = useState('')
  const [creatingNewCat, setCreatingNewCat] = useState(true)
  const [newCatInput, setNewCatInput] = useState('')

  const [newProdSubcat, setNewProdSubcat] = useState('')
  const [creatingNewSubcat, setCreatingNewSubcat] = useState(false)
  const [newSubcatInput, setNewSubcatInput] = useState('')

  const [newProdMaterial, setNewProdMaterial] = useState('PLA+')
  const [newProdColors, setNewProdColors] = useState('')
  const [newProdDesc, setNewProdDesc] = useState('')
  const [newProdImg, setNewProdImg] = useState('')
  const [newProdActive, setNewProdActive] = useState(true)
  const [savingProd, setSavingProd] = useState(false)
  const [uploadingNewImg, setUploadingNewImg] = useState(false)

  // Edit Product State
  const [editingProdId, setEditingProdId] = useState<string | null>(null)
  const [editProdName, setEditProdName] = useState('')
  const [editProdCat, setEditProdCat] = useState('')
  const [editingCreatingNewCat, setEditingCreatingNewCat] = useState(false)
  const [editNewCatInput, setEditNewCatInput] = useState('')

  const [editProdSubcat, setEditProdSubcat] = useState('')
  const [editingCreatingNewSubcat, setEditingCreatingNewSubcat] = useState(false)
  const [editNewSubcatInput, setEditNewSubcatInput] = useState('')

  const [editProdMaterial, setEditProdMaterial] = useState('')
  const [editProdColors, setEditProdColors] = useState('')
  const [editProdImg, setEditProdImg] = useState('')
  const [editProdDesc, setEditProdDesc] = useState('')
  const [editProdActive, setEditProdActive] = useState(true)
  const [savingEditProd, setSavingEditProd] = useState(false)
  const [uploadingEditImg, setUploadingEditImg] = useState(false)

  // New News Form
  const [newNewsTitle, setNewNewsTitle] = useState('')
  const [newNewsTag, setNewNewsTag] = useState('Novidade')
  const [newNewsSummary, setNewNewsSummary] = useState('')
  const [newNewsImg, setNewNewsImg] = useState('')
  const [newNewsActive, setNewNewsActive] = useState(true)
  const [savingNews, setSavingNews] = useState(false)
  const [uploadingNewsImg, setUploadingNewsImg] = useState(false)

  // New Order Form
  const [showNewOrder, setShowNewOrder] = useState(false)
  const [selectedExistingCustomerId, setSelectedExistingCustomerId] = useState('')
  const [ordCustomer, setOrdCustomer] = useState('')
  const [ordContact, setOrdContact] = useState('')
  const [ordOrigin, setOrdOrigin] = useState<OrderOrigin>('WhatsApp')
  const [ordProduct, setOrdProduct] = useState('')
  const [ordDesc, setOrdDesc] = useState('')
  const [ordPriority, setOrdPriority] = useState<OrderPriority>('Normal')
  const [ordDueDate, setOrdDueDate] = useState('')
  const [ordTotal, setOrdTotal] = useState('0')
  const [ordCost, setOrdCost] = useState('0')

  // Edit Existing Order State
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null)
  const [editOrdCustomer, setEditOrdCustomer] = useState('')
  const [editOrdContact, setEditOrdContact] = useState('')
  const [editOrdOrigin, setEditOrdOrigin] = useState<OrderOrigin>('WhatsApp')
  const [editOrdProduct, setEditOrdProduct] = useState('')
  const [editOrdDesc, setEditOrdDesc] = useState('')
  const [editOrdStage, setEditOrdStage] = useState<KanbanStage>('Orçamento')
  const [editOrdPayment, setEditOrdPayment] = useState<PaymentStatus>('Não Pago')
  const [editOrdPriority, setEditOrdPriority] = useState<OrderPriority>('Normal')
  const [editOrdDueDate, setEditOrdDueDate] = useState('')
  const [editOrdTotal, setEditOrdTotal] = useState('0')
  const [editOrdCost, setEditOrdCost] = useState('0')

  // Calculadora de Custo de Impressão & Estimativa de Preço de Venda
  const [calcFilamentGrams, setCalcFilamentGrams] = useState('85')
  const [calcSpoolPrice, setCalcSpoolPrice] = useState('22')
  const [calcSpoolGrams, setCalcSpoolGrams] = useState('1000')
  const [calcHours, setCalcHours] = useState('3.5')
  const [calcMachineRatePerHour, setCalcMachineRatePerHour] = useState('0.45')
  const [calcExtraCost, setCalcExtraCost] = useState('0.50')
  const [calcMarginPercent, setCalcMarginPercent] = useState('120')

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3200)
  }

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

  const refreshData = async () => {
    if (!isSupabaseConfigured || !supabase) return
    const [
      { data: pData },
      { data: oData },
      { data: nData },
      { data: cData },
      { data: sData },
      { data: purData },
    ] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('news').select('*').order('created_at', { ascending: false }),
      supabase.from('customers').select('*').order('created_at', { ascending: false }),
      supabase.from('suppliers').select('*').order('created_at', { ascending: false }),
      supabase.from('purchases').select('*').order('created_at', { ascending: false }),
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
    if (nData && nData.length > 0) setNewsList(nData as NewsItem[])
    if (cData && cData.length > 0) setCustomers(cData as CustomerItem[])
    if (sData && sData.length > 0) setSuppliers(sData as SupplierItem[])
    if (purData && purData.length > 0) {
      setPurchases(
        (purData as any[]).map((row) => ({
          id: row.id,
          supplierName: row.supplier_name || row.supplierName || 'Fornecedor',
          description: row.description,
          amount: Number(row.amount || 0),
          date: row.purchase_date || row.date || new Date().toISOString().slice(0, 10),
          status: row.status === 'Concluída' ? 'Concluída' : 'Pendente',
        }))
      )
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

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.order_status !== 'Terminada')
    const inProduction = activeOrders.filter((o) => o.kanban_stage === 'Em Impressão').length
    const urgentCount = activeOrders.filter((o) => o.priority === 'Urgente').length
    const quotesCount = activeOrders.filter((o) => o.kanban_stage === 'Orçamento').length
    const totalBilled = orders.reduce((acc, o) => acc + (o.total_amount || 0), 0)
    const totalReceived = orders
      .filter((o) => o.payment_status === 'Pago')
      .reduce((acc, o) => acc + (o.total_amount || 0), 0)
    const totalCosts = orders.reduce((acc, o) => acc + (o.cost_amount || 0), 0)
    const profit = totalBilled - totalCosts

    return {
      activeCount: activeOrders.length,
      inProduction,
      urgentCount,
      quotesCount,
      totalBilled,
      totalReceived,
      profit,
    }
  }, [orders])

  const calcResult = useMemo(() => {
    const grams = Math.max(0, Number(calcFilamentGrams) || 0)
    const spoolPrice = Math.max(0, Number(calcSpoolPrice) || 0)
    const spoolGrams = Math.max(1, Number(calcSpoolGrams) || 1000)
    const hours = Math.max(0, Number(calcHours) || 0)
    const machineRate = Math.max(0, Number(calcMachineRatePerHour) || 0)
    const extra = Math.max(0, Number(calcExtraCost) || 0)
    const margin = Math.max(0, Number(calcMarginPercent) || 0)

    const filamentCost = (grams / spoolGrams) * spoolPrice
    const machineCost = hours * machineRate
    const totalCost = filamentCost + machineCost + extra
    const suggestedPrice = totalCost * (1 + margin / 100)
    const estimatedProfit = suggestedPrice - totalCost

    return {
      filamentCost,
      machineCost,
      totalCost,
      suggestedPrice,
      estimatedProfit,
    }
  }, [
    calcFilamentGrams,
    calcSpoolPrice,
    calcSpoolGrams,
    calcHours,
    calcMachineRatePerHour,
    calcExtraCost,
    calcMarginPercent,
  ])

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
    const combinedMatColors = joinMaterialAndColors(newProdMaterial, newProdColors)

    const payload: Record<string, any> = {
      name: newProdName.trim(),
      category: finalCategory,
      subcategory: subcatValue,
      description: newProdDesc.trim() || null,
      materials_colors: combinedMatColors,
      image_url: newProdImg.trim() || null,
      active: newProdActive,
      featured: false,
    }

    try {
      if (isSupabaseConfigured && supabase) {
        let { data, error } = await supabase
          .from('products')
          .insert(payload)
          .select()
          .single()

        if (error && error.message?.toLowerCase().includes('subcategory')) {
          const { subcategory: _omit, ...withoutSub } = payload
          const retry = await supabase
            .from('products')
            .insert(withoutSub)
            .select()
            .single()
          data = retry.data
          error = retry.error
        }

        if (error) throw error
        if (data) {
          setProducts((prev) => [
            { ...(data as CatalogProduct), subcategory: subcatValue },
            ...prev,
          ])
        }
      } else {
        setProducts((prev) => [
          {
            id: `local-${Date.now()}`,
            ...(payload as CatalogProduct),
            created_at: new Date().toISOString(),
          },
          ...prev,
        ])
      }

      setNewProdName('')
      setNewProdCat(finalCategory)
      setCreatingNewCat(false)
      setNewCatInput('')
      setNewProdSubcat('')
      setCreatingNewSubcat(false)
      setNewSubcatInput('')
      setNewProdColors('')
      setNewProdDesc('')
      setNewProdImg('')
      showToast('Produto guardado e sincronizado com o site!')
    } catch (err: any) {
      showToast(err?.message || 'Erro ao guardar produto')
    } finally {
      setSavingProd(false)
    }
  }

  const startEditingProduct = (prod: CatalogProduct) => {
    const parsed = splitMaterialAndColors(prod.materials_colors)
    setEditingProdId(prod.id)
    setEditProdName(prod.name)
    setEditProdCat(prod.category)
    setEditingCreatingNewCat(false)
    setEditNewCatInput('')
    setEditProdSubcat(getProductSubcat(prod))
    setEditingCreatingNewSubcat(false)
    setEditNewSubcatInput('')
    setEditProdMaterial(parsed.material)
    setEditProdColors(parsed.colors)
    setEditProdImg(prod.image_url || '')
    setEditProdDesc(prod.description || '')
    setEditProdActive(isProductActive(prod))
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
    setEditProdColors('')
    setEditProdImg('')
    setEditProdDesc('')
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
    const combinedMatColors = joinMaterialAndColors(editProdMaterial, editProdColors)

    const updatedFields: Record<string, any> = {
      name: editProdName.trim(),
      category: finalCategory,
      subcategory: subcatValue,
      materials_colors: combinedMatColors,
      image_url: editProdImg.trim() || null,
      description: editProdDesc.trim() || null,
      active: editProdActive,
    }

    try {
      if (
        isSupabaseConfigured &&
        supabase &&
        !prod.id.startsWith('demo-') &&
        !prod.id.startsWith('local-')
      ) {
        let { data, error } = await supabase
          .from('products')
          .update(updatedFields)
          .eq('id', prod.id)
          .select()
          .single()

        if (error && error.message?.toLowerCase().includes('subcategory')) {
          const { subcategory: _omit, ...withoutSub } = updatedFields
          const retry = await supabase
            .from('products')
            .update(withoutSub)
            .eq('id', prod.id)
            .select()
            .single()
          data = retry.data
          error = retry.error
        }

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
    if (
      isSupabaseConfigured &&
      supabase &&
      !prod.id.startsWith('demo-') &&
      !prod.id.startsWith('local-')
    ) {
      await supabase.from('products').update({ active: nextState }).eq('id', prod.id)
    }
    showToast(nextState ? 'Produto visível no site' : 'Produto ocultado do site')
  }

  const handleDeleteProduct = async (prod: CatalogProduct) => {
    setProducts((prev) => prev.filter((p) => p.id !== prod.id))
    if (editingProdId === prod.id) setEditingProdId(null)
    if (
      isSupabaseConfigured &&
      supabase &&
      !prod.id.startsWith('demo-') &&
      !prod.id.startsWith('local-')
    ) {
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

  const handleAddNews = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNewsTitle.trim() || !newNewsSummary.trim()) return
    setSavingNews(true)

    const payload = {
      title: newNewsTitle.trim(),
      tag: newNewsTag.trim() || 'Novidade',
      summary: newNewsSummary.trim(),
      image_url: newNewsImg.trim() || null,
      active: newNewsActive,
    }

    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('news')
          .insert(payload)
          .select()
          .single()
        if (!error && data) {
          setNewsList((prev) => [data as NewsItem, ...prev])
        } else {
          setNewsList((prev) => [
            {
              id: `local-news-${Date.now()}`,
              ...payload,
              created_at: new Date().toISOString(),
            },
            ...prev,
          ])
        }
      } else {
        setNewsList((prev) => [
          {
            id: `local-news-${Date.now()}`,
            ...payload,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ])
      }

      setNewNewsTitle('')
      setNewNewsSummary('')
      setNewNewsImg('')
      showToast('Notícia adicionada!')
    } catch (err: any) {
      showToast(err?.message || 'Erro ao guardar notícia')
    } finally {
      setSavingNews(false)
    }
  }

  const toggleNewsActive = async (item: NewsItem) => {
    const nextState = !item.active
    setNewsList((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, active: nextState } : n))
    )
    if (
      isSupabaseConfigured &&
      supabase &&
      !item.id.startsWith('demo-news-') &&
      !item.id.startsWith('local-news-')
    ) {
      await supabase.from('news').update({ active: nextState }).eq('id', item.id)
    }
    showToast(nextState ? 'Notícia ativa na Página Inicial' : 'Notícia ocultada')
  }

  const handleDeleteNews = async (item: NewsItem) => {
    setNewsList((prev) => prev.filter((n) => n.id !== item.id))
    if (
      isSupabaseConfigured &&
      supabase &&
      !item.id.startsWith('demo-news-') &&
      !item.id.startsWith('local-news-')
    ) {
      await supabase.from('news').delete().eq('id', item.id)
    }
    showToast('Notícia removida')
  }

  const handleSelectExistingCustomerForOrder = (customerId: string) => {
    setSelectedExistingCustomerId(customerId)
    const found = customers.find((c) => c.id === customerId)
    if (found) {
      setOrdCustomer(found.name)
      setOrdContact(found.contact)
      if (
        found.channel === 'WhatsApp' ||
        found.channel === 'Instagram' ||
        found.channel === 'Site'
      ) {
        setOrdOrigin(found.channel as OrderOrigin)
      }
    }
  }

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ordCustomer.trim() || !ordContact.trim()) return

    const code = `R3DP-${String(Math.floor(1000 + Math.random() * 9000))}`
    const newOrderPayload: Record<string, any> = {
      order_code: code,
      customer_name: ordCustomer.trim(),
      customer_contact: ordContact.trim(),
      origin: ordOrigin,
      is_custom: false,
      product_name: ordProduct.trim() || 'Peça 3D',
      description: ordDesc.trim() || null,
      attachments: [],
      kanban_stage: 'Orçamento' as KanbanStage,
      order_status: 'Ativa' as const,
      payment_status: 'Não Pago' as PaymentStatus,
      priority: ordPriority,
      due_date: ordDueDate || null,
      total_amount: Number(ordTotal) || 0,
      cost_amount: Number(ordCost) || 0,
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('orders')
        .insert(newOrderPayload)
        .select()
        .single()
      if (!error && data) {
        setOrders((prev) => [
          {
            ...(data as any),
            attachments: [],
            total_amount: Number((data as any).total_amount || 0),
            cost_amount: Number((data as any).cost_amount || 0),
          },
          ...prev,
        ])
      }
    } else {
      setOrders((prev) => [
        {
          id: `ord-${Date.now()}`,
          ...(newOrderPayload as Order),
          created_at: new Date().toISOString(),
        },
        ...prev,
      ])
    }

    setSelectedExistingCustomerId('')
    setOrdCustomer('')
    setOrdContact('')
    setOrdProduct('')
    setOrdDesc('')
    setOrdDueDate('')
    setOrdTotal('0')
    setOrdCost('0')
    setShowNewOrder(false)
    showToast(`Encomenda ${code} criada!`)
  }

  const startEditingOrder = (ord: Order) => {
    setEditingOrderId(ord.id)
    setEditOrdCustomer(ord.customer_name)
    setEditOrdContact(ord.customer_contact)
    setEditOrdOrigin(ord.origin)
    setEditOrdProduct(ord.product_name || '')
    setEditOrdDesc(ord.description || '')
    setEditOrdStage(ord.kanban_stage)
    setEditOrdPayment(ord.payment_status)
    setEditOrdPriority(ord.priority)
    setEditOrdDueDate((ord as any).due_date || '')
    setEditOrdTotal(String(ord.total_amount ?? 0))
    setEditOrdCost(String(ord.cost_amount ?? 0))
  }

  const handleSaveEditedOrder = async (e: React.FormEvent, ord: Order) => {
    e.preventDefault()
    if (!editOrdCustomer.trim() || !editOrdContact.trim()) return

    const updatedFields: Record<string, any> = {
      customer_name: editOrdCustomer.trim(),
      customer_contact: editOrdContact.trim(),
      origin: editOrdOrigin,
      product_name: editOrdProduct.trim() || 'Peça 3D',
      description: editOrdDesc.trim() || null,
      kanban_stage: editOrdStage,
      payment_status: editOrdPayment,
      priority: editOrdPriority,
      due_date: editOrdDueDate || null,
      total_amount: Number(editOrdTotal) || 0,
      cost_amount: Number(editOrdCost) || 0,
    }

    setOrders((prev) =>
      prev.map((item) => (item.id === ord.id ? { ...item, ...updatedFields } : item))
    )

    if (isSupabaseConfigured && supabase && !ord.id.startsWith('ord-')) {
      await supabase.from('orders').update(updatedFields).eq('id', ord.id)
    }

    setEditingOrderId(null)
    showToast(`Encomenda ${(ord as any).order_code || ''} atualizada!`)
  }

  const updateOrderStage = async (orderId: string, stage: KanbanStage) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, kanban_stage: stage } : o))
    )
    if (isSupabaseConfigured && supabase && !orderId.startsWith('ord-')) {
      await supabase.from('orders').update({ kanban_stage: stage }).eq('id', orderId)
    }
    showToast(`Etapa atualizada para "${stage}"`)
  }

  const updateOrderPayment = async (orderId: string, payment: PaymentStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, payment_status: payment } : o))
    )
    if (isSupabaseConfigured && supabase && !orderId.startsWith('ord-')) {
      await supabase.from('orders').update({ payment_status: payment }).eq('id', orderId)
    }
    showToast(`Pagamento: ${payment}`)
  }

  // Clientes CRUD
  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!custName.trim() || !custContact.trim()) return

    const payload = {
      name: custName.trim(),
      contact: custContact.trim(),
      channel: custChannel,
      notes: custNotes.trim() || null,
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('customers')
        .insert(payload)
        .select()
        .single()
      if (!error && data) {
        setCustomers((prev) => [data as CustomerItem, ...prev])
      } else {
        setCustomers((prev) => [{ id: `cust-${Date.now()}`, ...payload }, ...prev])
      }
    } else {
      setCustomers((prev) => [{ id: `cust-${Date.now()}`, ...payload }, ...prev])
    }

    setCustName('')
    setCustContact('')
    setCustNotes('')
    setShowNewCustomerForm(false)
    showToast('Cliente guardado!')
  }

  const startEditingCustomer = (cust: CustomerItem) => {
    setEditingCustomerId(cust.id)
    setEditCustName(cust.name)
    setEditCustContact(cust.contact)
    setEditCustChannel(cust.channel || 'WhatsApp')
    setEditCustNotes(cust.notes || '')
  }

  const handleSaveEditedCustomer = async (e: React.FormEvent, cust: CustomerItem) => {
    e.preventDefault()
    if (!editCustName.trim() || !editCustContact.trim()) return

    const updatedFields = {
      name: editCustName.trim(),
      contact: editCustContact.trim(),
      channel: editCustChannel,
      notes: editCustNotes.trim() || null,
    }

    setCustomers((prev) =>
      prev.map((c) => (c.id === cust.id ? { ...c, ...updatedFields } : c))
    )

    if (isSupabaseConfigured && supabase && !cust.id.startsWith('cust-')) {
      await supabase.from('customers').update(updatedFields).eq('id', cust.id)
    }

    setEditingCustomerId(null)
    showToast('Cliente atualizado!')
  }

  const handleDeleteCustomer = async (cust: CustomerItem) => {
    setCustomers((prev) => prev.filter((c) => c.id !== cust.id))
    if (editingCustomerId === cust.id) setEditingCustomerId(null)
    if (isSupabaseConfigured && supabase && !cust.id.startsWith('cust-')) {
      await supabase.from('customers').delete().eq('id', cust.id)
    }
    showToast('Cliente removido')
  }

  // Fornecedores CRUD
  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supName.trim()) return

    const payload = {
      name: supName.trim(),
      contact: supContact.trim() || null,
      specialty: supSpecialty.trim() || null,
      notes: supNotes.trim() || null,
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('suppliers')
        .insert(payload)
        .select()
        .single()
      if (!error && data) {
        setSuppliers((prev) => [data as SupplierItem, ...prev])
      } else {
        setSuppliers((prev) => [{ id: `sup-${Date.now()}`, ...payload }, ...prev])
      }
    } else {
      setSuppliers((prev) => [{ id: `sup-${Date.now()}`, ...payload }, ...prev])
    }

    setSupName('')
    setSupContact('')
    setSupNotes('')
    showToast('Fornecedor guardado!')
  }

  const handleDeleteSupplier = async (sup: SupplierItem) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== sup.id))
    if (isSupabaseConfigured && supabase && !sup.id.startsWith('sup-')) {
      await supabase.from('suppliers').delete().eq('id', sup.id)
    }
    showToast('Fornecedor removido')
  }

  // Compras CRUD
  const handleAddPurchase = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!purDesc.trim()) return

    const supplierLabel = purSupplier.trim() || suppliers[0]?.name || 'Fornecedor'
    const numericAmount = Number(purAmount) || 0
    const today = new Date().toISOString().slice(0, 10)

    const dbPayload = {
      supplier_name: supplierLabel,
      description: purDesc.trim(),
      amount: numericAmount,
      purchase_date: today,
      status: purStatus,
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('purchases')
        .insert(dbPayload)
        .select()
        .single()
      if (!error && data) {
        setPurchases((prev) => [
          {
            id: (data as any).id,
            supplierName: (data as any).supplier_name || supplierLabel,
            description: (data as any).description,
            amount: Number((data as any).amount || 0),
            date: (data as any).purchase_date || today,
            status: (data as any).status === 'Concluída' ? 'Concluída' : 'Pendente',
          },
          ...prev,
        ])
      } else {
        setPurchases((prev) => [
          {
            id: `pur-${Date.now()}`,
            supplierName: supplierLabel,
            description: purDesc.trim(),
            amount: numericAmount,
            date: today,
            status: purStatus,
          },
          ...prev,
        ])
      }
    } else {
      setPurchases((prev) => [
        {
          id: `pur-${Date.now()}`,
          supplierName: supplierLabel,
          description: purDesc.trim(),
          amount: numericAmount,
          date: today,
          status: purStatus,
        },
        ...prev,
      ])
    }

    setPurDesc('')
    setPurAmount('0')
    setShowNewPurchaseForm(false)
    showToast('Compra registada!')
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

  const filteredOrders = orders.filter((o) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      o.customer_name.toLowerCase().includes(q) ||
      String((o as any).order_code || '').toLowerCase().includes(q) ||
      (o.product_name || '').toLowerCase().includes(q) ||
      o.customer_contact.toLowerCase().includes(q)
    )
  })

  const filteredCustomers = customers.filter((c) => {
    const q = custSearch.trim().toLowerCase()
    if (!q) return true
    return (
      c.name.toLowerCase().includes(q) ||
      c.contact.toLowerCase().includes(q) ||
      (c.channel || '').toLowerCase().includes(q) ||
      (c.notes || '').toLowerCase().includes(q)
    )
  })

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
      const q = prodFilterText.trim().toLowerCase()
      const matchesText =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.materials_colors || '').toLowerCase().includes(q) ||
        sub.toLowerCase().includes(q)
      return matchesCat && matchesSub && matchesText
    })
  }, [products, prodFilterCat, prodFilterSubcat, prodFilterText])

  const navBtnClass = (id: ActiveTab) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition text-left w-full ${
      tab === id
        ? 'bg-slate-900 text-white'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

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
            <button
              type="button"
              onClick={() => {
                setTab('orders')
                setShowNewOrder(true)
              }}
              className="flex items-center gap-2 px-3 py-1.5 pl-7 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 w-full text-left"
            >
              <Plus className="w-3.5 h-3.5 text-amber-600" />
              <span>Nova Encomenda</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('customers')
                setShowNewCustomerForm(true)
              }}
              className="flex items-center gap-2 px-3 py-1.5 pl-7 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 w-full text-left"
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-600" />
              <span>Novo Cliente</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('purchases')
                setShowNewPurchaseForm(true)
              }}
              className="flex items-center gap-2 px-3 py-1.5 pl-7 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 w-full text-left"
            >
              <ShoppingCart className="w-3.5 h-3.5 text-amber-600" />
              <span>Nova Compra</span>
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
              {isSupabaseConfigured ? 'Supabase Ligado' : 'Modo Demonstração'}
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

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Encomendas Ativas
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
                  Após custos registados
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ENCOMENDAS */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Encomendas &amp; Pedidos Personalizados
                </h1>
                <p className="text-sm text-slate-500">
                  Cria ou edita encomendas existentes sempre que precisares.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewOrder(!showNewOrder)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                {showNewOrder ? 'Fechar Formulário' : '+ Nova Encomenda'}
              </button>
            </div>

            {showNewOrder && (
              <form
                onSubmit={handleCreateOrder}
                className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4"
              >
                <div className="sm:col-span-3">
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
                        {c.name} ({c.contact})
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  required
                  value={ordCustomer}
                  onChange={(e) => setOrdCustomer(e.target.value)}
                  placeholder="Nome do cliente *"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  required
                  value={ordContact}
                  onChange={(e) => setOrdContact(e.target.value)}
                  placeholder="WhatsApp / @Instagram / Email *"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <select
                  value={ordOrigin}
                  onChange={(e) => setOrdOrigin(e.target.value as OrderOrigin)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="WhatsApp">Origem: WhatsApp</option>
                  <option value="Instagram">Origem: Instagram</option>
                  <option value="Site">Origem: Site</option>
                  <option value="Outro">Origem: Outro</option>
                </select>
                <input
                  type="text"
                  value={ordProduct}
                  onChange={(e) => setOrdProduct(e.target.value)}
                  placeholder="Peça / Produto"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <select
                  value={ordPriority}
                  onChange={(e) => setOrdPriority(e.target.value as OrderPriority)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="Normal">Prioridade: Normal</option>
                  <option value="Urgente">Prioridade: Urgente</option>
                  <option value="Baixa">Prioridade: Baixa</option>
                </select>
                <input
                  type="date"
                  value={ordDueDate}
                  onChange={(e) => setOrdDueDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  value={ordTotal}
                  onChange={(e) => setOrdTotal(e.target.value)}
                  placeholder="Valor venda (€)"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  value={ordCost}
                  onChange={(e) => setOrdCost(e.target.value)}
                  placeholder="Custo material (€)"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  value={ordDesc}
                  onChange={(e) => setOrdDesc(e.target.value)}
                  placeholder="Notas (cor, filamento, medidas...)"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <div className="sm:col-span-3 flex justify-end">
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
                      className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                    >
                      <input
                        type="text"
                        required
                        value={editOrdCustomer}
                        onChange={(e) => setEditOrdCustomer(e.target.value)}
                        placeholder="Cliente *"
                        className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={editOrdContact}
                        onChange={(e) => setEditOrdContact(e.target.value)}
                        placeholder="Contacto *"
                        className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                      <input
                        type="text"
                        value={editOrdProduct}
                        onChange={(e) => setEditOrdProduct(e.target.value)}
                        placeholder="Peça / Produto"
                        className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                      <select
                        value={editOrdStage}
                        onChange={(e) => setEditOrdStage(e.target.value as KanbanStage)}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        {BRAND_CONFIG.kanbanStages.map((st) => (
                          <option key={st} value={st}>
                            Etapa: {st}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editOrdPayment}
                        onChange={(e) =>
                          setEditOrdPayment(e.target.value as PaymentStatus)
                        }
                        className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="Não Pago">Pagamento: Não Pago</option>
                        <option value="Sinal Pago">Pagamento: Sinal Pago</option>
                        <option value="Pago">Pagamento: Pago</option>
                      </select>
                      <select
                        value={editOrdPriority}
                        onChange={(e) =>
                          setEditOrdPriority(e.target.value as OrderPriority)
                        }
                        className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="Baixa">Prioridade: Baixa</option>
                        <option value="Normal">Prioridade: Normal</option>
                        <option value="Urgente">Prioridade: Urgente</option>
                      </select>
                      <input
                        type="date"
                        value={editOrdDueDate}
                        onChange={(e) => setEditOrdDueDate(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={editOrdTotal}
                        onChange={(e) => setEditOrdTotal(e.target.value)}
                        placeholder="Valor venda (€)"
                        className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={editOrdCost}
                        onChange={(e) => setEditOrdCost(e.target.value)}
                        placeholder="Custo (€)"
                        className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                      <input
                        type="text"
                        value={editOrdDesc}
                        onChange={(e) => setEditOrdDesc(e.target.value)}
                        placeholder="Alterações / notas da encomenda..."
                        className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                      <div className="sm:col-span-3 flex justify-end gap-2">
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
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-4">Código</th>
                    <th className="py-3.5 px-4">Cliente</th>
                    <th className="py-3.5 px-4">Peça / Detalhes</th>
                    <th className="py-3.5 px-4">Etapa</th>
                    <th className="py-3.5 px-4">Pagamento</th>
                    <th className="py-3.5 px-4 text-right">Valor</th>
                    <th className="py-3.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredOrders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-700">
                        {(ord as any).order_code || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{ord.customer_name}</div>
                        <div className="text-xs text-slate-500">{ord.customer_contact}</div>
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
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={ord.kanban_stage}
                          onChange={(e) =>
                            updateOrderStage(ord.id, e.target.value as KanbanStage)
                          }
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium bg-white"
                        >
                          {BRAND_CONFIG.kanbanStages.map((st) => (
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
                            updateOrderPayment(ord.id, e.target.value as PaymentStatus)
                          }
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium bg-white"
                        >
                          <option value="Não Pago">Não Pago</option>
                          <option value="Sinal Pago">Sinal Pago</option>
                          <option value="Pago">Pago</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-slate-900">
                        {ord.total_amount.toFixed(2)} €
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => startEditingOrder(ord)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Alterar</span>
                        </button>
                      </td>
                    </tr>
                  ))}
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
                <h1 className="font-display text-2xl font-bold text-slate-900">Clientes</h1>
                <p className="text-sm text-slate-500">
                  Base de dados de clientes e contactos para encomendas e orçamentos.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={custSearch}
                  onChange={(e) => setCustSearch(e.target.value)}
                  placeholder="Filtrar clientes..."
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowNewCustomerForm(!showNewCustomerForm)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Novo Cliente</span>
                </button>
              </div>
            </div>

            {showNewCustomerForm && (
              <form
                onSubmit={handleAddCustomer}
                className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4"
              >
                <input
                  type="text"
                  required
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="Nome do cliente *"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  required
                  value={custContact}
                  onChange={(e) => setCustContact(e.target.value)}
                  placeholder="Telefone / WhatsApp / @Instagram *"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <select
                  value={custChannel}
                  onChange={(e) => setCustChannel(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Instagram">Instagram</option>
                  <option value="Email">Email</option>
                  <option value="Presencial">Presencial</option>
                </select>
                <input
                  type="text"
                  value={custNotes}
                  onChange={(e) => setCustNotes(e.target.value)}
                  placeholder="Notas do cliente (opcional)..."
                  className="sm:col-span-2 px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-semibold"
                >
                  Guardar Cliente
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCustomers.map((c) => {
                if (editingCustomerId === c.id) {
                  return (
                    <form
                      key={c.id}
                      onSubmit={(e) => handleSaveEditedCustomer(e, c)}
                      className="bg-white border-2 border-slate-900 rounded-2xl p-4 space-y-2.5"
                    >
                      <input
                        type="text"
                        required
                        value={editCustName}
                        onChange={(e) => setEditCustName(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={editCustContact}
                        onChange={(e) => setEditCustContact(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm"
                      />
                      <select
                        value={editCustChannel}
                        onChange={(e) => setEditCustChannel(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                      >
                        <option value="WhatsApp">WhatsApp</option>
                        <option value="Instagram">Instagram</option>
                        <option value="Email">Email</option>
                        <option value="Presencial">Presencial</option>
                      </select>
                      <input
                        type="text"
                        value={editCustNotes}
                        onChange={(e) => setEditCustNotes(e.target.value)}
                        placeholder="Notas..."
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingCustomerId(null)}
                          className="px-3 py-1 rounded-lg border border-slate-200 text-xs"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                        >
                          Guardar
                        </button>
                      </div>
                    </form>
                  )
                }

                return (
                  <div
                    key={c.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-bold text-slate-900">{c.name}</h2>
                        {c.channel && (
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800">
                            {c.channel}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-slate-600">{c.contact}</p>
                      {c.notes && <p className="text-xs text-slate-500">{c.notes}</p>}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExistingCustomerId(c.id)
                          setOrdCustomer(c.name)
                          setOrdContact(c.contact)
                          setTab('orders')
                          setShowNewOrder(true)
                        }}
                        className="text-xs font-semibold text-amber-700 hover:text-amber-800"
                      >
                        + Nova encomenda
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditingCustomer(c)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomer(c)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* PRODUÇÃO (KANBAN) */}
        {tab === 'kanban' && (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Produção · Quadro Kanban
              </h1>
              <p className="text-sm text-slate-500">
                Acompanha cada peça desde o orçamento até ficar pronta.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 items-start">
              {BRAND_CONFIG.kanbanStages.map((stage) => {
                const stageOrders = filteredOrders.filter((o) => o.kanban_stage === stage)
                return (
                  <div
                    key={stage}
                    className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        {stage}
                      </h2>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {stageOrders.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {stageOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="p-3 rounded-xl border border-slate-200/90 bg-[#f8f9fb] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-mono font-semibold text-slate-500">
                              {(ord as any).order_code || 'R3DP'}
                            </span>
                            {ord.priority === 'Urgente' && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                                Urgente
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {ord.customer_name}
                          </div>
                          <div className="text-xs text-slate-600 line-clamp-2">
                            {ord.product_name}
                          </div>
                          <select
                            value={ord.kanban_stage}
                            onChange={(e) =>
                              updateOrderStage(ord.id, e.target.value as KanbanStage)
                            }
                            className="w-full mt-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-medium"
                          >
                            {BRAND_CONFIG.kanbanStages.map((st) => (
                              <option key={st} value={st}>
                                Mover para: {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* CALCULADORA 3D */}
        {tab === 'calculator' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Calculadora de Custo de Impressão &amp; Estimativa de Preço
              </h1>
              <p className="text-sm text-slate-500">
                Estima o custo real da peça e o preço de venda sugerido conforme a margem.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Peso da peça (gramas)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={calcFilamentGrams}
                    onChange={(e) => setCalcFilamentGrams(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tempo de impressão (horas)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={calcHours}
                    onChange={(e) => setCalcHours(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preço da bobina (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={calcSpoolPrice}
                    onChange={(e) => setCalcSpoolPrice(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Peso da bobina (gramas)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={calcSpoolGrams}
                    onChange={(e) => setCalcSpoolGrams(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Custo máquina / energia por hora (€/h)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={calcMachineRatePerHour}
                    onChange={(e) => setCalcMachineRatePerHour(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Extras / acabamentos (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={calcExtraCost}
                    onChange={(e) => setCalcExtraCost(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Margem pretendida (%)
                  </label>
                  <input
                    type="number"
                    step="5"
                    value={calcMarginPercent}
                    onChange={(e) => setCalcMarginPercent(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Resumo da Estimativa
                </h2>

                <div className="space-y-2 text-sm border-b border-slate-100 pb-4">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Custo de filamento:</span>
                    <span className="font-semibold">
                      {calcResult.filamentCost.toFixed(2)} €
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Custo tempo / máquina:</span>
                    <span className="font-semibold">
                      {calcResult.machineCost.toFixed(2)} €
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Custo total estimado:</span>
                    <span className="font-bold text-slate-900">
                      {calcResult.totalCost.toFixed(2)} €
                    </span>
                  </div>
                </div>

                <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-4 space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                    Preço de venda sugerido
                  </span>
                  <div className="text-3xl font-display font-bold text-slate-900">
                    {calcResult.suggestedPrice.toFixed(2)} €
                  </div>
                  <p className="text-xs text-emerald-700 font-medium">
                    Lucro estimado: +{calcResult.estimatedProfit.toFixed(2)} €
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setOrdCost(calcResult.totalCost.toFixed(2))
                    setOrdTotal(calcResult.suggestedPrice.toFixed(2))
                    setTab('orders')
                    setShowNewOrder(true)
                    showToast('Valores enviados para Nova Encomenda!')
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition"
                >
                  Usar valores numa Nova Encomenda
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PRODUTOS */}
        {tab === 'products' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Catálogo Ligado ao Site
              </h1>
              <p className="text-sm text-slate-500">
                Gere e filtra os modelos por categoria, subcategoria ou pesquisa rápida.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={prodFilterText}
                onChange={(e) => setProdFilterText(e.target.value)}
                placeholder="Filtrar modelo, material, cor..."
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={prodFilterCat}
                onChange={(e) => {
                  setProdFilterCat(e.target.value)
                  setProdFilterSubcat('Todas')
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {prodFilterCategories.map((c) => (
                  <option key={c} value={c}>
                    {c === 'Todas' ? 'Todas as categorias' : c}
                  </option>
                ))}
              </select>
              <select
                value={prodFilterSubcat}
                onChange={(e) => setProdFilterSubcat(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {prodFilterSubcategories.map((s) => (
                  <option key={s} value={s}>
                    {s === 'Todas' ? 'Todas as subcategorias' : s}
                  </option>
                ))}
              </select>
            </div>

            <form
              onSubmit={handleAddProduct}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <h2 className="font-display text-base font-bold text-slate-900">
                Adicionar novo produto
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Nome da peça *"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />

                <div className="space-y-1.5">
                  <select
                    value={creatingNewCat ? NEW_OPTION_VALUE : newProdCat}
                    onChange={(e) => {
                      if (e.target.value === NEW_OPTION_VALUE) {
                        setCreatingNewCat(true)
                        setNewCatInput('')
                      } else {
                        setCreatingNewCat(false)
                        setNewProdCat(e.target.value)
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {categoryOptions.length === 0 && (
                      <option value="">Sem categorias ainda</option>
                    )}
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value={NEW_OPTION_VALUE}>+ Nova categoria...</option>
                  </select>

                  {creatingNewCat && (
                    <input
                      type="text"
                      required
                      value={newCatInput}
                      onChange={(e) => setNewCatInput(e.target.value)}
                      placeholder="Escreve a categoria..."
                      className="w-full px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50/40 text-sm"
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <select
                    value={creatingNewSubcat ? NEW_OPTION_VALUE : newProdSubcat}
                    onChange={(e) => {
                      if (e.target.value === NEW_OPTION_VALUE) {
                        setCreatingNewSubcat(true)
                        setNewSubcatInput('')
                      } else {
                        setCreatingNewSubcat(false)
                        setNewProdSubcat(e.target.value)
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="">Sem subcategoria</option>
                    {newSubcatOptions.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                    <option value={NEW_OPTION_VALUE}>+ Nova subcategoria...</option>
                  </select>

                  {creatingNewSubcat && (
                    <input
                      type="text"
                      value={newSubcatInput}
                      onChange={(e) => setNewSubcatInput(e.target.value)}
                      placeholder="Escreve a nova subcategoria..."
                      className="w-full px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50/40 text-sm"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Material
                  </label>
                  <input
                    type="text"
                    value={newProdMaterial}
                    onChange={(e) => setNewProdMaterial(e.target.value)}
                    placeholder="Ex: PLA+, PETG, PLA Matte"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Cores
                  </label>
                  <input
                    type="text"
                    value={newProdColors}
                    onChange={(e) => setNewProdColors(e.target.value)}
                    placeholder="Ex: Branco, Preto e Dourado"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer transition">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingNewImg
                          ? 'A enviar foto...'
                          : 'Escolher imagem do PC/telemóvel'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingNewImg}
                        onChange={handleNewProductImageUpload}
                        className="hidden"
                      />
                    </label>
                    {newProdImg && (
                      <button
                        type="button"
                        onClick={() => setNewProdImg('')}
                        className="text-xs font-medium text-slate-500 hover:text-rose-600"
                      >
                        Remover foto
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    value={newProdImg}
                    onChange={(e) => setNewProdImg(e.target.value)}
                    placeholder="URL da foto (preenchido automaticamente ou cola link)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <input
                  type="text"
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  placeholder="Descrição curta da peça..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newProdActive}
                    onChange={(e) => setNewProdActive(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Mostrar no site público assim que guardar</span>
                </label>

                <button
                  type="submit"
                  disabled={savingProd || uploadingNewImg}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{savingProd ? 'A guardar...' : 'Guardar Produto'}</span>
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProducts.map((prod) => {
                const isEditing = editingProdId === prod.id
                const subcatLabel = getProductSubcat(prod)
                const activeFlag = isProductActive(prod)

                if (isEditing) {
                  return (
                    <form
                      key={prod.id}
                      onSubmit={(e) => handleSaveEditedProduct(e, prod)}
                      className="bg-white border-2 border-slate-900 rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                          Editar Produto
                        </span>
                        <button
                          type="button"
                          onClick={cancelEditingProduct}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <input
                        type="text"
                        required
                        value={editProdName}
                        onChange={(e) => setEditProdName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={editingCreatingNewCat ? NEW_OPTION_VALUE : editProdCat}
                          onChange={(e) => {
                            if (e.target.value === NEW_OPTION_VALUE) {
                              setEditingCreatingNewCat(true)
                              setEditNewCatInput('')
                            } else {
                              setEditingCreatingNewCat(false)
                              setEditProdCat(e.target.value)
                            }
                          }}
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                          {categoryOptions.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                          <option value={NEW_OPTION_VALUE}>+ Nova categoria...</option>
                        </select>

                        <select
                          value={
                            editingCreatingNewSubcat ? NEW_OPTION_VALUE : editProdSubcat
                          }
                          onChange={(e) => {
                            if (e.target.value === NEW_OPTION_VALUE) {
                              setEditingCreatingNewSubcat(true)
                              setEditNewSubcatInput('')
                            } else {
                              setEditingCreatingNewSubcat(false)
                              setEditProdSubcat(e.target.value)
                            }
                          }}
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                          <option value="">Sem subcategoria</option>
                          {editSubcatOptions.map((sub) => (
                            <option key={sub} value={sub}>
                              {sub}
                            </option>
                          ))}
                          <option value={NEW_OPTION_VALUE}>
                            + Nova subcategoria...
                          </option>
                        </select>
                      </div>

                      {editingCreatingNewCat && (
                        <input
                          type="text"
                          value={editNewCatInput}
                          onChange={(e) => setEditNewCatInput(e.target.value)}
                          placeholder="Nova categoria..."
                          className="w-full px-3 py-1.5 rounded-lg border border-amber-300 text-xs"
                        />
                      )}

                      {editingCreatingNewSubcat && (
                        <input
                          type="text"
                          value={editNewSubcatInput}
                          onChange={(e) => setEditNewSubcatInput(e.target.value)}
                          placeholder="Nova subcategoria..."
                          className="w-full px-3 py-1.5 rounded-lg border border-amber-300 text-xs"
                        />
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editProdMaterial}
                          onChange={(e) => setEditProdMaterial(e.target.value)}
                          placeholder="Material"
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <input
                          type="text"
                          value={editProdColors}
                          onChange={(e) => setEditProdColors(e.target.value)}
                          placeholder="Cores"
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingEditImg ? 'A enviar...' : 'Foto do PC'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingEditImg}
                            onChange={handleEditProductImageUpload}
                            className="hidden"
                          />
                        </label>
                        <input
                          type="text"
                          value={editProdImg}
                          onChange={(e) => setEditProdImg(e.target.value)}
                          placeholder="URL..."
                          className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>

                      <input
                        type="text"
                        value={editProdDesc}
                        onChange={(e) => setEditProdDesc(e.target.value)}
                        placeholder="Descrição..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />

                      <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editProdActive}
                          onChange={(e) => setEditProdActive(e.target.checked)}
                        />
                        <span>Visível no site</span>
                      </label>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={cancelEditingProduct}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={savingEditProd || uploadingEditImg}
                          className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                        >
                          Guardar
                        </button>
                      </div>
                    </form>
                  )
                }

                return (
                  <div
                    key={prod.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      {prod.image_url ? (
                        <img
                          src={prod.image_url}
                          alt={prod.name}
                          className="w-16 h-16 rounded-xl object-cover bg-slate-100 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400 shrink-0">
                          Sem foto
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-amber-700">
                          {prod.category}
                          {subcatLabel ? ` · ${subcatLabel}` : ''}
                        </span>
                        <h3 className="font-bold text-slate-900 text-sm truncate">
                          {prod.name}
                        </h3>
                        {prod.materials_colors && (
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {prod.materials_colors}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                      <button
                        type="button"
                        onClick={() => toggleProductActive(prod)}
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg ${
                          activeFlag
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {activeFlag ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visível</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Oculto</span>
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditingProduct(prod)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(prod)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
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
                Base de dados de fornecedores de filamentos, peças e materiais.
              </p>
            </div>

            <form
              onSubmit={handleAddSupplier}
              className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            >
              <input
                type="text"
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="Nome do fornecedor *"
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                value={supContact}
                onChange={(e) => setSupContact(e.target.value)}
                placeholder="Contacto / site / email"
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                value={supSpecialty}
                onChange={(e) => setSupSpecialty(e.target.value)}
                placeholder="Especialidade (ex: PLA+, resina)"
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold"
              >
                + Adicionar Fornecedor
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {suppliers.map((s) => (
                <div
                  key={s.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start justify-between gap-2"
                >
                  <div className="space-y-1.5">
                    <h2 className="font-bold text-slate-900">{s.name}</h2>
                    {s.specialty && (
                      <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800">
                        {s.specialty}
                      </span>
                    )}
                    {s.contact && <p className="text-xs text-slate-600">{s.contact}</p>}
                    {s.notes && <p className="text-xs text-slate-500">{s.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSupplier(s)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* COMPRAS & REPOSIÇÃO */}
        {tab === 'purchases' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Compras &amp; Reposição
                </h1>
                <p className="text-sm text-slate-500">
                  Regista compras de bobinas e materiais aos teus fornecedores.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPurchaseForm(!showNewPurchaseForm)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Compra</span>
              </button>
            </div>

            {showNewPurchaseForm && (
              <form
                onSubmit={handleAddPurchase}
                className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3"
              >
                <select
                  value={purSupplier}
                  onChange={(e) => setPurSupplier(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={purDesc}
                  onChange={(e) => setPurDesc(e.target.value)}
                  placeholder="Descrição da compra *"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  value={purAmount}
                  onChange={(e) => setPurAmount(e.target.value)}
                  placeholder="Valor (€)"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <select
                  value={purStatus}
                  onChange={(e) =>
                    setPurStatus(e.target.value as 'Pendente' | 'Concluída')
                  }
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="Pendente">Pendente</option>
                  <option value="Concluída">Concluída</option>
                </select>
                <div className="sm:col-span-4 flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    Guardar Compra
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {purchases.map((pur) => (
                <div
                  key={pur.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {pur.description}
                    </div>
                    <div className="text-xs text-slate-500">
                      {pur.supplierName} · {pur.date}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {pur.status}
                    </span>
                    <span className="font-bold text-sm text-slate-900">
                      {pur.amount.toFixed(2)} €
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* NOTÍCIAS (HOME) */}
        {tab === 'news' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Notícias da Página Inicial
              </h1>
              <p className="text-sm text-slate-500">
                Cria, edita ou oculta novidades e avisos apresentados na Página Inicial.
              </p>
            </div>

            <form
              onSubmit={handleAddNews}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={newNewsTitle}
                  onChange={(e) => setNewNewsTitle(e.target.value)}
                  placeholder="Título da notícia *"
                  className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  value={newNewsTag}
                  onChange={(e) => setNewNewsTag(e.target.value)}
                  placeholder="Etiqueta"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <div className="space-y-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingNewsImg ? 'A enviar foto...' : 'Carregar imagem do PC'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingNewsImg}
                      onChange={handleNewNewsImageUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={newNewsImg}
                    onChange={(e) => setNewNewsImg(e.target.value)}
                    placeholder="URL da imagem (opcional)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <textarea
                  rows={2}
                  required
                  value={newNewsSummary}
                  onChange={(e) => setNewNewsSummary(e.target.value)}
                  placeholder="Resumo da notícia *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newNewsActive}
                    onChange={(e) => setNewNewsActive(e.target.checked)}
                  />
                  <span>Publicar na Página Inicial</span>
                </label>

                <button
                  type="submit"
                  disabled={savingNews || uploadingNewsImg}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Guardar Notícia</span>
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {newsList.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800">
                      {item.tag || 'Novidade'}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleNewsActive(item)}
                      className="text-xs font-semibold text-slate-600"
                    >
                      {item.active ? 'Ativa' : 'Oculta'}
                    </button>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{item.title}</h3>
                  <p className="text-xs text-slate-600">{item.summary}</p>
                  <div className="flex justify-end gap-1 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleDeleteNews(item)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
