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
  Search,
  Trash2,
  TrendingUp,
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

type ActiveTab = 'dashboard' | 'orders' | 'kanban' | 'products'

const EXPECTED_PIN = import.meta.env.VITE_GESTAO_PIN || 'r3dp2026'

export const ManagementPage: React.FC = () => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    return sessionStorage.getItem('r3dp_gestao_ok') === '1'
  })
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(false)

  const [tab, setTab] = useState<ActiveTab>('dashboard')
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS)
  const [orders, setOrders] = useState<Order[]>(DEMO_ORDERS)
  const [toast, setToast] = useState<string | null>(null)

  // New Product Form
  const [newProdName, setNewProdName] = useState('')
  const [newProdCat, setNewProdCat] = useState(BRAND_CONFIG.categories[0])
  const [newProdDesc, setNewProdDesc] = useState('')
  const [newProdMat, setNewProdMat] = useState('PLA+ · Várias cores')
  const [newProdImg, setNewProdImg] = useState('')
  const [newProdActive, setNewProdActive] = useState(true)
  const [savingProd, setSavingProd] = useState(false)
  const [uploadingNewImg, setUploadingNewImg] = useState(false)

  // Edit Product State
  const [editingProdId, setEditingProdId] = useState<string | null>(null)
  const [editProdName, setEditProdName] = useState('')
  const [editProdCat, setEditProdCat] = useState(BRAND_CONFIG.categories[0])
  const [editProdMat, setEditProdMat] = useState('')
  const [editProdImg, setEditProdImg] = useState('')
  const [editProdDesc, setEditProdDesc] = useState('')
  const [editProdActive, setEditProdActive] = useState(true)
  const [savingEditProd, setSavingEditProd] = useState(false)
  const [uploadingEditImg, setUploadingEditImg] = useState(false)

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

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3200)
  }

  const refreshData = async () => {
    if (!isSupabaseConfigured || !supabase) return
    const [{ data: pData }, { data: oData }] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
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

  // Metrics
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

  const uploadImageToBucket = async (file: File): Promise<string | null> => {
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
    const filePath = `produtos/${safeName}`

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
      const url = await uploadImageToBucket(file)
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
      const url = await uploadImageToBucket(file)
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

  const handleAddProduct = async (e: React.FormEvent) => {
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
          {
            id: `local-${Date.now()}`,
            ...payload,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ])
      }

      setNewProdName('')
      setNewProdDesc('')
      setNewProdImg('')
      showToast('Produto guardado e sincronizado com o site!')
    } catch (err: any) {
      showToast(err?.message || 'Erro ao guardar produto')
    } finally {
      setSavingProd(false)
    }
  }

  const startEditingProduct = (prod: Product) => {
    setEditingProdId(prod.id)
    setEditProdName(prod.name)
    setEditProdCat(prod.category)
    setEditProdMat(prod.materials_colors || '')
    setEditProdImg(prod.image_url || '')
    setEditProdDesc(prod.description || '')
    setEditProdActive(Boolean(prod.active))
  }

  const cancelEditingProduct = () => {
    setEditingProdId(null)
    setEditProdName('')
    setEditProdMat('')
    setEditProdImg('')
    setEditProdDesc('')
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
      if (isSupabaseConfigured && supabase && !prod.id.startsWith('demo-') && !prod.id.startsWith('local-')) {
        const { data, error } = await supabase
          .from('products')
          .update(updatedFields)
          .eq('id', prod.id)
          .select()
          .single()
        if (error) throw error
        setProducts((prev) =>
          prev.map((p) => (p.id === prod.id ? ((data as Product) || { ...p, ...updatedFields }) : p))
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
    if (isSupabaseConfigured && supabase && !prod.id.startsWith('demo-') && !prod.id.startsWith('local-')) {
      await supabase.from('products').update({ active: nextState }).eq('id', prod.id)
    }
    showToast(nextState ? 'Produto visível no site' : 'Produto ocultado do site')
  }

  const handleDeleteProduct = async (prod: Product) => {
    setProducts((prev) => prev.filter((p) => p.id !== prod.id))
    if (editingProdId === prod.id) setEditingProdId(null)
    if (isSupabaseConfigured && supabase && !prod.id.startsWith('demo-') && !prod.id.startsWith('local-')) {
      await supabase.from('products').delete().eq('id', prod.id)
    }
    showToast('Produto removido')
  }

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
      (o.order_code || '').toLowerCase().includes(q) ||
      (o.product_name || '').toLowerCase().includes(q) ||
      o.customer_contact.toLowerCase().includes(q)
    )
  })

  return (
    <div className="min-h-screen bg-[#f8f9fb] text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 lg:p-5 flex flex-col justify-between gap-4">
        <div className="space-y-6">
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

          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2">
            Operação R3DP
          </div>

          <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'orders', label: 'Encomendas', icon: ClipboardList },
              { id: 'kanban', label: 'Quadro Kanban', icon: Kanban },
              { id: 'products', label: 'Produtos (Site)', icon: Package },
            ].map((item) => {
              const Icon = item.icon
              const isActive = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as ActiveTab)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition text-left ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              )
            })}
          </nav>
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

      {/* Main Workspace */}
      <div className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toast}</span>
          </div>
        )}

        {/* Top Header */}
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

        {/* TAB 1: DASHBOARD */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">Dashboard</h1>
              <p className="text-sm text-slate-500">
                Resumo da produção e finanças — Reis 3D Prints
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

        {/* TAB 2: ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Encomendas & Pedidos Personalizados
                </h1>
                <p className="text-sm text-slate-500">
                  Inclui pedidos submetidos no formulário do site público.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewOrder(!showNewOrder)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                {showNewOrder ? 'Fechar Formulário' : '+ Registar Encomenda'}
              </button>
            </div>

            {showNewOrder && (
              <form
                onSubmit={handleCreateOrder}
                className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4"
              >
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

            <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-4">Código</th>
                    <th className="py-3.5 px-4">Cliente</th>
                    <th className="py-3.5 px-4">Peça / Detalhes</th>
                    <th className="py-3.5 px-4">Origem</th>
                    <th className="py-3.5 px-4">Etapa</th>
                    <th className="py-3.5 px-4">Pagamento</th>
                    <th className="py-3.5 px-4 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredOrders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-700">
                        {ord.order_code || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{ord.customer_name}</div>
                        <div className="text-xs text-slate-500">{ord.customer_contact}</div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-medium text-slate-800 truncate">
                          {ord.product_name || 'Pedido'}
                          {ord.is_custom && (
                            <span className="ml-1.5 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              Personalizado
                            </span>
                          )}
                        </div>
                        {ord.description && (
                          <div className="text-xs text-slate-500 line-clamp-1">
                            {ord.description}
                          </div>
                        )}
                        {ord.attachments?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {ord.attachments.map((att, i) => (
                              <a
                                key={i}
                                href={att.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] text-amber-700 underline"
                              >
                                Anexo {i + 1}
                              </a>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{ord.origin}</td>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: KANBAN */}
        {tab === 'kanban' && (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Quadro Kanban de Produção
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
                              {ord.order_code || 'R3DP'}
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

        {/* TAB 4: PRODUCTS */}
        {tab === 'products' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Catálogo Ligado ao Site
              </h1>
              <p className="text-sm text-slate-500">
                Os produtos marcados como visíveis aparecem logo na página de Produtos do
                site público.
              </p>
            </div>

            <form
              onSubmit={handleAddProduct}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <h2 className="font-display text-base font-bold text-slate-900">
                Adicionar novo produto
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Nome da peça *"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />

                <select
                  value={newProdCat}
                  onChange={(e) => setNewProdCat(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {BRAND_CONFIG.categories
                    .filter((c) => c !== 'Personalizados')
                    .map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                </select>

                <input
                  type="text"
                  value={newProdMat}
                  onChange={(e) => setNewProdMat(e.target.value)}
                  placeholder="Materiais / cores (ex: PLA Branco)"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer transition">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingNewImg ? 'A enviar foto...' : 'Escolher imagem do PC/telemóvel'}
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

                  {newProdImg && (
                    <div className="flex items-center gap-2.5 pt-1">
                      <img
                        src={newProdImg}
                        alt="Pré-visualização"
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-slate-100"
                      />
                      <span className="text-xs text-slate-500">Pré-visualização</span>
                    </div>
                  )}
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
              {products.map((prod) => {
                const isEditing = editingProdId === prod.id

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
                          aria-label="Cancelar edição"
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <input
                        type="text"
                        required
                        value={editProdName}
                        onChange={(e) => setEditProdName(e.target.value)}
                        placeholder="Nome da peça *"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={editProdCat}
                          onChange={(e) => setEditProdCat(e.target.value)}
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                          {BRAND_CONFIG.categories
                            .filter((c) => c !== 'Personalizados')
                            .map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                        </select>

                        <input
                          type="text"
                          value={editProdMat}
                          onChange={(e) => setEditProdMat(e.target.value)}
                          placeholder="Materiais / cores"
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {uploadingEditImg ? 'A enviar...' : 'Carregar foto do PC'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingEditImg}
                              onChange={handleEditProductImageUpload}
                              className="hidden"
                            />
                          </label>
                          {editProdImg && (
                            <button
                              type="button"
                              onClick={() => setEditProdImg('')}
                              className="text-[11px] text-slate-500 hover:text-rose-600"
                            >
                              Sem foto
                            </button>
                          )}
                        </div>

                        <input
                          type="text"
                          value={editProdImg}
                          onChange={(e) => setEditProdImg(e.target.value)}
                          placeholder="URL da foto..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>

                      <input
                        type="text"
                        value={editProdDesc}
                        onChange={(e) => setEditProdDesc(e.target.value)}
                        placeholder="Descrição curta..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />

                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editProdActive}
                          onChange={(e) => setEditProdActive(e.target.checked)}
                          className="rounded border-slate-300"
                        />
                        <span>Visível no site público</span>
                      </label>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={cancelEditingProduct}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={savingEditProd || uploadingEditImg}
                          className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60"
                        >
                          {savingEditProd ? 'A gravar...' : 'Guardar alterações'}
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
                        </span>
                        <h3 className="font-bold text-slate-900 text-sm truncate">
                          {prod.name}
                        </h3>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                          {prod.description || 'Sem descrição'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                      <button
                        type="button"
                        onClick={() => toggleProductActive(prod)}
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg ${
                          prod.active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {prod.active ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visível no site</span>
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
                          aria-label="Editar produto"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(prod)}
                          aria-label="Apagar produto"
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
      </div>
    </div>
  )
}
