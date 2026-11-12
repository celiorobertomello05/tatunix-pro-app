/** Item precisa de reposição quando a quantidade chega ao mínimo (regra da versão Java). */
export function abaixoDoMinimo(i: { quantidade: number; estoqueMinimo: number }): boolean {
  return i.quantidade <= i.estoqueMinimo;
}
