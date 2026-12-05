export const clientes = [
  { nombre: 'Andrea López', correo: 'andrea.lopez@example.com', visitas: 8, ultimaCompra: '12 nov 2026' },
  { nombre: 'Carlos Méndez', correo: 'carlos.mendez@example.com', visitas: 5, ultimaCompra: '10 nov 2026' },
  { nombre: 'Sofía Ramírez', correo: 'sofia.ramirez@example.com', visitas: 12, ultimaCompra: '08 nov 2026' },
  { nombre: 'Diego Hernández', correo: 'diego.hernandez@example.com', visitas: 3, ultimaCompra: '02 nov 2026' },
];

export function normalizarBusqueda(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
