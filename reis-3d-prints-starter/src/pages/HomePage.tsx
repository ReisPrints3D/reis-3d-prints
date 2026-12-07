import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Compass,
  Layers,
  MessageCircle,
  Newspaper,
  Sparkles,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { Product } from '../lib/types'
import { BRAND_CONFIG, DEMO_PRODUCTS, buildWhatsAppLink } from '../lib/contacts'

const NEWS_ITEMS = [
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

export const HomePage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS)

  useEffect(() => {
    let active = true
    async function loadProducts() {
      if (!isSupabaseConfigured || !supabase) return
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('active', true)
        .order('created_at', { ascending: false })
        .limit(8)
      if (!error && data && data.length > 0 && active) {
        setProducts(data as Product[])
      }
    }
    loadProducts()
    return () => {
      active = false
    }
  }, [])

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-semibold">
              <Layers className="w-3.5 h-3.5" />
              <span>Impressão 3D à medida · {BRAND_CONFIG.instagramHandle}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1]">
              Peças em impressão 3D feitas com detalhe para a tua ideia.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              Explora o catálogo de decoração, placas de nome, porta-chaves, personagens e
              litofanias, ou envia a tua ideia personalizada com fotos e vídeos. Sem
              preços fixos enganadores — falamos diretamente contigo para acertar o tamanho
              e o acabamento ideal.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/produtos"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition"
              >
                <span>Ver Catálogo</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/personalizados"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-sm transition"
              >
                <Sparkles className="w-4 h-4" />
                <span>Pedir Peça Personalizada</span>
              </Link>
            </div>
          </div>

          {/* Instagram-style visual card stack */}
          <div className="lg:col-span-5">
            <div className="bg-[#f8f9fb] border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200/80">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center font-display font-bold text-xs">
                    R3DP
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {BRAND_CONFIG.instagramHandle}
                    </div>
                    <div className="text-xs text-slate-500">Últimas criações em 3D</div>
                  </div>
                </div>
                <a
                  href={BRAND_CONFIG.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-amber-700 hover:underline"
                >
                  Seguir no IG →
                </a>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {products.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    to={`/produtos?categoria=${encodeURIComponent(item.category)}`}
                    className="group relative aspect-square rounded-xl overflow-hidden bg-slate-200 border border-slate-200/60"
                  >
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Camera className="w-6 h-6" />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent p-2.5">
                      <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-amber-300">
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
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
              <Compass className="w-4 h-4" />
              <span>A História da R3DP</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Do gosto pela impressão 3D para peças feitas com calma e rigor
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              A Reis 3D Prints nasceu da curiosidade e do gosto por transformar ideias em
              objetos reais camada a camada. Entre testes, afinações e diferentes projetos
              impressos e construídos ao longo do tempo, cada peça é preparada com
              atenção às proporções, aos acabamentos e ao uso que vai ter — seja para
              oferecer, decorar ou resolver uma necessidade do dia a dia.
            </p>
          </div>
          <div className="shrink-0">
            <Link
              to="/contactos"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-900 text-sm font-semibold transition"
            >
              <span>Como encomendar</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Categories Strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              O que imprimimos
            </h2>
            <p className="text-sm text-slate-600">
              Clica numa categoria para explorar exemplos no catálogo.
            </p>
          </div>
          <Link
            to="/produtos"
            className="text-sm font-semibold text-slate-900 hover:text-amber-700 inline-flex items-center gap-1"
          >
            <span>Ver todos os produtos</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {BRAND_CONFIG.categories.map((cat) => (
            <Link
              key={cat}
              to={
                cat === 'Personalizados'
                  ? '/personalizados'
                  : `/produtos?categoria=${encodeURIComponent(cat)}`
              }
              className="bg-white hover:border-amber-400 border border-slate-200 rounded-xl p-4 transition shadow-2xs group"
            >
              <div className="text-sm font-bold text-slate-900 group-hover:text-amber-700 transition">
                {cat}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {cat === 'Personalizados' ? 'Enviar foto / vídeo' : 'Pedir orçamento'}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Notícias / Bastidores */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
                <Newspaper className="w-4 h-4" />
                <span>Notícias &amp; Bastidores</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-slate-900 mt-0.5">
                O que anda a acontecer na R3DP
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500">
              Feiras, novidades de oficina e atualizações do projeto.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {NEWS_ITEMS.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70">
                      {item.tag}
                    </span>
                    <span className="text-slate-400">{item.date}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Novos Produtos (faixa automática dos mais recentes) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
                Novos Produtos
              </span>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Adicionados recentemente ao site
              </h2>
            </div>
            <Link
              to="/produtos"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold transition"
            >
              <span>Abrir Catálogo Completo</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.slice(0, 4).map((product) => (
              <div
                key={product.id}
                className="group border border-slate-200/90 rounded-2xl overflow-hidden bg-[#f8f9fb] flex flex-col"
              >
                <div className="aspect-square bg-slate-200 overflow-hidden">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <Camera className="w-8 h-8" />
                    </div>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3 bg-white">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full">
                        {product.category}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        Novo
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 mt-2 text-base line-clamp-1">
                      {product.name}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {product.description || 'Peça produzida por encomenda.'}
                    </p>
                  </div>
                  <a
                    href={buildWhatsAppLink(
                      `Olá Reis 3D Prints! Gostava de pedir orçamento para: ${product.name}.`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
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

      {/* How it Works */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              step: '01',
              title: 'Escolhe ou envia a tua ideia',
              desc: 'Vê uma peça do catálogo ou preenche o formulário de Peça Personalizada com fotos ou vídeos de referência.',
            },
            {
              step: '02',
              title: 'Acertamos detalhes contigo',
              desc: 'Conversamos por WhatsApp, Instagram ou Email sobre dimensões, cor/material e orçamento justo — sem confusões.',
            },
            {
              step: '03',
              title: 'Impressão e entrega',
              desc: 'Produzimos a peça com atenção aos acabamentos e combinamos envio ou entrega.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2"
            >
              <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>PASSO {item.step}</span>
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900">{item.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
