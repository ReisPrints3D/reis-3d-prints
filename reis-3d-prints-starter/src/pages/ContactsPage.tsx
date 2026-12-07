import React from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  ClipboardList,
  Factory,
  Instagram,
  Layers,
  Mail,
  MessageCircle,
  PackageCheck,
  Sparkles,
  Truck,
} from 'lucide-react'
import { BRAND_CONFIG, buildMailtoLink, buildWhatsAppLink } from '../lib/contacts'

const ORDER_STEPS = [
  {
    step: '01',
    title: 'Pedido no site ou contacto direto',
    description:
      'Submetes o teu pedido através do site (catálogo ou Peça Personalizada) ou falas diretamente connosco por WhatsApp, Instagram ou Email.',
    icon: ClipboardList,
  },
  {
    step: '02',
    title: 'Dúvidas e orçamento',
    description:
      'Enviamos mensagem para esclarecer detalhes como tamanho, cores, material ou acabamentos e apresentamos o orçamento.',
    icon: MessageCircle,
  },
  {
    step: '03',
    title: 'Confirmação e produção',
    description:
      'Assim que validas a proposta e avançamos com a encomenda, a peça entra em produção com atenção ao detalhe.',
    icon: Factory,
  },
  {
    step: '04',
    title: 'Entrega em mãos ou correio',
    description:
      'Combinamos entrega em mãos nas zonas próximas ou envio por correio, acrescendo o valor dos portes em vigor.',
    icon: Truck,
  },
]

export const ContactsPage: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
          Contactos &amp; Informações
        </span>
        <h1 className="font-display text-3xl font-bold text-slate-900">
          Fala com a Reis 3D Prints
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
          Escolhe o canal que preferires para pedir orçamentos, tirar dúvidas ou acompanhar
          as nossas novidades.
        </p>
      </div>

      {/* Contact Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <a
          href={buildWhatsAppLink(
            'Olá Reis 3D Prints! Gostava de falar convosco sobre uma impressão 3D.'
          )}
          target="_blank"
          rel="noreferrer"
          className="bg-white border border-slate-200 hover:border-emerald-400 rounded-2xl p-6 space-y-3 transition group"
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">WhatsApp</h2>
            <p className="text-sm font-semibold text-emerald-700 mt-0.5">
              {BRAND_CONFIG.whatsappDisplay}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">
              Resposta rápida para orçamentos e dúvidas rápidas.
            </p>
          </div>
        </a>

        <a
          href={BRAND_CONFIG.instagramUrl}
          target="_blank"
          rel="noreferrer"
          className="bg-white border border-slate-200 hover:border-pink-400 rounded-2xl p-6 space-y-3 transition group"
        >
          <div className="w-11 h-11 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center group-hover:bg-pink-600 group-hover:text-white transition">
            <Instagram className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Instagram</h2>
            <p className="text-sm font-semibold text-pink-700 mt-0.5">
              {BRAND_CONFIG.instagramHandle}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">
              Vê os trabalhos mais recentes, bastidores e mensagens diretas.
            </p>
          </div>
        </a>

        <a
          href={buildMailtoLink(
            'Contacto — Reis 3D Prints',
            'Olá Reis 3D Prints,\n\nGostaria de obter mais informações sobre: '
          )}
          className="bg-white border border-slate-200 hover:border-amber-400 rounded-2xl p-6 space-y-3 transition group"
        >
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center group-hover:bg-amber-500 group-hover:text-slate-950 transition">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Email</h2>
            <p className="text-sm font-semibold text-amber-800 mt-0.5 break-all">
              {BRAND_CONFIG.email}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">
              Ideal para descrições mais longas ou detalhes de encomenda.
            </p>
          </div>
        </a>
      </div>

      {/* Como funciona o processo de encomenda */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
            <CheckCircle2 className="w-4 h-4" />
            <span>Processo de Encomenda</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Como funciona o processo das encomendas
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Sem pagamentos automáticos no site: alinhamos tudo contigo antes de imprimir para
            garantires o tamanho, cor e acabamento certos.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ORDER_STEPS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-amber-700">
                    PASSO {item.step}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Info & FAQ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
            <Layers className="w-4 h-4" />
            <span>Materiais &amp; Produção</span>
          </div>
          <h3 className="font-display text-xl font-bold text-slate-900">
            Como trabalhamos cada peça
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Trabalhamos com filamentos como PLA, PLA+ / Matte / Silk e PETG consoante a
            finalidade de cada peça (decoração, litofanias, placas de nome, personagens ou
            uso mais exigente). Como cada tamanho e acabamento muda o tempo de impressão,
            definimos o valor contigo antes de avançar.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <PackageCheck className="w-4 h-4" />
            <span>Encomendas &amp; Entregas</span>
          </div>
          <h3 className="font-display text-xl font-bold text-slate-900">
            Pedidos personalizados sem complicações
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tens uma foto, vídeo ou ideia de uma peça específica? Usa a secção de{' '}
            <Link to="/personalizados" className="font-semibold text-amber-700 underline">
              Peça Personalizada
            </Link>{' '}
            para anexar referências visuais e facilitar o orçamento.
          </p>
          <div className="pt-1">
            <Link
              to="/personalizados"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Ir para Peça Personalizada</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
