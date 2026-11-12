import { useCallback, useState } from "react";
import { mensagemAmigavel } from "../utils/errors";

/**
 * Estado de erro/aviso de uma tela e o jeito padrão de executar uma ação:
 * limpa as mensagens, executa, mostra o aviso de sucesso e recarrega os dados;
 * se falhar, mostra a mensagem amigável (nunca o erro técnico).
 *
 * Uso:
 *   const { erro, setErro, aviso, executar } = useMensagens();
 *   await executar(() => servico.salvar(x), "Salvo.", buscar);
 */
export function useMensagens() {
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const executar = useCallback(
    async (acao: () => Promise<unknown>, sucesso?: string, recarregar?: () => void): Promise<boolean> => {
      setErro(null);
      setAviso(null);
      try {
        await acao();
        if (sucesso) setAviso(sucesso);
        recarregar?.();
        return true;
      } catch (e) {
        setErro(mensagemAmigavel(e));
        return false;
      }
    },
    [],
  );

  return { erro, setErro, aviso, setAviso, executar };
}
