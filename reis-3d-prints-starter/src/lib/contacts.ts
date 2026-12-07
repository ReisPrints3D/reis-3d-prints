export const BRAND_CONFIG = {
  name: 'Reis 3D Prints',
  shortName: 'R3DP',
  instagramHandle: '@reis3dprints',
  instagramUrl: 'https://www.instagram.com/reis3dprints/',
  whatsappRaw: '351939769428',
  whatsappDisplay: '+351 939 769 428',
  email: 'reisprints3d@hotmail.com',
  categories: [
    'Decoração',
    'Placas de Nome',
    'Porta-chaves',
    'Personagens',
    'Litofanias',
    'Personalizados',
  ],
  kanbanStages: [
    'Orçamento',
    'Aguarda Projeto/Decisão',
    'Em Impressão',
    'Pós-processamento',
    'Pronto',
  ] as const,
}

export function buildWhatsAppLink(message: string): string {
  return `https://wa.me/${BRAND_CONFIG.whatsappRaw}?text=${encodeURIComponent(message)}`
}

export function buildMailtoLink(subject: string, body: string): string {
  return `mailto:${BRAND_CONFIG.email}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`
}

export const DEMO_PRODUCTS = [
  {
    id: 'demo-1',
    name: 'Candeeiro Litofania Personalizado',
    category: 'Litofanias',
    description:
      'Painel iluminado em 3D que revela fotografia ou ilustração detalhada quando aceso. Ideal para presente.',
    materials_colors: 'PLA Branco Mate · Base em PLA Preto',
    image_url:
      'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=900&q=80',
    active: true,
    featured: true,
    created_at: '2026-12-01T10:00:00Z',
  },
  {
    id: 'demo-2',
    name: 'Placa de Nome em Camadas 3D',
    category: 'Placas de Nome',
    description:
      'Placa decorativa com relevo nítido para quarto infantil, secretária ou espaço de trabalho.',
    materials_colors: 'PLA+ Cores variadas (Sob consulta)',
    image_url:
      'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=900&q=80',
    active: true,
    featured: true,
    created_at: '2026-12-02T10:00:00Z',
  },
  {
    id: 'demo-3',
    name: 'Figura Colecionável Estilo Animado',
    category: 'Personagens',
    description:
      'Escultura inspirada em personagens de séries, filmes e jogos, com acabamento cuidado.',
    materials_colors: 'PLA / PLA Silk · Vários acabamentos',
    image_url:
      'https://images.unsplash.com/photo-1608889175123-8ee362201f81?auto=format&fit=crop&w=900&q=80',
    active: true,
    featured: true,
    created_at: '2026-12-03T10:00:00Z',
  },
  {
    id: 'demo-4',
    name: 'Vaso Geométrico Esculpido',
    category: 'Decoração',
    description:
      'Peça decorativa de linhas modernas para sala, estante ou mesa de apoio.',
    materials_colors: 'PLA Matte / Silk / PETG',
    image_url:
      'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=900&q=80',
    active: true,
    featured: true,
    created_at: '2026-12-04T10:00:00Z',
  },
  {
    id: 'demo-5',
    name: 'Porta-Chaves Temático R3DP',
    category: 'Porta-chaves',
    description:
      'Porta-chaves leve, resistente e personalizável para uso diário ou oferta.',
    materials_colors: 'PLA+ / PETG · Diversas cores',
    image_url:
      'https://images.unsplash.com/photo-1582139329536-e7284fece509?auto=format&fit=crop&w=900&q=80',
    active: true,
    featured: false,
    created_at: '2026-12-05T10:00:00Z',
  },
]

export const DEMO_ORDERS = [
  {
    id: 'ord-1',
    order_code: 'R3DP-00012',
    customer_name: 'Beatriz Almeida',
    customer_contact: '@beatriz.alm',
    origin: 'Instagram' as const,
    is_custom: true,
    product_name: 'Litofania Casal com Base LED',
    description: 'Litofania cilíndrica 12cm com foto enviada por DM.',
    attachments: [],
    kanban_stage: 'Em Impressão' as const,
    order_status: 'Ativa' as const,
    payment_status: 'Sinal Pago' as const,
    priority: 'Normal' as const,
    due_date: '2026-12-12',
    total_amount: 24.0,
    cost_amount: 6.5,
    created_at: '2026-12-04T14:20:00Z',
  },
  {
    id: 'ord-2',
    order_code: 'R3DP-00013',
    customer_name: 'Tiago Ferreira',
    customer_contact: '+351 912 345 678',
    origin: 'WhatsApp' as const,
    is_custom: false,
    product_name: 'Placa de Nome em Camadas 3D',
    description: 'Nome "TOMÁS" em azul e branco, ~22cm de largura.',
    attachments: [],
    kanban_stage: 'Orçamento' as const,
    order_status: 'Ativa' as const,
    payment_status: 'Não Pago' as const,
    priority: 'Urgente' as const,
    due_date: '2026-12-10',
    total_amount: 18.0,
    cost_amount: 4.2,
    created_at: '2026-12-06T09:15:00Z',
  },
  {
    id: 'ord-3',
    order_code: 'R3DP-00014',
    customer_name: 'Mariana Costa',
    customer_contact: 'mariana.costa@exemplo.pt',
    origin: 'Site' as const,
    is_custom: true,
    product_name: 'Suporte de Auscultadores Personalizado',
    description: 'Pedido enviado pelo site com foto do setup.',
    attachments: [],
    kanban_stage: 'Aguarda Projeto/Decisão' as const,
    order_status: 'Ativa' as const,
    payment_status: 'Não Pago' as const,
    priority: 'Normal' as const,
    due_date: '2026-12-15',
    total_amount: 22.0,
    cost_amount: 5.8,
    created_at: '2026-12-07T11:05:00Z',
  },
]
