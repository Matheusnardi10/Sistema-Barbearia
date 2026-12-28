// Valida tipos, intervalos e formatos antes de acessar o PostgreSQL.
const isId = (v) => (typeof v === 'string' || typeof v === 'number') &&
  /^\d{1,9}$/.test(String(v)) && Number(v) > 0;

function validateBooking({ clientName, clientPhone } = {}) {
  if (typeof clientName !== 'string' || clientName.trim().length < 2 || clientName.trim().length > 100) {
    return 'Informe um nome de 2 a 100 caracteres';
  }
  if (typeof clientPhone !== 'string' || !/^[\d\s()+-]+$/.test(clientPhone)) {
    return 'Telefone inválido';
  }
  const digits = clientPhone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) return 'Telefone inválido';
  return null;
}

function validateSettings({ slotStep, minAdvanceMinutes, maxDaysAhead, shopName, whatsappNumber } = {}) {
  const ranges = [[slotStep, 5, 120, 'Intervalo entre horários'], [minAdvanceMinutes, 0, 1440, 'Antecedência mínima'], [maxDaysAhead, 1, 90, 'Limite de dias']];
  for (const [value, min, max, label] of ranges) {
    if (value !== undefined && (!Number.isInteger(value) || value < min || value > max)) {
      return label + ' inválido (' + min + ' a ' + max + ')';
    }
  }
  if (shopName !== undefined && (typeof shopName !== 'string' || !shopName.trim() || shopName.trim().length > 100)) return 'Nome da barbearia inválido';
  if (whatsappNumber !== undefined && (typeof whatsappNumber !== 'string' || !/^(?:[\d\s()+-]*)$/.test(whatsappNumber) ||
      (whatsappNumber.replace(/\D/g, '').length !== 0 && !/^\d{10,15}$/.test(whatsappNumber.replace(/\D/g, ''))))) return 'WhatsApp inválido';
  return null;
}

module.exports = { isId, validateBooking, validateSettings };
