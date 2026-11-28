import { round2 } from './calcEngine';

/**
 * Convierte un monto en USD a su representación formal en letras (español) para las boletas de pago.
 * Ej: 177.68 -> "CIENTO SETENTA Y SIETE CON 68/100 DÓLARES"
 */
export function numeroALetrasUSD(monto: number): string {
  const val = round2(Math.abs(Number(monto || 0)));
  const entero = Math.floor(val);
  const centavos = String(Math.round((val - entero) * 100)).padStart(2, '0');
  return `${enteroALetras(entero)} CON ${centavos}/100 DÓLARES`;
}

function enteroALetras(n: number): string {
  if (n === 0) return 'CERO';

  const unidades = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const especiales = [
    'DIEZ',
    'ONCE',
    'DOCE',
    'TRECE',
    'CATORCE',
    'QUINCE',
    'DIECISÉIS',
    'DIECISIETE',
    'DIECIOCHO',
    'DIECINUEVE',
  ];
  const decenas = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const centenas = [
    '',
    'CIENTO',
    'DOSCIENTOS',
    'TRESCIENTOS',
    'CUATROCIENTOS',
    'QUINIENTOS',
    'SEISCIENTOS',
    'SETECIENTOS',
    'OCHOCIENTOS',
    'NOVECIENTOS',
  ];

  function menorMil(x: number): string {
    if (x === 0) return '';
    if (x === 100) return 'CIEN';
    let out = '';
    const c = Math.floor(x / 100);
    const rem = x % 100;
    if (c > 0) out += centenas[c] + (rem > 0 ? ' ' : '');
    if (rem >= 10 && rem <= 19) return out + especiales[rem - 10];
    if (rem >= 21 && rem <= 29) return out + 'VEINTI' + unidades[rem - 20];
    const d = Math.floor(rem / 10);
    const u = rem % 10;
    if (d > 0) out += decenas[d] + (u > 0 ? ' Y ' : '');
    if (u > 0) out += unidades[u];
    return out;
  }

  const miles = Math.floor(n / 1000);
  const resto = n % 1000;
  let res = '';
  if (miles === 1) res += 'MIL';
  else if (miles > 1) res += `${menorMil(miles)} MIL`;
  if (resto > 0) res += (res ? ' ' : '') + menorMil(resto);
  return res.trim();
}
