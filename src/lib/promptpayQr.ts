import QRCode from 'qrcode';

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

/**
 * Normalizes a Thai PromptPay target (10-digit mobile, 13-digit Tax/National ID, or 15-digit e-Wallet)
 * into the EMVCo subtag ID + sanitized value required by Tag 29.
 */
function resolvePromptPayTarget(rawAccountNumber: string): { subTag: '01' | '02' | '03'; value: string } {
  const digits = (rawAccountNumber || '').replace(/\D/g, '');

  if (digits.length >= 15) {
    return { subTag: '03', value: digits.slice(0, 15) };
  }

  if (digits.length === 13) {
    return { subTag: '02', value: digits };
  }

  // Standard Thai mobile number normalization -> 0066XXXXXXXXX (13 chars)
  if (digits.startsWith('66') && digits.length === 11) {
    return { subTag: '01', value: `00${digits}` };
  }
  if (digits.startsWith('0') && digits.length >= 9) {
    return { subTag: '01', value: `0066${digits.slice(1, 10)}` };
  }

  const fallback = digits.padStart(9, '0').slice(-9);
  return { subTag: '01', value: `0066${fallback}` };
}

/**
 * Computes standard EMVCo CRC-16/CCITT-FALSE (0xFFFF init, 0x1021 polynomial).
 */
export function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Generates an official EMVCo Thai PromptPay QR payload encoding the exact THB order total.
 */
export function buildPromptPayPayload(accountNumber: string, amount?: number): string {
  const hasFixedAmount = typeof amount === 'number' && Number.isFinite(amount) && amount > 0;
  const target = resolvePromptPayTarget(accountNumber);

  const merchantAccountInfo =
    tlv('00', 'A000000677010111') +
    tlv(target.subTag, target.value);

  const parts = [
    tlv('00', '01'), // Payload Format Indicator
    tlv('01', hasFixedAmount ? '12' : '11'), // 12 = Dynamic QR with amount locked
    tlv('29', merchantAccountInfo), // PromptPay Merchant Account Info
    tlv('53', '764'), // Currency Code: THB (764)
  ];

  if (hasFixedAmount) {
    parts.push(tlv('54', amount.toFixed(2)));
  }

  parts.push(tlv('58', 'TH'));

  const payloadWithoutCrc = `${parts.join('')}6304`;
  return `${payloadWithoutCrc}${crc16Ccitt(payloadWithoutCrc)}`;
}

/**
 * Renders a high-contrast scannable QR data URL (PNG) from a PromptPay EMVCo payload.
 */
export async function generatePromptPayQrDataUrl(
  payload: string,
  width = 360
): Promise<string> {
  return QRCode.toDataURL(payload, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
}
