import React, { useState } from 'react'
import {
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Instagram,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { AttachmentItem } from '../lib/types'
import { BRAND_CONFIG, buildWhatsAppLink } from '../lib/contacts'
import { useCart } from '../lib/cart'

export const CustomOrderPage: React.FC = () => {
  const { addCustomItem, setIsOpen } = useCart()

  const [customerName, setCustomerName] = useState('')
  const [whatsappContact, setWhatsappContact] = useState('')
  const [instagramContact, setInstagramContact] = useState('')
  const [emailContact, setEmailContact] = useState('')
  const [categoryHint, setCategoryHint] = useState('Peça Personalizada')
  const [sizeText, setSizeText] = useState('')
  const [colorsText, setColorsText] = useState('')
  const [materialText, setMaterialText] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [description, setDescription] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [addingToCart, setAddingToCart] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [submittedCode, setSubmittedCode] = useState<string | null>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return
    const incoming = Array.from(e.target.files)
    setFiles((prev) => [...prev, ...incoming].slice(0, 6))
  }

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const uploadReferenceFiles = async (): Promise<AttachmentItem[]> => {
    const uploadedAttachments: AttachmentItem[] = []
    if (!isSupabaseConfigured || !supabase || files.length === 0) {
      return uploadedAttachments
    }

    for (const file of files) {
      const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
      const path = `custom-requests/${safeName}`
      const { error: uploadError } = await supabase.storage
        .from('r3dp-media')
        .upload(path, file)

      if (!uploadError) {
        const { data: pubData } = supabase.storage
          .from('r3dp-media')
          .getPublicUrl(path)

        const fileType: AttachmentItem['type'] = file.type.startsWith('video/')
          ? 'video'
          : file.type.startsWith('image/')
          ? 'image'
          : 'file'

        uploadedAttachments.push({
          name: file.name,
          url: pubData.publicUrl,
          type: fileType,
        })
      }
    }

    return uploadedAttachments
  }

  const handleAddCustomToCart = async () => {
    setErrorMsg(null)
    if (!description.trim()) {
      setErrorMsg(
        'Preenche pelo menos a descrição da peça personalizada antes de adicionar ao carrinho.'
      )
      return
    }

    setAddingToCart(true)
    try {
      const uploadedAttachments = await uploadReferenceFiles()
      const qtyNumber = Math.max(1, Number(quantity) || 1)
      const shortTitle =
        description.trim().length > 48
          ? `${description.trim().slice(0, 48).trim()}…`
          : description.trim()

      addCustomItem({
        id: `custom-${Date.now()}`,
        title: `${categoryHint}: ${shortTitle}`,
        categoryHint,
        quantity: qtyNumber,
        sizeText: sizeText.trim() || undefined,
        colorsText: colorsText.trim() || undefined,
        materialText: materialText.trim() || undefined,
        description: description.trim(),
        attachments: uploadedAttachments,
      })

      setSizeText('')
      setColorsText('')
      setMaterialText('')
      setQuantity('1')
      setDescription('')
      setFiles([])
      setIsOpen(true)
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Não foi possível adicionar a peça personalizada ao carrinho.'
      )
    } finally {
      setAddingToCart(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const wa = whatsappContact.trim()
    const ig = instagramContact.trim()
    const em = emailContact.trim()

    if (!customerName.trim() || (!wa && !ig && !em) || !description.trim()) {
      setErrorMsg(
        'Preenche o teu nome, pelo menos um contacto (WhatsApp, Instagram ou Email) e a descrição da peça pretendida.'
      )
      return
    }

    setSubmitting(true)
    const generatedCode = `R3DP-${String(Math.floor(1000 + Math.random() * 9000))}`

    const contactSummary = [
      wa ? `WhatsApp: ${wa}` : '',
      ig ? `Instagram: ${ig}` : '',
      em ? `Email: ${em}` : '',
    ]
      .filter(Boolean)
      .join(' · ')

    const qtyNumber = Math.max(1, Number(quantity) || 1)

    try {
      const uploadedAttachments = await uploadReferenceFiles()

      if (isSupabaseConfigured && supabase) {
        const fullDesc = [
          `Tipo de peça: ${categoryHint}`,
          `Quantidade: ${qtyNumber}`,
          sizeText.trim() ? `Tamanho: ${sizeText.trim()}` : '',
          colorsText.trim() ? `Cores: ${colorsText.trim()}` : '',
          materialText.trim() ? `Material: ${materialText.trim()}` : '',
          `Contactos: ${contactSummary}`,
          '',
          description.trim(),
        ]
          .filter((line) => line !== '')
          .join('\n')

        const { error: insertError } = await supabase.from('orders').insert({
          order_code: generatedCode,
          customer_name: customerName.trim(),
          customer_contact: contactSummary,
          origin: 'Site',
          is_custom: true,
          product_name: `${categoryHint} (x${qtyNumber}) — ${customerName.trim()}`,
          description: fullDesc,
          attachments: uploadedAttachments,
          kanban_stage: 'Orçamento',
          order_status: 'Ativa',
          payment_status: 'Não Pago',
          priority: 'Normal',
          total_amount: 0,
          cost_amount: 0,
        })

        if (insertError) {
          throw insertError
        }
      }

      setSubmittedCode(generatedCode)
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'Não foi possível guardar o pedido neste momento. Podes enviar diretamente pelo WhatsApp ou Instagram.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
          <span>Projetos à medida</span>
        </div>
        <h1 className="font-display text-3xl font-bold text-zinc-900">
          Pedir Peça Personalizada
        </h1>
        <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
          Explica o que tens em mente e, se quiseres, anexa{' '}
          <strong>fotos ou vídeos de referência</strong>. Podes adicionar esta peça ao
          carrinho para pedir um orçamento conjunto ou enviá-la já diretamente.
        </p>
      </div>

      {submittedCode ? (
        <div className="bg-white border border-emerald-200 rounded-2xl p-8 text-center space-y-5 shadow-2xs">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold text-zinc-900">
              Pedido registado ({submittedCode})!
            </h2>
            <p className="text-sm text-zinc-600 max-w-lg mx-auto">
              Recebemos os detalhes do teu pedido personalizado. Se quiseres acelerar a
              conversa, clica num dos atalhos abaixo:
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <a
              href={buildWhatsAppLink(
                `Olá Reis 3D Prints! Acabei de submeter o pedido personalizado ${submittedCode} em nome de ${customerName}.`
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Avisar no WhatsApp</span>
            </a>

            <a
              href={BRAND_CONFIG.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition"
            >
              <Instagram className="w-4 h-4" />
              <span>Abrir {BRAND_CONFIG.instagramHandle}</span>
            </a>
          </div>

          <button
            type="button"
            onClick={() => {
              setSubmittedCode(null)
              setSizeText('')
              setColorsText('')
              setMaterialText('')
              setQuantity('1')
              setDescription('')
              setFiles([])
            }}
            className="text-xs font-semibold text-zinc-500 hover:text-zinc-800 underline"
          >
            Enviar outro pedido personalizado
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 space-y-6"
        >
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {errorMsg}
            </div>
          )}

          {/* Nome + Tipo de peça */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
                Nome *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ex: João Silva"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
                Tipo de peça
              </label>
              <select
                value={categoryHint}
                onChange={(e) => setCategoryHint(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              >
                {BRAND_CONFIG.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="Peça Funcional / Suporte">Peça Funcional / Suporte</option>
              </select>
            </div>
          </div>

          {/* Contactos (pelo menos 1 obrigatório no envio direto) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
                Contactos (obrigatório no envio direto; opcional se juntares ao carrinho)
              </label>
              <span className="text-[11px] text-zinc-500">WhatsApp, Instagram ou Email</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                  WhatsApp
                </label>
                <input
                  type="text"
                  value={whatsappContact}
                  onChange={(e) => setWhatsappContact(e.target.value)}
                  placeholder="Ex: +351 912 345 678"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                  Instagram
                </label>
                <input
                  type="text"
                  value={instagramContact}
                  onChange={(e) => setInstagramContact(e.target.value)}
                  placeholder="Ex: @teu.utilizador"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={emailContact}
                  onChange={(e) => setEmailContact(e.target.value)}
                  placeholder="Ex: nome@exemplo.pt"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                />
              </div>
            </div>
          </div>

          {/* Tamanho, Cores, Material, Quantidade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
                Tamanho
              </label>
              <input
                type="text"
                value={sizeText}
                onChange={(e) => setSizeText(e.target.value)}
                placeholder="Ex: ~15cm altura"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
                Cores
              </label>
              <input
                type="text"
                value={colorsText}
                onChange={(e) => setColorsText(e.target.value)}
                placeholder="Ex: Preto e dourado"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
                Material
              </label>
              <input
                type="text"
                value={materialText}
                onChange={(e) => setMaterialText(e.target.value)}
                placeholder="Ex: PLA+, Matte, PETG"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
                Quantidade
              </label>
              <input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Explica o que pretendes */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
              Explica o que pretendes *
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreve a peça, o objetivo (decoração, presente, substituição de peça...), detalhes importantes ou prazo desejado."
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
            />
          </div>

          {/* Photo / Video Upload */}
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
              Anexar fotos ou vídeos de referência (até 6 ficheiros)
            </label>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-200 hover:border-emerald-500 rounded-2xl p-6 cursor-pointer bg-[#f4f4f5] transition">
              <Upload className="w-6 h-6 text-zinc-500 mb-2" />
              <span className="text-sm font-semibold text-zinc-800">
                Clica para selecionar fotos ou vídeos
              </span>
              <span className="text-xs text-zinc-500 mt-1">
                JPG, PNG, WEBP, MP4, MOV · Ideal para mostrar exemplos ou medidas
              </span>
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {files.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {files.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {file.type.startsWith('video/') ? (
                        <Film className="w-4 h-4 text-emerald-700 shrink-0" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-emerald-700 shrink-0" />
                      )}
                      <span className="truncate font-medium text-zinc-800">{file.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      aria-label="Remover ficheiro"
                      className="text-zinc-400 hover:text-rose-600 p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-zinc-100">
            <p className="text-xs text-zinc-500">
              Sem compromisso — analisamos o pedido e enviamos proposta.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={addingToCart || submitting}
                onClick={handleAddCustomToCart}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 disabled:opacity-60 text-zinc-900 text-sm font-semibold transition"
              >
                <ShoppingBag className="w-4 h-4 text-emerald-700" />
                <span>
                  {addingToCart ? 'A adicionar...' : 'Adicionar ao Carrinho'}
                </span>
              </button>

              <button
                type="submit"
                disabled={submitting || addingToCart}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold transition"
              >
                <Sparkles className="w-4 h-4 text-emerald-200" />
                <span>{submitting ? 'A enviar pedido...' : 'Enviar Pedido Direto'}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}
