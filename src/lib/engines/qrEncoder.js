import QRCode from 'qrcode';

/**
 * Uses the standards-based QR implementation shipped with the app. The encoder
 * runs entirely in the browser, in byte mode, at error-correction level M.
 */
export async function encodeQrMatrix(value) {
  const qr = QRCode.create(String(value), { errorCorrectionLevel: 'M', type: 'byte' });
  const size = qr.modules.size;
  const matrix = [];
  for (let row = 0; row < size; row += 1) {
    const line = [];
    for (let column = 0; column < size; column += 1) line.push(qr.modules.get(row, column) === 1);
    matrix.push(line);
  }
  return matrix;
}

export async function qrSvg(value, quietZone = 4) {
  const matrix = await encodeQrMatrix(value);
  const size = matrix.length;
  const full = size + quietZone * 2;
  const path = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) if (matrix[y][x]) path.push(`M${x + quietZone},${y + quietZone}h1v1h-1z`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#f3f4e9"/><path d="${path.join('')}" fill="#132a2b"/></svg>`;
}
