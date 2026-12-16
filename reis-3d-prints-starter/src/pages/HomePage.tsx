import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Camera,
  Compass,
  Layers,
  MessageCircle,
  Newspaper,
  Sparkles,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { Product } from '../lib/types'
import { BRAND_CONFIG, DEMO_PRODUCTS, buildWhatsAppLink } from '../lib/contacts'

interface NewsRecord {
  id: string
  tag?: string | null
  date?: string | null
  title: string
  summary: string
  image_url?: string | null
  active?: boolean
  created_at?: string
}

interface IgCardItem {
  id: string
  imageUrl: string | null
  caption: string
  permalink: string
  badge?: string
}

const IG_FEED_URL = (import.meta.env.VITE_IG_FEED_URL || '').trim()
const IG_ACCESS_TOKEN = (import.meta.env.VITE_IG_ACCESS_TOKEN || '').trim()

const DEFAULT_NEWS: NewsRecord[] = [
  {
    id: 'news-1',
    tag: 'Bastidores & Oficina',
    date: 'Novidades R3DP',
    title: 'Novos acabamentos e testes de impressão',
    summary:
      'Estamos a afinar perfis de impressão e combinações de cores para melhorar a qualidade de superfície em peças decorativas, litofanias e personagens.',
  },
  {
    id: 'news-2',
    tag: 'Feiras & Eventos',
    date: 'Em breve',
    title: 'Presença em feiras e mostras locais',
    summary:
      'Quando participarmos em feiras, mercados ou exposições, partilhamos aqui e no Instagram as datas e novidades que levamos connosco.',
  },
  {
    id: 'news-3',
    tag: 'Pedidos à Medida',
    date: 'Sempre aberto',
    title: 'Ideias personalizadas com foto ou vídeo',
    summary:
      'Tens uma ideia específica ou viste algo que queres adaptar? Envia os detalhes e referências visuais para analisarmos o orçamento contigo.',
  },
]

const formatNewsDate = (item: NewsRecord): string => {
  const rawDate = (item.date || '').trim()
  if (rawDate) {
    // Se vier no formato YYYY-MM-DD, formata em pt-PT; caso contrário mantém texto livre (ex: "12–14 Jun" ou "Em breve")
    const isoMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (isoMatch) {
      const parsed = new Date(
        Number(isoMatch[1]),
        Number(isoMatch[2]) - 1,
        Number(isoMatch[3])
      )
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString('pt-PT', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      }
    }
    return rawDate
  }

  if (item.created_at) {
    const parsed = new Date(item.created_at)
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('pt-PT', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    }
  }

  return 'Novidades R3DP'
}

const fetchInstagramLatestFour = async (): Promise<IgCardItem[]> => {
  if (IG_FEED_URL) {
    const res = await fetch(IG_FEED_URL)
    if (!res.ok) throw new Error('Falha ao carregar feed JSON do Instagram')
    const raw = await res.json()
    const list = Array.isArray(raw)
      ? raw
      : Array.isArray(raw?.data)
      ? raw.data
      : Array.isArray(raw?.posts)
      ? raw.posts
      : []

    return list
      .slice(0, 4)
      .map((post: any, idx: number): IgCardItem => {
        const mediaType = String(post?.media_type || post?.mediaType || '').toUpperCase()
        const imageUrl =
          post?.media_url ||
          post?.thumbnail_url ||
          post?.imageUrl ||
          post?.image_url ||
          post?.mediaUrl ||
          null
        const caption = String(
          post?.caption || post?.prunedCaption || 'Publicação @reis3dprints'
        ).trim()
        const permalink = String(post?.permalink || post?.url || BRAND_CONFIG.instagramUrl)
        return {
          id: String(post?.id || `ig-${idx}`),
          imageUrl,
          caption,
          permalink,
          badge: mediaType === 'VIDEO' || mediaType === 'REEL' ? 'REEL' : 'INSTAGRAM',
        }
      })
      .filter((item: IgCardItem) => Boolean(item.imageUrl))
  }

  if (IG_ACCESS_TOKEN) {
    const endpoint = `https://graph.instagram.com/me/media?fields=id,media_type,media_url,thumbnail_url,permalink,caption&limit=4&access_token=${encodeURIComponent(
      IG_ACCESS_TOKEN
    )}`
    const res = await fetch(endpoint)
    if (!res.ok) throw new Error('Falha ao carregar API oficial do Instagram')
    const json = await res.json()
    const list = Array.isArray(json?.data) ? json.data : []

    return list.slice(0, 4).map((post: any, idx: number): IgCardItem => {
      const mediaType = String(post?.media_type || '').toUpperCase()
      const imageUrl =
        mediaType === 'VIDEO'
          ? post?.thumbnail_url || post?.media_url || null
          : post?.media_url || post?.thumbnail_url || null
      return {
        id: String(post?.id || `ig-api-${idx}`),
        imageUrl,
        caption: String(post?.caption || 'Publicação @reis3dprints').trim(),
        permalink: String(post?.permalink || BRAND_CONFIG.instagramUrl),
        badge: mediaType === 'VIDEO' ? 'REEL' : 'INSTAGRAM',
      }
    })
  }

  return []
}

