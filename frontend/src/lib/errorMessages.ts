const EXACT_MESSAGE_MAP: Record<string, string> = {
  'Validation failed': 'Revisa los campos marcados antes de continuar.',
  'Invalid email or password': 'El correo electrónico o la contraseña no son correctos.',
  'An account with this email already exists': 'Ya existe una cuenta registrada con este correo.',
  'User account is not active': 'Tu cuenta no se encuentra activa en este momento.',
  'Authentication is required to access this resource':
    'Tu sesión ha expirado. Inicia sesión nuevamente.',
  'You do not have permission to access this resource':
    'No tienes permisos para realizar esta acción.',
  'Source account not found': 'No se encontró la cuenta de origen.',
  'Destination account not found': 'No se encontró una cuenta con ese número de destino.',
  'Source account is not active': 'Tu cuenta de origen no está activa.',
  'Destination account is not active': 'La cuenta de destino no está activa.',
  'Cannot transfer to the same account': 'No puedes transferir dinero a tu misma cuenta.',
  'Currency mismatch between source and destination accounts':
    'La moneda de ambas cuentas debe coincidir.',
  'Insufficient funds in source account': 'Saldo insuficiente para completar esta transferencia.',
  'Idempotency-Key already used with different transfer parameters':
    'Esta clave de idempotencia ya fue usada con otros datos de transferencia.',
  'Concurrent modification detected; please retry with the same Idempotency-Key':
    'Se detectó un cambio simultáneo en la cuenta. Intenta nuevamente.',
  'Malformed request body': 'Los datos enviados no tienen un formato válido.',
  'Too many authentication attempts. Please try again later.':
    'Demasiados intentos. Espera un momento antes de volver a intentarlo.',
  'Invalid or expired refresh token': 'Tu sesión ha expirado. Inicia sesión nuevamente.',
  'Refresh token expired': 'Tu sesión ha expirado. Inicia sesión nuevamente.',
  'Refresh token reuse detected':
    'Detectamos un uso inválido de tu sesión y cerramos tus sesiones activas por seguridad.',
};

const FIELD_ERROR_MAP: Record<string, string> = {
  'Full name is required': 'El nombre completo es obligatorio.',
  'Full name must be at most 150 characters': 'El nombre debe tener máximo 150 caracteres.',
  'Email is required': 'El correo electrónico es obligatorio.',
  'Email must be valid': 'Ingresa un correo electrónico válido.',
  'Email must be at most 255 characters': 'El correo debe tener máximo 255 caracteres.',
  'Password is required': 'La contraseña es obligatoria.',
  'Password must be between 8 and 72 characters':
    'La contraseña debe tener entre 8 y 72 caracteres.',
  'Source account ID is required': 'No se encontró la cuenta de origen.',
  'Destination account number is required': 'Ingresa el número de cuenta destino.',
  'Destination account number must be at most 32 characters':
    'El número de cuenta no debe superar los 32 caracteres.',
  'Amount is required': 'Ingresa el monto a transferir.',
  'Amount must be at least 0.01': 'El monto debe ser al menos 0,01.',
  'Amount must have at most 15 integer digits and 4 decimal places':
    'El monto admite hasta 4 decimales.',
  'Description must be at most 255 characters':
    'La descripción no debe superar los 255 caracteres.',
};

export function localizeErrorMessage(message: string | undefined, status: number): string {
  if (message && EXACT_MESSAGE_MAP[message]) {
    return EXACT_MESSAGE_MAP[message];
  }
  if (status === 401) {
    return 'No autorizado. Revisa tus credenciales o inicia sesión nuevamente.';
  }
  if (status === 403) {
    return 'No tienes permisos para acceder a este recurso.';
  }
  if (status === 404) {
    return 'El recurso solicitado no fue encontrado.';
  }
  if (status === 429) {
    return 'Demasiados intentos. Espera un momento antes de volver a intentarlo.';
  }
  if (status >= 500) {
    return 'El servidor encontró un problema temporal. Inténtalo nuevamente.';
  }
  return message || `Error del servidor (${status}).`;
}

export function localizeFieldErrors(
  fieldErrors: Record<string, string> | undefined,
): Record<string, string> {
  if (!fieldErrors) return {};
  const localized: Record<string, string> = {};
  for (const [key, value] of Object.entries(fieldErrors)) {
    localized[key] = FIELD_ERROR_MAP[value] ?? value;
  }
  return localized;
}

export function localizeAccountStatus(status: string): string {
  if (status === 'ACTIVE') return 'Activa';
  if (status === 'FROZEN') return 'Congelada';
  if (status === 'CLOSED') return 'Cerrada';
  return status;
}
