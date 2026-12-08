import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  ExternalLink,
  Kanban,
  LayoutDashboard,
  Lock,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Truck,
  Upload,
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

type ActiveTab = 'dashboard' | 'orders' | 'kanban' | 'products' | 'suppliers' | 'purchases'
type KanbanViewMode = 'active' | 'finished'

interface SupplierItem {
  id: string
  name: string
  contact?: string
  email_or_site?: string
  location?: string
  specialty?: string
  notes?: string
}

interface PurchaseItem {
  id: string
  supplier_name: string
  description: string
  amount: number
  purchase_date: string
  status: 'Pendente' | 'Concluída'
}

const KANBAN_STAGES: KanbanStage[] = [
  'Orçamento',
  'Aguarda Projeto/Decisão',
  'Em Impressão',
  'Pós-processamento',
  'Pronto',
]

const EXPECTED_PIN = import.meta.env.VITE_GESTAO_PIN || 'r3dp2026'

export const ManagementPage: React.FC = () => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    return sessionStorage.getItem('r3dp_gestao_ok') === '1'
  })
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(false)

  const [tab, setTab] = useState<ActiveTab>('kanban')
  const [kanbanView, setKanbanView] = useState<KanbanViewMode>('active')
  const [search, setSearch] = useState('')

  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS)
  const [orders, setOrders] = useState<Order[]>(DEMO_ORDERS)
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([])
  const [purchases, setPurchases] = useState<PurchaseItem[]>([])
  const [materialsList, setMaterialsList] = useState<string[]>(['PLA+', 'PETG', 'TPU', 'Resina'])
  const [colorsList, setColorsList] = useState<string[]>([
    'Preto Mate',
    'Branco',
    'Cinzento',
    'Vermelho',
    'Azul',
    'Verde',
    'Dourado',
  ])

  const [toast, setToast] = useState<string | null>(null)

  // New Product Form
  const [newProdName, setNewProdName] = useState('')
  const [newProdCat, setNewProdCat] = useState(BRAND_CONFIG.categories[0] || 'Geral')
  const [newProdDesc, setNewProdDesc] = useState('')
  const [newProdMat, setNewProdMat] = useState('PLA+ · Várias cores')
  const [newProdImg, setNewProdImg] = useState('')
  const [newProdActive, setNewProdActive] = useState(true)
  const [savingProd, setSavingProd] = useState(false)
  const [uploadingNewImg, setUploadingNewImg] = useState(false)

  // Edit Product State
  const [editingProdId, setEditingProdId] = useState<string | null>(null)
  const [editProdName, setEditProdName] = useState('')
  const [editProdCat, setEditProdCat] = useState(BRAND_CONFIG.categories[0] || 'Geral')
  const [editProdMat, setEditProdMat] = useState('')
  const [editProdImg, setEditProdImg] = useState('')
  const [editProdDesc, setEditProdDesc] = useState('')
  const [editProdActive, setEditProdActive] = useState(true)
  const [savingEditProd, setSavingEditProd] = useState(false)
  const [uploadingEditImg, setUploadingEditImg] = useState(false)

  // Materials & Colors options
  const [newMaterialInput, setNewMaterialInput] = useState('')
  const [newColorInput, setNewColorInput] = useState('')

  // New Order Form
  const [showNewOrder, setShowNewOrder] = useState(false)
  const [ordCustomer, setOrdCustomer] = useState('')
  const [ordContact, setOrdContact] = useState('')
  const [ordOrigin, setOrdOrigin] = useState<OrderOrigin>('WhatsApp')
  const [ordProduct, setOrdProduct] = useState('')
  const [ordDesc, setOrdDesc] = useState('')
  const [ordPriority, setOrdPriority] = useState<OrderPriority>('Normal')
  const [ordDueDate, setOrdDueDate] = useState('')
  const [ordTotal, setOrdTotal] = useState('0')
  const [ordCost, setOrdCost] = useState('0')

  // Suppliers Form
  const [supName, setSupName] = useState('')
  const [supContact, setSupContact] = useState('')
  const [supEmailOrSite, setSupEmailOrSite] = useState('')
  const [supLocation, setSupLocation] = useState('')
  const [supSpecialty, setSupSpecialty] = useState('')
  const [supNotes, setSupNotes] = useState('')
  const [savingSup, setSavingSup] = useState(false)

  // Purchases Form & Edit
  const [purSupplier, setPurSupplier] = useState('')
  const [purDesc, setPurDesc] = useState('')
  const [purAmount, setPurAmount] = useState('0')
  const [purDate, setPurDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [purStatus, setPurStatus] = useState<'Pendente' | 'Concluída'>('Pendente')
  const [savingPur, setSavingPur] = useState(false)

  const [editingPurId, setEditingPurId] = useState<string | null>(null)
  const [editPurSupplier, setEditPurSupplier] = useState('')
  const [editPurDesc, setEditPurDesc] = useState('')
  const [editPurAmount, setEditPurAmount] = useState('0')
  const [editPurDate, setEditPurDate] = useState('')
  const [editPurStatus, setEditPurStatus] = useState<'Pendente' | 'Concluída'>('Pendente')

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3500)
  }

  const refreshData = async () => {
    if (!isSupabaseConfigured || !supabase) return

    const [
      { data: pData },
      { data: oData },
      { data: sData, error: sError },
      { data: purData, error: purError },
      { data: optData },
    ] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('suppliers').select('*').order('created_at', { ascending: false }),
      supabase.from('purchases').select('*').order('created_at', { ascending: false }),
      supabase.from('catalog_options').select('*').order('created_at', { ascending: true }),
    ])

    if (pData && pData.length > 0) setProducts(pData as Product[])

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

    if (sError) {
      console.error('Erro ao carregar fornecedores:', sError)
    } else if (sData) {
      setSuppliers(
        (sData as any[]).map((row) => ({
          id: row.id,
          name: row.name,
          contact: row.contact || '',
          email_or_site: row.email_or_site || '',
          location: row.location || '',
          specialty: row.specialty || '',
          notes: row.notes || '',
        }))
      )
    }

    if (purError) {
      console.error('Erro ao carregar compras:', purError)
    } else if (purData) {
      setPurchases(
        (purData as any[]).map((row) => ({
          id: row.id,
          supplier_name: row.supplier_name || 'Fornecedor',
          description: row.description || '',
          amount: Number(row.amount || 0),
          purchase_date: row.purchase_date || new Date().toISOString().slice(0, 10),
          status: row.status === 'Concluída' ? 'Concluída' : 'Pendente',
        }))
      )
    }

    if (optData && optData.length > 0) {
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

  const uploadImageToBucket = async (file: File): Promise<string | null> => {
    if (!isSupabaseConfigured || !supabase) {
      showToast('Supabase não configurado para upload de imagem.')
      return null
    }
    const ext = file.name.split('.').pop() || 'jpg'
    const fileName = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
    const { error } = await supabase.storage
      .from('r3dp-media')
      .upload(fileName, file, { cacheControl: '3600', upsert: false })

    if (error) {
      showToast(`Erro no upload: ${error.message}`)
      return null
    }

    const { data } = supabase.storage.from('r3dp-media').getPublicUrl(fileName)
    return data?.publicUrl || null
  }

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProdName.trim()) return
    setSavingProd(true)

    const payload = {
      name: newProdName.trim(),
      category: newProdCat,
      description: newProdDesc.trim() || null,
      materials_colors: newProdMat.trim() || null,
      image_url: newProdImg.trim() || null,
      active: newProdActive,
      featured: false,
    }

    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('products')
          .insert(payload)
          .select()
          .single()
        if (error) throw error
        if (data) setProducts((prev) => [data as Product, ...prev])
      } else {
        setProducts((prev) => [
          { id: `local-${Date.now()}`, ...payload, created_at: new Date().toISOString() },
          ...prev,
        ])
      }
      setNewProdName('')
      setNewProdDesc('')
      setNewProdImg('')
      setNewProdActive(true)
      showToast('Produto criado!')
    } catch (err: any) {
      showToast(err?.message || 'Erro ao criar produto')
    } finally {
      setSavingProd(false)
    }
  }

  const startEditProduct = (prod: Product) => {
    setEditingProdId(prod.id)
    setEditProdName(prod.name)
    setEditProdCat(prod.category || BRAND_CONFIG.categories[0] || 'Geral')
    setEditProdMat(prod.materials_colors || '')
    setEditProdImg(prod.image_url || '')
    setEditProdDesc(prod.description || '')
    setEditProdActive(Boolean(prod.active))
  }

  const handleSaveEditedProduct = async (e: React.FormEvent, prod: Product) => {
    e.preventDefault()
    if (!editProdName.trim()) return
    setSavingEditProd(true)

    const updatedFields = {
      name: editProdName.trim(),
      category: editProdCat,
      materials_colors: editProdMat.trim() || null,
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
        const { data, error } = await supabase
          .from('products')
          .update(updatedFields)
          .eq('id', prod.id)
          .select()
          .single()
        if (error) throw error
        setProducts((prev) =>
          prev.map((p) =>
            p.id === prod.id ? ((data as Product) || { ...p, ...updatedFields }) : p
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

  const toggleProductActive = async (prod: Product) => {
    const nextState = !prod.active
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

  const handleDeleteProduct = async (prod: Product) => {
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

  const handleAddMaterialOption = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newMaterialInput.trim()
    if (!clean) return

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('catalog_options')
        .upsert({ kind: 'material', name: clean }, { onConflict: 'kind,name' })
      if (error) {
        showToast(`Erro ao guardar material: ${error.message}`)
        return
      }
    }

    setMaterialsList((prev) => (prev.includes(clean) ? prev : [...prev, clean]))
    setNewMaterialInput('')
    showToast('Material guardado!')
  }

  const handleAddColorOption = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newColorInput.trim()
    if (!clean) return

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('catalog_options')
        .upsert({ kind: 'color', name: clean }, { onConflict: 'kind,name' })
      if (error) {
        showToast(`Erro ao guardar cor: ${error.message}`)
        return
      }
    }

    setColorsList((prev) => (prev.includes(clean) ? prev : [...prev, clean]))
    setNewColorInput('')
    showToast('Cor guardada!')
  }

  // Orders & Kanban
  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ordCustomer.trim() || !ordContact.trim()) return

    const code = `R3DP-${String(Math.floor(1000 + Math.random() * 9000))}`
    const newOrderPayload = {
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
      if (error) {
        showToast(`Erro ao criar encomenda: ${error.message}`)
        return
      }
      if (data) {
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
          ...newOrderPayload,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ])
    }

    setOrdCustomer('')
    setOrdContact('')
    setOrdProduct('')
    setOrdDesc('')
    setOrdTotal('0')
    setOrdCost('0')
    setShowNewOrder(false)
    showToast(`Encomenda ${code} criada!`)
  }

  const updateOrderStage = async (orderId: string, stage: KanbanStage) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, kanban_stage: stage } : o))
    )
    if (isSupabaseConfigured && supabase && !orderId.startsWith('ord-')) {
      const { error } = await supabase
        .from('orders')
        .update({ kanban_stage: stage })
        .eq('id', orderId)
      if (error) {
        showToast(`Erro ao atualizar etapa: ${error.message}`)
        return
      }
    }
    showToast(`Etapa atualizada para "${stage}"`)
  }

  const toggleOrderFinished = async (order: Order) => {
    const nextStatus = order.order_status === 'Terminada' ? 'Ativa' : 'Terminada'
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, order_status: nextStatus } : o))
    )

    if (isSupabaseConfigured && supabase && !order.id.startsWith('ord-')) {
      const { error } = await supabase
        .from('orders')
        .update({ order_status: nextStatus })
        .eq('id', order.id)
      if (error) {
        showToast(`Erro ao atualizar estado: ${error.message}`)
        return
      }
    }

    showToast(
      nextStatus === 'Terminada'
        ? `Encomenda ${order.order_code || ''} marcada como finalizada.`
        : `Encomenda ${order.order_code || ''} reaberta no Kanban.`
    )
  }

  const updateOrderPayment = async (orderId: string, payment_status: PaymentStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, payment_status } : o))
    )
    if (isSupabaseConfigured && supabase && !orderId.startsWith('ord-')) {
      await supabase.from('orders').update({ payment_status }).eq('id', orderId)
    }
    showToast(`Pagamento: ${payment_status}`)
  }

  const handleDeleteOrder = async (orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId))
    if (isSupabaseConfigured && supabase && !orderId.startsWith('ord-')) {
      await supabase.from('orders').delete().eq('id', orderId)
    }
    showToast('Encomenda removida')
  }

  // Suppliers handlers
  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supName.trim()) return
    setSavingSup(true)

    const payload = {
      name: supName.trim(),
      contact: supContact.trim() || null,
      email_or_site: supEmailOrSite.trim() || null,
      location: supLocation.trim() || null,
      specialty: supSpecialty.trim() || null,
      notes: supNotes.trim() || null,
    }

    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('suppliers')
          .insert(payload)
          .select()
          .single()

        if (error) {
          showToast(`Erro BD fornecedor: ${error.message}`)
          return
        }

        if (data) {
          setSuppliers((prev) => [
            {
              id: (data as any).id,
              name: (data as any).name,
              contact: (data as any).contact || '',
              email_or_site: (data as any).email_or_site || '',
              location: (data as any).location || '',
              specialty: (data as any).specialty || '',
              notes: (data as any).notes || '',
            },
            ...prev,
          ])
        }
      } else {
        setSuppliers((prev) => [
          {
            id: `local-sup-${Date.now()}`,
            name: payload.name,
            contact: payload.contact || '',
            email_or_site: payload.email_or_site || '',
            location: payload.location || '',
            specialty: payload.specialty || '',
            notes: payload.notes || '',
          },
          ...prev,
        ])
      }

      setSupName('')
      setSupContact('')
      setSupEmailOrSite('')
      setSupLocation('')
      setSupSpecialty('')
      setSupNotes('')
      showToast('Fornecedor guardado na base de dados!')
    } finally {
      setSavingSup(false)
    }
  }

  const handleDeleteSupplier = async (supplierId: string) => {
    if (
      isSupabaseConfigured &&
      supabase &&
      !supplierId.startsWith('local-sup-') &&
      !supplierId.startsWith('sup-')
    ) {
      const { error } = await supabase.from('suppliers').delete().eq('id', supplierId)
      if (error) {
        showToast(`Erro ao eliminar fornecedor: ${error.message}`)
        return
      }
    }
    setSuppliers((prev) => prev.filter((s) => s.id !== supplierId))
    showToast('Fornecedor eliminado!')
  }

  // Purchases handlers
  const handleAddPurchase = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!purDesc.trim()) return
    setSavingPur(true)

    const supplierLabel = purSupplier.trim() || suppliers[0]?.name || 'Fornecedor'
    const numericAmount = Number(purAmount) || 0
    const dateValue = purDate || new Date().toISOString().slice(0, 10)

    const dbPayload = {
      supplier_name: supplierLabel,
      description: purDesc.trim(),
      amount: numericAmount,
      purchase_date: dateValue,
      status: purStatus,
    }

    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('purchases')
          .insert(dbPayload)
          .select()
          .single()

        if (error) {
          showToast(`Erro BD compra: ${error.message}`)
          return
        }

        if (data) {
          setPurchases((prev) => [
            {
              id: (data as any).id,
              supplier_name: (data as any).supplier_name || supplierLabel,
              description: (data as any).description,
              amount: Number((data as any).amount || 0),
              purchase_date: (data as any).purchase_date || dateValue,
              status: (data as any).status === 'Concluída' ? 'Concluída' : 'Pendente',
            },
            ...prev,
          ])
        }
      } else {
        setPurchases((prev) => [
          {
            id: `local-pur-${Date.now()}`,
            ...dbPayload,
          },
          ...prev,
        ])
      }

      setPurDesc('')
      setPurAmount('0')
      setPurStatus('Pendente')
      showToast('Compra registada na base de dados!')
    } finally {
      setSavingPur(false)
    }
  }

  const startEditPurchase = (item: PurchaseItem) => {
    setEditingPurId(item.id)
    setEditPurSupplier(item.supplier_name)
    setEditPurDesc(item.description)
    setEditPurAmount(String(item.amount))
    setEditPurDate(item.purchase_date)
    setEditPurStatus(item.status)
  }

  const handleSaveEditedPurchase = async (e: React.FormEvent, item: PurchaseItem) => {
    e.preventDefault()
    if (!editPurDesc.trim()) return

    const updatedFields = {
      supplier_name: editPurSupplier.trim() || 'Fornecedor',
      description: editPurDesc.trim(),
      amount: Number(editPurAmount) || 0,
      purchase_date: editPurDate || new Date().toISOString().slice(0, 10),
      status: editPurStatus,
    }

    if (
      isSupabaseConfigured &&
      supabase &&
      !item.id.startsWith('local-pur-') &&
      !item.id.startsWith('pur-')
    ) {
      const { error } = await supabase
        .from('purchases')
        .update(updatedFields)
        .eq('id', item.id)

      if (error) {
        showToast(`Erro ao atualizar compra: ${error.message}`)
        return
      }
    }

    setPurchases((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, ...updatedFields } : p))
    )
    setEditingPurId(null)
    showToast('Compra atualizada!')
  }

  const handleDeletePurchase = async (purchaseId: string) => {
    if (
      isSupabaseConfigured &&
      supabase &&
      !String(purchaseId).startsWith('local-pur-') &&
      !String(purchaseId).startsWith('pur-')
    ) {
      const { error } = await supabase
        .from('purchases')
        .delete()
        .eq('id', purchaseId)

      if (error) {
        showToast(`Erro ao eliminar compra: ${error.message}`)
        return
      }
    }

    setPurchases((prev) => prev.filter((p) => p.id !== purchaseId))
    if (editingPurId === purchaseId) setEditingPurId(null)
    showToast('Compra eliminada!')
  }

  const activeOrders = useMemo(
    () => orders.filter((o) => o.order_status !== 'Terminada'),
    [orders]
  )

  const finishedOrders = useMemo(
    () => orders.filter((o) => o.order_status === 'Terminada'),
    [orders]
  )

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return orders
    return orders.filter(
      (o) =>
        (o.order_code || '').toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        (o.product_name || '').toLowerCase().includes(q)
    )
  }, [orders, search])

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.materials_colors || '').toLowerCase().includes(q)
    )
  }, [products, search])

  const stats = useMemo(() => {
    const revenue = orders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0)
    const orderCosts = orders.reduce((acc, o) => acc + Number(o.cost_amount || 0), 0)
    const purchasesTotal = purchases.reduce((acc, p) => acc + Number(p.amount || 0), 0)
    return {
      activeCount: activeOrders.length,
      finishedCount: finishedOrders.length,
      revenue,
      netEstimate: revenue - orderCosts - purchasesTotal,
      purchasesTotal,
    }
  }, [orders, activeOrders, finishedOrders, purchases])

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <Logo />
            <Link
              to="/"
              className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Site
            </Link>
          </div>
          <div className="flex items-center gap-2 text-amber-600 text-sm font-semibold mb-1">
            <Lock className="w-4 h-4" /> Área de Gestão
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Introduz o PIN para aceder ao painel da R3DP.
          </p>
          <form onSubmit={handleUnlock} className="space-y-3">
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN de acesso"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
            />
            {pinError && (
              <p className="text-xs text-rose-600">PIN incorreto. Tenta novamente.</p>
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold py-2 text-sm transition"
            >
              Entrar
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 text-white font-medium px-4 py-2.5 text-sm shadow-lg">
          {toast}
        </div>
      )}

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              {isSupabaseConfigured ? 'DB: Supabase Ligado' : 'DB: Modo Local'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowNewOrder(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold px-3 py-1.5 text-xs transition"
            >
              <Plus className="w-4 h-4" /> Nova Encomenda
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs text-slate-700 transition"
            >
              Ver Site <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-7xl px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'kanban', label: 'Kanban', icon: Kanban },
            { id: 'orders', label: 'Encomendas', icon: ClipboardList },
            { id: 'products', label: 'Produtos', icon: Package },
            { id: 'suppliers', label: 'Fornecedores', icon: Truck },
            { id: 'purchases', label: 'Compras', icon: ShoppingBag },
            { id: 'dashboard', label: 'Resumo', icon: LayoutDashboard },
          ].map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as ActiveTab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                  active
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            )
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 space-y-6">
        {/* Search bar */}
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar encomendas, clientes ou produtos..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
          />
        </div>

        {/* KANBAN TAB */}
        {tab === 'kanban' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
                <button
                  onClick={() => setKanbanView('active')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    kanbanView === 'active'
                      ? 'bg-amber-500 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Em Curso ({activeOrders.length})
                </button>
                <button
                  onClick={() => setKanbanView('finished')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    kanbanView === 'finished'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Finalizadas ({finishedOrders.length})
                </button>
              </div>
            </div>

            {kanbanView === 'active' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {KANBAN_STAGES.map((stage) => {
                  const stageOrders = activeOrders.filter((o) => {
                    const matchesStage = (o.kanban_stage || 'Orçamento') === stage
                    if (!matchesStage) return false
                    const q = search.trim().toLowerCase()
                    if (!q) return true
                    return (
                      (o.order_code || '').toLowerCase().includes(q) ||
                      o.customer_name.toLowerCase().includes(q) ||
                      (o.product_name || '').toLowerCase().includes(q)
                    )
                  })

                  return (
                    <div
                      key={stage}
                      className="rounded-2xl border border-slate-200 bg-white p-3 flex flex-col gap-3 min-h-[340px] shadow-2xs"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                          {stage}
                        </h3>
                        <span className="text-xs rounded-full bg-slate-100 px-2 py-0.5 text-slate-700 font-medium">
                          {stageOrders.length}
                        </span>
                      </div>

                      <div className="space-y-2.5 flex-1">
                        {stageOrders.map((ord) => (
                          <div
                            key={ord.id}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-mono font-semibold text-amber-700">
                                {ord.order_code || 'R3DP'}
                              </span>
                              <span className="text-[11px] font-medium text-slate-600">
                                {Number(ord.total_amount || 0).toFixed(2)} €
                              </span>
                            </div>

                            <div className="text-sm font-semibold text-slate-900 leading-snug">
                              {ord.product_name || 'Peça 3D'}
                            </div>
                            <div className="text-xs text-slate-600">{ord.customer_name}</div>

                            <div className="pt-1 flex items-center gap-1.5">
                              <select
                                value={ord.kanban_stage || 'Orçamento'}
                                onChange={(e) =>
                                  updateOrderStage(ord.id, e.target.value as KanbanStage)
                                }
                                className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-800 focus:border-amber-500 focus:outline-none"
                              >
                                {KANBAN_STAGES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>

                              <button
                                onClick={() => toggleOrderFinished(ord)}
                                title="Marcar como finalizada"
                                className="rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 p-1.5 transition"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                {finishedOrders.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Ainda não existem encomendas finalizadas.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {finishedOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-semibold text-emerald-700">
                              {ord.order_code || 'R3DP'}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {ord.product_name || 'Peça 3D'}
                            </span>
                            <span className="text-xs rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 font-medium">
                              Finalizada
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Cliente: {ord.customer_name} · {ord.customer_contact} ·{' '}
                            {Number(ord.total_amount || 0).toFixed(2)} €
                          </p>
                        </div>

                        <button
                          onClick={() => toggleOrderFinished(ord)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Reabrir no Kanban
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
            <div className="divide-y divide-slate-100">
              {filteredOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-amber-700">
                        {ord.order_code || 'R3DP'}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {ord.product_name || 'Peça 3D'}
                      </span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                          ord.order_status === 'Terminada'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ord.order_status === 'Terminada' ? 'Finalizada' : 'Ativa'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {ord.customer_name} ({ord.customer_contact}) · Total:{' '}
                      {Number(ord.total_amount || 0).toFixed(2)} €
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={ord.payment_status || 'Não Pago'}
                      onChange={(e) =>
                        updateOrderPayment(ord.id, e.target.value as PaymentStatus)
                      }
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="Não Pago">Não Pago</option>
                      <option value="Sinal Pago">Sinal Pago</option>
                      <option value="Pago">Pago</option>
                    </select>

                    <button
                      onClick={() => toggleOrderFinished(ord)}
                      className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                    >
                      {ord.order_status === 'Terminada' ? 'Reabrir' : 'Finalizar'}
                    </button>

                    <button
                      onClick={() => handleDeleteOrder(ord.id)}
                      className="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 p-1.5 text-rose-700"
                      title="Eliminar encomenda"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* PRODUCTS TAB */}
        {tab === 'products' && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleCreateProduct}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 h-fit shadow-2xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">Novo Produto</h2>
              <input
                type="text"
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
                placeholder="Nome do produto"
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <select
                value={newProdCat}
                onChange={(e) => setNewProdCat(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {BRAND_CONFIG.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newProdMat}
                onChange={(e) => setNewProdMat(e.target.value)}
                placeholder="Materiais e cores"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newProdImg}
                  onChange={(e) => setNewProdImg(e.target.value)}
                  placeholder="URL da imagem"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <label className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700 inline-flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingNewImg ? '...' : 'Foto'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      setUploadingNewImg(true)
                      const url = await uploadImageToBucket(file)
                      if (url) setNewProdImg(url)
                      setUploadingNewImg(false)
                    }}
                  />
                </label>
              </div>
              <textarea
                value={newProdDesc}
                onChange={(e) => setNewProdDesc(e.target.value)}
                placeholder="Descrição"
                rows={2}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={newProdActive}
                  onChange={(e) => setNewProdActive(e.target.checked)}
                />
                Visível no site público
              </label>
              <button
                type="submit"
                disabled={savingProd}
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold py-2 text-sm"
              >
                {savingProd ? 'A guardar...' : 'Adicionar Produto'}
              </button>

              {/* Materiais & Cores */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">
                  Materiais & Cores
                </p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newMaterialInput}
                    onChange={(e) => setNewMaterialInput(e.target.value)}
                    placeholder="Novo material (ex: PLA Matte)"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddMaterialOption}
                    className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    + Mat
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {materialsList.map((m) => (
                    <span
                      key={m}
                      className="text-[11px] rounded-md bg-slate-100 px-2 py-0.5 text-slate-700"
                    >
                      {m}
                    </span>
                  ))}
                </div>

                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newColorInput}
                    onChange={(e) => setNewColorInput(e.target.value)}
                    placeholder="Nova cor (ex: Roxo)"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddColorOption}
                    className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    + Cor
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {colorsList.map((c) => (
                    <span
                      key={c}
                      className="text-[11px] rounded-md bg-slate-100 px-2 py-0.5 text-slate-700"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {filteredProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  {editingProdId === prod.id ? (
                    <form
                      onSubmit={(e) => handleSaveEditedProduct(e, prod)}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editProdName}
                          onChange={(e) => setEditProdName(e.target.value)}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900"
                        />
                        <select
                          value={editProdCat}
                          onChange={(e) => setEditProdCat(e.target.value)}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900"
                        >
                          {BRAND_CONFIG.categories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="text"
                        value={editProdMat}
                        onChange={(e) => setEditProdMat(e.target.value)}
                        placeholder="Materiais e cores"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editProdImg}
                          onChange={(e) => setEditProdImg(e.target.value)}
                          placeholder="URL da imagem"
                          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900"
                        />
                        <label className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
                          {uploadingEditImg ? '...' : 'Trocar foto'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0]
                              if (!file) return
                              setUploadingEditImg(true)
                              const url = await uploadImageToBucket(file)
                              if (url) setEditProdImg(url)
                              setUploadingEditImg(false)
                            }}
                          />
                        </label>
                      </div>
                      <textarea
                        value={editProdDesc}
                        onChange={(e) => setEditProdDesc(e.target.value)}
                        rows={2}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900"
                      />
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-xs text-slate-700">
                          <input
                            type="checkbox"
                            checked={editProdActive}
                            onChange={(e) => setEditProdActive(e.target.checked)}
                          />
                          Ativo no site
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingProdId(null)}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            disabled={savingEditProd}
                            className="rounded-xl bg-amber-500 text-white font-semibold px-3 py-1.5 text-xs"
                          >
                            {savingEditProd ? 'A guardar...' : 'Guardar'}
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        {prod.image_url && (
                          <img
                            src={prod.image_url}
                            alt={prod.name}
                            className="w-14 h-14 rounded-xl object-cover border border-slate-200"
                          />
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {prod.name}
                            </h3>
                            <span className="text-[11px] rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
                              {prod.category}
                            </span>
                          </div>
                          {prod.materials_colors && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              {prod.materials_colors}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => toggleProductActive(prod)}
                          className="rounded-xl border border-slate-200 hover:bg-slate-50 p-2 text-slate-700"
                          title={prod.active ? 'Ocultar' : 'Mostrar'}
                        >
                          {prod.active ? (
                            <Eye className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <EyeOff className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                        <button
                          onClick={() => startEditProduct(prod)}
                          className="rounded-xl border border-slate-200 hover:bg-slate-50 p-2 text-slate-700"
                          title="Editar"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(prod)}
                          className="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 p-2 text-rose-700"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* SUPPLIERS TAB */}
        {tab === 'suppliers' && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleAddSupplier}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 h-fit shadow-2xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">Novo Fornecedor</h2>
              <input
                type="text"
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="Nome do fornecedor *"
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="text"
                value={supContact}
                onChange={(e) => setSupContact(e.target.value)}
                placeholder="Telefone / WhatsApp"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="text"
                value={supEmailOrSite}
                onChange={(e) => setSupEmailOrSite(e.target.value)}
                placeholder="Email ou Website"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="text"
                value={supLocation}
                onChange={(e) => setSupLocation(e.target.value)}
                placeholder="Localização"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="text"
                value={supSpecialty}
                onChange={(e) => setSupSpecialty(e.target.value)}
                placeholder="Especialidade (ex: Filamentos PLA/PETG)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <textarea
                value={supNotes}
                onChange={(e) => setSupNotes(e.target.value)}
                placeholder="Notas"
                rows={2}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <button
                type="submit"
                disabled={savingSup}
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold py-2 text-sm"
              >
                {savingSup ? 'A gravar...' : 'Guardar Fornecedor'}
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {suppliers.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-2xs">
                  Sem fornecedores registados na base de dados.
                </div>
              ) : (
                suppliers.map((sup) => (
                  <div
                    key={sup.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 flex items-start justify-between gap-4 shadow-2xs"
                  >
                    <div className="space-y-1">
                      <h3 className="text-sm font-semibold text-slate-900">{sup.name}</h3>
                      <p className="text-xs text-slate-500">
                        {[sup.contact, sup.email_or_site, sup.location]
                          .filter(Boolean)
                          .join(' · ') || 'Sem contactos'}
                      </p>
                      {sup.specialty && (
                        <p className="text-xs font-medium text-amber-700">{sup.specialty}</p>
                      )}
                      {sup.notes && (
                        <p className="text-xs text-slate-500">{sup.notes}</p>
                      )}
                    </div>
                    <button
                      onClick={() => handleDeleteSupplier(sup.id)}
                      className="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 p-2 text-rose-700"
                      title="Eliminar fornecedor"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* PURCHASES TAB */}
        {tab === 'purchases' && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleAddPurchase}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 h-fit shadow-2xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">Registar Compra</h2>
              <input
                type="text"
                list="suppliers-datalist"
                value={purSupplier}
                onChange={(e) => setPurSupplier(e.target.value)}
                placeholder="Fornecedor"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <datalist id="suppliers-datalist">
                {suppliers.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>

              <input
                type="text"
                value={purDesc}
                onChange={(e) => setPurDesc(e.target.value)}
                placeholder="Descrição da compra *"
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.01"
                  value={purAmount}
                  onChange={(e) => setPurAmount(e.target.value)}
                  placeholder="Valor (€)"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <input
                  type="date"
                  value={purDate}
                  onChange={(e) => setPurDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <select
                value={purStatus}
                onChange={(e) =>
                  setPurStatus(e.target.value === 'Concluída' ? 'Concluída' : 'Pendente')
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="Pendente">Pendente</option>
                <option value="Concluída">Concluída</option>
              </select>

              <button
                type="submit"
                disabled={savingPur}
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold py-2 text-sm"
              >
                {savingPur ? 'A gravar...' : 'Guardar Compra'}
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {purchases.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-2xs">
                  Sem compras registadas na base de dados.
                </div>
              ) : (
                purchases.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                  >
                    {editingPurId === item.id ? (
                      <form
                        onSubmit={(e) => handleSaveEditedPurchase(e, item)}
                        className="space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={editPurSupplier}
                            onChange={(e) => setEditPurSupplier(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900"
                          />
                          <input
                            type="text"
                            value={editPurDesc}
                            onChange={(e) => setEditPurDesc(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="number"
                            step="0.01"
                            value={editPurAmount}
                            onChange={(e) => setEditPurAmount(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900"
                          />
                          <input
                            type="date"
                            value={editPurDate}
                            onChange={(e) => setEditPurDate(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900"
                          />
                          <select
                            value={editPurStatus}
                            onChange={(e) =>
                              setEditPurStatus(
                                e.target.value === 'Concluída' ? 'Concluída' : 'Pendente'
                              )
                            }
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900"
                          >
                            <option value="Pendente">Pendente</option>
                            <option value="Concluída">Concluída</option>
                          </select>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingPurId(null)}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            className="rounded-xl bg-amber-500 text-white font-semibold px-3 py-1.5 text-xs"
                          >
                            Guardar
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {item.description}
                            </h3>
                            <span className="text-[11px] rounded-full bg-slate-100 px-2 py-0.5 text-slate-700 font-medium">
                              {item.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {item.supplier_name} · {item.purchase_date} ·{' '}
                            <span className="text-amber-700 font-semibold">
                              {Number(item.amount || 0).toFixed(2)} €
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => startEditPurchase(item)}
                            className="rounded-xl border border-slate-200 hover:bg-slate-50 p-2 text-slate-700"
                            title="Editar compra"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeletePurchase(item.id)}
                            className="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 p-2 text-rose-700"
                            title="Eliminar compra"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* DASHBOARD TAB */}
        {tab === 'dashboard' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Encomendas Ativas</span>
                <Kanban className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2">
                {stats.activeCount}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Finalizadas</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2">
                {stats.finishedCount}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Total Compras</span>
                <Wallet className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2">
                {stats.purchasesTotal.toFixed(2)} €
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Balanço Estimado</span>
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2">
                {stats.netEstimate.toFixed(2)} €
              </div>
            </div>
          </section>
        )}
      </main>

      {/* New Order Modal */}
      {showNewOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Nova Encomenda</h3>
              <button
                onClick={() => setShowNewOrder(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-3">
              <input
                type="text"
                value={ordCustomer}
                onChange={(e) => setOrdCustomer(e.target.value)}
                placeholder="Nome do cliente *"
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="text"
                value={ordContact}
                onChange={(e) => setOrdContact(e.target.value)}
                placeholder="Contacto (WhatsApp / Email) *"
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={ordOrigin}
                  onChange={(e) => setOrdOrigin(e.target.value as OrderOrigin)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Instagram">Instagram</option>
                  <option value="Site">Site</option>
                  <option value="Outro">Outro</option>
                </select>
                <select
                  value={ordPriority}
                  onChange={(e) => setOrdPriority(e.target.value as OrderPriority)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="Baixa">Baixa</option>
                  <option value="Normal">Normal</option>
                  <option value="Urgente">Urgente</option>
                </select>
              </div>
              <input
                type="text"
                value={ordProduct}
                onChange={(e) => setOrdProduct(e.target.value)}
                placeholder="Produto / Peça"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  step="0.01"
                  value={ordTotal}
                  onChange={(e) => setOrdTotal(e.target.value)}
                  placeholder="Total (€)"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <input
                  type="number"
                  step="0.01"
                  value={ordCost}
                  onChange={(e) => setOrdCost(e.target.value)}
                  placeholder="Custo (€)"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <input
                  type="date"
                  value={ordDueDate}
                  onChange={(e) => setOrdDueDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <textarea
                value={ordDesc}
                onChange={(e) => setOrdDesc(e.target.value)}
                placeholder="Detalhes da encomenda"
                rows={2}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold py-2 text-sm"
              >
                Criar Encomenda
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
