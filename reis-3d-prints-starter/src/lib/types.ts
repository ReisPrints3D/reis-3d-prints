export interface Product {
  id: string
  name: string
  category: string
  description: string | null
  materials_colors: string | null
  image_url: string | null
  active: boolean
  featured: boolean
  created_at: string
}

export type KanbanStage =
  | 'Orçamento'
  | 'Aguarda Projeto/Decisão'
  | 'Em Impressão'
  | 'Pós-processamento'
  | 'Pronto'

export type PaymentStatus = 'Não Pago' | 'Sinal Pago' | 'Pago'
export type OrderPriority = 'Baixa' | 'Normal' | 'Urgente'
export type OrderStatus = 'Ativa' | 'Terminada'
export type OrderOrigin = 'Site' | 'WhatsApp' | 'Instagram' | 'Outro'

export interface AttachmentItem {
  name: string
  url: string
  type: 'image' | 'video' | 'file'
}

export interface Order {
  id: string
  order_code: string | null
  customer_name: string
  customer_contact: string
  origin: OrderOrigin
  is_custom: boolean
  product_name: string | null
  description: string | null
  attachments: AttachmentItem[]
  kanban_stage: KanbanStage
  order_status: OrderStatus
  payment_status: PaymentStatus
  priority: OrderPriority
  due_date: string | null
  total_amount: number
  cost_amount: number
  created_at: string
}