export const HomePage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS)
  const [newsItems, setNewsItems] = useState<NewsRecord[]>(DEFAULT_NEWS)
  const [igPosts, setIgPosts] = useState<IgCardItem[]>([])

  useEffect(() => {
    let active = true
    async function loadHomeData() {
      if (isSupabaseConfigured && supabase) {
        const [{ data: pData, error: pError }, { data: nData, error: nError }] =
          await Promise.all([
            supabase
              .from('products')
              .select('*')
              .eq('active', true)
              .order('created_at', { ascending: false })
              .limit(8),
            supabase
              .from('news')
              .select('*')
              .eq('active', true)
              .order('created_at', { ascending: false })
              .limit(6),
          ])

        if (!pError && pData && pData.length > 0 && active) {
          setProducts(pData as Product[])
        }
        if (!nError && nData && nData.length > 0 && active) {
          setNewsItems(nData as NewsRecord[])
        }
      }

      try {
        const posts = await fetchInstagramLatestFour()
        if (active && posts.length > 0) {
          setIgPosts(posts)
        }
      } catch {
        // Mantém fallback automático de produtos caso feed/token falhe
      }
    }

    loadHomeData()
    return () => {
      active = false
    }
  }, [])

  const useLiveIg = igPosts.length > 0

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-zinc-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold">
              <Layers className="w-3.5 h-3.5 text-emerald-700" />
              <span>Impressão 3D à medida · {BRAND_CONFIG.instagramHandle}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-zinc-900 leading-[1.1]">
              Ideias que ganham forma, peça a peça.
            </h1>

            <p className="text-base sm:text-lg text-zinc-600 leading-relaxed max-w-2xl">
              Explora o nosso catálogo ou partilha a ideia que tens em mente com fotos e vídeos.
              Falamos contigo antes de imprimir para acertar cada detalhe e criar uma peça especial à tua medida.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/produtos"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-sm transition"
              >
                <span>Ver Catálogo</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/personalizados"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm transition"
              >
                <Sparkles className="w-4 h-4" />
                <span>Pedir Peça Personalizada</span>
              </Link>
            </div>
          </div>

          {/* Instagram-style visual card stack */}
          <div className="lg:col-span-5">
            <div className="bg-[#f4f4f5] border border-zinc-200 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-200/80">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-emerald-700 text-white flex items-center justify-center font-display font-bold text-xs">
                    R3DP
                  </div>
                  <div>
                    <div className="text-sm font-bold text-zinc-900">
                      {BRAND_CONFIG.instagramHandle}
                    </div>
                    <div className="text-xs text-zinc-500">Últimas criações em 3D</div>
                  </div>
                </div>
                <a
                  href={BRAND_CONFIG.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Seguir no IG →
                </a>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {useLiveIg
                  ? igPosts.slice(0, 4).map((post) => (
                      <a
                        key={post.id}
                        href={post.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="group relative aspect-square rounded-xl overflow-hidden bg-zinc-200 border border-zinc-200/60"
                      >
                        {post.imageUrl ? (
                          <img
                            src={post.imageUrl}
                            alt={post.caption}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-zinc-400">
                            <Camera className="w-6 h-6" />
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-zinc-950/75 via-zinc-950/35 to-transparent p-2.5">
                          <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                            {post.badge || 'INSTAGRAM'}
                          </span>
                          <p className="text-xs font-semibold text-white line-clamp-1">
                            {post.caption}
                          </p>
                        </div>
                      </a>
                    ))
                  : products.slice(0, 4).map((item) => (
                      <Link
                        key={item.id}
                        to={`/produtos?categoria=${encodeURIComponent(item.category)}`}
                        className="group relative aspect-square rounded-xl overflow-hidden bg-zinc-200 border border-zinc-200/60"
                      >
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-zinc-400">
                            <Camera className="w-6 h-6" />
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-zinc-950/75 via-zinc-950/35 to-transparent p-2.5">
                          <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                            {item.category}
                          </span>
                          <p className="text-xs font-semibold text-white line-clamp-1">
                            {item.name}
                          </p>
                        </div>
                      </Link>
                    ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* História da R3DP */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12">
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <Compass className="w-4 h-4" />
              <span>A História da R3DP</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-zinc-900">
              Da engenharia e dos primeiros projetos até às tuas peças em 3D
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
              A Reis 3D Prints nasceu da engenharia mecânica e da vontade de dar forma a
              projetos próprios através da impressão 3D. Aos poucos, familiares e amigos
              começaram-nos a pedir peças e, com o passa-palavra, os pedidos foram
              crescendo naturalmente. Decidimos então levar o projeto a uma feira para
              perceber o interesse do público e o feedback foi muito positivo. Hoje, o que
              mais nos move é ajudar cada pessoa a tirar uma ideia do papel e transformá-la
              numa peça real e ver a felicidade de quem recebe algo especial — seja uma
              personagem de uma série favorita ou uma peça pensada de raiz para si. O nosso
              compromisso é fazer sempre cada impressão o melhor possível, com a melhor
              relação qualidade-preço, para que cada cliente se sinta que está a levar para casa algo
              sólido, bem feito e com valor.
            </p>
          </div>
          <div className="shrink-0">
            <Link
              to="/contactos"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-200 hover:bg-zinc-50 text-zinc-900 text-sm font-semibold transition"
            >
              <span>Como encomendar</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Notícias / Bastidores */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <Newspaper className="w-4 h-4" />
                <span>Notícias &amp; Bastidores</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-zinc-900 mt-0.5">
                O que anda a acontecer na R3DP
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-500">
              Feiras, novidades e projetos.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {newsItems.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {item.image_url && (
                    <div className="aspect-[16/9] bg-zinc-100 overflow-hidden">
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-6 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                        {item.tag || 'Novidade'}
                      </span>
                      <span className="text-zinc-400">{formatNewsDate(item)}</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-zinc-900 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-sm text-zinc-600 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Novos Produtos (faixa automática dos mais recentes) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Novos Produtos
              </span>
              <h2 className="font-display text-2xl font-bold text-zinc-900">
                Adicionados recentemente ao site
              </h2>
            </div>
            <Link
              to="/produtos"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-900 text-sm font-semibold transition"
            >
              <span>Abrir Catálogo Completo</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.slice(0, 4).map((product) => (
              <div
                key={product.id}
                className="group border border-zinc-200/90 rounded-2xl overflow-hidden bg-[#f4f4f5] flex flex-col"
              >
                <div className="aspect-square bg-zinc-200 overflow-hidden">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-400">
                      <Camera className="w-8 h-8" />
                    </div>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3 bg-white">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                        {product.category}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50/80 px-2 py-0.5 rounded-full">
                        Novo
                      </span>
                    </div>
                    <h3 className="font-bold text-zinc-900 mt-2 text-base line-clamp-1">
                      {product.name}
                    </h3>
                    <p className="text-xs text-zinc-600 mt-1 line-clamp-2">
                      {product.description || 'Peça produzida por encomenda.'}
                    </p>
                  </div>
                  <a
                    href={buildWhatsAppLink(
                      `Olá Reis 3D Prints! Gostava de pedir orçamento para: ${product.name}.`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Pedir no WhatsApp</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
