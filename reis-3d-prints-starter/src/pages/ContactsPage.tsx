import React from 'react'
import { Link } from 'react-router-dom'
import {
  Instagram,
  Layers,
  Mail,
  MessageCircle,
  PackageCheck,
  Sparkles,
} from 'lucide-react'
import { BRAND_CONFIG, buildMailtoLink, buildWhatsAppLink } from '../lib/contacts'

export const ContactsPage: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
          Contactos & Informações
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

      {/* Info & FAQ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
            <Layers className="w-4 h-4" />
            <span>Materiais & Produção</span>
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
            <span>Encomendas & Entregas</span>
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
