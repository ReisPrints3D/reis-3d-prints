import React from 'react'
import {
  CheckCircle2,
  ClipboardList,
  Factory,
  Instagram,
  Mail,
  MessageCircle,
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
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Contactos &amp; Informações
        </span>
        <h1 className="font-display text-3xl font-bold text-zinc-900">
          Fala com a Reis 3D Prints
        </h1>
        <p className="text-sm sm:text-base text-zinc-600 max-w-2xl">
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
          className="bg-white border border-zinc-200 hover:border-emerald-500 rounded-2xl p-6 space-y-3 transition group"
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:bg-emerald-700 group-hover:text-white transition">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900">WhatsApp</h2>
            <p className="text-sm font-semibold text-emerald-700 mt-0.5">
              {BRAND_CONFIG.whatsappDisplay}
            </p>
            <p className="text-xs text-zinc-500 mt-1.5">
              Resposta rápida para orçamentos e dúvidas rápidas.
            </p>
          </div>
        </a>

        <a
          href={BRAND_CONFIG.instagramUrl}
          target="_blank"
          rel="noreferrer"
          className="bg-white border border-zinc-200 hover:border-emerald-500 rounded-2xl p-6 space-y-3 transition group"
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:bg-emerald-700 group-hover:text-white transition">
            <Instagram className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900">Instagram</h2>
            <p className="text-sm font-semibold text-emerald-700 mt-0.5">
              {BRAND_CONFIG.instagramHandle}
            </p>
            <p className="text-xs text-zinc-500 mt-1.5">
              Vê os trabalhos mais recentes, bastidores e mensagens diretas.
            </p>
          </div>
        </a>

        <a
          href={buildMailtoLink(
            'Contacto — Reis 3D Prints',
            'Olá Reis 3D Prints,\n\nGostaria de obter mais informações sobre: '
          )}
          className="bg-white border border-zinc-200 hover:border-emerald-500 rounded-2xl p-6 space-y-3 transition group"
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:bg-emerald-700 group-hover:text-white transition">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900">Email</h2>
            <p className="text-sm font-semibold text-emerald-800 mt-0.5 break-all">
              {BRAND_CONFIG.email}
            </p>
            <p className="text-xs text-zinc-500 mt-1.5">
              Ideal para descrições mais longas ou detalhes de encomenda.
            </p>
          </div>
        </a>
      </div>

      {/* Como funciona o processo de encomenda */}
      <section className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <CheckCircle2 className="w-4 h-4" />
            <span>Processo de Encomenda</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-zinc-900">
            Como funciona o processo das encomendas
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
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
                className="rounded-xl border border-zinc-200 bg-[#f4f4f5] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-emerald-700">
                    PASSO {item.step}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-white border border-zinc-200 text-zinc-700 flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-display text-base font-bold text-zinc-900">
                  {item.title}
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
