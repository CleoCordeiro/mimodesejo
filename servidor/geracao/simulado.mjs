// Gerador simulado: funciona sem chave nem internet.
// Devolve as próprias fotos como vistas para que a interface possa ser testada de ponta a ponta.
// A prova realista fica com o corpo 3D vestido no navegador.

const FOTO_DA_VISTA = { frente: 'frente', 'tres-quartos': 'frente', perfil: 'lado', costas: 'costas' };

export default {
  nome: 'simulado',
  rotulo: 'Simulado (sem IA)',
  modelo: null,
  async gerarVista({ vista, fotos = {} }) {
    const imagem = fotos[FOTO_DA_VISTA[vista]] ?? null;
    return { imagem, simulado: true };
  },
  async provar() {
    return { imagem: null, simulado: true };
  },
};
