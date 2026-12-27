import type { PaymentMode } from '../db/types';
import type { LanguageCode } from '../store/uiStore';

/**
 * Paytm Soundbox-style spoken payment confirmation at checkout.
 * Announces the exact received amount & payment mode using browser SpeechSynthesis.
 */
export function announcePaymentVoice(params: {
  amountPaise: number;
  paymentMode?: PaymentMode | string;
  language?: LanguageCode;
  rate?: number;
  enabled?: boolean;
}): void {
  if (params.enabled === false) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  const rupees = Math.floor(Math.max(0, params.amountPaise) / 100);
  const paise = Math.max(0, params.amountPaise) % 100;
  const modeLabel = (params.paymentMode || 'CASH').toUpperCase();

  let text: string;
  let langTag = 'en-IN';

  if (params.language === 'hi' || params.language === 'mr') {
    langTag = params.language === 'mr' ? 'mr-IN' : 'hi-IN';
    const amtPart = paise > 0 ? `${rupees} रुपये ${paise} पैसे` : `${rupees} रुपये`;
    const modeHi =
      modeLabel === 'UPI'
        ? 'यूपीआई से'
        : modeLabel === 'CARD'
        ? 'कार्ड से'
        : modeLabel === 'CREDIT'
        ? 'उधार पर'
        : 'नकद';
    text = `${amtPart} ${modeHi} प्राप्त हुए`;
  } else {
    const amtPart = paise > 0 ? `${rupees} rupees and ${paise} paise` : `${rupees} rupees`;
    const modeEn =
      modeLabel === 'UPI'
        ? 'via UPI'
        : modeLabel === 'CARD'
        ? 'via Card'
        : modeLabel === 'CREDIT'
        ? 'on Credit'
        : 'in Cash';
    text = `Payment received. ${amtPart} ${modeEn}.`;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langTag;
    utterance.rate = params.rate || 1.0;
    utterance.volume = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech synthesis restrictions
  }
}
