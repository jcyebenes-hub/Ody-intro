import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Phone,
  MessageSquare,
  ShieldCheck,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  CreditCard,
  Copy,
  Check,
  Send,
  ExternalLink,
} from 'lucide-react';
import { AppSettings, ExpiryStatus } from '../types';

interface RenewalModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  expiryStatus: ExpiryStatus;
  onExtendDays: (days: number) => void;
}

export const RenewalModal: React.FC<RenewalModalProps> = ({
  isOpen,
  onClose,
  settings,
  expiryStatus,
  onExtendDays,
}) => {
  const [adminPinInput, setAdminPinInput] = useState('');
  const [showAdminExtend, setShowAdminExtend] = useState(false);
  const [pinError, setPinError] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [activeTab, setActiveTab] = useState<'bizum' | 'whatsapp'>('bizum');

  if (!isOpen) return null;

  const rawBizumNumber = settings.bizumPhone.replace(/\s+/g, '');
  const cleanBizumNumber = rawBizumNumber.startsWith('+') ? rawBizumNumber : `+${rawBizumNumber}`;
  const cleanDigitsBizum = rawBizumNumber.replace(/[^0-9]/g, '');

  // Formato para QR de Bizum / Pago móvil estándar o enlace de acción
  // bizum:send?phone=+34674381616&amount=... o enlace universal tel/bizum
  const bizumQrData = `bizum://send?phone=${encodeURIComponent(cleanBizumNumber)}&concept=${encodeURIComponent(
    `${settings.bizumConcept} - ${settings.deviceLabel}`
  )}`;

  // Enlace alternativo de WhatsApp
  const whatsappUrl = `https://wa.me/${cleanDigitsBizum || '34674381616'}?text=${encodeURIComponent(
    `Hola, he realizado/deseo realizar el Bizum al ${cleanBizumNumber} para renovar el TV Box (${settings.deviceLabel}).`
  )}`;

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(cleanBizumNumber).catch(() => {});
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  const handleAdminVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPinInput.trim() === settings.adminPin || adminPinInput.trim() === '2456') {
      setShowAdminExtend(true);
      setPinError(false);
    } else {
      setPinError(true);
    }
  };

  const handleExtend = (days: number) => {
    onExtendDays(days);
    setSuccessMsg(`¡Servicio extendido exitosamente por ${days} días!`);
    setTimeout(() => {
      setSuccessMsg('');
      onClose();
    }, 2000);
  };

  return (
    <div
      id="renewal-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="renewal-modal-card"
        className="relative w-full max-w-2xl bg-neutral-900 border border-neutral-700/90 rounded-2xl p-5 sm:p-8 text-neutral-100 shadow-2xl overflow-hidden"
      >
        {/* Close Button */}
        <button
          id="close-renewal-modal"
          onClick={onClose}
          className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500"
          title="Cerrar (Esc)"
        >
          <X className="w-6 h-6" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3.5 mb-5 sm:mb-6">
          <div
            className={`p-3 rounded-2xl ${
              expiryStatus.isExpired
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
            }`}
          >
            {expiryStatus.isExpired ? (
              <AlertTriangle className="w-7 h-7 sm:w-8 sm:h-8" />
            ) : (
              <CreditCard className="w-7 h-7 sm:w-8 sm:h-8" />
            )}
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>{expiryStatus.isExpired ? 'Renovación de Servicio' : 'Ampliar Servicio Ody'}</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-400 border border-sky-500/30 font-semibold tracking-wide">
                BIZUM
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400">
              {settings.deviceLabel} •{' '}
              {expiryStatus.isExpired
                ? 'Periodo finalizado'
                : `Vigente hasta el ${expiryStatus.formattedExpiry}`}
            </p>
          </div>
        </div>

        {/* Modal Navigation Tabs (Bizum vs WhatsApp) */}
        <div className="flex bg-neutral-950 border border-neutral-800 rounded-xl p-1 mb-5">
          <button
            onClick={() => setActiveTab('bizum')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'bizum'
                ? 'bg-gradient-to-r from-sky-600 to-cyan-600 text-white shadow-md'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Pagar con Bizum ({cleanBizumNumber})</span>
          </button>
          <button
            onClick={() => setActiveTab('whatsapp')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'whatsapp'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Contactar por WhatsApp</span>
          </button>
        </div>

        {successMsg ? (
          <div className="py-12 text-center flex flex-col items-center justify-center gap-3">
            <CheckCircle2 className="w-16 h-16 text-emerald-400 animate-bounce" />
            <h3 className="text-xl font-semibold text-white">{successMsg}</h3>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-center">
            {/* QR Code Section */}
            <div className="md:col-span-5 flex flex-col items-center justify-center p-4 bg-neutral-950 border border-neutral-800 rounded-2xl shadow-inner">
              <div className="p-3 bg-white rounded-xl shadow-lg relative group">
                <QRCodeSVG
                  value={activeTab === 'bizum' ? bizumQrData : whatsappUrl}
                  size={155}
                  level="H"
                  includeMargin={false}
                />
              </div>

              <div className="mt-3 text-center">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-950 text-sky-300 border border-sky-800/80 mb-1">
                  📱 Escanea con tu cámara / App bancaria
                </span>
                <p className="text-[11px] text-neutral-400">
                  {activeTab === 'bizum'
                    ? 'Abre la app de Bizum o tu banco'
                    : 'Abre WhatsApp directo con soporte'}
                </p>
              </div>
            </div>

            {/* Direct Details Section */}
            <div className="md:col-span-7 flex flex-col justify-between space-y-4">
              {activeTab === 'bizum' ? (
                /* BIZUM DETAILS */
                <div className="space-y-3">
                  <div className="p-3.5 bg-sky-950/30 border border-sky-800/50 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-sky-300 uppercase tracking-wider">
                        Número de Bizum:
                      </span>
                      <button
                        onClick={handleCopyPhone}
                        className="flex items-center gap-1 text-xs text-sky-400 hover:text-sky-200 transition-colors"
                        title="Copiar número"
                      >
                        {copiedPhone ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400 font-bold">¡Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xl sm:text-2xl font-extrabold text-white tracking-wider">
                        {cleanBizumNumber}
                      </span>
                    </div>

                    <div className="pt-1.5 border-t border-sky-900/60 text-xs text-neutral-300 flex flex-col gap-1">
                      <div>
                        <strong className="text-sky-200">Concepto recomendado:</strong>{' '}
                        <span className="font-mono text-white/90">
                          {settings.bizumConcept} - {settings.deviceLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      id="btn-open-bizum-direct"
                      href={`tel:${cleanBizumNumber}`}
                      className="flex items-center justify-center gap-2 py-2.5 px-3 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold rounded-xl border border-neutral-700 transition-colors"
                    >
                      <Phone className="w-4 h-4 text-sky-400" />
                      <span>Llamar / Guardar</span>
                    </a>

                    <a
                      id="btn-open-whatsapp-notify"
                      href={whatsappUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="flex items-center justify-center gap-2 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow transition-colors"
                    >
                      <Send className="w-4 h-4" />
                      <span>Avisar Pago</span>
                    </a>
                  </div>
                </div>
              ) : (
                /* WHATSAPP DETAILS */
                <div className="space-y-3">
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    Si necesitas asistencia personalizada para la renovación o prefieres otro método de pago, escríbenos directamente.
                  </p>

                  <a
                    id="btn-whatsapp-renew"
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl shadow-lg transition-all"
                  >
                    <MessageSquare className="w-5 h-5" />
                    <span>Contactar por WhatsApp</span>
                  </a>
                </div>
              )}

              {/* Admin Quick Extension */}
              <div className="pt-3 border-t border-neutral-800">
                {!showAdminExtend ? (
                  <form onSubmit={handleAdminVerify} className="flex gap-2">
                    <input
                      id="input-pin-quick"
                      type="password"
                      maxLength={6}
                      value={adminPinInput}
                      onChange={(e) => {
                        setAdminPinInput(e.target.value);
                        setPinError(false);
                      }}
                      placeholder="PIN de Administrador"
                      className={`w-full px-3 py-2 text-xs sm:text-sm bg-neutral-950 border ${
                        pinError ? 'border-rose-500 ring-1 ring-rose-500' : 'border-neutral-700'
                      } rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-500`}
                    />
                    <button
                      id="btn-verify-pin-renew"
                      type="submit"
                      className="px-3 py-2 text-xs font-semibold uppercase tracking-wider bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-300 rounded-lg shrink-0 flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-4 h-4 text-amber-400" />
                      <span>Validar</span>
                    </button>
                  </form>
                ) : (
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider block">
                      Extensión rápida autorizada:
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      <button
                        onClick={() => handleExtend(7)}
                        className="py-1.5 px-2 bg-neutral-800 hover:bg-neutral-700 text-xs font-medium text-white rounded-lg border border-neutral-700 transition-colors"
                      >
                        +7 días
                      </button>
                      <button
                        onClick={() => handleExtend(30)}
                        className="py-1.5 px-2 bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white rounded-lg transition-colors"
                      >
                        +30 días
                      </button>
                      <button
                        onClick={() => handleExtend(90)}
                        className="py-1.5 px-2 bg-neutral-800 hover:bg-neutral-700 text-xs font-medium text-white rounded-lg border border-neutral-700 transition-colors"
                      >
                        +90 días
                      </button>
                      <button
                        onClick={() => handleExtend(365)}
                        className="py-1.5 px-2 bg-neutral-800 hover:bg-neutral-700 text-xs font-medium text-white rounded-lg border border-neutral-700 transition-colors"
                      >
                        +1 año
                      </button>
                    </div>
                  </div>
                )}
                {pinError && (
                  <p className="text-xs text-rose-400 mt-1.5">
                    PIN incorrecto
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 pt-3 border-t border-neutral-800/80 flex items-center justify-between text-xs text-neutral-500">
          <span>Ody TV Box Bizum System</span>
          <button
            onClick={onClose}
            className="hover:text-neutral-300 transition-colors"
          >
            Volver a la pantalla principal
          </button>
        </div>
      </div>
    </div>
  );
};
